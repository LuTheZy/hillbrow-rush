// Driver rig in car space (metres). All joints have identity bind rotations.
const poseDriver=(()=>{
 const V=T.Vector3,Q=T.Quaternion
 const {vertices,indices,bones,texture}=castData.driver
 const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer
 const geo=new T.BufferGeometry(),data=new T.InterleavedBuffer(new Float32Array(unpack(vertices)),16)
 for(const [key,n,i] of [['position',3,0],['normal',3,3],['uv',2,6],['skinIndex',4,8],['skinWeight',4,12]])
   geo.setAttribute(key,new T.InterleavedBufferAttribute(data,n,i))
 const full=new T.BufferAttribute(new Uint16Array(unpack(indices)),1)
 // Omit the head from the driver's own view, including when looking sideways.
 const cabin=[]
 for(let i=0;i<full.count;i+=3){
   if(geo.attributes.uv.getX(full.getX(i))<.5)cabin.push(...full.array.subarray(i,i+3))
 }
 const seated=new T.BufferAttribute(new Uint16Array(cabin),1)
 geo.setIndex(full)
 const map=new T.TextureLoader().load('data:image/webp;base64,'+texture)
 map.flipY=false;map.colorSpace=T.SRGBColorSpace
 const driver=new T.SkinnedMesh(geo,new T.MeshLambertMaterial({map}))
 driver.name='Driver';driver.frustumCulled=false
 const seat=new T.Group(),joint={},list=[]
 seat.name='Interior_Driver'
 for(const [key,parent,x,y,z] of bones){
   const b=joint[key]=new T.Bone()
   b.name=key;b.position.set(x,y,z)
   if(parent>=0)b.position.sub(new V(...bones[parent].slice(2)))
   ;(list[parent]||driver).add(b)
   list.push(b)
 }
 driver.bind(new T.Skeleton(list))
 seat.add(driver);body.add(seat)
 driver.position.set(-.4,-.223,.12)
 const stick=new T.Group()
 stick.name='Interior_Selector';seat.add(stick);stick.position.set(-.075,.78,-.145)
 const trim=new T.MeshStandardMaterial({color:0xb5bec9,metalness:.55}),leather=new T.MeshStandardMaterial({color:0x18191c})
 mesh(new T.CylinderGeometry(.017,.026,.12,12),trim,stick).position.y=.06
 const knob=mesh(new T.CapsuleGeometry(.031,.045,6,16),leather,stick)
 knob.position.y=.128;knob.rotation.x=.44
 mesh(new T.CylinderGeometry(.032,.032,.008,16),trim,stick).position.y=.14

 const up=new V(0,1,0),across=new V(1,0,0),forward=new V(0,0,-1)
 const rotate=(a,t)=>new Q().setFromAxisAngle(a,t)
 const align=(a,b)=>new Q().setFromUnitVectors(a.clone().normalize(),b.clone().normalize())
 // Build orthogonal axes from the palm direction and the index-to-little finger span.
 function frame(a,b){
   const x=a.clone().normalize(),z=new V().crossVectors(x,b).normalize()
   return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,new V().crossVectors(z,x),z))
 }
 const arms=[]
 for(const s of [-1,1]){
   const bone=k=>joint[(s<0?'L_':'R_')+k]
   const arm=bone('UpperArm'),fore=bone('Forearm'),hand=bone('Hand')
   const palm=frame(bone('Finger2').position,bone('Finger1').position.clone().sub(bone('Finger4').position)).invert()
   const thigh=bone('Thigh'),calf=bone('Calf'),foot=bone('Foot')
   thigh.quaternion.copy(align(calf.position,new V(s*.05,.048,-.4)))
   const lower=align(foot.position,new V(-s*.02,-.29,-.26))
   calf.quaternion.copy(thigh.quaternion).invert().multiply(lower)
   // Curl each phalanx around the rim in the hand's local frame.
   const curlAxis=bone('Finger1').position.clone().sub(bone('Finger4').position).normalize()
   for(let i=1;i<=4;i++)for(const [suffix,angle] of [['',.46],['1',1.12],['2',.68]])
     bone('Finger'+i+suffix).quaternion.copy(rotate(curlAxis,s*angle))
   const upperLength=fore.position.length(),lowerLength=hand.position.length()
   arms.push((wheel,reach,grip,c)=>{
     foot.quaternion.copy(lower).invert().multiply(rotate(across,.35+(s>0?c.gas*.24-c.brake*.16:0)))
     // Slide the grip around the rim at large lock instead of winding up the shoulders.
     const turn=wheel.clone().multiply(rotate(new V(0,0,1),s*.16))
     const target=new V(s*.173,0,.105).applyQuaternion(turn).add(hub)
     const orientation=turn.multiply(frame(new V(s*.032,0,-.09),up)).multiply(palm)
     if(s>0){
       target.lerp(grip,reach);target.y+=.055*Math.sin(reach*Math.PI)
       orientation.slerp(frame(new V(.06,-.025,-.065),up).multiply(palm),reach)
     }
     // Analytic two-link IK, elbows down and slightly out.
     const shoulder=new V().setFromMatrixPosition(arm.matrixWorld)
     const ray=target.sub(shoulder),d=clamp(ray.length(),.08,upperLength+lowerLength-.001)
     ray.normalize()
     const along=(d*d+upperLength**2-lowerLength**2)/(2*d)
     const bend=new V(s*.42,-1,.22).projectOnPlane(ray).normalize()
     const elbow=bend.multiplyScalar(Math.sqrt(Math.max(0,upperLength**2-along**2))).addScaledVector(ray,along)
     const a=align(fore.position,elbow),b=align(hand.position,ray.multiplyScalar(d).sub(elbow))
     arm.quaternion.setFromRotationMatrix(arm.parent.matrixWorld).invert().multiply(a)
     fore.quaternion.copy(a).invert().multiply(b)
     hand.quaternion.copy(b).invert().multiply(orientation)
   })
 }
 wheelPivot.updateWorldMatrix(true,false)
 const hub=new V().setFromMatrixPosition(wheelPivot.matrixWorld)
 const tilt=new Q().setFromRotationMatrix(new T.Matrix4().extractRotation(wheelPivot.matrixWorld)).multiply(wheelFace.quaternion)
 let gear,lastTick,shift=-Infinity,direction=0
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
 return (c,inside,look,back)=>{
   geo.setIndex(inside?seated:full)
   if(lastTick===undefined||c.tick<lastTick||c.tick===0)shift=-Infinity
   else if(gear!==c.gear){direction=Math.sign(c.gear-gear);shift=c.tick}
   gear=c.gear;lastTick=c.tick
   const t=(c.tick-shift)/120,reach=smooth(t/.19)*(1-smooth((t-.32)/.23))
   stick.rotation.x=direction*.3*smooth((t-.18)/.09)*(1-smooth((t-.28)/.15))
   const grip=new V(-.06,.15,.065).applyQuaternion(stick.quaternion).add(stick.position)
   joint.Spine.rotation.set(.075-c.ax*.003,0,c.ay*.004-.04*reach)
   joint.Head.rotation.set(-.045+.012*Math.sin(c.tick/52),back?-.82:-look*.72-c.steer*.46,0)
   // Evaluate shoulders relative to the car before Three applies the vehicle transform.
   driver.updateMatrix()
   driver.matrixWorld.copy(driver.matrix)
   for(const child of driver.children)child.updateMatrixWorld(true)
   const angle=wheelPivot.rotation.x
   const wheel=tilt.clone().multiply(rotate(new V(0,0,1),clamp(angle,-1.03,1.03)))
   for(const solve of arms)solve(wheel,reach,grip,c)
 }
})()
