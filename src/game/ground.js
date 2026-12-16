const T=THREE,$=id=>document.getElementById(id)
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:!!quality.now.smooth,powerPreference:'high-performance'})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(53,1,.15,1700)
// Share of full resolution, lowered by the frame loop on slow graphics hardware.
let detail=1
onresize=()=>{
  renderer.setPixelRatio(devicePixelRatio*quality.now.resolution*detail)
  renderer.setSize(innerWidth,innerHeight)
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
}
quality.listen(()=>{detail=1;onresize()})
scene.fog=new T.FogExp2(0xeacfb4,.0034)
function texture(w,h,paint){
  const el=document.createElement('canvas');el.width=w;el.height=h
  paint(el.getContext('2d'))
  const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace
  return t
}
const skyMap=texture(512,256,c=>{
  const grad=c.createLinearGradient(0,0,0,256)
  for(const [p,col] of [[0,'#214f89'],[.32,'#5595bd'],[.45,'#ffdbab'],[.5,'#ffbb85'],[.51,'#414555'],[1,'#151722']])grad.addColorStop(p,col)
  c.fillStyle=grad;c.fillRect(0,0,512,256)
  c.fillStyle='#fff9cc';c.beginPath();c.arc(156,115,5,0,7);c.fill()
})
skyMap.mapping=T.EquirectangularReflectionMapping
scene.background=scene.environment=skyMap
scene.add(new T.HemisphereLight(0xe3efff,0xc6a99e,1.45))
const sun=new T.DirectionalLight(0xffe3bd,2.8)
sun.position.set(-15,10,5);scene.add(sun)
const mesh=(geo,mat,parent=scene)=>{
  const o=new T.Mesh(geo,mat);parent.add(o);return o
}
const cube=new T.BoxGeometry(),mats=new Map()
function box(x,y,s,w,h,d,col){
  if(!mats.has(col))mats.set(col,new T.MeshLambertMaterial({color:col}))
  const o=mesh(cube,mats.get(col));o.scale.set(w,h,d);o.position.set(x,y,-s);return o
}
const paint=0xfff5d8,orange=0xff5421,ink=0x1f2d39
if(!inDistrict){
const asphalt=texture(512,512,c=>{
  c.fillStyle='#595b62';c.fillRect(0,0,512,512)
  for(let i=0;i<90000;i++){
    c.fillStyle=i%2?'#ffffff19':'#00000032'
    c.fillRect(Math.random()*512,Math.random()*512,1,1)
  }
})
asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.repeat.set(32,238);asphalt.anisotropy=8
const pad=mesh(new T.PlaneGeometry(256,1904),new T.MeshLambertMaterial({map:asphalt}))
pad.rotation.x=-Math.PI/2;pad.position.set(-19,0,-850)
for(const x of [-146.25,108.25])box(x,.55,850,.5,1.1,1900,paint)
for(const s of [-100.25,1800.25])box(-19,.55,s,255,1.1,.5,paint)
for(const x of [-6,6]){
  box(x,.006,850,.15,.01,1895,paint)
  box(x*1.07,.006,850,.13,.01,1895,orange)
}
function board(x,s,label){
  const map=texture(384,128,c=>{
    c.fillStyle='#172635';c.fillRect(0,0,384,128)
    c.fillStyle='#ceff66';c.fillRect(0,0,12,128)
    c.font='bold 68px Arial';c.textAlign='center';c.fillText(label,192,90,348)
  })
  mesh(new T.PlaneGeometry(4.5,1.5),new T.MeshBasicMaterial({map})).position.set(x,1.5,-s)
  box(x,.45,s,.14,.9,.14,ink)
}
for(let s=0;s<1800;s+=100){
  board(-9,s,s+' m')
  box(0,.01,s,12,.012,.16,paint)
}
box(0,.01,402.336,12,.01,.4,orange);board(9,402.336,'¼ MI')
for(let s=5;s<1800;s+=12)for(const x of [-3,3])box(x,.005,s,.12,.008,4,paint)
for(const r of [26,30,34,45.72]){
  const ring=mesh(new T.RingGeometry(r-.12,r+.12,192),new T.MeshBasicMaterial({color:r===30?orange:paint}))
  ring.rotation.x=-Math.PI/2;ring.position.set(-82,.016,-50)
}
board(-82,50,'R 30')
box(31,.008,115,12,.01,130,0x265673)
board(40,50,'WET')
for(const x of [25,37])box(x,.015,115,.13,.01,130,paint)
function surface(x0,x1,s0,s1,n,m,col){
  const g=new T.PlaneGeometry(x1-x0,s1-s0,n,m)
  g.rotateX(-Math.PI/2);g.translate((x0+x1)/2,0,-(s0+s1)/2)
  const a=g.attributes.position
  for(let i=0;i<a.count;i++)a.setY(i,ground(a.getX(i),-a.getZ(i))+.012)
  g.computeVertexNormals();mesh(g,new T.MeshLambertMaterial({color:col}))
}
surface(65,81,20,140,16,120,0x565662);board(84,20,'6%')
surface(49.001,50.999,35,37,1,8,orange);board(54,35,'KERB')
for(let i=0;i<10;i++){
  const x=-23,s=134+i*25
  box(x,.05,s,.56,.1,.56,ink)
  mesh(new T.CylinderGeometry(.05,.25,.75,12),mats.get(orange)).position.set(x,.45,-s)
  box(x,.51,s,.26,.12,.26,paint)
  box(x+(i%2?-3:3),.01,s,2,.01,.25,orange)
}
// Low horizon and distant Johannesburg-inspired skyline.
for(let i=0;i<155;i++){
  const s=i*9-250,x=i%2?133+i%57:-170-i%43,h=8+i*i%47
  box(x,h/2,s,12,h,13,[0x615e6a,0x817370,0x5b6472][i%3])
}
for(const [r,h,y] of [[4,126,63],[11,14,114],[1,42,146],[9,3,128]]){
  mesh(new T.CylinderGeometry(r,r,h,24),mats.get(ink)).position.set(-180,y,-320)
}
}
// Decode the project's uncompressed GLB subset directly for offline file:// launch.
const body=new T.Group(),vehicle=new T.Group(),hubs=[],lamps=[]
scene.add(vehicle);vehicle.add(body)
function loadX5(){
  const bytes=Uint8Array.from(atob(x5Data),ch=>ch.charCodeAt(0))
  const end=20+new DataView(bytes.buffer).getUint32(12,true)
  const g=JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)))
  function attribute(id){
    const a=g.accessors[id],v=g.bufferViews[a.bufferView]
    const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
    const size=a.type==='VEC3'?3:1
    return new T.BufferAttribute(new Type(bytes.buffer,end+8+v.byteOffset+(a.byteOffset||0),a.count*size),size)
  }
  const materials=g.materials.map(m=>{
    const p=m.pbrMetallicRoughness,[r,g,b,a]=p.baseColorFactor
    const mat=new T.MeshStandardMaterial({color:new T.Color(r,g,b),metalness:p.metallicFactor,
      roughness:p.roughnessFactor,transparent:a<1,opacity:a,depthWrite:a===1,
      emissive:new T.Color(...(m.emissiveFactor||[0,0,0]))})
    mat.name=m.name
    if(m.name.endsWith('_red'))lamps.push(mat)
    if(m.name.endsWith('_Paint'))mat.color.set(0x1260a5)
    return mat
  })
  const parts=g.meshes.map(m=>m.primitives.map(p=>{
    const geo=new T.BufferGeometry()
    geo.setIndex(attribute(p.indices))
    geo.setAttribute('position',attribute(p.attributes.POSITION))
    geo.setAttribute('normal',attribute(p.attributes.NORMAL))
    return new T.Mesh(geo,materials[p.material])
  }))
  function build(id,parent){
    const n=g.nodes[id],o=new T.Group()
    parent.add(o);o.name=n.name
    o.position.fromArray(n.translation);o.quaternion.fromArray(n.rotation);o.scale.fromArray(n.scale)
    if(n.mesh!==undefined)for(const p of parts[n.mesh])o.add(p.clone())
    for(const child of n.children||[])build(child,o)
    if(/^G05_Wheel_[FB]_[LR]$/.test(n.name)){
      vehicle.attach(o);hubs.push(o)
      o.userData.base=o.quaternion.clone()
    }
  }
  build(0,body)
}
loadX5()
const wheelPivot=body.getObjectByName('Pivot_G05_SteeringWheel')
const shade=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,22,64,64,64)
  g.addColorStop(0,'#060913ee');g.addColorStop(1,'#06091300')
  c.fillStyle=g;c.fillRect(0,0,128,128)
})
const shadow=mesh(new T.PlaneGeometry(3.9,7.3),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),vehicle)
shadow.rotation.x=-Math.PI/2
const axis=new T.Vector3(0,1,0)
function showCar(c){
  wheelPivot.rotation.x=-c.steer*17.7
  vehicle.position.set(c.x,0,-c.s);vehicle.rotation.y=-c.yaw
  body.position.y=c.h;body.rotation.set(c.pitch,0,c.roll)
  const a=Math.sin(c.yaw),b=Math.cos(c.yaw),level=(r,f)=>ground(c.x+b*r+a*f,c.s-a*r+b*f,c.h)
  const front=level(0,1.9),rear=level(0,-1.9),left=level(-.8,0),right=level(.8,0)
  shadow.position.y=(front+rear+left+right)/4+.035
  shadow.rotation.set(-Math.PI/2+Math.atan((front-rear)/3.8),Math.atan((left-right)/-1.6),0)
  lamps.forEach(m=>m.emissiveIntensity=c.brake>.05?5:.8)
  hubs.forEach((hub,i)=>{
    const w=c.wheels[i]
    hub.position.y=.375+c.h+c.pitch*w.f+c.roll*w.r+clamp(w.travel,-.14,.2)
    hub.quaternion.setFromAxisAngle(axis,-w.steer).multiply(hub.userData.base)
    hub.children[0].rotation.z=w.spin
  })
}

