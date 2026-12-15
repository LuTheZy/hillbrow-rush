process.chdir(__dirname+'/..')
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
require('fs').mkdirSync('graft',{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720},offline:true}),errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,300))}})
 await page.goto(require('node:url').pathToFileURL(process.cwd()+'/index.html').href,{timeout:120000})
 await page.waitForFunction(()=>typeof mission!=='undefined'&&c?.tick>10&&texturesReady,null,{timeout:120000})
 await page.evaluate(()=>{
   window.requestAnimationFrame=()=>{}
   window.run=n=>{for(let i=0;i<n;i++)tick()}
   window.look=()=>{draw(1,.016);draw(1,.016)}
   window.skip=()=>mission.key({code:'Escape'})
 })
 const meet=await page.evaluate(()=>{
   reset(0);run(5);look()
   const guided=$('trip').textContent.includes('Auntie Dolly'),route=district.navigate([c.x,c.s],mission.door,c.yaw).length
   const arrive=v=>{reset(0);run(2);const [x,s]=mission.door;Object.assign(c,{x,s,yaw:-1.69,v,h:land.height(x,s)});run(3);return mission.mode}
   const passing=arrive(14),stopped=arrive(0)
   return {guided,route:Math.round(route),passing,stopped}
 })
 console.log(meet)
 assert.ok(meet.guided&&meet.route>200&&meet.passing==='free'&&meet.stopped==='film')
 const scene=await page.evaluate(()=>{
   // Every beat plays to its end unaided, with the camera in the open.
   const lines=[];let ticks=0,buried=0,last=-1
   while(mission.mode==='film'&&ticks<120*200){
     if(mission.film.i!==last){last=mission.film.i;lines.push($('line').textContent);look();const p=cam.position;if(indoors(p.x,-p.z)&&p.y<land.base(p.x,-p.z)+8||p.y<land.base(p.x,-p.z)+.3)buried++}
     tick();ticks++
   }
   return {beats:lines.length,spoken:lines.filter(Boolean).length,seconds:Math.round(ticks/120),buried,then:mission.mode}
 })
 console.log(scene)
 assert.ok(scene.beats===20&&scene.spoken===17&&scene.seconds>45&&scene.seconds<100&&!scene.buried&&scene.then==='grid')
 const held=await page.evaluate(()=>{
   keys.add('ArrowUp');const [x,s]=[c.x,c.s];run(360);const still=Math.hypot(c.x-x,c.s-s)<.5&&mission.mode==='grid'
   run(200);keys.clear();const away=mission.mode==='race'&&c.v>2&&mission.rival.v>2;look();return {still,away}
 })
 assert.ok(held.still&&held.away,JSON.stringify(held))
 await page.screenshot({path:'graft/race.png'})
 const loss=await page.evaluate(()=>{
   mission.grid();let n=0,stuck=0,wall=0
   const b=mission.rival.body
   while(mission.mode!=='film'&&n<120*420){
     tick();n++
     if(mission.mode==='race'&&mission.rival.v<.5)stuck++
     if(n%12===0)for(const w of barriers.near(b.x,b.s))if(b.y+1>w.low&&b.y+.3<w.high&&overlap(b,w)?.depth>.3)wall++
   }
   const first=mission.film?.beats[1][0]
   look();skip()
   return {seconds:Math.round(n/120),stuck:stuck/120,wall,first,then:mission.mode,at:district.street(c)}
 })
 console.log(loss)
 assert.ok(loss.first==='LUCKY'&&loss.stuck<25&&loss.wall<4&&loss.then==='free'&&loss.at==='ROCKEY STREET')
 const win=await page.evaluate(()=>{
   // A tidy driver on empty streets can win.
   mission.grid();run(3)
   const move=district.traffic.move;district.traffic.move=()=>{};for(const v of [...district.traffic.live])district.traffic.drop(v)
   const pts=mission.course.pts;let at=0,n=0,lead=0,seen=[]
   while(mission.mode!=='film'&&n++<120*400){
     while(at<pts.length-1&&Math.hypot(pts[at].x-c.x,pts[at].s-c.s)<5+c.v*.35)at++
     const p=pts[at],off=mission.mode==='race'&&mission.race.time<6?0:p.low*.5,x=p.x+p.ts*off,s=p.s-p.tx*off
     const error=wrapAngle(Math.atan2(x-c.x,s-c.s)-c.yaw),want=Math.min(p.v,pts[Math.min(pts.length-1,at+6)].v)*1.02
     const input={gas:clamp((want-c.v)*.6,0,1),brake:clamp((c.v-want-.5)*.35,0,1),turn:clamp(error*2.4-c.rate*.35,-1,1),hand:false,reverse:false}
     if(mission.before())continue
     previous={...c};step(c,mission.control(input),params);mission.after(walls(c))
     if(mission.race.place===1)lead++
     const calls=$('line').textContent;if(calls&&seen.at(-1)!==calls)seen.push(calls)
   }
   district.traffic.move=move
   const first=mission.film?.beats[1][0],out={seconds:Math.round(mission.race.time),led:Math.round(lead/120),first,next:mission.race.next,gravy:Math.round(mission.race.gravy),banter:seen.length,mode:mission.mode}
   look();return out
 })
 console.log(win)
 assert.ok(win.first==='DOLLY'&&win.next===7&&win.banter>=3)
 await page.screenshot({path:'graft/ending.png'})
 const rules=await page.evaluate(()=>{
   skip();const free=mission.mode==='free'
   mission.grid();run(500)
   const before=mission.race.gravy;mission.after({speed:10,label:'Car hit'});const spills=mission.race.gravy<before-10
   mission.after({speed:90,label:'Car hit'});const ruined=mission.mode==='over'
   mission.key({code:'KeyR'});const again=mission.mode==='grid'&&mission.race.gravy===100
   run(460)
   // Ramming Lucky shoves him, then he carries on.
   const b=mission.rival.body;Object.assign(c,{x:b.x-Math.sin(b.yaw)*7,s:b.s-Math.cos(b.yaw)*7,yaw:b.yaw,v:b.vx*Math.sin(b.yaw)+b.vs*Math.cos(b.yaw)+9,u:0,h:b.y})
   run(60);const struck=b.damage>0;run(500);const recovers=mission.rival.v>3&&!b.awake
   const replay=mission.key({code:'KeyL'});reset(2);const left=mission.mode==='free'&&!document.body.classList.contains('racing')
   return {free,spills,ruined,again,struck,recovers,replay,left}
 })
 console.log(rules)
 const music=await page.evaluate(async()=>{
   // Every section of every track can be heard without clipping at the radio's volume.
   const levels=[]
   for(const t of radio.tracks)for(const s of [0,3,5]){
     const beat=60/t.bpm/4,ctx=new OfflineAudioContext(1,Math.ceil(32*beat*22050),22050),ch=radio.channel(ctx,ctx.destination);let at=0
     ch.out.gain.value=.34
     for(let i=0;i<32;i++)at+=radio.note(ch,t,s*128+i,at)
     const d=(await ctx.startRendering()).getChannelData(0);let q=0,peak=0;for(const v of d){q+=v*v;peak=Math.max(peak,Math.abs(v))}
     levels.push([Math.sqrt(q/d.length),peak])
   }
   const seen=[];radio.tune(0);for(let i=0;i<=radio.own;i++){seen.push(radio.choice);radio.skip()}
   return {quiet:Math.min(...levels.map(l=>l[0])),peak:Math.max(...levels.map(l=>l[1])),cycle:seen.join(),back:radio.choice===0}
 })
 console.log(music)
 assert.ok(music.quiet>.012&&music.peak<.95&&music.cycle==='0,1,2,3,4'&&music.back)
 assert.ok(Object.values(rules).every(Boolean))
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,1500));process.exit(1)})
