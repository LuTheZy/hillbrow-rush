// "Last Taxi to Rockey": a marker in Hillbrow, a cutscene, a race to Yeoville and an ending.
// A stage is a frame on a street: a metres forward, b metres right of the centre line, h metres above the road.
const mission=inDistrict?(()=>{
const name='Last Taxi to Rockey'
function stage(spot){
 const p=streets.at(spot.way,spot.d),t=[p.tx,p.ts],side=spot.way.edge.width/2
 const at=(a,b)=>[p.x+t[0]*a+t[1]*b,p.s+t[1]*a-t[0]*b]
 return {at,side,yaw:Math.atan2(...t),y:land.base(p.x,p.s),lane:spot.way.lanes,
   point:([a,b,h])=>{const [x,s]=at(a,b);return new T.Vector3(x,land.base(x,s)+h,-s)}}
}
const [kotze,rockey]=reserved.map(stage)
const place=(g,a,b)=>{const [x,s]=g.at(a,b);return [name,x,s,'',g.yaw,land.height(x,s)]}
const bay=g=>-(g.side-1.3),walk=g=>-(g.side+1.5)

// ---- cast ----
const person=n=>districtData.people.people.findIndex(p=>p.name===n)
const actor=(kind,wear,size)=>({kind:person(kind),wear,size,x:0,s:0,yaw:0,clip:'idle',time:Math.random()*9,ax:0,as:0,side:0,still:true})
const dolly=actor('Female_Adult_11',[1.15,.8,.75,0],.97),lucky=actor('Sports_Male_03',[1,1,1,1],1.02)
const voices={DOLLY:'#ffd21f',LUCKY:'#ff8a7a',YOU:'#8fd0ff'}
const stand=(who,g,a,b,face)=>{[who.x,who.s]=g.at(a,b);who.yaw=g.yaw+face;who.y=undefined;who.ax=who.as=0}
const pot=new T.Group()
{
 const steel=new T.MeshStandardMaterial({color:0xb9bec4,metalness:.75,roughness:.32}),dark=new T.MeshLambertMaterial({color:0x2b2b2d}),crate=new T.MeshLambertMaterial({color:0xb3261e})
 const part=(geo,m,y,x=0)=>{const o=mesh(geo,m,pot);o.position.set(x,y,0);return o}
 part(new T.BoxGeometry(.5,.3,.4),crate,.15);part(new T.CylinderGeometry(.24,.22,.34,28),steel,.47)
 part(new T.CylinderGeometry(.05,.255,.07,28),steel,.675);part(new T.SphereGeometry(.035,10,8),dark,.73)
 for(const x of [-.27,.27])part(new T.BoxGeometry(.07,.03,.13),dark,.56,x)
 scene.add(pot)
}
const setPot=(g,a,b)=>{pot.position.copy(g.point([a,b,kerbHeight]));pot.rotation.y=-g.yaw}

// ---- rival ----
const hatch=models.findIndex(m=>m.name==='red-hot-hatchback')
const rival={body:carBody(hatch,0,0,0,0,0),on:false,d:0,v:0,lat:0,want:0,shift:[0,0],turn:0,out:0,stuck:0,done:false}
rival.body.driver=rival
function parkRival(g,a,b,yaw=0){
 const q=rival.body,[x,s]=g.at(a,b)
 if(q.o)mend(q.o)
 Object.assign(q,{x,s,yaw:g.yaw+yaw,vx:0,vs:0,rate:0,awake:false,moved:false,damage:0,still:0,y:land.height(x,s)})
 Object.assign(rival,{on:false,v:0,out:0,stuck:0,done:false});traffic.promote(q);settle(q);traffic.show(q)
 if(upgradeKotze&&!q.o.userData.trim){
   q.o.userData.trim=true
   const part=(x,y,z,w,h,d,material,angle=0)=>{
     const m=mesh(new T.BoxGeometry(w,h,d),material,q.o)
     m.position.set(x,y,z);m.rotation.y=angle
   }
   const black=new T.MeshStandardMaterial({color:0x13171b,roughness:.32})
   const red=new T.MeshStandardMaterial({color:0x92090d,emissive:0xbc1509})
   part(0,1.374,1.635,1.32,.052,.21,black)
   part(0,1.355,1.744,.63,.022,.012,red)
   part(0,.33,1.99,1.22,.14,.077,black)
   part(0,.57,2.006,.48,.12,.029,new T.MeshLambertMaterial({color:0xe6dec1}))
   for(const r of [-1,1]){
     part(.566*r,.845,1.857,.48,.145,.096,black,r*.235)
     part(.58*r,.86,1.91,.428,.053,.021,red,r*.235)
   }
 }
}
// The race line: centre points three metres apart with the usable width, a speed limit and the distance run.
const course=(()=>{
 const via=streets.spot('Joe Slovo Drive',195,-420,Math.PI),from=kotze.at(0,0),end=rockey.at(0,0)
 const a=streets.navigate(from,[via.x,via.s],kotze.yaw).path,b=streets.navigate([via.x,via.s],end,Math.PI).path
 const raw=[...a,...b].filter((p,i,q)=>!i||Math.hypot(p[0]-q[i-1][0],p[1]-q[i-1][1])>.4)
 const dense=[]
 for(let i=1;i<raw.length;i++){const [p,q]=[raw[i-1],raw[i]],l=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.ceil(l/3);for(let k=0;k<n;k++)dense.push([p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n])}
 dense.push(raw.at(-1))
 const pts=dense.map((p,i)=>{
   // Round the corners of the map lines.
   let x=0,s=0,w=0
   for(let k=-3;k<=3;k++){const q=dense[clamp(i+k,0,dense.length-1)],m=4-Math.abs(k);x+=q[0]*m;s+=q[1]*m;w+=m}
   return {x:x/w,s:s/w}
 })
 pts.forEach((p,i)=>{
   const q=pts[Math.min(i+1,pts.length-1)],r=pts[Math.max(i-1,0)],l=Math.hypot(q.x-r.x,q.s-r.s)||1
   p.tx=(q.x-r.x)/l;p.ts=(q.s-r.s)/l;p.d=i?pts[i-1].d+Math.hypot(p.x-r.x,p.s-r.s):0
   const hit=streets.nearest(...dense[i],e=>e.rank>0&&(()=>{const n=streets.at(e,e.length/2);return Math.abs(n.tx*p.tx+n.ts*p.ts)>.75})())||streets.nearest(...dense[i],e=>e.rank>0),e=hit.e
   const free=e.width/2-(e.parking?2.4:.4)-.95
   p.low=-Math.max(.2,free);p.high=e.one?Math.max(.2,free):-.9;p.low=Math.min(p.low,p.high);p.fast=e.fast
 })
 for(let i=0;i<pts.length;i++){
   const p=pts[Math.max(0,i-3)],q=pts[Math.min(pts.length-1,i+3)],bend=Math.abs(wrapAngle(Math.atan2(q.tx,q.ts)-Math.atan2(p.tx,p.ts)))
   pts[i].v=Math.min(pts[i].fast?31:21,Math.sqrt(6.2*(q.d-p.d)/Math.max(.01,bend)))
 }
 for(let i=pts.length-2;i>=0;i--)pts[i].v=Math.min(pts[i].v,Math.sqrt(pts[i+1].v**2+2*5.5*(pts[i+1].d-pts[i].d)))
 return {pts,length:pts.at(-1).d}
})()
const index=d=>{let a=0,b=course.pts.length-1;while(b-a>1){const m=a+b>>1;course.pts[m].d<=d?a=m:b=m}return a}
function along_(d){
 const i=index(d),p=course.pts[i],q=course.pts[Math.min(i+1,course.pts.length-1)],t=clamp((d-p.d)/(q.d-p.d||1),0,1),m=k=>p[k]+(q[k]-p[k])*t
 return {x:m('x'),s:m('s'),tx:m('tx'),ts:m('ts'),low:m('low'),high:m('high'),v:m('v')}
}
// Progress of a point along the course, searched near its last known distance.
function project(x,s,near,reach=70){
 let best=null
 for(let i=index(Math.max(0,near-reach));i<course.pts.length&&course.pts[i].d<near+reach;i++){const p=course.pts[i],far=Math.hypot(p.x-x,p.s-s);if(!best||far<best.far)best={far,d:p.d+(x-p.x)*p.tx+(s-p.s)*p.ts,off:(x-p.x)*p.ts-(s-p.s)*p.tx}}
 return best
}
function driveRival(c,tick){
 const r=rival,b=r.body
 if(b.awake){
   // Knocked off line: slide for a moment, then drive back on.
   r.out+=dt
   if(r.out<.55)return
   const hit=project(b.x,b.s,r.d),p=along_(hit.d)
   r.d=clamp(hit.d,0,course.length);r.lat=clamp(hit.off,p.low,p.high);r.v=Math.max(2,b.vx*p.tx+b.vs*p.ts)
   const q=along_(r.d);r.shift=[b.x-q.x-q.ts*r.lat,b.s-q.s+q.tx*r.lat];Object.assign(b,{awake:false,moved:false,rate:0})
 }
 r.out=0
 const here=along_(r.d)
 if(tick%6===0){
   // Look for the clearest line through the traffic.
   const seen=[],look=18+r.v*1.9
   const note=o=>{
     if(o===b||Math.abs(o.x-b.x)>look||Math.abs(o.s-b.s)>look||Math.abs((o.y??c.h)-b.y)>3)return
     const q=project(o.x,o.s,r.d+look/2,look/2+9)
     if(!q||q.far>12)return
     const p=along_(clamp(q.d,0,course.length)),[right,ahead]=axesOf(o.yaw),across=Math.abs(right[0]*p.ts-right[1]*p.tx)*o.half[0]+Math.abs(ahead[0]*p.ts-ahead[1]*p.tx)*o.half[1]
     if(q.d>r.d-1)seen.push({gap:q.d-r.d-o.half[1]-2.1,off:q.off,wide:across+1.3,v:(o.vx||0)*p.tx+(o.vs||0)*p.ts})
   }
   for(const v of traffic.live)note(v.body)
   for(const o of traffic.strays)note(o)
   note(district.player)
   let best=null
   for(let k=0;k<=4;k++){
     const off=here.low+(here.high-here.low)*k/4
     let room=look,pace=99
     for(const o of seen)if(Math.abs(o.off-off)<o.wide&&o.gap<room){room=o.gap;pace=o.v}
     const score=Math.min(room+Math.max(0,pace)*1.5,look+20)-Math.abs(off-r.lat)*1.6-k*.25
     if(!best||score>best.score)best={score,off,room,pace}
   }
   r.want=best.off;r.room=best.room;r.pace=best.pace
 }
 // Stay within reach of the player so that the race stays close.
 const lead=r.d-race.d,spirit=clamp(1-lead/420,.74,1.16)
 let target=here.v*spirit
 if(r.stuck<3&&r.room<9+r.v*1.6)target=Math.min(target,Math.max(0,r.pace)+Math.max(0,r.room-3)*.7)
 r.stuck=r.v<1.2?r.stuck+dt:r.stuck>3&&r.stuck<5?r.stuck+dt:0
 r.v=approach(r.v,target,dt*(target<r.v?7.5:4.4))
 r.lat=approach(clamp(r.lat,here.low-1,here.high+1),r.want,dt*Math.min(2.6,r.v*.22))
 r.d=Math.min(course.length+14,r.d+r.v*dt)
 const p=along_(r.d),fade=Math.exp(-r.v*dt/14);r.shift[0]*=fade;r.shift[1]*=fade
 const x=p.x+p.ts*r.lat+r.shift[0],s=p.s-p.tx*r.lat+r.shift[1],vx=(x-b.x)/dt,vs=(s-b.s)/dt
 if(r.v>.5)b.yaw+=wrapAngle(Math.atan2(vx,vs)-b.yaw)*(1-Math.exp(-r.v*dt/2.2))
 Object.assign(b,{x,s,vx:p.tx*r.v,vs:p.ts*r.v})
 if(tick%2===0)settle(b)
 for(const v of traffic.live)if(Math.abs(v.body.x-x)<6&&Math.abs(v.body.s-s)<6&&district.strikeCar(b,v.body)){r.v*=.75;Object.assign(b,{x,s,awake:false})}
}

// ---- sound: a small log-drum groove, a hooter and a rim shot ----
const sound_=(()=>{
 let out=null,band=null,next=0,step_=0,noise=null
 const ready=()=>{
   if(!audio)return false
   if(!out){
     out=audio.createGain();out.gain.value=0;out.connect(audio.destination)
     band=audio.createGain();band.connect(out)
     noise=audio.createBuffer(1,audio.sampleRate*.3,audio.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
   }
   return true
 }
 function tone(at,from,to,length,level,type='sine',to_=out){
   const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(from,at);o.frequency.exponentialRampToValueAtTime(to,at+length*.6)
   g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+.006);g.gain.exponentialRampToValueAtTime(.001,at+length);o.connect(g).connect(to_);o.start(at);o.stop(at+length+.02)
 }
 function hiss(at,length,level,high,to_=out){
   const n=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();n.buffer=noise;f.type='highpass';f.frequency.value=high
   g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.001,at+length);n.connect(f).connect(g).connect(to_);n.start(at);n.stop(at+length)
 }
 const bass=[55,0,0,55,0,0,65.4,0,0,49,0,49,0,0,73.4,0],chords=[[220,261.6,329.6],[174.6,220,261.6],[196,246.9,293.7],[164.8,196,246.9]],beat=60/112/4
 return {
   update(level){
     if(!ready())return
     out.gain.setTargetAtTime(muted||paused?0:level,audio.currentTime,.25)
     // The groove gives way to the player's own music. Effects stay.
     band.gain.setTargetAtTime(radio.ownMusic?0:1,audio.currentTime,.1)
     if(next<audio.currentTime)next=audio.currentTime+.05
     while(level>0&&next<audio.currentTime+.15){
       const k=step_%16,bar=(step_>>4)%4
       if(k%4===0)tone(next,120,44,.2,.5,'sine',band);hiss(next,k%4===2?.07:.03,k%4===2?.16:.07,7000,band)
       if(k===4||k===12||k===15)hiss(next,.09,.16,2200,band)
       if(bass[k])tone(next,bass[k]*2.1,bass[k],.34,.6,'triangle',band)
       if(k===0||k===6||k===11)for(const f of chords[bar])tone(next,f,f,.42,.055,'triangle',band)
       step_++;next+=beat
     }
   },
   hoot(){if(!ready()||muted)return;const g=audio.createGain();g.gain.value=.07;g.connect(audio.destination);for(const [a,l] of [[0,.12],[.2,.55]])for(const f of [392,494])tone(audio.currentTime+a,f,f*.995,l,.8,'sawtooth',g)},
   rim(){if(!ready()||muted)return;const t=audio.currentTime+.05;tone(t,190,130,.16,.7);tone(t+.17,150,95,.2,.7);hiss(t+.38,.3,.5,5000)},
   blip(high){if(!ready()||muted)return;const g=audio.createGain();g.gain.value=.16;g.connect(audio.destination);tone(audio.currentTime,high?880:440,high?880:440,high?.6:.18,.8,'square',g)}
 }
})()

// ---- script ----
// A beat is [speaker, line, shot, extras]. Beats without a shot stay on the one before.
// Shots on a stage are {from, to, look, pan, fov} in stage metres. World shots use [x, height, s].
const k=kotze.side,y=rockey.side
const dollyShot={from:[2.6,-k+2.2,1.95],to:[2.4,-k+1.9,1.9],look:[1,-k-1.5,1.4],fov:27}
const dollyClose={from:[2.1,-k+.75,1.68],to:[1.95,-k+.45,1.66],look:[1.12,-k-1.5,1.47],fov:25}
const windowShot={from:[3.2,-k-2.1,1.75],to:[2.9,-k-2,1.7],look:[.1,-k+1.3,1.05],fov:44}
const luckyShot={from:[4.1,-k+2,1.75],to:[4.3,-k+1.8,1.72],look:[5.9,-k-1.35,1.42],fov:28}
const twoShot={from:[8.6,-k-.1,1.7],to:[8.1,-k+.3,1.75],look:[1.5,-k-1.2,1.2],fov:42}
const opening=[
 [null,'',{world:true,from:[330,48,-190],to:[290,62,-330],look:[116,42,-436],pan:[116,70,-436],fov:52},{time:6.5,title:name}],
 [null,'',{from:[-34,-k+3.5,7.5],to:[-13,-k+2.8,3.1],look:[0,-k,1.4],pan:[1,-k-.6,1.3],fov:48},{time:5,caption:'Kotze Street, Hillbrow. Friday afternoon.'}],
 ['DOLLY','You! Blue car! You are late.',dollyShot],
 ['YOU','We have never met.',windowShot],
 ['DOLLY','And already you are disappointing me.',dollyShot,{rim:true}],
 ['DOLLY','The last taxi to Rockey Street left without me. I was only arguing about twenty cents.'],
 ['YOU','For how long?',windowShot],
 ['DOLLY','Since Tuesday.',dollyClose,{rim:true}],
 [null,'',{from:[-6.5,-k+3.2,2.5],to:[-7.2,-k+3.4,2.6],look:[-22,-k+3.5,.8],fov:50},{time:1.7,hoot:true}],
 ['DOLLY','Hoot again and I phone your mother! I HAVE her number!',twoShot],
 ['DOLLY','Now. This pot is my famous mogodu. It must reach my sister\'s wedding in Yeoville. Today. Hot.',{from:[2.2,-k-.2,1.05],to:[1.9,-k-.35,.95],look:[.15,-k-1.75,.5],fov:40}],
 ['YOU','So it is a delivery.',windowShot],
 ['DOLLY','It is a rescue. The other dish is my cousin\'s potato salad. With raisins.',dollyClose,{rim:true}],
 ['LUCKY','Auntie, relax! I will take it. I am two minutes away.',luckyShot],
 ['DOLLY','Lucky. You are standing right here.',twoShot],
 ['LUCKY','...Two minutes.',luckyShot,{rim:true}],
 ['DOLLY','Last time this one was two minutes away, the baby was born, christened and in Grade Two.',dollyShot],
 ['LUCKY','Fine. We race. First to Rockey Street feeds the wedding. Loser washes the pots.',{from:[13.2,-k+3.4,1.1],to:[12.4,-k+3.1,1.15],look:[7.5,-k+.2,.95],fov:42}],
 ['YOU','And if I spill it?',windowShot],
 ['DOLLY','Then do not stop in Yeoville, my child. Keep driving. Try Durban.',dollyClose,{rim:true}]
]
const meetD={from:[2.6,-y+2.3,1.95],to:[2.35,-y+2,1.9],look:[1,-y-1.5,1.4],fov:27},meetC={from:[2.1,-y+.75,1.68],to:[1.95,-y+.45,1.66],look:[1.12,-y-1.5,1.47],fov:25},meetL={from:[4.1,-y+2,1.75],to:[4.3,-y+1.8,1.72],look:[5.9,-y-1.35,1.42],fov:28}
const meetY={from:[3.2,-y-2.1,1.75],to:[2.9,-y-2,1.7],look:[.1,-y+1.3,1.05],fov:44}
const arrive=[null,'',{from:[-16,-y+3.6,4.6],to:[-8,-y+3.1,2.4],look:[0,-y,1.2],fov:48},{time:3.6}]
const won=()=>[
 [...arrive.slice(0,3),{time:3.6,caption:'Rockey Street, Yeoville. First!'}],
 ['DOLLY',race.gravy>70?'Still hot! And the lid is still on. Who raised you? Well done to them.':race.gravy>30?'It is here. Some of it. The rest is your back seat, I can smell it.':'My child, this is not a pot of mogodu. This is a pot with a memory.',meetD,{rim:race.gravy<=70}],
 ['YOU','Wait. How did you get here before us?',meetY],
 ['DOLLY','The taxi came back for the twenty cents.',meetC,{rim:true}],
 ['LUCKY','I was two minutes away!',meetL],
 ['DOLLY','Pots are at the back, Lucky. Start with the big one.',meetC,{rim:true}]
]
const lost=()=>[
 [...arrive.slice(0,3),{time:3.6,caption:'Rockey Street, Yeoville. Second.'}],
 ['LUCKY','Two minutes! I said it! I SAID two minutes!',meetL],
 ['YOU','You have never been on time in your life.',meetY],
 ['LUCKY','I know. I am also scared.',meetL,{rim:true}],
 ['DOLLY','Pots are at the back, Blue Car. And the potato salad needs eating. All of it.',meetC,{rim:true}]
]
// Phone calls during the race. Each group plays its lines in turn.
const calls={
 go:[['DOLLY','Go! And indicate! We are not animals.']],
 ponte:[['DOLLY','Is that Ponte? Wave! My ex lives on fifty-one. No. Do not wave.']],
 crash:[['DOLLY','I heard that. That was the gravy.'],['DOLLY','Are you driving or tenderising?'],['DOLLY','The lid, my child. Hold the LID.'],['LUCKY','Haibo! Who gave you a licence? Was it raffled?']],
 ahead:[['LUCKY','Hey! Come back! I was letting you pass!'],['LUCKY','Enjoy it. I am two minutes behind you.']],
 behind:[['LUCKY','Bye-bye, Blue Car! Bring dishwashing liquid!'],['DOLLY','Why is Lucky in front? LUCKY is in front?']],
 near:[['DOLLY','You are on Raleigh! Keep going, the potato salad is circling!']]
}

// ---- state ----
let mode='free',film=null,count=0,speaking=null,talkUntil=0,tickNow=0
const race={d:0,next:0,time:0,gravy:100,place:2,said:{},quiet:0,swap:0}
const marks=[.16,.31,.45,.6,.76,.9].map(f=>{const p=along_(course.length*f);return [p.x,p.s]});marks.push(rockey.at(0,0))
const beam=(()=>{
 const map=texture(8,128,g=>{const f=g.createLinearGradient(0,0,0,128);f.addColorStop(0,'#fff0');f.addColorStop(1,'#ffff');g.fillStyle=f;g.fillRect(0,0,8,128)})
 const group=new T.Group(),m=new T.MeshBasicMaterial({map,color:0xffc81f,transparent:true,depthWrite:false,side:T.DoubleSide,fog:false,opacity:.75})
 const wall=mesh(new T.CylinderGeometry(1,1,1,40,1,true),m,group);wall.position.y=.5;wall.renderOrder=5;scene.add(group)
 return {show(x,s,r,h,y){group.visible=true;group.position.set(x,y,-s);group.scale.set(r,h,r);m.opacity=.34+.1*Math.sin(performance.now()/260)},hide(){group.visible=false}}
})()
const door=kotze.at(.4,bay(kotze)+.5),doorY=land.base(...door)
function set(){
 stand(dolly,kotze,1.15,walk(kotze),Math.PI/2);stand(lucky,kotze,5.9,walk(kotze)+.15,Math.PI/2);setPot(kotze,.15,walk(kotze)-.25);parkRival(kotze,8.6,bay(kotze))
 pot.visible=true;crowd.extras=[dolly,lucky];traffic.extra=[rival.body]
}
function free(){
 mode='free';film=null;speaking=null;crowd.hush=null;document.body.classList.remove('film','racing');caption();set()
}
// Called by reset(): chosen starts leave the mission, its own stages do not.
let staging=false
function onReset(){if(!staging)free()}
function moveTo(spot){staging=true;reset(station,null,spot);staging=false;start=null}
const barrier=(g,a)=>{const [x,s]=g.at(a,0);return {...fixed(x,s,[g.side+1,.6]),yaw:g.yaw,y:land.base(x,s),moved:true}}
function clearStage(g,behind,ahead){
 for(const v of [...traffic.live]){const dx=v.body.x-g.at(0,0)[0],ds=v.body.s-g.at(0,0)[1],f=dx*Math.sin(g.yaw)+ds*Math.cos(g.yaw),r=dx*Math.cos(g.yaw)-ds*Math.sin(g.yaw);if(Math.abs(r)<g.side+2&&f>behind&&f<ahead)traffic.drop(v)}
}
function play_(g,beats,after){
 mode='film';keys.clear();document.body.classList.add('film');document.body.classList.remove('racing')
 moveTo(place(g,0,bay(g)));c.gas=c.brake=0
 // reset() leaves the street to the first tick, so stand it up here.
 district.restore(c)
 film={g,beats,after,i:-1,t:0,long:0,shot:null,walls:g===rockey?[barrier(g,-17),barrier(g,20)]:[barrier(g,-17)]}
 nextBeat()
}
function nextBeat(){
 const f=film;f.i++
 if(f.i>=f.beats.length){const done=f.after;film=null;speaking=null;crowd.hush=null;document.body.classList.remove('film');caption();done();return}
 const [who,text,shot,extra={}]=f.beats[f.i],before=f.shot
 if(shot){f.shot=shot;f.from=0;f.shotTime=0;f.hold=0;for(let j=f.i;j<f.beats.length&&(j===f.i||!f.beats[j][2]);j++)f.hold+=lengthOf(f.beats[j])}
 f.t=0;f.long=lengthOf(f.beats[f.i])
 if(!before||!!before.world!==!!f.shot.world){
   // Fill the streets that this shot looks at.
   const at=focus(c);traffic.reset({x:at.x,s:at.s});if(!f.shot.world){clearStage(f.g,-17,f.g===rockey?20:60)}
 }
 for(const [n,a] of [['DOLLY',dolly],['LUCKY',lucky]])crowd.act(a,who===n?'talk':'idle')
 if(extra.hoot)sound_.hoot()
 f.rim=extra.rim;caption(who,text,extra.title,extra.caption)
}
const lengthOf=([,text,,extra])=>extra?.time||Math.max(1.9,1+text.length*.058)+(extra?.rim?.7:0)
function caption(who='',text='',title='',note=''){
 $('speaker').textContent=who||'';$('speaker').style.color=voices[who]||'#fff';$('line').textContent=text;$('title').textContent=title;$('note').textContent=note
}
function say(group){
 if(!calls[group]||race.quiet>0)return
 const n=race.said[group]||0,line=calls[group][n]
 if(!line)return
 race.said[group]=n+1;race.quiet=6.5;talkUntil=race.time+Math.max(2.6,1.2+line[1].length*.06);caption(...line)
}
function grid(){
 const lanes=kotze.lane,[left,right]=[lanes[0],lanes.at(-1)]
 moveTo(place(kotze,0,left));parkRival(kotze,1.5,right);pot.visible=false
 mode='grid';count=3.6;Object.assign(race,{d:0,next:0,time:0,gravy:100,place:2,said:{},quiet:0,swap:0})
 rival.d=project(rival.body.x,rival.body.s,10).d;rival.lat=right;rival.shift=[0,0];rival.want=right;rival.room=99;rival.pace=0
 stand(dolly,kotze,-1.5,walk(kotze),Math.PI/2);crowd.extras=[dolly];traffic.extra=[rival.body]
 document.body.classList.add('racing');caption();clearing=true
}
let clearing=false
function finish(first){
 const beats=first?won():lost()
 let best=null
 if(first)try{best=+localStorage.getItem('rockey')||null;if(!best||race.time<best)localStorage.setItem('rockey',race.time.toFixed(2))}catch{}
 const summary=(first?'WON':'LOST')+'  ·  '+clock(race.time)+(first&&best&&race.time>=best?'  ·  best '+clock(best):first?'  ·  best time':'')
 stand(dolly,rockey,1.15,walk(rockey),Math.PI/2);stand(lucky,rockey,5.9,walk(rockey)+.15,Math.PI/2);setPot(rockey,.15,walk(rockey)-.25);pot.visible=true
 crowd.extras=[dolly,lucky]
 play_(rockey,beats,()=>{free();tell(summary)})
 parkRival(rockey,8.6,bay(rockey))
}
const clock=t=>Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0')

// ---- per tick ----
// Returns true while a film runs and the car should not be driven.
function before(){
 if(play)return false
 if(mode!=='film')return false
 tickNow++;previous={...c};c.tick++
 const f=film,at=focus(c);f.t+=dt;f.shotTime+=dt
 traffic.move(c.tick,{...district.player,x:at.x,s:at.s,y:at.h,yaw:c.yaw,vx:0,vs:0},f.shot.world?[]:f.walls)
 if(f.rim&&f.t>f.long-1){f.rim=false;sound_.rim()}
 if(f.t>=f.long)nextBeat()
 return true
}
// Hold the car on the grid until the start.
const control=input=>mode==='grid'?{...input,gas:0,brake:1,hand:true,turn:0,reverse:false}:input
function after(hit){
 if(play)return
 tickNow++
 if(clearing){clearing=false;clearStage(kotze,-14,70)}
 if(mode==='free'){
   if(Math.hypot(c.x-door[0],c.s-door[1])<5.5&&speedOf(c)<9&&Math.abs(c.h-doorY)<2)play_(kotze,opening,grid)
   return
 }
 if(mode==='grid'){
   const was=Math.ceil(count);count-=dt
   if(Math.ceil(count)!==was&&count>0&&was<=3.6)sound_.blip(false)
   if(count<=0){mode='race';rival.on=true;sound_.blip(true);say('go')}
   return
 }
 if(mode!=='race')return
 race.time+=dt;race.quiet=Math.max(0,race.quiet-dt)
 if(talkUntil&&race.time>talkUntil){talkUntil=0;caption()}
 driveRival(c,tickNow)
 if(tickNow%6===0){const p=project(c.x,c.s,race.d,90);if(p.far<30)race.d=clamp(p.d,0,course.length)}
 if(hit&&hit.speed>2){race.gravy=Math.max(0,race.gravy-hit.speed*1.3);say('crash')}
 const place_=race.d>=rival.d?1:2
 race.swap=place_!==race.place?race.swap+dt:0
 if(race.swap>.6){race.place=place_;race.swap=0;if(race.time>8)say(place_===1?'ahead':'behind')}
 if(race.d>course.length*.34)say(race.said.ponte?'':'ponte')
 if(race.d>course.length*.84)say(race.said.near?'':'near')
 const [x,s]=marks[race.next]
 if(Math.hypot(x-c.x,s-c.s)<15&&Math.abs(land.height(x,s,c.h)-c.h)<3){race.next++;race.d=Math.max(race.d,0);if(race.next<marks.length)sound_.blip(false)}
 if(race.next===marks.length)finish(true)
 else if(rival.d>=course.length)finish(false)
 else if(race.gravy<=0){tell('The mogodu is gone. Press R to try again');mode='over';rival.on=false;caption('DOLLY','I can hear it on the road. Every drop. Come back and start again.')}
}

// ---- drawing ----
const focus=o=>film?.shot?.world?{...o,x:film.shot.look[0],s:film.shot.look[2],h:land.base(film.shot.look[0],film.shot.look[2]),yaw:0}:o
const ease=t=>t*t*(3-2*t),eye=new T.Vector3(),aim=new T.Vector3()
function shoot(cam,alpha){
 const f=film
 if(!f)return false
 const q=f.shot,t=ease(clamp((f.shotTime+(alpha-1)*dt)/f.hold,0,1)),at=p=>q.world?new T.Vector3(p[0],land.base(p[0],p[2])+p[1],-p[2]):f.g.point(p)
 eye.lerpVectors(at(q.from),at(q.to||q.from),t);aim.lerpVectors(at(q.look),at(q.pan||q.look),t)
 cam.position.copy(eye);cam.lookAt(aim);cam.fov=q.fov||45
 const [x,s]=f.g.at(2,walk(f.g));crowd.hush=q.world?null:{x,s,r:8.5,from:eye,to:aim}
 return true
}
function draw(o,alpha){
 if(mode==='free')beam.show(...door,3.4,4.5,doorY)
 else if(mode==='race'||mode==='grid'){const [x,s]=marks[race.next];beam.show(x,s,race.next===marks.length-1?8:6,9,land.height(x,s,land.deckAt(x,s)?.z))}
 else beam.hide()
 const b=rival.body
 if(b.o){traffic.show(b);if(rival.on){b.o.position.x+=b.vx*(alpha-1)*dt;b.o.position.z-=b.vs*(alpha-1)*dt}}
 sound_.update(mode==='film'?.2:mode==='race'||mode==='grid'?.1:0)
 $('count').textContent=mode==='grid'?count>3?'':Math.ceil(count):mode==='race'&&race.time<1.1?'HAMBA!':''
 if(mode==='race'||mode==='grid'||mode==='over'){
   const gap=Math.round(race.d-rival.d)
   $('rank').textContent=race.place+'/2';$('clock').textContent=clock(race.time)
   $('gap').textContent=Math.abs(gap)<3?'Lucky is alongside':gap>0?'Lucky '+gap+' m behind':'Lucky '+-gap+' m ahead';$('gravy').textContent='Mogodu '+Math.round(race.gravy)+'%'
   $('stage').textContent='Checkpoint '+Math.min(race.next+1,marks.length)+' of '+marks.length
 }
}
// The place to steer for: the next checkpoint, or the meeting point when nothing else is set.
const goal=()=>mode==='race'||mode==='grid'?{to:marks[race.next],text:race.next===marks.length-1?'to Rockey Street':'to checkpoint'}:mode==='free'&&!mapView.waypoint&&!play?{to:door,text:'to Auntie Dolly'}:null
const icons=()=>mode==='free'?[{x:door[0],s:door[1],text:'!',color:'#ffd21f',ink:'#15181d'}]:mode==='race'||mode==='grid'?[{x:marks[race.next][0],s:marks[race.next][1],text:String(race.next+1),color:'#ffd21f',ink:'#15181d'},{x:rival.body.x,s:rival.body.s,text:'L',color:'#ff3b2f',ink:'#fff'}]:[]
function key(e){
 if(mode==='film'){
   if(e.code==='KeyP'||e.code==='KeyM'||e.code==='KeyJ')return false
   if(e.code==='Escape'){while(film)film.i=film.beats.length-1,nextBeat()}
   else if(['Enter','Space'].includes(e.code)){e.preventDefault();nextBeat()}
   return true
 }
 if(mode!=='free'){
   if(e.code==='KeyR'){keys.clear();grid();return true}
   if(e.code==='KeyL'){tell('No replay during a mission');return true}
 }
 return false
}
return {name,key,before,control,after,draw,shoot,focus,goal,icons,onReset,rival,race,course,marks,door,dolly,lucky,opening,
 get mode(){return mode},get film(){return film},begin:()=>play_(kotze,opening,grid),grid,finish,nextBeat}
})():null
