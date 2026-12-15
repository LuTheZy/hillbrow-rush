process.chdir(__dirname+'/..')
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const page_=f=>require('node:url').pathToFileURL((process.argv[2]||process.cwd())+'/'+f).href
require('fs').mkdirSync('graft',{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1280,height:800},offline:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,300))}})
 await page.goto(page_('index.html'),{timeout:120000})
 assert.deepEqual(errors,[])
 await page.waitForFunction(()=>typeof district!=='undefined'&&c.tick>10&&texturesReady,null,{timeout:120000})
 await page.evaluate(()=>{
   window.requestAnimationFrame=()=>{}
   window.drive=(n,input={})=>{for(let i=0;i<n;i++){step(c,{gas:0,brake:0,turn:0,...input},params);walls(c)}}
   window.put=(x,s,yaw,v,level)=>{
     Object.assign(c,{x,s,yaw,v,u:0,rate:0,dh:0,dp:0,dr:0,roll:0,gear:v?2:1,h:ground(x,s,level)});c.pitch=0
     for(const w of c.wheels)w.omega=v/spec.radius
   }
   window.quiet=()=>{window.movers??=district.traffic.move;district.traffic.move=()=>{};for(const v of district.traffic.live)v.body.s+=1e5}
   reset(0);draw(1,.1);draw(1,.1)
 })
 console.log(await page.evaluate(()=>[renderer.info.render,document.querySelector('nav').offsetHeight]))
 await page.screenshot({path:'docs/images/hillbrow.png'})
 for(const [name,i,look,mode] of [['ponte',1,null,0],['yeoville',2,null,0],['side',3,'KeyE',0],['driver',0,null,2]]){
   await page.evaluate(([i,look,mode])=>{reset(i);drive(120);if(look)keys.add(look);cameraMode=mode;draw(1,.1);draw(1,.1);keys.clear();cameraMode=0},[i,look,mode])
   await page.screenshot({path:'graft/'+name+'.png'})
 }
 const world=await page.evaluate(()=>{
   const named=n=>streets.edges.some(e=>e.street===n),crosses=district.robots.length/3
   const tall=[1,2].map(i=>landmarks[i]&&Math.round(landmarks[i].x))
   const cut=streets.ways.filter(w=>w.edge.rank).reduce((bad,w)=>{
     let y=null
     for(let d=w.start;d<=w.end;d+=1){
       const p=streets.at(w,d,w.lanes[0]),k=w.edge.bridge&&y===null&&land.deckAt(p.x,p.s),n=land.height(p.x,p.s,y===null?k?k.z:land.base(p.x,p.s):y+.4)
       if(y!==null&&Math.abs(n-y)>.5)bad.push([w.edge.street,Math.round(p.x),Math.round(p.s)])
       y=n
     }
     return bad
   },[])
   return {streets:['Pretoria Street','Kotze Street','Claim Street','Rockey Street','Raleigh Street','Joe Slovo Drive'].every(named),crosses,tall,cut,buildings:cityMap.buildings.length,starts:district.starts.length}
 })
 console.log(world)
 assert.ok(world.streets&&world.crosses>100&&world.tall.every(Number.isFinite)&&world.buildings>3000&&world.starts===5)
 assert.deepEqual(world.cut,[])
 const safe=await page.evaluate(()=>{
   // Crossing approaches must never both have right of way.
   for(const [node] of streets.signal)for(const a of streets.into[node])for(const b of streets.into[node]){
     if(Math.abs(Math.cos(a.leave-b.leave))>.2)continue
     for(let t=0;t<24;t+=.5)if(streets.lamp(node,a.leave,t)&&streets.lamp(node,b.leave,t))return [node,t]
   }
   return true
 })
 assert.equal(safe,true)
 // Follow real routes between the starts, over the viaduct and through the side streets.
 const routes=await page.evaluate(()=>{
   const out=[]
   for(const [i,to] of [[0,[971,579]],[2,[-600,-250]],[1,[213,-700]],[4,[190,700]],[3,[597,576]]]){
     reset(i);drive(2);quiet()
     const {path,length}=district.navigate([c.x,c.s],to,c.yaw),pts=[]
     for(let k=1;k<path.length;k++){const [a,b]=[path[k-1],path[k]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let d=0;d<l;d+=2)pts.push([a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l])}
     pts.push(path.at(-1))
     let at=0,hits=0,wild=0,n=0,air=0
     for(;n<60000&&at<pts.length-4;n++){
       while(at<pts.length-1&&Math.hypot(pts[at][0]-c.x,pts[at][1]-c.s)<5.5)at++
       const [x,s]=pts[at],bend=Math.atan2(x-c.x,s-c.s),error=Math.atan2(Math.sin(bend-c.yaw),Math.cos(bend-c.yaw))
       const far=pts[Math.min(pts.length-1,at+9)],later=Math.atan2(far[0]-c.x,far[1]-c.s),sharp=Math.abs(Math.atan2(Math.sin(later-c.yaw),Math.cos(later-c.yaw)))
       const want=sharp>.35?5:14
       step(c,{gas:clamp((want-c.v)*.5,0,1),brake:clamp((c.v-want-1)*.3,0,1),turn:clamp(error*2.2-c.rate*.4,-1,1)},params)
       if(walls(c)?.speed>1)hits++
       wild=Math.max(wild,Math.abs(c.pitch),Math.abs(c.roll));air=Math.max(air,Math.abs(c.dh))
     }
     out.push({from:stations[i][0],length:Math.round(length),left:pts.length-at,hits,wild:+wild.toFixed(2),lift:+air.toFixed(1),seconds:Math.round(n/120),at:[Math.round(c.x),Math.round(c.s)]})
     district.traffic.move=movers
   }
   return out
 })
 console.log(routes)
 assert.ok(routes.every(r=>r.left<=4&&r.hits<4&&r.wild<.45))
 const level=await page.evaluate(()=>{
   // Both levels are usable where the viaduct crosses a street.
   const deck=land.decks[0],[x,s,z]=deck.line[Math.floor(deck.line.length*.72)]
   return {over:Math.abs(land.height(x,s,z)-z)<.1,under:z-land.height(x,s,z-5)>4}
 })
 assert.ok(level.over&&level.under,JSON.stringify(level))
 const crashes=await page.evaluate(()=>{
   const still=b=>district.traffic.parkedIndex.near(b.x,b.s)
   const open=(x,s,yaw,n)=>{for(let d=3;d<n;d++){const X=x-Math.sin(yaw)*d,S=s-Math.cos(yaw)*d;if(barriers.near(X,S).some(w=>Math.hypot(w.x-X,w.s-S)<Math.hypot(...w.half)+1.6)||still({x:X,s:S}).some(b=>Math.hypot(b.x-X,b.s-S)<3.4)||propIndex.near(X,S).some(p=>Math.hypot(p.x-X,p.s-S)<1.8))return false}return true}
   const prepare=()=>{reset(0);drive(1);quiet()}
   prepare()
   const aim=(x,s,n)=>{for(let k=0;k<16;k++)if(open(x,s,k*Math.PI/8,n))return k*Math.PI/8;return null}
   const robots=district.props.filter(p=>p.name==='robot'&&!land.deckAt(p.x,p.s)).map(p=>[p,aim(p.x,p.s,12)]).filter(q=>q[1]!==null),[robot,way]=robots[0]
   const at=(d,v,yaw=way,o=robot)=>put(o.x-Math.sin(yaw)*d,o.s-Math.cos(yaw)*d,yaw,v)
   at(8,14);drive(100);district.update(c)
   const felled=robot.broken&&c.v>7&&c.v<13.5&&district.robots.filter(l=>l.made===robot).every(l=>!l.lit||l.made.broken)
   prepare();at(5,4);drive(240)
   const holds=!robot.broken&&Math.abs(c.v)<2
   const stall=district.props.filter(p=>p.name==='stall').map(p=>[p,aim(p.x,p.s,11)]).find(q=>q[1]!==null)
   let wrecked=true
   if(stall){prepare();at(7,12,stall[1],stall[0]);drive(90);wrecked=stall[0].broken}
   prepare()
   const parked=district.parked.map(b=>{for(const back of [0,Math.PI]){const yaw=b.yaw+back;let ok=true;for(let d=b.half[1]+3;d<13;d++){const X=b.x-Math.sin(yaw)*d,S=b.s-Math.cos(yaw)*d;if(still({x:X,s:S}).some(o=>o!==b&&Math.hypot(o.x-X,o.s-S)<3.6)||propIndex.near(X,S).some(p=>Math.hypot(p.x-X,p.s-S)<1.6)||land.beyondKerb(X,S)>-.2)ok=false}if(ok)return [b,yaw]}}).find(Boolean)
   const [car,yaw]=parked,[x,s]=car.home
   at(10,14,yaw,car);drive(60);drive(600,{brake:1});bendPanels(1e4)
   const shoved=Math.hypot(car.x-x,car.s-s)>2&&!car.awake&&car.damage>.05&&c.damage>.03&&!!car.o
   district.traffic.move=movers
   reset(1);drive(600)
   const v=district.traffic.live.filter(v=>v.on.way&&v.v>6).sort((a,b)=>b.v-a.v)[0],b=v.body,speed=v.v
   put(b.x+Math.sin(b.yaw)*9,b.s+Math.cos(b.yaw)*9,b.yaw+Math.PI,8,b.y+.5);drive(200)
   const traffic=speed>6&&!v.driving&&b.damage>.1&&c.damage>.05
   reset(0);drive(1)
   const repaired=!robot.broken&&car.x===x&&car.s===s&&!car.o&&!district.traffic.strays.size&&district.traffic.live.every(v=>v.driving)&&c.damage===0
   return {felled,holds,wrecked,shoved,traffic,repaired}
 })
 console.log(crashes)
 assert.ok(Object.values(crashes).every(Boolean))
 const solid=await page.evaluate(()=>{
   // Shopfronts hold at speed, whatever stands in front of them.
   reset(0);drive(1);quiet()
   let inside=0
   for(const p of shopfronts.filter((_,i)=>i%41===0).slice(0,30)){
     put(p.x+Math.sin(p.yaw)*-1,p.s+Math.cos(p.yaw)*-1,p.yaw+Math.PI,20)
     if(indoors(c.x,c.s))continue
     drive(90,{gas:1});if(indoors(c.x,c.s))inside++
   }
   district.traffic.move=movers
   return inside
 })
 assert.equal(solid,0)
 const flow=await page.evaluate(()=>{
   // Traffic keeps moving, keeps its lane and does not drive through itself.
   reset(3);put(-588,-330,0,0)
   const last=new Map();let jumps=0,touch=0,moving=0,n=0,hop=0
   for(let i=0;i<120*60;i++){
     drive(1)
     for(const v of district.traffic.live){const b=v.body,q=last.get(v);if(q&&Math.hypot(b.x-q[0],b.s-q[1])>v.v*dt*1.6+.12)jumps++;if(q&&Math.abs(b.y-q[2])>.5)hop++;last.set(v,[b.x,b.s,b.y])}
     if(i%120)continue
     const live=district.traffic.live
     live.forEach((v,k)=>{n++;if(v.v>.5)moving++;for(let j=k+1;j<live.length;j++)if(Math.abs(v.body.y-live[j].body.y)<2&&overlap(v.body,live[j].body))touch++})
   }
   return {cars:district.traffic.live.length,jumps,hop,touch:touch/60,moving:moving/n}
 })
 console.log(flow)
 assert.ok(flow.cars>50&&!flow.jumps&&!flow.hop&&flow.touch<.6&&flow.moving>.6)
 assert.ok(await page.evaluate(()=>{
   // Nobody stands in the road, and walkers step clear of the car.
   reset(0);drive(5)
   for(let i=0;i<40;i++)draw(1,.016)
   const seen=crowd.walkers.filter(w=>w.seen),near=seen.filter(w=>Math.hypot(w.x-c.x,w.s-c.s)<130)
   return seen.length>120&&near.filter(w=>!w.turn&&land.beyondKerb(w.x,w.s)<-.2).length<seen.length*.04
 }),'crowd')
 assert.ok(await page.evaluate(()=>{
   // A recorded crash among moving traffic must replay to the same state.
   const all=()=>JSON.stringify([c,district.traffic.live.map(v=>[v.body.x,v.body.s,v.v,v.driving])])
   reset(1);keys.add('ArrowUp');keys.add('ArrowRight')
   for(let i=0;i<1500;i++)tick()
   const state=all(),hurt=c.damage>0
   reset(1,record)
   for(let i=0;i<1500;i++)tick()
   return hurt&&state===all()
 }),'replay')
 assert.ok(await page.evaluate(()=>{
   // Parked on a slope with no input, the car stays put.
   for(let i=0;i<stations.length;i++){reset(i);quiet();const [x,s]=[c.x,c.s];drive(600);district.traffic.move=movers;if(Math.hypot(c.x-x,c.s-s)>.6)return false}
   return true
 }),'hold')
 const route=await page.evaluate(()=>{
   const a=district.navigate([-640,-250],[972,579],0),legal=a.path.every(([x,s])=>streets.nearest(x,s)?.away<2)
   return {length:Math.round(a.length),legal,street:district.street({...c,x:972,s:579,h:-13})}
 })
 console.log(route)
 assert.ok(route.length>1700&&route.length<4000&&route.legal&&route.street==='ROCKEY STREET')
 await page.evaluate(()=>{reset(0);paused=false;draw(1,.1)})
 await page.click('#map')
 assert.ok(await page.evaluate(()=>mapView.open&&paused))
 const atlas=await page.locator('#atlas').boundingBox()
 await page.evaluate(()=>draw(1,0))
 await page.mouse.click(atlas.x+atlas.width*.7,atlas.y+atlas.height*.3)
 assert.ok(await page.evaluate(()=>{draw(1,0);return mapView.waypoint&&streets.nearest(...mapView.waypoint).away<1}))
 await page.screenshot({path:'graft/map.png'})
 const before=await page.evaluate(()=>mapView.scale)
 await page.mouse.wheel(0,-400)
 await page.waitForFunction(n=>mapView.scale>n,before)
 await page.keyboard.press('n')
 assert.ok(await page.evaluate(()=>{draw(1,.1);return !mapView.open&&!paused&&$('trip').textContent.includes('waypoint')}))
 await page.evaluate(()=>{cameraMode=0;c.v=33;c.rpm=5200;c.gas=.8;c.gear=4;draw(1,.1)})
 await page.screenshot({path:'graft/hud.png'})
 await page.keyboard.press('h')
 await page.screenshot({path:'graft/help.png'})
 await page.keyboard.press('Escape')
 assert.ok(await page.evaluate(()=>{
   setWaypoint(null);reset(0)
   for(const tick of [0,1080,1320,1440,2520,2760]){
     c.tick=tick;district.update(c)
     if(district.robots.some(l=>l.lit!==(streets.lamp(l.node,l.heading,tick/120)===l.i)))return false
   }
   return $('credit').textContent.includes('OpenStreetMap')&&!$('credit').hidden
 }),'lamps')
 await page.evaluate(()=>switchArea.click())
 await page.waitForURL('**/index.html?lab')
 await page.waitForFunction(()=>!inDistrict&&c.tick>2)
 await page.evaluate(()=>switchArea.click())
 await page.waitForURL('**/index.html?city')
 await page.waitForFunction(()=>inDistrict&&c.tick>2,null,{timeout:120000})
 await page.goto(page_('assets/reference/hillbrow.html'))
 await page.screenshot({path:'graft/references.png'})
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,1500));process.exit(1)})
