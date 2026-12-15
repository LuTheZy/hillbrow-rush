// G05 cabin. Measurements in metres on the body and centimetres on the wheel pivot.
const silver=['#555960','#f1eee7','#727980','#d3d1c9','#42464b']
function gradient(ctx,h,colors){
  const g=ctx.createLinearGradient(0,0,0,h)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function shape(ctx,points,fill,outline,width=1){
  ctx.beginPath()
  for(const [x,y] of points)ctx.lineTo(x,y)
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
  if(outline){ctx.strokeStyle=outline;ctx.lineWidth=width;ctx.stroke()}
}
function rect(ctx,x,y,w,h,r,fill){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill()
}
function label(ctx,s,x,y,size,color='#f7f6ef',weight=500){
  ctx.font=weight+' '+size+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle=color;ctx.fillText(s,x,y)
}
function panel(parent,w,h,x,y,z,map,rx=0,ry=0){
  const p=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.45}),parent)
  p.position.set(x,y,z);p.rotation.set(rx,ry,0,'YXZ')
  return p
}
// Add fine grain in model space to the otherwise untextured mouldings.
const grain=texture(256,256,ctx=>{
  let seed=434
  for(let i=0;i<65536;i++){
    seed=seed*16807%2147483647
    const n=145+Math.floor(seed/2147483647*109)
    ctx.fillStyle='rgb('+n+','+n+','+n+')';ctx.fillRect(i%256,i>>8,1,1)
  }
})
grain.wrapS=grain.wrapT=T.RepeatWrapping
body.traverse(o=>{
  if(!o.isMesh||!(/Interior|Dashboard|SteeringWheel|Door_._interior|Seats/.test(o.parent.name)))return
  const g=o.geometry,a=g.attributes.position
  if(!g.attributes.uv){
    const uv=[]
    for(let i=0;i<a.count;i++)uv.push((a.getX(i)+a.getZ(i))/23,(a.getY(i)-a.getZ(i)*.45)/23)
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  }
  const mat=o.material=o.material.clone()
  mat.color.set(/Seats/.test(o.parent.name)?0x512e20:0x17191d)
  mat.map=grain;mat.roughness=.59
})
const wheelFace=new T.Group()
wheelPivot.add(wheelFace);wheelFace.rotation.y=Math.PI/2
const badge=texture(320,320,ctx=>{
  ctx.translate(160,160)
  function circle(r,color){
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()
  }
  circle(158,'#060608');circle(150,'#bfc2c6');circle(142,'#06070b');circle(99,'#c9cbd2')
  circle(93,'#f7f7f2')
  for(const start of [0,Math.PI]){
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,93,start,start+Math.PI/2)
    ctx.fillStyle='#1182cb';ctx.fill()
  }
  for(let i=0;i<3;i++){
    ctx.save();ctx.rotate((i-1)*.74);label(ctx,'BMW'[i],0,-121,37,'#fff',700);ctx.restore()
  }
})
panel(wheelFace,5,5,0,.3,4.05,badge)
for(const side of [-1,1]){
  const buttons=texture(384,292,ctx=>{
    ctx.save()
    if(side<0){ctx.translate(384,0);ctx.scale(-1,1)}
    shape(ctx,[[8,0],[312,48],[378,98],[378,232],[315,265],[0,292],[28,160]],gradient(ctx,292,silver))
    shape(ctx,[[47,43],[303,74],[342,110],[337,205],[295,228],[47,251],[64,154]],gradient(ctx,292,['#383839','#111214','#262527']))
    ctx.restore()
    for(let y of [120,178])shape(ctx,[[55,y],[330,y]],null,'#07080a',7)
    rect(ctx,149,130,86,38,10,'#585959')
    for(let x=153;x<235;x+=6)rect(ctx,x,131,2,36,0,'#202023')
    const labels=side===1?['−','+','‹','›','☎','♫']:['RES','LIM','SET','▲','MODE','▼']
    labels.forEach((s,i)=>label(ctx,s,i%2?267:115,[92,150,209][i>>1],s.length>1?23:35))
  })
  panel(wheelFace,8.25,6.55,side*11.05,-.9,2.98,buttons,0,-side*.11)
}
panel(wheelFace,6.5,9.6,0,-11.65,2.7,texture(260,384,ctx=>{
  shape(ctx,[[0,0],[260,0],[184,380],[76,380]],gradient(ctx,384,silver))
  shape(ctx,[[35,12],[225,12],[170,355],[90,355]],'#191b1f')
  shape(ctx,[[82,75],[178,75],[149,317],[110,317]],gradient(ctx,384,silver))
  for(let i=0;i<3;i++)shape(ctx,[[91+i*13,344],[104+i*13,325]],null,['#24bfff','#173390','#f33430'][i],11)
  label(ctx,'M',148,336,26,'white',800)
}),-.1)
panel(wheelFace,4,.8,0,-4.55,3.51,texture(240,48,ctx=>label(ctx,'A I R B A G',120,24,29,'#656565')), .34)

// Dashboard planes follow the ten-degree angle of the centre stack.
function stack(w,h,x,y,z,map,tilt=-.31){
  return panel(body,w,h,x,y,z,map,tilt,-.172)
}
const wood=texture(2048,144,ctx=>{
  ctx.fillStyle=gradient(ctx,144,['#18120e','#493125','#221610','#513522'])
  ctx.fillRect(0,0,2048,144)
  for(let i=0;i<180;i++){
    const y=i*.8
    shape(ctx,[[0,y],[750,y+Math.sin(y)*4],[1560,y-5],[2048,y+3]],null,i%3?'#10060044':'#ffcb8433',1)
  }
  rect(ctx,0,0,2048,9,0,'#dbd8cc');rect(ctx,0,11,2048,4,0,'#ed9849')
  rect(ctx,0,139,2048,4,0,'#1c1410')
})
panel(body,.66,.076,.485,1.029,-.477,wood,-.53,.03)
stack(.413,.021,-.026,1.056,-.516,wood)
stack(.042,.058,.16,1.025,-.494,wood,-.45)
panel(body,.166,.095,-.681,1.051,-.559,texture(552,316,ctx=>{
  ctx.lineJoin='round'
  shape(ctx,[[93,12],[536,12],[468,288],[16,288]],gradient(ctx,316,silver))
  shape(ctx,[[105,28],[517,28],[455,266],[40,266]],'#060709')
  for(let i=0;i<6;i++)rect(ctx,111-10*i,48+36*i,382,15,4,'#303032')
  rect(ctx,194,145,126,26,8,gradient(ctx,225,silver))
}),-.33,.1)
const vents=texture(1280,316,ctx=>{
  const path=[[100,9],[1150,9],[1267,194],[1162,277],[116,277],[12,194]]
  ctx.lineJoin='round'
  shape(ctx,path,gradient(ctx,316,silver),'#171619',7)
  shape(ctx,[[117,29],[1139,29],[1230,190],[1154,254],[128,254],[50,190]],'#101114','#474646',6)
  for(let x of [109,715]){
    rect(ctx,x,60,446,116,20,'#030405')
    for(let i=0;i<11;i++)rect(ctx,x+16+i*40,62,5,107,1,'#242428')
    for(let j=0;j<4;j++)rect(ctx,x,67+27*j,446,11,3,'#28292a')
    rect(ctx,x+133,112,129,24,8,gradient(ctx,208,silver))
  }
  for(let x of [538,715])rect(ctx,x,68,26,100,12,gradient(ctx,152,silver))
  label(ctx,'△',605,43,43,'#ff3021');label(ctx,'◎',683,42,30)
  const keys=['MAX','REAR','AUTO','−','TEMP','+','−','TEMP','+','AUTO','A/C','MAX']
  keys.forEach((s,i)=>{
    const x=167+i*79
    rect(ctx,x,196,76,45,4,i>=3&&i<=8?'#b5b3ad':'#242528')
    label(ctx,s,x+38,220,20,i>=3&&i<=8?'#151519':'#f4f2e9')
  })
})
stack(.395,.096,-.026,1.008,-.487,vents,-.19)
stack(.29,.038,-.026,.932,-.463,texture(1024,128,ctx=>{
  rect(ctx,0,0,1024,128,55,gradient(ctx,128,silver))
  rect(ctx,14,13,995,100,45,'#0a0c0f')
  rect(ctx,90,16,94,94,45,'#92918a');rect(ctx,98,23,78,78,39,'#121215')
  label(ctx,'VOL',137,64,21)
  for(let i=0;i<8;i++)label(ctx,i+1,256+i*78,67,27)
  label(ctx,'◀   ▶',915,64,23)
}),-.18)

const instrumentMap=texture(960,352,()=>{}),navigationMap=texture(1024,390,()=>{})
panel(body,.282,.103,-.398,1.15,-.534,instrumentMap,-.25)
stack(.294,.112,-.027,1.133,-.599,navigationMap)
let previousReading=''
function instruments(c,speed){
  const gear=gearLabel(c),rpm=Math.round(c.rpm)
  const reading=[gear,speed,rpm,Math.round(c.s),Math.round(c.x),Math.round(c.dist),Math.round(c.yaw*40),station].join('/')
  if(previousReading===reading)return
  previousReading=reading
  const ctx=instrumentMap.image.getContext('2d')
  ctx.clearRect(0,0,960,352)
  rect(ctx,0,0,960,352,48,gradient(ctx,352,['#090a0d','#212226','#050609']))
  for(let i=-3;i<=3;i++)shape(ctx,[[480+i*23,62],[480+i*66,260]],null,'#43464a',3)
  for(let j=0;j<5;j++)shape(ctx,[[321,77+j*j*10],[629,77+j*j*10]],null,'#3a3b3f',2)
  shape(ctx,[[480,68],[480,226]],null,'#858d96',7)
  shape(ctx,[[480,147],[507,209],[480,196],[453,209]],'#9fd6f3','#fff',3)
  for(const side of [-1,1]){
    const value=side<0?speed/260:rpm/7000
    const point=(v,inset=0)=>[480+side*(426-Math.pow(Math.abs(v-.45)*1.9,1.5)*147-inset),290-255*v]
    const arc=Array.from({length:61},(_,i)=>point(i/60))
    shape(ctx,arc,null,'#d3cdc2',6)
    shape(ctx,arc.map(([x,y])=>[x-side*12,y]),null,'#8b401c',14)
    const count=side<0?26:28
    for(let j=0;j<=count;j++){
      const v=j/count
      shape(ctx,[point(v),point(v,17)],null,v>.85&&side>0?'#ff3018':'#fff',3)
      if(j%4===0)label(ctx,side<0?j*10:j/4,...point(v,49),24,'#eee')
    }
    const t=Math.min(value,1)
    shape(ctx,[point(t,-18),point(t,70)],null,'#ff6319',10)
  }
  label(ctx,speed,235,168,91,'white',600);label(ctx,'km/h',235,232,28)
  label(ctx,gear,731,162,78,'white',600);label(ctx,rpm+' rpm',731,227,25)
  label(ctx,'COMFORT',480,291,27,'#ffae63')
  instrumentMap.needsUpdate=true
  drawNavigation(c)
}
function drawNavigation(c){
  const ctx=navigationMap.image.getContext('2d')
  if(inDistrict){
    district.map(ctx,c,1024,390)
    navigationMap.needsUpdate=true
    return
  }
  ctx.fillStyle='#080b0f';ctx.fillRect(0,0,1024,390)
  rect(ctx,18,49,988,317,8,'#242931')
  ctx.save();ctx.beginPath();ctx.rect(18,49,628,316);ctx.clip()
  ctx.translate(313,234);ctx.rotate(-c.yaw);ctx.scale(1.44,1.44);ctx.translate(-c.x,c.s)
  const line=(x,s,end,width,color)=>shape(ctx,[[x,-s],[x,-end]],null,color,width)
  for(const [x,s,end,w] of [[0,-98,1798,12],[31,50,180,12],[73,20,140,16],[-23,110,385,8],[49,0,50,5]]){
    line(x,s,end,w,'#6b7277');line(x,s,end,2,'#b0b7b9')
  }
  for(const r of [30,45.72]){
    ctx.beginPath();ctx.arc(-82,-50,r,0,Math.PI*2);ctx.strokeStyle='#929ca2';ctx.lineWidth=4;ctx.stroke()
  }
  ctx.restore()
  shape(ctx,[[313,189],[337,250],[313,239],[289,250]],'#ff6916','#fff',4)
  label(ctx,'Navigation',137,86,33)
  label(ctx,'Hillbrow Rush',825,100,39)
  label(ctx,stations[station][0],825,169,49,'#ffac6c',600)
  label(ctx,Math.round(c.dist)+' m',825,238,41)
  label(ctx,'Proving ground',825,315,30,'#bfc3c6')
  shape(ctx,[[647,49],[647,365]],null,'#d26f34',4)
  label(ctx,'BMW   •   X5',126,25,27)
  label(ctx,'xDrive40i',904,25,26)
  navigationMap.needsUpdate=true
}

// Low-resolution reflected rear view. Keep the player and mirror out of their own pass.
const rearTarget=new T.WebGLRenderTarget(512,128)
rearTarget.texture.repeat.x=-1
rearTarget.texture.offset.x=1
const rearLens=new T.PerspectiveCamera(16,4,.2,1200)
const mirrorPanel=panel(body,.202,.049,-.01,1.434,-.444,rearTarget.texture,.46)
let lastMirror=-Infinity
function updateMirror(o){
  const now=performance.now()
  if(now-lastMirror<50)return
  lastMirror=now
  rearLens.position.set(0,1.42,1.94)
  body.localToWorld(rearLens.position)
  rearLens.rotation.set(-.046,Math.PI-o.yaw,0,'YXZ')
  vehicle.visible=false
  renderer.setRenderTarget(rearTarget)
  renderer.render(scene,rearLens)
  renderer.setRenderTarget(null)
  vehicle.visible=true
}
