// Permanent dents in local car space: x right, y up, z backward.
const dentBase=new WeakMap()
const dentQueue=[]
const inner=/Interior|Seats|SteeringWheel|Dashboard|interior/
// Displace vertices near a contact, keeping coincident vertices together. Works on the
// raw arrays and refreshes only nearby normals, since the X5 has over 600,000 vertices.
function dentMesh(o,toCar,x,z,dx,dz,depth,radius,most){
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
  const ball=o.geometry.boundingSphere.clone().applyMatrix4(toCar)
  if(Math.hypot(ball.center.x-x,ball.center.z-z)>ball.radius+radius)return
  const m=toCar.elements,source=o.geometry.attributes.position.array,count=source.length/3
  const touched=[]
  for(let i=0,j=0;i<count;i++,j+=3){
    const a=source[j],b=source[j+1],c=source[j+2]
    const ex=m[0]*a+m[4]*b+m[8]*c+m[12]-x
    if(ex>radius||ex<-radius)continue
    const ez=m[2]*a+m[6]*b+m[10]*c+m[14]-z
    if(ez>radius||ez<-radius)continue
    const ey=(m[1]*a+m[5]*b+m[9]*c+m[13]-.68)*.75
    const far=(ex*ex+ez*ez+ey*ey)/(radius*radius)
    if(far<1)touched.push(i,far)
  }
  if(!touched.length)return
  if(!dentBase.has(o)){
    // Indices stay shared with the undamaged geometry.
    const original=o.geometry,copy=new T.BufferGeometry()
    for(const [name,value] of Object.entries(original.attributes))copy.setAttribute(name,name==='position'||name==='normal'?value.clone():value)
    copy.setIndex(original.index);copy.boundingSphere=original.boundingSphere.clone();copy.boundingSphere.radius+=most/toCar.getMaxScaleOnAxis()
    dentBase.set(o,original);o.geometry=copy
  }
  const g=o.geometry,p=g.attributes.position.array,first=dentBase.get(o).attributes.position.array
  const painted=/paint/i.test(o.parent.name)||/paint/i.test(o.name)||!!o.material.map
  if(painted&&!g.attributes.color){
    // Vertex colour carries the paint itself so that bare metal can replace it.
    const tint=o.material.color,base=new Float32Array(p.length)
    for(let j=0;j<base.length;j+=3){base[j]=tint.r;base[j+1]=tint.g;base[j+2]=tint.b}
    g.setAttribute('color',new T.BufferAttribute(base,3))
    o.userData.finish=o.material
    const {onBeforeCompile}=o.material
    o.material=o.material.clone();o.material.onBeforeCompile=onBeforeCompile;o.material.vertexColors=true;o.material.color.set(0xffffff)
  }
  const colour=painted?g.attributes.color:null
  const back=toCar.clone().invert(),v=new T.Vector3(),from=new T.Vector3(),marked=new Uint8Array(count)
  for(let k=0;k<touched.length;k+=2){
    const i=touched[k],j=i*3
    marked[i]=1
    v.set(p[j],p[j+1],p[j+2]).applyMatrix4(toCar)
    from.set(first[j],first[j+1],first[j+2]).applyMatrix4(toCar)
    // Folds vary across the panel but not along the push. Layers behind the paint
    // would otherwise travel less than the paint and show through it.
    const side=from.x*dz-from.z*dx
    const fold=Math.abs(Math.sin(side*7+from.y*5+1))*.6+Math.abs(Math.sin(side*15-from.y*19))*.4
    const room=Math.max(0,1-v.distanceTo(from)/most)
    const move=depth*(1-touched[k+1])**2*(.62+.6*fold)*room
    v.x+=dx*move;v.z+=dz*move;v.y-=move*.12
    if(colour){
      // Bare metal on the ridges of the folds, dark scuffing in between.
      const worn=clamp((v.distanceTo(from)/most-.36)*2.4,0,1)*clamp(.45+1.1*Math.sin(side*33+from.y*9)*Math.sin(from.y*47-side*11),0,1)
      const tone=fold>.62?.34:.035
      for(let n=0;n<3;n++)colour.array[j+n]+=(tone-colour.array[j+n])*worn*.85
    }
    v.applyMatrix4(back)
    p[j]=v.x;p[j+1]=v.y;p[j+2]=v.z
  }
  const sums=new Float32Array(p.length),index=g.index.array
  for(let k=0;k<index.length;k+=3){
    const i=index[k],j=index[k+1],l=index[k+2]
    if(!(marked[i]||marked[j]||marked[l]))continue
    const ax=p[j*3]-p[i*3],ay=p[j*3+1]-p[i*3+1],az=p[j*3+2]-p[i*3+2]
    const bx=p[l*3]-p[i*3],by=p[l*3+1]-p[i*3+1],bz=p[l*3+2]-p[i*3+2]
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
    for(const q of [i,j,l]){sums[q*3]+=nx;sums[q*3+1]+=ny;sums[q*3+2]+=nz}
  }
  const normal=g.attributes.normal
  for(let k=0;k<touched.length;k+=2){
    const j=touched[k]*3,size=Math.hypot(sums[j],sums[j+1],sums[j+2])
    if(size)normal.setXYZ(touched[k],sums[j]/size,sums[j+1]/size,sums[j+2]/size)
  }
  g.attributes.position.needsUpdate=normal.needsUpdate=true
  if(colour)colour.needsUpdate=true
}
function mend(o){
  o.traverse(m=>{
    if(m.userData.fitted)m.position.copy(m.userData.fitted)
    for(let i=dentQueue.length;i--;)if(dentQueue[i][0]===m)dentQueue.splice(i,1)
    m.visible=true
    if(!dentBase.has(m))return
    m.geometry.dispose();m.geometry=dentBase.get(m);dentBase.delete(m)
    if(m.userData.finish){m.material.dispose();m.material=m.userData.finish;m.userData.finish=null}
  })
}
// Carry lamps and plates with the panel they are fixed to.
function shiftFittings(root,x,z,dx,dz,depth,radius,most){
  for(const o of root.children){
    if(!o.isMesh||o.position.y<.2||o.geometry.attributes.position.count>=40)continue
    const home=o.userData.fitted||(o.userData.fitted=o.position.clone())
    const far=((o.position.x-x)**2+(o.position.z-z)**2+((o.position.y-.68)*.75)**2)/(radius*radius)
    if(far>=1)continue
    const move=depth*(1-far)**2
    o.position.x+=dx*move;o.position.z+=dz*move
    o.position.sub(home).clampLength(0,most).add(home)
  }
}
// A coarse black box closes the gaps behind the X5 bumpers. Its large faces cannot
// follow a dent, so draw both ends back behind the deepest one.
function retractFiller(o,toCar){
  if(dentBase.has(o))return
  const original=o.geometry,copy=original.clone(),p=copy.attributes.position,v=new T.Vector3(),back=toCar.clone().invert()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(toCar)
    const past=Math.abs(v.z)-1.93
    if(past<=0)continue
    v.z=Math.sign(v.z)*(1.93+past*.12);v.applyMatrix4(back);p.setXYZ(i,v.x,v.y,v.z)
  }
  dentBase.set(o,original);o.geometry=copy
}
function dentCar(root,...dent){
  shiftFittings(root,...dent)
  root.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert()
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry.attributes.normal||o.geometry.attributes.position.count<40)return
    if(o.parent.name==='001_Interior_none')return retractFiller(o,inverse.clone().multiply(o.matrixWorld))
    // The frame sits a millimetre from its plate and cuts through once bent.
    if(/LicensePlate_._Frame/.test(o.parent.name)){o.visible=false;return}
    if(inner.test(o.name)||inner.test(o.parent.name))return
    dentQueue.push([o,inverse.clone().multiply(o.matrixWorld),...dent])
  })
}
// Spread the panel work over a few frames to avoid a stall on impact.
function bendPanels(budget=5){
  const end=performance.now()+budget
  while(dentQueue.length&&performance.now()<end)dentMesh(...dentQueue.shift())
}
