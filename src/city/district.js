// Hillbrow, Berea and Yeoville. Joins the mapped city, traffic and crowd to the car. x east, s north, metres.
const district=(()=>{
const starts=[
 ['Hillbrow','Pretoria Street',-700,-260,Math.PI/2,'Pretoria St, Hillbrow, heading east'],
 ['Ponte','Joe Slovo Drive',182,-60,Math.PI,'M31 freeway, south over the viaduct past Ponte',1],
 ['Yeoville','Rockey Street',900,579,Math.PI/2,'Rockey St, Yeoville, heading east'],
 ['Kotze','Kotze Street',-430,90,-Math.PI/2,'Kotze St, below Hillbrow Tower'],
 ['M31 north','Joe Slovo Drive',200,-760,0,'M31 freeway, north towards Ponte and Houghton',0]
].flatMap(([name,street,x,s,yaw,hint,lane])=>{
 const p=streets.spot(street,x,s,yaw,lane??0)
 if(!p)return []
 return [[name,p.x,p.s,hint,p.yaw,p.bridge?land.deckAt(p.x,p.s).z:land.height(p.x,p.s)]]
})
const height=land.height
const player={...fixed(0,0,[1,2.46]),mass:spec.mass,inertia:spec.yawInertia,o:body,y:0,moved:false}
let shadowsStale=true,parkedStale=true
const refreshShadows=()=>{shadowsStale=true}
function wake(b){
 // Count a continuous shove as one knock, or a rival pushed along would never get going.
 if(b.driver&&!b.awake)b.driver.out=0
 b.awake=b.moved=true;b.still=0
 if(b.car)traffic.stopDriving(b)
 else if(!b.driver&&!b.loose){traffic.parkedIndex.remove(b,4.3);b.loose=true;traffic.strays.add(b);parkedStale=true;refreshShadows()}
 traffic.promote(b)
}
// Dents face into the body from the contact. Narrow objects cut deeper for the same loss of speed.
function harm(b,hit,side,{closing,impulse},narrow=false){
 if(closing<1.2||b.mass===Infinity)return
 const lost=impulse/b.mass
 b.damage=Math.min(1,b.damage+Math.max(0,lost-.3)/(b===player?40:25))
 if(!b.o)return
 const [right,ahead]=axesOf(b.yaw),from=[hit.point[0]-b.x,hit.point[1]-b.s],into=[hit.n[0]*side,hit.n[1]*side]
 const most=b===player?.24:.5
 const depth=Math.min(most,Math.max(lost*.035,narrow?closing*.014:0))
 dentCar(b.o,along(from,right),-along(from,ahead),along(into,right),-along(into,ahead),depth,narrow?.55:1.15,most)
}
// Throw a stall apart, or tip a pole over around its base.
const broken=new Set(),falling=new Set()
function shatter(p,b,closing){
 const speed=Math.hypot(b.vx,b.vs)||1,dir=[b.vx/speed,b.vs/speed]
 p.broken=true;broken.add(p);falling.add(p)
 for(const part of p.parts)part.home=part.batch.list[part.index]
 if(p.kind.tall)p.motion={angle:.02,rate:clamp(closing/p.kind.tall*1.5,.8,7),slide:Math.min(closing*.45,9),dir,x:0,s:0}
 else p.motion={time:0,loose:p.parts.map(({home})=>{
   const e=home.elements
   const size=[0,4,8].map(i=>Math.hypot(e[i],e[i+1],e[i+2]))
   const pace=closing*(.2+.55*Math.random())
   return {x:e[12],y:e[13],z:e[14],size,upright:size[1]>1,spin:(Math.random()-.5)*9,
     vx:dir[0]*pace+(Math.random()-.5)*3,vy:1+Math.random()*closing*.32,vz:-dir[1]*pace+(Math.random()-.5)*3}
 })}
 refreshShadows()
}
const placed=new T.Matrix4(),turned=new T.Matrix4(),shifted=new T.Matrix4()
function show(part,m){part.batch.mesh.setMatrixAt(part.index,m);part.batch.mesh.instanceMatrix.needsUpdate=true}
function animateProp(p){
 const m=p.motion
 if(m.loose){
   m.time+=dt
   p.parts.forEach((part,i)=>{
     const q=m.loose[i]
     if(q.down)return
     q.vy-=gravity*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt
     const floor=height(q.x,-q.z)+(q.upright?.04:q.size[1]/2)
     if(q.y<floor){
       q.y=floor;q.vx*=.55;q.vz*=.55;q.vy*=-.25
       if(Math.abs(q.vy)<.5&&(!q.upright||m.time>.6))q.down=true
     }
     placed.copy(part.home).setPosition(0,0,0)
     turned.makeRotationY(q.spin*Math.min(m.time,1.2))
     if(q.upright)turned.multiply(shifted.makeRotationX(Math.min(Math.PI/2,m.time*3)))
     show(part,placed.premultiply(turned).setPosition(q.x,q.y,q.z))
   })
   if(m.loose.every(q=>q.down)){p.motion=null;falling.delete(p);refreshShadows()}
   return
 }
 m.rate+=gravity*1.5/p.kind.tall*Math.sin(m.angle)*dt
 m.angle+=m.rate*dt
 if(m.angle>Math.PI/2-.04){m.angle=Math.PI/2-.04;m.rate*=-.22}
 m.slide=Math.max(0,m.slide-5*dt)
 m.x+=m.dir[0]*m.slide*dt;m.s+=m.dir[1]*m.slide*dt
 // Turn about the foot of the pole, which stands at floor height.
 const lift=height(p.x+m.x,p.s+m.s)+.16*Math.sin(m.angle)
 placed.makeTranslation(p.x+m.x,lift,-p.s-m.s)
   .multiply(turned.makeRotationAxis(new T.Vector3(-m.dir[1],0,-m.dir[0]),m.angle))
   .multiply(shifted.makeTranslation(-p.x,-p.floor,p.s))
 for(const part of p.parts)show(part,turned.multiplyMatrices(placed,part.home))
 if(!m.slide&&m.angle>1.5&&Math.abs(m.rate)<.25){p.motion=null;falling.delete(p);refreshShadows()}
}
// Put the street back as it was at the start of a run, so recorded inputs repeat exactly.
function restore(){
 for(const p of broken){
   p.broken=false;p.motion=null
   for(const part of p.parts)show(part,part.home)
 }
 broken.clear();falling.clear()
 traffic.restoreParked();traffic.reset(player)
 mend(body);parkedStale=true;refreshShadows()
}
function restoreAt(c){Object.assign(player,{x:c.x,s:c.s,y:c.h,yaw:c.yaw,vx:0,vs:0});restore()}
const sameLevel=(b,o)=>b.y+1>o.low&&b.y+.3<o.high
// Resolve one body against walls and breakable objects. Returns the hardest hit.
function strikeStreet(b){
 let worst=null
 const note=(label,result)=>{if(!worst||result.closing>worst.speed)worst={label:result.closing>1?label:'',speed:result.closing}}
 for(const wall of barriers.near(b.x,b.s)){
   if(!sameLevel(b,wall))continue
   const hit=overlap(b,wall)
   if(!hit)continue
   separate(b,wall,hit)
   const result=strike(b,wall,hit,.1,.1),narrow=wall.half[0]<.5&&wall.half[1]<.5
   harm(b,hit,1,result,narrow);note(narrow?'Pole hit':'Wall contact',result)
 }
 for(const p of propIndex.near(b.x,b.s)){
   if(p.broken||!sameLevel(b,p))continue
   const hit=overlap(b,p)
   if(!hit)continue
   let result=shear(b,hit,p.kind.energy,p.kind.mass)
   if(result){shatter(p,b,result.closing);harm(b,hit,1,result,true);note(p.kind.label,result);continue}
   separate(b,p,hit)
   result=strike(b,p,hit,.05,.1)
   harm(b,hit,1,result,true);note('Pole hit',result)
 }
 return worst
}
function strikeCar(a,b){
 if(Math.abs(a.y-b.y)>2.4)return null
 const hit=overlap(a,b)
 if(!hit)return null
 wake(b)
 separate(a,b,hit)
 const result=strike(a,b,hit,.12,.35)
 harm(a,hit,1,result);harm(b,hit,-1,result)
 return result
}
// Every car that could touch a body: parked, knocked loose or driving.
const around=b=>[...traffic.parkedIndex.near(b.x,b.s),...traffic.strays,...traffic.extra,...traffic.live.map(v=>v.body)]
function contact(c){
 const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw)
 Object.assign(player,{x:c.x,s:c.s,y:c.h,yaw:c.yaw,vx:c.v*sin+c.u*cos,vs:c.v*cos-c.u*sin,rate:c.rate,damage:c.damage})
 if(c.tick===1)restore()
 traffic.move(c.tick,player,[...traffic.strays,...traffic.extra,...traffic.live.filter(v=>v.body.moved).map(v=>v.body)])
 let worst=strikeStreet(player)
 for(const b of around(player)){
   const result=strikeCar(player,b)
   if(result&&(!worst||result.closing>worst.speed))worst={label:result.closing>1?'Car hit':'',speed:result.closing}
 }
 const awake=[...traffic.strays,...traffic.extra,...traffic.live.map(v=>v.body)].filter(b=>b.awake)
 for(const b of awake){
   skid(b,dt);strikeStreet(b)
   for(const other of around(b))if(other!==b)strikeCar(b,other)
   settle(b)
   b.still=Math.hypot(b.vx,b.vs)<.05&&Math.abs(b.rate)<.03?b.still+dt:0
   if(b.still>.25)Object.assign(b,{awake:false,vx:0,vs:0,rate:0,still:0})
 }
 for(const p of falling)animateProp(p)
 if(!worst)return false
 c.x=player.x;c.s=player.s;c.rate=player.rate;c.damage=player.damage
 c.v=player.vx*sin+player.vs*cos;c.u=player.vx*cos-player.vs*sin
 if(worst.speed>.5)for(const wheel of c.wheels)wheel.omega=c.v/spec.radius
 return worst
}
// Keep the chase view outside buildings, above the ground and under bridges.
function camera(c,cam){
 const to=cam.position.clone(),from=new T.Vector3(c.x,c.h+1.5,-c.s),spot=new T.Vector3()
 let reach=1
 for(let i=4;i<=24;i++){
   spot.lerpVectors(from,to,i/24)
   const [x,s,y]=[spot.x,-spot.z,spot.y]
   if(footprints.near(x,s).some(f=>y<f.top&&inRing(x,s,f.ring))){reach=(i-1.5)/24;break}
 }
 if(reach<1){cam.position.lerpVectors(from,to,reach);cam.position.y+=(1-reach)*.9}
 const p=cam.position,deck=land.deckAt(p.x,-p.z)
 p.y=Math.max(p.y,height(p.x,-p.z,c.h)+1.1)
 if(deck&&c.h<deck.z-2.6)p.y=Math.min(p.y,deck.z-1.7)
}
const navigate=streets.navigate
function street(c){
 const deck=land.deckAt(c.x,c.s),up=deck&&c.h>deck.z-2.6
 const hit=streets.nearest(c.x,c.s,e=>e.rank>0&&e.street&&(!deck||!!e.bridge===!!up))||streets.nearest(c.x,c.s,e=>e.street)
 return hit&&hit.away<60?hit.e.street.toUpperCase():c.x>300?'YEOVILLE':'HILLBROW'
}

// ---- map drawing, shared by the HUD and the dashboard ----
const paper='#22262d',planTile=252,[mx0,ms0,mx1,ms1]=cityMap.play
function drawPlan(g,box){
 const seen=(x0,s0,x1,s1)=>x1>box[0]&&x0<box[2]&&s1>box[1]&&s0<box[3]
 const trace=(pts,close)=>{pts.forEach(([x,s],i)=>i?g.lineTo(x,-s):g.moveTo(x,-s));if(close)g.closePath()}
 g.fillStyle='#2c3f35';g.beginPath();for(const r of cityMap.parks)trace(r,true);g.fill()
 g.beginPath()
 for(const b of cityMap.buildings){
   const r=b[0],x=r[0],s=r[1]
   if(!seen(x-60,s-60,x+60,s+60))continue
   for(let i=0;i<r.length;i+=2)i?g.lineTo(r[i],-r[i+1]):g.moveTo(r[i],-r[i+1])
   g.closePath()
 }
 g.fillStyle='#474f5b';g.fill()
 g.lineJoin=g.lineCap='round'
 const order=streets.edges.filter(e=>{const xs=e.line.map(p=>p[0]),ss=e.line.map(p=>p[1]);return seen(Math.min(...xs)-12,Math.min(...ss)-12,Math.max(...xs)+12,Math.max(...ss)+12)}).sort((a,b)=>(a.bridge-b.bridge)||a.rank-b.rank)
 for(const e of order){
   if(e.bridge){g.beginPath();trace(e.line);g.strokeStyle=paper;g.lineWidth=e.width+4;g.stroke()}
   g.beginPath();trace(e.line);g.strokeStyle=e.fast?'#c39a52':e.rank>=3?'#a3adba':'#7b8592';g.lineWidth=Math.max(5,e.width);g.stroke()
 }
 g.strokeStyle='#ff3b2f88';g.lineWidth=3;g.strokeRect(mx0,-ms1,mx1-mx0,ms1-ms0)
 for(const [i,colour] of [[1,'#e9564b'],[2,'#e9c04b']]){const l=landmarks[i];if(l&&seen(l.x-30,l.s-30,l.x+30,l.s+30)){g.beginPath();g.arc(l.x,-l.s,l.reach,0,7);g.fillStyle=colour;g.fill()}}
}
function sheet(box,scale){
 const o=document.createElement('canvas');o.width=Math.ceil((box[2]-box[0])*scale);o.height=Math.ceil((box[3]-box[1])*scale)
 const g=o.getContext('2d');g.fillStyle=paper;g.fillRect(0,0,o.width,o.height);g.scale(scale,scale);g.translate(-box[0],box[3]);drawPlan(g,box);return o
}
let whole=null
const sheets=new Map()
// Paint the city into a context already set to map coordinates. around is [x, s, radius] in view.
function plan(g,scale,[x,s,r]){
 const all=[mx0-60,ms0-60,mx1+60,ms1+60]
 if(scale<1.5){whole||=sheet(all,1);g.drawImage(whole,all[0],-all[3],all[2]-all[0],all[3]-all[1]);return}
 for(let i=Math.floor((x-r)/planTile);i<=Math.floor((x+r)/planTile);i++)for(let j=Math.floor((s-r)/planTile);j<=Math.floor((s+r)/planTile);j++){
   const box=[i*planTile,j*planTile,(i+1)*planTile,(j+1)*planTile],k=i+','+j
   if(box[0]>all[2]||box[2]<all[0]||box[1]>all[3]||box[3]<all[1])continue
   let o=sheets.get(k)
   if(!o){if(sheets.size>30)sheets.delete(sheets.keys().next().value);o=sheet(box,3);sheets.set(k,o)}
   g.drawImage(o,box[0],-box[3],planTile+.3,planTile+.3)
 }
}
const labels=(()=>{
 const best=new Map()
 for(const e of streets.edges){
   if(!e.street||!e.rank)continue
   const p=streets.at(e,e.length/2)
   if(p.x<mx0||p.x>mx1||p.s<ms0||p.s>ms1)continue
   const k=e.street+Math.floor(p.x/230)+','+Math.floor(p.s/230)
   if(!best.has(k)||best.get(k).e.length<e.length)best.set(k,{name:e.street.replace(/ Street$/,' St').replace(/ Road$/,' Rd').replace(/ Avenue$/,' Ave').replace(/ Drive$/,' Dr'),x:p.x,s:p.s,e})
 }
 return [...best.values()].sort((a,b)=>b.e.rank-a.e.rank||b.e.length-a.e.length)
})()
function map(ctx,c,w,h){
 ctx.fillStyle='#101d27';ctx.fillRect(0,0,w,h)
 const wide=w>h?w*.62:w
 ctx.save();ctx.beginPath();ctx.rect(0,0,wide,h);ctx.clip()
 ctx.translate(wide/2,h*.62);ctx.rotate(-c.yaw);ctx.scale(1.45,1.45);ctx.translate(-c.x,c.s);plan(ctx,1.45,[c.x,c.s,300]);ctx.restore()
 ctx.save();ctx.translate(wide/2,h*.62);shape(ctx,[[0,-22],[16,16],[0,10],[-16,16]],'#d1ff64','#091726',3);ctx.restore()
 if(w>h){
   const name=street(c),x=wide+(w-wide)/2
   label(ctx,c.x>300?'YEOVILLE':'HILLBROW',x,110,38);label(ctx,name,x,200,Math.min(44,560/Math.max(8,name.length)),'#ffac6c');label(ctx,Math.round(c.dist)+' m',x,290,38)
 }
}
// Slide the shadow map along with the car in whole texels so edges stay put.
const shadowAt=new T.Vector3(1e9,0,0),lightRight=new T.Vector3(0,1,0).cross(sunlight).normalize(),lightUp=sunlight.clone().cross(lightRight)
function moveShadows(c){
 const ahead=32,x=c.x+Math.sin(c.yaw)*ahead,z=-c.s-Math.cos(c.yaw)*ahead
 if(upgradeKotze){
   const range=Math.hypot(c.x-reserved[0].x,c.s-reserved[0].s)
   const light=1-T.MathUtils.smoothstep(range,55,155)
   if(light!==sun.userData.kotze){
     sun.userData.kotze=light
     sunlight.set(-110,149,-63).lerp(new T.Vector3(-177,103,-20),light).normalize()
     sun.color.setRGB(1,1-.205*light,1-.44*light)
     sun.intensity=2.9+1.45*light
     scene.children.find(o=>o.isHemisphereLight).intensity=1.75-.72*light
     scene.fog.density=.00092+.00195*light
     skyDome.material.uniforms.kotzeLight.value=light
     lightRight.set(0,1,0).cross(sunlight).normalize()
     lightUp.crossVectors(sunlight,lightRight)
     shadowsStale=true
   }
 }
 if(shadowsStale){sun.target.position.set(x,c.h,z);sun.position.copy(sun.target.position).addScaledVector(sunlight,330)}
 if(!quality.now.shadows)return
 // Moving casters need a fresh map every frame.
 if(quality.now.moving)sun.shadow.needsUpdate=true
 if(!shadowsStale&&Math.hypot(x-shadowAt.x,z-shadowAt.z)<42)return
 const p=new T.Vector3(x,c.h,z),texel=250/sun.shadow.mapSize.x*8,u=p.dot(lightRight),v=p.dot(lightUp)
 p.addScaledVector(lightRight,Math.round(u/texel)*texel-u).addScaledVector(lightUp,Math.round(v/texel)*texel-v)
 shadowAt.set(x,c.h,z);sun.target.position.copy(p);sun.position.copy(p).addScaledVector(sunlight,330)
 traffic.drawParked(c.x,c.s,true);sun.shadow.needsUpdate=true;shadowsStale=false
}
// The car casts a real shadow only when shadows follow movement.
quality.listen(q=>{body.traverse(o=>{if(o.isMesh)o.castShadow=q.moving>0&&!o.material.transparent});hubs.forEach(h=>h.traverse(o=>{if(o.isMesh)o.castShadow=q.moving>0}));refreshShadows();parkedStale=true})
function update(c,alpha=1){
 showLamps(c.tick*dt);showTiles(c.x,c.s);moveShadows(c)
 if(parkedStale){traffic.drawParked(c.x,c.s,true);parkedStale=false}
 traffic.draw(c.x,c.s,alpha);crowd.draw(c)
 for(const b of traffic.strays)traffic.show(b)
 bendPanels()
}
return {starts,restore:restoreAt,strikeCar,update,contact,camera,street,map,plan,labels,phase:streets.phase,height,navigate,limits:{x:[mx0,mx1],s:[ms0,ms1]},parked:traffic.parked,traffic,props,robots:robotLamps,player}
})()
