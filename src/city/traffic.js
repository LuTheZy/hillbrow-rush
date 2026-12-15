// Live and parked vehicles. The simulation is a pure function of the tick and the player's path, so replays match.
const wrapAngle=n=>Math.atan2(Math.sin(n),Math.cos(n))
const fleetBytes=decode(districtData.fleetBin)
// Share of the traffic, mass in kg and paint: 0 fixed, 1 white that takes a tint, 2 red that can be resprayed.
const fleetNotes={
 '1980s-boxy-hatchback':[14,880,2],'1980s-boxy-sedan':[10,1150,0],'1990s-compact-hatchback':[15,950,2],'1990s-family-sedan':[12,1250,0],
 'red-hot-hatchback':[8,1120,2],'silver-sedan-car':[13,1400,1],'single-cab-pickup-truck':[11,1500,0],'white-delivery-van':[24,1900,0],'passenger-minibus':[3,3600,0]
}
const paints=[0xffffff,0xffffff,0xf4f4f0,0x8a929c,0x4c5560,0x93a9c4,0xb8a88e,0x8e3b36]
const sprays=[0xc01a20,0xc01a20,0xe9e9e4,0xdcdcd6,0x23262b,0x27447f,0x8d949c,0x2f5f46,0xc9a03a,0x6d1f26]
const paintsOf=tint=>tint===2?sprays:tint?paints:[0xffffff]
// Swap the photographed red for the car's own colour, keeping its shading.
function respray(material){
 material.userData.paint={value:new T.Color(sprays[0])}
 material.onBeforeCompile=s=>{
   s.uniforms.paint=material.userData.paint
   s.vertexShader='varying vec3 vPaint;uniform vec3 paint;\n'+s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
     vPaint=paint;
     #ifdef USE_INSTANCING_COLOR
       vPaint=instanceColor;vColor.rgb/=max(instanceColor,vec3(.001));
     #endif`)
   s.fragmentShader='varying vec3 vPaint;\n'+s.fragmentShader.replace('#include <color_fragment>',`#ifndef USE_MAP
       diffuseColor.rgb*=vColor.rgb;
     #endif
     float most=max(diffuseColor.g,diffuseColor.b),red=smoothstep(.35,.62,(diffuseColor.r-most)/max(.02,diffuseColor.r));
     diffuseColor.rgb=mix(diffuseColor.rgb,vPaint*(diffuseColor.r+most)*1.15+most*.25,red);
     #if defined(USE_MAP)&&defined(USE_COLOR)
       diffuseColor.rgb*=vColor.rgb;
     #endif`)
 }
 return material
}
const models=districtData.fleet.map(m=>{
 const g=new T.BufferGeometry(),buffer=fleetBytes.buffer
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(buffer,m.pos,m.count*3),3))
 g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,m.nor,m.count*4),4,true))
 g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(buffer,m.uv,m.count*2),2,true))
 const map=new T.Texture();map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const shades=new T.BufferAttribute(new Uint8Array(m.count*4).fill(140),4,true)
 createImageBitmap(new Blob([fleetBytes.slice(m.image[0],m.image[0]+m.image[1])],{type:'image/jpeg'})).then(b=>{
   map.image=b;map.needsUpdate=true
   // The far model has no usable seams, so its colours are read from the photograph once per vertex.
   const n=512,p=document.createElement('canvas');p.width=p.height=n
   const q=p.getContext('2d',{willReadFrequently:true});q.drawImage(b,0,0,n,n)
   const d=q.getImageData(0,0,n,n).data,uv=g.attributes.uv.array,linear=v=>255*(v/255)**2.2
   for(let i=0;i<m.count;i++){
     const u=uv[i*2]/65535*n|0,v=uv[i*2+1]/65535*n|0
     let best=0,light=-1
     // Vertices sit on seams where the dark backdrop bleeds in, so take the lightest neighbour.
     for(const [x,y] of [[0,0],[3,0],[-3,0],[0,3],[0,-3]]){
       const k=4*(clamp(v+y,0,n-1)*n+clamp(u+x,0,n-1)),l=d[k]+d[k+1]+d[k+2]
       if(l>light){light=l;best=k}
     }
     for(let j=0;j<3;j++)shades.array[i*4+j]=linear(d[best+j])
     shades.array[i*4+3]=255
   }
   shades.needsUpdate=true
 })
 const lods=m.lods.map(([at,n],i)=>{
   const l=new T.BufferGeometry()
   for(const k of ['position','normal','uv'])l.setAttribute(k,g.attributes[k])
   if(i===2)l.setAttribute('color',shades)
   l.setIndex(new T.BufferAttribute(new Uint16Array(buffer,at,n),1));l.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),4);return l
 })
 const [share,mass,tint]=fleetNotes[m.name]
 const finish=tint===2?respray:o=>o
 return {name:m.name,half:[m.half[0]*.95,m.half[2]],tall:m.half[1],share,mass,tint,lods,
   material:finish(new T.MeshStandardMaterial({map,roughness:.42,metalness:.05,envMapIntensity:.34,color:0xe4e4e4})),
   distant:finish(new T.MeshLambertMaterial({vertexColors:true,color:0xe4e4e4}))}
})
const taxiModel=models.findIndex(m=>m.name==='white-delivery-van'),busModel=models.findIndex(m=>m.name==='passenger-minibus')
function pickModel(r,parked){
 let n=r*models.reduce((sum,m,i)=>sum+(parked&&i===busModel?0:m.share),0)
 for(let i=0;i<models.length;i++){if(parked&&i===busModel)continue;n-=models[i].share;if(n<=0)return i}
 return 0
}
const carBody=(model,tint,x,s,yaw,y)=>({...fixed(x,s,models[model].half),yaw,y,mass:models[model].mass,
 inertia:models[model].mass*(models[model].half[0]**2+models[model].half[1]**2)/3,model,tint,o:null,pitch:0,roll:0,awake:false,moved:false,damage:0,still:0})
// Rest a body on the road, a kerb or a bridge. Returns height, pitch and roll.
function settle(b,out=b){
 const {x,s,yaw,half:[w,l],y}=b,a=Math.sin(yaw),c=Math.cos(yaw),at=(r,f)=>land.height(x+c*r+a*f,s-a*r+c*f,y+.4)
 const front=at(0,l*.65),rear=at(0,-l*.65),left=at(-w*.8,0),right=at(w*.8,0)
 out.y=(front+rear+left+right)/4;out.pitch=Math.atan((front-rear)/(l*1.3));out.roll=Math.atan((right-left)/(w*1.6))
 return out
}

const traffic=(()=>{
const most=125,range=430,live=[]
let count=quality.now.traffic
let seedNow=1
const rnd=()=>{seedNow=seedNow*16807%2147483647;return seedNow/2147483647}
// ---- lanes and the curves that join them through junctions ----
const laneOf=new Map()
function lane(w,i){
 const k=w.id*8+i
 if(!laneOf.has(k))laneOf.set(k,{way:w,i,off:w.lanes[i],length:Math.max(.5,w.end-w.start),cars:[]})
 return laneOf.get(k)
}
const point=(r,d,out={})=>{
 if(r.way)return streets.at(r.way,r.way.start+d,r.off,out)
 const n=r.pts.length-1,u=clamp(d/r.length,0,1)*n,i=Math.min(n-1,Math.floor(u)),t=u-i,a=r.pts[i],b=r.pts[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1
 out.x=a[0]+(b[0]-a[0])*t;out.s=a[1]+(b[1]-a[1])*t;out.tx=(b[0]-a[0])/l;out.ts=(b[1]-a[1])/l;return out
}
const turnOf=new Map()
function turn(from,to){
 const k=(from.way.id*8+from.i)*40000+to.way.id*8+to.i
 if(turnOf.has(k))return turnOf.get(k)
 const a=point(from,from.length),b=point(to,0),far=Math.hypot(b.x-a.x,b.s-a.s),bend=wrapAngle(Math.atan2(b.tx,b.ts)-Math.atan2(a.tx,a.ts))
 const h=Math.abs(bend)>2.4?Math.max(5,far):far*.42,pts=[]
 for(let i=0;i<=12;i++){
   const t=i/12,u=1-t,p=[u*u*u,3*u*u*t,3*u*t*t,t*t*t]
   pts.push([p[0]*a.x+p[1]*(a.x+a.tx*h)+p[2]*(b.x-b.tx*h)+p[3]*b.x,p[0]*a.s+p[1]*(a.s+a.ts*h)+p[2]*(b.s-b.ts*h)+p[3]*b.s])
 }
 let length=0
 for(let i=1;i<pts.length;i++)length+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])
 length=Math.max(.5,length)
 const t={pts,length,from,to,bend,node:from.way.to,cars:[],limit:Math.abs(bend)<.2?99:clamp(Math.sqrt(2.4*length/Math.abs(bend)),3.4,30)}
 turnOf.set(k,t);return t
}
const crossing=new Map()
let turnId=0
// Whether two paths through a junction come too close to use together.
function conflicts(a,b){
 if(a===b||a.from===b.from)return false
 a.id??=++turnId;b.id??=++turnId
 const k=Math.min(a.id,b.id)*100000+Math.max(a.id,b.id)
 if(!crossing.has(k))crossing.set(k,a.to===b.to||a.pts.some(p=>b.pts.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<2.5)))
 return crossing.get(k)
}
const claims=streets.nodes.map(()=>[])
const pull=[.04,.25,.6,1.5,2,5]
// Turns follow the lane: left from the left lane, right from the right lane.
function chooseNext(l){
 const w=l.way,out=streets.outof[w.to],n=w.lanes.length,list=[]
 let sum=0
 for(const strict of [true,false]){
   for(const q of out){
     if(q.edge===w.edge)continue
     const bend=wrapAngle(q.enter-w.leave),straight=Math.abs(bend)<.6
     if(Math.abs(bend)>2.75)continue
     if(strict&&n>1&&!straight&&(bend<0?l.i!==0:l.i!==n-1))continue
     const weight=(pull[Math.floor(q.edge.rank)]||.03)*(straight?2.4:.8);sum+=weight;list.push([q,weight,straight,bend])
   }
   if(list.length)break
 }
 if(!list.length){const back=out.find(q=>q.edge===w.edge);return back?turn(l,lane(back,back.lanes.length-1)):null}
 let r=rnd()*sum,pick=list[0]
 for(const q of list){r-=q[1];if(r<=0){pick=q;break}}
 const [q,,straight,bend]=pick
 let j=bend<0?0:q.lanes.length-1
 if(straight){
   const e=point(l,l.length);let best=Infinity
   for(let k=0;k<q.lanes.length;k++){const p=point(lane(q,k),0),side=Math.abs((p.x-e.x)*e.ts-(p.s-e.s)*e.tx);if(side<best){best=side;j=k}}
 }
 return turn(l,lane(q,j))
}
function enter(v,r,d){v.on=r;v.d=d;r.cars.push(v);if(r.way)v.next=chooseNext(r)}
function leave(v){const i=v.on.cars.indexOf(v);if(i>=0)v.on.cars.splice(i,1)}
function release(v){if(v.claim){const c=claims[v.claim.node],i=c.indexOf(v);if(i>=0)c.splice(i,1);v.claim=null}}
// Nearest car ahead on this path, as [distance between centres, car].
function leader(v,look=90){
 let best=null
 const scan=(r,base,from)=>{for(const q of r.cars)if(q!==v){const g=base+q.d;if(g>from&&(!best||g<best[0]))best=[g,q]}}
 scan(v.on,-v.d,.01)
 let base=v.on.length-v.d,r=v.on
 for(let i=0;i<4&&base<look&&!best;i++){
   const next=r.way?(r===v.on?v.next:null):r.to
   if(!next)break
   if(next.pts)for(const q of claims[next.node])if(q!==v&&q.on.pts&&q.on.from===next.from&&q.d<7){const g=base+q.d;if(!best||g<best[0])best=[g,q]}
   scan(next,base,.01);base+=next.length;r=next
 }
 return best
}
const follow=(v,gap,speed)=>{
 const want=2.2+Math.max(0,v.v*1.25+v.v*(v.v-speed)/4.8)
 return -1.9*(want/Math.max(.3,gap))**2
}
// Whether the junction is free, given signals, claims and cars with priority.
function mayEnter(v,t,time,left){
 const node=t.node,from=t.from.way,signal=streets.signal.has(node)
 if(signal){
   const lamp=streets.lamp(node,from.leave,time)
   if(lamp===0||lamp===1&&left>v.v*v.v/7)return false
 }
 if(streets.arms[node].length<3&&streets.into[node].length<3)return true
 for(const q of claims[node])if(q!==v&&conflicts(q.claim,t))return false
 const room=t.to.cars.reduce((m,q)=>Math.min(m,q.d-q.body.half[1]+q.v*1.5),99)
 if(!from.edge.fast&&room<v.body.half[1]*2+1.5)return false
 const patience=v.waited>9?1.5:3.4
 for(const w of streets.into[node]){
   if(w===from)continue
   if(signal){if(Math.abs(t.bend)<.6||t.bend<0||streets.lamp(node,w.leave,time)!==2)continue}
   else if(w.edge.rank<from.edge.rank||w.edge.rank===from.edge.rank&&!(Math.abs(t.bend)>.6&&t.bend>0))continue
   for(let i=0;i<w.lanes.length;i++)for(const q of lane(w,i).cars){
     const away=q.on.length-q.d
     if(away<q.v*patience+3&&q.v>1.5&&q.next&&conflicts(q.next,t)&&!(signal&&q.next.bend>.6))return false
   }
 }
 return true
}
const spare={},probe={}
// Distance to a solid body in the way ahead and its speed along the path.
function blocked(v,b,y){
 const own=v.body,far=Math.hypot(b.x-own.x,b.s-own.s),look=v.v*v.v/5+16
 if(far>look+6||Math.abs(y-own.y)>3)return null
 let r=v.on,d=v.d,s=0
 const reach=(tx,ts)=>{const [right,ahead]=axesOf(b.yaw);return [Math.abs(right[0]*ts-right[1]*tx)*b.half[0]+Math.abs(ahead[0]*ts-ahead[1]*tx)*b.half[1],Math.abs(right[0]*tx+right[1]*ts)*b.half[0]+Math.abs(ahead[0]*tx+ahead[1]*ts)*b.half[1]]}
 while(s<look){
   const p=point(r,d,probe),off=v.lat,x=p.x+p.ts*off,q=p.s-p.tx*off,f=(b.x-x)*p.tx+(b.s-q)*p.ts,side=Math.abs((b.x-x)*p.ts-(b.s-q)*p.tx)
   const [wide,long]=reach(p.tx,p.ts)
   if(Math.abs(f)<2.1&&side<wide+own.half[0]+.35&&s+f>-.5)return [s+f-long-own.half[1],Math.max(0,b.vx*p.tx+b.vs*p.ts)]
   s+=4;d+=4
   while(d>r.length){const next=r.way?(r===v.on?v.next:null):r.to;if(!next)return null;d-=r.length;r=next}
 }
 return null
}
function think(v,time,player,wrecks){
 const r=v.on,b=v.body
 let target=(r.way?r.way.speed:Math.min(r.limit,r.from.way.speed))*v.zeal
 if(r.way){
   // Ease off for bends in the road itself.
   const p=point(r,Math.min(r.length,v.d+4),probe),tx=p.tx,ts=p.ts,q=point(r,Math.min(r.length,v.d+4+Math.max(8,v.v*1.2)),probe),bend=Math.abs(Math.atan2(q.tx*ts-q.ts*tx,q.tx*tx+q.ts*ts))
   if(bend>.12)target=Math.min(target,Math.max(4,Math.sqrt(2.6*Math.max(8,v.v*1.2)/bend)))
 }
 let a=1.9*(1-(v.v/target)**4)
 const ahead=leader(v)
 let slow=null
 if(ahead){
   const [g,q]=ahead,gap=g-b.half[1]-q.body.half[1]
   a=Math.min(a,1.9*(1-(v.v/target)**4)+follow(v,gap,q.v))
   if(gap<v.v*2+9&&q.v<target*.75)slow=q
 }
 const avoid=(o,y)=>{const hit=blocked(v,o,y);if(hit){a=Math.min(a,1.9+follow(v,hit[0],hit[1]));if(hit[1]<1)slow=o}}
 avoid(player,player.y)
 for(const w of wrecks)if(w!==b)avoid(w,w.y)
 if(r.way){
   const t=v.next,left=r.length-v.d
   if(!t)a=Math.min(a,1.9+follow(v,left-b.half[1],0))
   else{
     if(t.limit<v.v+4&&left<60)a=Math.min(a,(t.limit*t.limit-v.v*v.v)/(2*Math.max(1.5,left))+(v.v<t.limit?1.9:0))
     const line=left-b.half[1]-(streets.signal.has(t.node)&&streets.arms[t.node].length>2?4.7:.6)
     if(!v.claim&&line<v.v*v.v/4.6+4){
       if(line<-1.5&&streets.signal.has(t.node)&&v.v>2||mayEnter(v,t,time,line)){v.claim=t;claims[t.node].push(v);v.waited=0}
       else a=Math.min(a,1.9+follow(v,Math.max(.1,line+1.7),0))
     }
   }
   // Taxis pull in for passengers wherever they like.
   if(v.hold>0){v.hold-=6*dt;a=Math.min(a,-2.5);if(v.hold<=0)v.lean=0}
   else if(v.stopAt!==null&&v.d>v.stopAt-v.v*v.v/4){v.hold=4+rnd()*7;v.stopAt=null;v.lean=-1}
   const n=r.way.lanes.length
   if(n>1&&!v.claim&&v.change<=0&&left>(r.way.edge.fast?70:30)&&v.v>2&&(slow||rnd()<.003)){
     for(const side of rnd()<.6?[1,-1]:[-1,1]){
       const j=r.i+side
       if(j<0||j>=n)continue
       const to=lane(r.way,j)
       if(to.cars.some(q=>{const g=q.d-v.d;return g>-9-Math.max(0,q.v-v.v)*3&&g<10+Math.max(0,v.v-q.v)*3}))continue
       leave(v);v.lat+=r.off-to.off;v.latFrom=v.lat;v.change=v.changeFor=2.6;enter(v,to,v.d);break
     }
   }
 }
 if(v.v<.4)v.waited+=6*dt
 else if(v.v>3)v.waited=0
 v.a=clamp(a,-8,2.2)
}
function place(v){
 const p=point(v.on,v.d,spare),b=v.body,off=v.lat,x=p.x+p.ts*off,s=p.s-p.tx*off
 if(v.raw){
   // Absorb small steps where lane lines meet.
   const jump=Math.hypot(x-v.raw[0],s-v.raw[1])
   if(jump>v.v*dt+.06){v.shift[0]+=v.raw[0]-x+p.tx*v.v*dt;v.shift[1]+=v.raw[1]-s+p.ts*v.v*dt}
   v.raw[0]=x;v.raw[1]=s
 }else v.raw=[x,s]
 const fade=Math.exp(-v.v*dt/6),sway=v.change>0&&v.v>1?(v.slide||0)/v.v:0
 v.shift[0]*=fade;v.shift[1]*=fade
 const heading=Math.atan2(p.tx,p.ts)+Math.atan(sway)
 b.yaw+=wrapAngle(heading-b.yaw)*(1-Math.exp(-v.v*dt/1.9))
 b.x=x+v.shift[0];b.s=s+v.shift[1];b.vx=p.tx*v.v;b.vs=p.ts*v.v;b.rate=0
}
function spawn(player,first){
 const pool=[]
 let sum=0
 for(const w of streets.ways){
   if(!w.edge.rank||w.end-w.start<14)continue
   const m=w.mid||(w.mid=streets.at(w,w.length/2)),far=Math.hypot(m.x-player.x,m.s-player.s)
   if(far-w.length/2>range-30||!first&&far+w.length/2<170)continue
   const weight=(w.end-w.start)*w.lanes.length*[0,.12,.3,.9,1.2,2.2][Math.floor(w.edge.rank)];sum+=weight;pool.push([w,weight])
 }
 if(!pool.length)return false
 let r=rnd()*sum,w=pool[0][0]
 for(const q of pool){r-=q[1];if(r<=0){w=q[0];break}}
 const l=lane(w,Math.floor(rnd()*w.lanes.length)),d=5+rnd()*(l.length-10),p=point(l,d),far=Math.hypot(p.x-player.x,p.s-player.s)
 const model=pickModel(rnd(),false),pick=rnd(),zeal=.82+rnd()*.36,stop=rnd()
 // New cars appear far off, further still on open freeway.
 if(far>range-20||far<(first?16:w.edge.fast?330:190)||l.cars.some(q=>Math.abs(q.d-d)<(w.edge.fast?26:13)))return false
 const x=p.x,s=p.s,b=carBody(model,Math.floor(pick*paintsOf(models[model].tint).length),x,s,Math.atan2(p.tx,p.ts),0)
 const deck=w.edge.bridge?land.deckAt(x,s):null
 b.y=deck?deck.z:land.base(x,s)
 const v={body:b,on:null,d:0,next:null,v:w.speed*.75,a:0,zeal,lat:0,latFrom:0,lean:0,change:0,changeFor:1,slide:0,shift:[0,0],raw:null,claim:null,waited:0,hold:0,driving:true,slot:0,
   stopAt:model===taxiModel&&!w.edge.fast&&w.edge.rank>=2&&stop<.5&&l.i===0?d+15+rnd()*40:null}
 b.car=v;enter(v,l,d)
 if(v.stopAt>l.length-18)v.stopAt=null
 v.slot=live.length;live.push(v);place(v);return true
}
function drop(v){
 if(v.driving){leave(v);release(v)}
 const b=v.body
 if(b.o)retire(b)
 live.splice(live.indexOf(v),1)
}
function stopDriving(b){const v=b.car;if(v?.driving){leave(v);release(v);v.driving=false}}
// A knocked car pulls away again if it is near a lane, roughly straight and still driveable.
function rejoin(v){
 const b=v.body
 if(b.awake||b.damage>.45||(b.idle=(b.idle||0)+6*dt)<2.5)return
 b.idle=0
 const hit=streets.nearest(b.x,b.s,e=>e.rank>0&&!!e.bridge===!!land.deckAt(b.x,b.s))
 if(!hit)return
 let best=null
 for(const w of streets.ways){
   if(w.edge!==hit.e)continue
   const d=w.back?w.length-hit.d:hit.d
   if(d<w.start+1||d>w.end-8)continue
   for(let i=0;i<w.lanes.length;i++){
     const l=lane(w,i),p=point(l,d-w.start),off=Math.hypot(p.x-b.x,p.s-b.s)
     if(off<3.2&&Math.abs(wrapAngle(b.yaw-Math.atan2(p.tx,p.ts)))<.7&&(!best||off<best.off)&&!l.cars.some(q=>Math.abs(q.d-d+w.start)<7))best={l,d:d-w.start,off,p}
   }
 }
 if(!best)return
 Object.assign(v,{driving:true,v:0,a:0,lat:0,change:0,claim:null,waited:0,hold:0,stopAt:null,raw:null,shift:[b.x-best.p.x,b.s-best.p.s]})
 b.moved=false;enter(v,best.l,best.d)
}
function reset(player){
 for(const v of [...live])drop(v)
 for(const c of claims)c.length=0
 seedNow=90210;count=quality.now.traffic
 for(let i=0;i<count*9&&live.length<count;i++)spawn(player,true)
}
function move(tick,player,wrecks){
 const time=tick*dt
 if(tick%24===0){
   for(const v of [...live]){
     const far=Math.hypot(v.body.x-player.x,v.body.s-player.s)
     if(far>range||v.driving&&!v.next&&v.on.way&&far>120||v.waited>75&&far>90)drop(v)
   }
   for(let i=0;i<6&&live.length<count;i++)spawn(player,false)
 }
 for(let i=0;i<live.length;i++){
   const v=live[i]
   if(!v.driving){if((tick+i)%6===0)rejoin(v);continue}
   if((tick+i)%6===0){think(v,time,player,wrecks);v.body.y=land.height(v.body.x,v.body.s,v.body.y+.4)}
   v.v=Math.max(0,v.v+v.a*dt)
   if(v.change>0){
     v.change-=dt;const u=clamp(1-v.change/v.changeFor,0,1),old=v.lat
     v.lat=v.latFrom*(1-u*u*(3-2*u));v.slide=(v.lat-old)/dt
   }else v.lat=approach(v.lat,v.lean,.6*dt*Math.min(1,v.v))
   v.d+=v.v*dt
   while(v.d>v.on.length){
     const r=v.on,next=r.way?v.next:r.to
     if(!next){v.d=r.length;v.v=0;break}
     const d=v.d-r.length
     leave(v)
     if(r.pts){v.passed=v.claim;enter(v,next,d)}
     else{
       if(v.claim!==next){release(v);v.claim=next;claims[next.node].push(v)}
       v.passed=null
       v.on=next;v.d=d;next.cars.push(v);v.stopAt=null
     }
   }
   if(v.claim&&v.claim===v.passed&&v.on.way&&v.d>v.body.half[1]+.5){release(v);v.passed=null}
   place(v)
 }
}

// ---- parked cars ----
const parked=[],parkedIndex=new Hash(12,5)
for(const e of streets.edges){
 if(!e.parking||e.bridge||e.length<26)continue
 const sides=[-1,1],city=dense(...e.line[0])
 for(const k of sides)for(let d=e.trim[0]+9,i=0;d<e.length-e.trim[1]-9;d+=6.1,i++){
   const r=scatter(e.id*3.1+i,k*7+i*1.7)
   if(r>(city?.62:.3))continue
   const p=streets.at(e,d+(scatter(i,e.id)-.5)*.5,k*(e.width/2-1.12)),m=pickModel(scatter(p.x,p.s),true)
   if(land.beyondKerb(p.x,p.s)>-.45||land.deckAt(p.x,p.s)||keptClear(p.x,p.s,17))continue
   // Two-way streets park with the flow on each side.
   const yaw=Math.atan2(p.tx,p.ts)+(!e.one&&k>0?Math.PI:0)+(scatter(p.s,p.x)-.5)*.05,b=carBody(m,Math.floor(scatter(p.s,i)*paintsOf(models[m].tint).length),p.x,p.s,yaw,land.base(p.x,p.s))
   settle(b);b.home=[p.x,p.s,yaw,b.y,b.pitch,b.roll];parked.push(b);parkedIndex.add(b,4.3)
 }
}
const strays=new Set()
function restoreParked(){
 for(const b of strays){
   if(b.o)retire(b)
   const [x,s,yaw,y,pitch,roll]=b.home
   if(b.loose)parkedIndex.add(Object.assign(b,{x,s}),4.3)
   Object.assign(b,{x,s,yaw,y,pitch,roll,vx:0,vs:0,rate:0,awake:false,moved:false,damage:0,still:0,loose:false})
 }
 strays.clear()
}

// ---- drawing ----
const plainTint=new T.Color(0xffffff),colours=new Map([...paints,...sprays,0xffffff].map(c=>[c,new T.Color(c)])),colourOf=b=>colours.get(paintsOf(models[b.model].tint)[b.tint])
function pool(n,shadowed){
 return models.map(m=>m.lods.map((g,i)=>{
   const o=new T.InstancedMesh(g,i===2?m.distant:m.material,n);o.frustumCulled=false;o.castShadow=shadowed;o.receiveShadow=true;o.count=0
   o.setColorAt(0,plainTint);scene.add(o);return o
 }))
}
const still=pool(260,true),moving=pool(90,false)
quality.listen(q=>{for(const m of moving)for(const o of m)o.castShadow=q.moving>0})
const shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),shadow.material,most+40);shade.frustumCulled=false;shade.renderOrder=1;scene.add(shade)
const glow=new T.InstancedMesh(new T.PlaneGeometry(.3,.13).rotateY(0),new T.MeshBasicMaterial({color:0xff1d10}),most*2);glow.frustumCulled=false;scene.add(glow)
const lit=new T.InstancedMesh(new T.PlaneGeometry(.26,.15).rotateY(Math.PI),new T.MeshBasicMaterial({color:0xfff3d0}),most*2);lit.frustumCulled=false;scene.add(lit)
const dash=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial({color:0xf2c21a}),most);dash.frustumCulled=false;scene.add(dash)
const at=new T.Vector3(),turned=new T.Quaternion(),euler=new T.Euler(0,0,0,'YXZ'),one=new T.Vector3(1,1,1),size=new T.Vector3(),m4=new T.Matrix4(),local=new T.Matrix4(),part=new T.Matrix4()
const pose=(x,y,s,q)=>m4.compose(at.set(x,y,-s),turned.setFromEuler(euler.set(q.pitch,-q.yaw,q.roll,'YXZ')),one)
function add(set,b,m,far,near,mid){
 const o=set[b.model][far<near?0:far<mid?1:2]
 if(o.count>=o.instanceMatrix.count)return
 o.setMatrixAt(o.count,m);o.setColorAt(o.count,colourOf(b));o.count++
}
const wipe=set=>{for(const m of set)for(const o of m)o.count=0}
const send=set=>{for(const m of set)for(const o of m)if(o.count){o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true}}
let drawnAt=null
// Parked cars only change when the player moves on or hits one.
function drawParked(x,s,force){
 if(!force&&drawnAt&&Math.hypot(x-drawnAt[0],s-drawnAt[1])<9)return
 drawnAt=[x,s];wipe(still)
 const fine=quality.now.models
 for(const b of parked){
   if(b.o)continue
   const far=Math.hypot(b.x-x,b.s-s)
   if(far<Math.min(420,150+90*fine))add(still,b,pose(b.x,b.y,b.s,b),far,13*fine,48*fine)
 }
 send(still)
}
// Give a struck car its own mesh so that it can dent.
function promote(b){
 if(b.o)return
 const m=models[b.model],o=new T.Group(),skin=m.material.clone()
 if(m.tint===2){respray(skin);skin.userData.paint.value.copy(colourOf(b))}
 else skin.color.multiply(colourOf(b))
 const shell=mesh(m.lods[0],skin,o);shell.castShadow=quality.now.moving>0;shell.receiveShadow=true
 const under=mesh(new T.PlaneGeometry(m.half[0]*3,m.half[1]*2.7),shadow.material,o);under.rotation.x=-Math.PI/2;under.position.y=.035
 b.o=o;scene.add(o);show(b)
}
function retire(b){mend(b.o);b.o.children[0].material.dispose();scene.remove(b.o);b.o=null}
function show(b){if(b.o){b.o.position.set(b.x,b.y,-b.s);b.o.rotation.set(b.pitch,-b.yaw,b.roll,'YXZ')}}
const rest={}
function draw(x,s,alpha){
 drawParked(x,s,false);wipe(moving)
 let n=0,k=0,h=0,y=0
 const fine=quality.now.models
 for(const {body:b,a,v,hold} of live){
   if(b.o){show(b);continue}
   const far=Math.hypot(b.x-x,b.s-s),back=(alpha-1)*dt,X=b.x+b.vx*back,S=b.s+b.vs*back
   settle(b,rest);rest.yaw=b.yaw
   const m=pose(X,rest.y,S,rest);add(moving,b,m,far,12*fine,55*fine)
   const q=models[b.model]
   local.compose(at.set(0,.035,0),turned.identity(),size.set(q.half[0]*3,1,q.half[1]*2.7));shade.setMatrixAt(n++,part.multiplyMatrices(m,local))
   const tail=q.tall*(q.tall>1.8?.38:.55),busy=far<150
   if(busy&&(a<-.7||v<.3||hold>0))for(const side of [-1,1]){local.makeTranslation(side*q.half[0]*.8,tail,q.half[1]+.01);glow.setMatrixAt(k++,part.multiplyMatrices(m,local))}
   if(b.model===taxiModel&&far<150){local.compose(at.set(0,q.tall*.43,0),turned.identity(),size.set(q.half[0]*2.06,.09,q.half[1]*1.45));dash.setMatrixAt(y++,part.multiplyMatrices(m,local))}
 }
 shade.count=n;glow.count=k;lit.count=h;dash.count=y
 for(const o of [shade,glow,dash])o.instanceMatrix.needsUpdate=true
 send(moving)
}
return {live,extra:[],drop,parked,parkedIndex,strays,reset,move,restoreParked,stopDriving,promote,retire,show,draw,drawParked}
})()
