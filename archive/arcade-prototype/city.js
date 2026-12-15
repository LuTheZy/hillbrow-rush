const T=THREE, $=id=>document.getElementById(id)
const renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1,.1,1350)
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
onresize=resize
resize()
scene.fog=new T.FogExp2(0xe89893,.0052)
const hemi=new T.HemisphereLight(0xffefff,0xc48ac0,1.75)
const light=new T.DirectionalLight(0xffcc89,2.25)
light.position.set(-30,45,-60)
scene.add(hemi,light)
let seed=2048
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const pick=a=>a[Math.floor(rand()*a.length)]
function paint(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'))
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=4
  return t
}
const sky=new T.Mesh(new T.SphereGeometry(980,48,40),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 dir;
    void main(){
      vec3 d=normalize(dir);
      vec3 c=mix(vec3(1.,.60,.25),vec3(.95,.20,.26),smoothstep(.01,.29,d.y));
      c=mix(c,vec3(.105,.055,.32),smoothstep(.22,.69,d.y));
      float r=distance(d,normalize(vec3(-.055,.174,-1.)));
      c+=vec3(.75,.33,.09)*exp(-7.*r);
      if(r<.083 && (d.y>.167 || fract(d.y*72.)>.18))c=vec3(1.,.92,.59);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
}))
scene.add(sky)
const cube=new T.BoxGeometry(), materials=new Map(),batches=new Map()
function mat(color){
  if(color.isMaterial)return color
  if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color}))
  return materials.get(color)
}
const flat=color=>new T.MeshBasicMaterial({color})
function part(group,x,y,z,w,h,d,color,geometry=cube){
  let m=new T.Mesh(geometry,mat(color))
  m.scale.set(w,h,d);m.position.set(x,y,z);group.add(m)
  return m
}
function block(x,y,z,w,h,d,color,angle=0){
  const m=mat(color)
  if(!batches.has(m))batches.set(m,[])
  let obj=new T.Object3D()
  obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=angle;obj.updateMatrix()
  batches.get(m).push(obj.matrix)
}
const asphalt=paint(512,512,c=>{
  for(let i=0;i<512;i++)for(let j=0;j<512;j++){
    let v=41+rand()*18
    c.fillStyle='rgb('+v+','+(v+1)+','+(v+16)+')';c.fillRect(i,j,1,1)
  }
})
asphalt.repeat.set(65,65)
block(0,-.16,0,850,.32,850,new T.MeshLambertMaterial({map:asphalt}))
const facades=Array.from({length:9},(_,i)=>{
  let map=paint(512,1024,c=>{
    c.fillStyle=['#905f63','#b79b95','#53475d','#ada7a1','#796682','#875557','#646279','#785e5e','#deb298'][i]
    c.fillRect(0,0,512,1024)
    for(let y=0;y<1024;y+=64){
      for(let x=0;x<512;x+=64){
        c.fillStyle=rand()<.17?pick(['#ffba62','#ffdf9a','#ff935c']):pick(['#26243d','#39344e','#514461'])
        c.fillRect(x+7,y+9,50,38)
        c.fillStyle='#20192d88';c.fillRect(x+31,y+9,3,38)
      }
      c.fillStyle='#291f3666';c.fillRect(0,y+48,512,16)
      c.fillStyle='#ffdfcc88';c.fillRect(0,y+48,512,4)
    }
  })
  return new T.MeshLambertMaterial({map})
})
const signs=['KASI MOTORS','BRAAI HOUSE','JOZI FM','RANK 011','SPAZA','VINYL CLUB','GOLD CITY','PHARMACY','MZANSI'].map((word,i)=>
 new T.MeshBasicMaterial({map:paint(512,96,c=>{
   c.fillStyle=['#d53242','#153944','#282042'][i%3];c.fillRect(0,0,512,96)
   c.fillStyle=['#fff3cd','#61ffce','#ffbd40'][i%3];c.font='bold 65px Arial';c.textAlign='center';c.fillText(word,256,72,475)
 })}))
const lamp=flat(0xffefbb),yellow=0xffb833,white=0xe1dae0
// Rotate the same road details onto both street axes.
for(let x=-360;x<=360;x+=120)for(let z=-360;z<=360;z+=120){
  for(let axis=0;axis<2;axis++){
    if((axis?x:z)===360)continue
    function road(a,y,b,w,h,d,m){
      block(x+(axis?b:a),y,z+(axis?a:b),axis?d:w,h,axis?w:d,m)
    }
    for(let s of [-1,1]){
      road(s*.16,.012,60,.12,.02,99,yellow)
      road(s*9.25,.012,60,.16,.02,99,white)
      for(let j=17;j<106;j+=9)road(s*4.7,.012,j,.14,.02,4,white)
      for(let j of [26,86]){
        road(s*11,4,j,.16,8,.16,0x222033)
        road(s*9.8,8,j,2.6,.18,.32,0x292539)
        road(s*9,7.87,j,1,.1,.32,lamp)
      }
    }
    for(let j of [12,108])for(let k=-8;k<=8;k+=1.6)road(k,.015,j,.8,.02,3,white)
  }
  if(x===360||z===360)continue
  block(x+60,.1,z+60,100,.2,100,0x898090)
  block(x+60,.23,z+60,93,.1,93,0x564958)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    let a=x+29+i*31,b=z+29+j*31,h=15+rand()**2*67
    if(a===29&&b===149)continue
    if(x===0&&z===120)h*=.48
    block(a,h/2+4,b,29,h,29,pick(facades))
    block(a,h+4,b,30,.7,30,0x44394c)
    block(a,h+6,b,12,4,9,0x655766)
    block(a,2.1,b,29,4,29,0x231f35)
    for(let s of [-1,1]){
      if(i===1+s)block(a+s*14.6,4,b,16,2.3,.3,pick(signs),-s*Math.PI/2)
      if(j===1+s)block(a,4,b+s*14.6,16,2.3,.3,pick(signs),s===1?0:Math.PI)
    }
  }
}
// Concrete observation tower with stacked broadcast decks.
function tower(x,z){
  for(let [y,r,h,m] of [[58,4,116,0xbba597],[107,11,4,0x352e48],[110,12,2,lamp],[114,10,6,0x42364c],[118,11,2,0xd0ad96],[128,3,19,0x918192],[146,1,24,0xc73b40],[160,.45,12,white],[167,.8,2,flat(0xff263b)]]){
    part(scene,x,y,z,1,1,1,m,new T.CylinderGeometry(r,r,h,32))
  }
}
tower(29,149)
for(let i=0;i<100;i++){
  let a=i*.063,h=30+rand()*100
  block(550*Math.sin(a),h/2,550*Math.cos(a),40,h,40,pick(facades))
}
for(let s of [-1,1]){
  block(0,.55,s*371,743,1.1,1,yellow)
  block(s*371,.55,0,1,1.1,743,yellow)
}
for(let [material,matrices] of batches){
  let mesh=new T.InstancedMesh(cube,material,matrices.length)
  matrices.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix))
  scene.add(mesh)
}
