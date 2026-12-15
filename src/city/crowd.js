// Pedestrians. They are drawn around the camera only and never affect the car, so they need no replay state.
const crowd=(()=>{
const bytes=decode(districtData.peopleBin),buffer=bytes.buffer,{clips,people}=districtData.people
const most=480,near=125
// ---- animation frames for everyone in one texture: a row per frame, three texels per bone ----
const frames=clips.reduce((n,c)=>n+c[1],0),bones=Math.max(...people.map(p=>p.bones)),wide=bones*3,high=frames*people.length
const poses=new Uint16Array(wide*high*4)
people.forEach((p,i)=>{
 const from=new Uint16Array(buffer,p.frames,frames*p.bones*12)
 for(let f=0;f<frames;f++)poses.set(from.subarray(f*p.bones*12,(f+1)*p.bones*12),(i*frames+f)*wide*4)
})
const poseMap=new T.DataTexture(poses,wide,high,T.RGBAFormat,T.HalfFloatType);poseMap.needsUpdate=true
const clipAt={};let first=0
clips.forEach(([name,n],i)=>{clipAt[name]={i,first,n};first+=n})
const limits=[90,160,90]
const kinds=people.map((p,i)=>{
 const map=new T.Texture();map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=4
 const image=new Image();image.onload=()=>{map.image=image;map.needsUpdate=true};image.src='data:image/webp;base64,'+districtData.faces[p.name]
 const material=new T.MeshLambertMaterial({map,alphaTest:.45})
 const pose=s=>{
   s.uniforms.poseMap={value:poseMap}
   s.vertexShader=`uniform sampler2D poseMap;attribute vec4 bone,weight;attribute vec4 act;attribute vec4 wear;varying vec3 vWear;varying float vTile;
   mat4 joint(float b,float row){
     int x=int(b+.5)*3,y=int(row+.5);vec4 a=texelFetch(poseMap,ivec2(x,y),0),c=texelFetch(poseMap,ivec2(x+1,y),0),d=texelFetch(poseMap,ivec2(x+2,y),0);
     return mat4(a.x,c.x,d.x,0.,a.y,c.y,d.y,0.,a.z,c.z,d.z,0.,a.w,c.w,d.w,1.);
   }
   mat4 bodyPose(float row){return joint(bone.x,row)*weight.x+joint(bone.y,row)*weight.y+joint(bone.z,row)*weight.z;}
   `+s.vertexShader
   .replace('#include <uv_vertex>','#include <uv_vertex>\nvTile=position4;vWear=wear.rgb;if(position4<.5&&wear.a>.5)vMapUv+=vec2(.5);')
   .replace('#include <beginnormal_vertex>','mat4 pose=bodyPose(act.x);if(act.z>.001)pose=pose*(1.-act.z)+bodyPose(act.y)*act.z;vec3 objectNormal=mat3(pose)*normal;')
   .replace('#include <begin_vertex>','mat4 stance=bodyPose(act.x);if(act.z>.001)stance=stance*(1.-act.z)+bodyPose(act.y)*act.z;vec3 transformed=(stance*vec4(position*3.2767,1.)).xyz;')
   s.vertexShader='attribute float position4;\n'+s.vertexShader
 }
 material.onBeforeCompile=s=>{
   pose(s)
   s.fragmentShader='varying vec3 vWear;varying float vTile;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
     if(vTile<1.5)diffuseColor.a=1.;
     // Tint cloth only: skin keeps its warm hue.
     float warm=smoothstep(.06,.2,diffuseColor.r-diffuseColor.b);
     if(vTile<.5)diffuseColor.rgb*=mix(vWear,vec3(1.),warm);`)
 }
 const cast=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});cast.onBeforeCompile=s=>{pose(s);s.vertexShader=s.vertexShader.replace('vTile=position4;vWear=wear.rgb;if(position4<.5&&wear.a>.5)vMapUv+=vec2(.5);','')}
 const raw=new Int16Array(buffer,p.pos,p.count*4),tile=new Float32Array(p.count)
 for(let k=0;k<p.count;k++)tile[k]=raw[k*4+3]
 const shared={position:new T.BufferAttribute(raw,4,true),position4:new T.BufferAttribute(tile,1),normal:new T.BufferAttribute(new Int8Array(buffer,p.nor,p.count*4),4,true),
   uv:new T.BufferAttribute(new Uint16Array(buffer,p.uv,p.count*2),2,true),bone:new T.BufferAttribute(new Uint8Array(buffer,p.bone,p.count*4),4),weight:new T.BufferAttribute(new Uint8Array(buffer,p.weight,p.count*4),4,true)}
 const closeup=castData[p.name]
 const lods=(closeup?[...p.lods,null]:p.lods).map((range,l)=>{
   const g=new T.BufferGeometry()
   for(const [k,a] of Object.entries(shared))g.setAttribute(k,a)
   if(!range){
     // Dolly's close-up only. Lift the corners of her mouth and cheeks a few
     // millimetres in bind space, leaving the street pedestrians unchanged.
     const face=raw.slice()
     for(let j=0;j<face.length;j+=4){
       if(face[j+3]!==1||face[j+2]<200)continue
       const x=Math.abs(face[j]),y=face[j+1]
       const lift=(cx,cy,w,h)=>Math.exp(-(((x-cx)/w)**2+((y-cy)/h)**2))
       face[j+1]+=Math.round(32*lift(235,15500,140,125)+14*lift(395,15700,180,165))
     }
     g.setAttribute('position',new T.BufferAttribute(face,4,true))
   }
   const indices=range?new Uint16Array(buffer,...range):new Uint16Array(decode(closeup).buffer)
   g.setIndex(new T.BufferAttribute(indices,1));g.boundingSphere=new T.Sphere(new T.Vector3(),3)
   const most=limits[l]??1,act=new T.InstancedBufferAttribute(new Float32Array(most*4),4),wear=new T.InstancedBufferAttribute(new Float32Array(most*4),4)
   g.setAttribute('act',act);g.setAttribute('wear',wear)
   const o=new T.InstancedMesh(g,material,most);o.frustumCulled=false;o.receiveShadow=true;o.customDepthMaterial=cast;o.count=0;scene.add(o)
   quality.listen(q=>{o.castShadow=q.moving>1})
   return {o,act,wear,most}
 })
 return {...p,index:i,lods}
})
const shade=new T.InstancedMesh(new T.CircleGeometry(.42,12).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.3,depthWrite:false}),900);shade.frustumCulled=false;scene.add(shade)

// ---- pavements ----
const open=e=>e&&!e.fast&&!e.link&&e.rank>0&&!(e.bridge&&e.rank>=5)
const clear=(x,s)=>land.beyondKerb(x,s)>.2&&!barriers.near(x,s).some(w=>{
 const a=Math.sin(w.yaw),b=Math.cos(w.yaw),dx=x-w.x,ds=s-w.s;return Math.abs(dx*b-ds*a)<w.half[0]+.3&&Math.abs(dx*a+ds*b)<w.half[1]+.3
})
const room=new Map()
// Usable pavement width beside an edge, measured out from the kerb.
function depth(e,k){
 const id=e.id*2+(k>0?1:0)
 if(room.has(id))return room.get(id)
 let best=4
 for(let d=e.trim[0]+2;d<e.length-e.trim[1]-2;d+=7){
   let free=0
   for(let o=.5;o<=4;o+=.4){const p=streets.at(e,d,k*(e.width/2+o));if(!clear(p.x,p.s))break;free=o}
   best=Math.min(best,free)
 }
 room.set(id,best);return best
}
// The next pavement when walking round the corner of a block. dir is the direction along the edge, side is right (1) or left.
const sideOf=(w)=>w.k*w.dir
function corner(w){
 const e=w.e,node=w.dir>0?e.b:e.a,right=sideOf(w),end=streets.at(e,w.dir>0?e.length:0),yaw=Math.atan2(end.tx*w.dir,end.ts*w.dir)
 let best=null
 for(const q of streets.arms[node]){
   if(q===e)continue
   const out=q.a===node,p=streets.at(q,out?Math.min(3,q.length):Math.max(0,q.length-3)),turn=wrapAngle(Math.atan2(p.tx*(out?1:-1),p.ts*(out?1:-1))-yaw)*right
   if(!best||turn>best.turn)best={q,turn,dir:out?1:-1}
 }
 if(!best||!open(best.q)||depth(best.q,right*best.dir)<1)return null
 return {e:best.q,dir:best.dir,k:right*best.dir}
}
const people_=[],rand=Math.random
const wears=[[1,1,1],[1,1,1],[.75,.85,1.1],[1.1,.75,.65],[.7,1,.8],[1.15,1.05,.7],[.6,.62,.7],[1.1,.8,1]]
const look=()=>({kind:Math.floor(rand()*kinds.length),wear:[...wears[Math.floor(rand()*wears.length)],+(rand()<.5)],size:.94+rand()*.11,time:rand()*20,ax:0,as:0,side:0,row:0})
// ---- people standing at shops and stalls ----
const groups=new Hash(60,0),place=(x,s,yaw,clip)=>keptClear(x,s,11)||groups.add({...look(),x,s,yaw,clip,still:true},0)
for(const q of stalls){
 const f=[Math.sin(q.yaw),Math.cos(q.yaw)],t=[f[1],-f[0]]
 // The counter runs along the street: the seller stands at the end, buyers on the walking side.
 const at=(u,v)=>[q.x+t[0]*u+f[0]*v,q.s+t[1]*u+f[1]*v]
 place(...at(0,1.95),q.yaw+Math.PI,'idle')
 for(const v of [-.7,.6])if(rand()<.5){const p=at(1.5,v);if(clear(...p))place(...p,Math.atan2(-t[0],-t[1]),rand()<.5?'talk':'idle')}
}
for(const q of shopfronts){
 if(rand()>.34||!clear(q.x,q.s))continue
 const n=1+Math.floor(rand()*3),turn=rand()*6.28
 if(n===1){place(q.x,q.s,q.yaw+(rand()-.5)*1.5,'idle');continue}
 for(let i=0;i<n;i++){const a=turn+i*6.283/n,x=q.x+Math.sin(a)*.62,s=q.s+Math.cos(a)*.62;if(clear(x,s))place(x,s,a+Math.PI,rand()<.7?'talk':'idle')}
}
function start(w,x,s,min){
 for(let tries=0;tries<14;tries++){
   const a=rand()*6.283,r=min+rand()*(near-min),hit=streets.nearest(x+Math.sin(a)*r,s+Math.cos(a)*r,open)
   if(!hit||hit.away>35||rand()>(busy.has(hit.e.street)?1:dense(hit.x,hit.s)?.6:.3))continue
   const e=hit.e,k=rand()<.5?1:-1,free=depth(e,k)
   if(free<1)continue
   const d=clamp(hit.d,e.trim[0]+1,e.length-e.trim[1]-1),p=streets.at(e,d,k*(e.width/2+free*.5)),far=Math.hypot(p.x-x,p.s-s)
   if(far<min||far>near+10)continue
   // Spread out where there is little pavement to share.
   if(people_.reduce((n,q)=>n+(q.seen&&q.e===e&&q.k===k),0)>=e.length/(busy.has(e.street)?2.6:8))continue
   Object.assign(w,{e,k,d,dir:rand()<.5?1:-1,off:.5+rand()*Math.max(.1,free-.7),x:p.x,s:p.s,away:0,turn:null,clip:rand()<.7?'walk':'stroll',pace:.9+rand()*.2,seen:true});w.yaw=Math.atan2(p.tx*w.dir,p.ts*w.dir);return true
 }
 return w.seen=false
}
for(let i=0;i<most;i++)people_.push({...look(),seen:false})
// Sidestep the car's path, towards the shops unless a wall is too close.
function dodge(w,c,ease){
 const a=Math.sin(c.yaw),b=Math.cos(c.yaw),part=(x,s)=>[a*(x-c.x)+b*(s-c.s),b*(x-c.x)-a*(s-c.s)]
 if(Math.abs(w.x-c.x)>45||Math.abs(w.s-c.s)>45){w.ax*=1-ease;w.as*=1-ease;return}
 const [f,r]=part(w.x,w.s),wide=1.75,close=dir=>clamp(1-Math.max(0,dir-2.8-Math.abs(c.v)*.9)/2,0,1)
 const threat=Math.abs(r)<wide&&Math.abs(w.y-c.h)<2.5?close(c.v<0?-f:f)*close(c.v<0?f:-f-.01):0
 if(!threat)w.side=0
 else if(!w.side){
   const fits=k=>!indoors(w.x+b*(k*wide-r),w.s-a*(k*wide-r),.2)
   w.side=r<0?-1:1
   if(!fits(w.side)&&fits(-w.side))w.side*=-1
 }
 const shift=threat?(w.side*wide-r)*threat:0
 w.ax+=(b*shift-w.ax)*ease;w.as+=(-a*shift-w.as)*ease
 const [ff,rr]=part(w.x+w.ax,w.s+w.as)
 if(Math.abs(ff)<2.75&&Math.abs(rr)<1.3&&Math.abs(w.y-c.h)<2.5){const push=(w.side||Math.sign(rr)||1)*1.3-rr;w.ax+=b*push;w.as-=a*push}
}
function walk(w,delta,tick){
 const speed=kinds[w.kind].speeds[clipAt[w.clip].i][1]*w.pace*w.size,p=streets.at(w.e,w.d,w.k*(w.e.width/2+w.off+w.away))
 let dx=p.tx*w.dir,ds=p.ts*w.dir
 if(w.turn){
   // Cross the gap between two pavements in a straight line.
   const q=streets.at(w.turn.e,w.turn.d,w.turn.k*(w.turn.e.width/2+w.turn.off)),X=q.x-w.x,S=q.s-w.s,l=Math.hypot(X,S)
   if(l<.3)Object.assign(w,w.turn,{turn:null,away:0})
   else{w.x+=X/l*Math.min(l,speed*delta);w.s+=S/l*Math.min(l,speed*delta);dx=X/l;ds=S/l}
 }else{
   w.d+=w.dir*speed*delta
   if(w.dir>0?w.d>w.e.length-w.e.trim[1]-.6:w.d<w.e.trim[0]+.6){
     const next=corner(w)
     if(next){const free=depth(next.e,next.k);w.turn={...next,off:Math.min(w.off,Math.max(.5,free-.2)),d:next.dir>0?next.e.trim[0]+.8:next.e.length-next.e.trim[1]-.8}}
     else w.dir*=-1
   }
   if(tick%12===0){
     const ahead=streets.at(w.e,w.d+w.dir*1.1,0),test=o=>{
       const x=ahead.x+ahead.ts*w.k*(w.e.width/2+w.off+o),s=ahead.s-ahead.tx*w.k*(w.e.width/2+w.off+o)
       return !propIndex.near(x,s).some(q=>!q.broken&&Math.hypot(q.x-x,q.s-s)<Math.max(...q.half)+.35)&&!barriers.near(x,s).some(q=>Math.hypot(q.x-x,q.s-s)<.6)
     }
     w.want=[0,.7,-.5,1.3,-1.1].find(o=>w.off+o>.25&&test(o))||0
   }
   w.away+=clamp((w.want||0)-w.away,-.9*delta,.9*delta)
   w.x=p.x;w.s=p.s
 }
 w.yaw+=wrapAngle(Math.atan2(dx,ds)-w.yaw)*(1-Math.exp(-delta*7));w.time+=delta*w.pace
}
const m=new T.Matrix4(),at=new T.Vector3(),q=new T.Quaternion(),size=new T.Vector3(),up=new T.Vector3(0,1,0),view=new T.Vector3()
let fine=1,last=0,tick=0,shown=0,where=[1e9,0],arrived=0
function show(w){
 const k=kinds[w.kind],x=w.x+w.ax,s=w.s+w.as
 if(api.hush&&!api.extras.includes(w)&&hidden(x,s))return
 view.set(x,w.y+1,-s)
 const far=view.distanceTo(cam.position)
 // Skip anyone behind the camera.
 if(far>7&&view.applyMatrix4(cam.matrixWorldInverse).z>1.5)return
 const closeup=k.lods[3]&&far<12&&api.extras.includes(w)
 const l=k.lods[closeup?3:far<8*fine?0:far<26*fine?1:2],i=l.o.count,clip=clipAt[w.clip],long=k.speeds[clip.i][0]
 if(i>=l.most)return
 let f
 if(clip.name==='walk'||clip.i<2)f=(w.time/long%1)*clip.n
 else{const span=clip.i===2?5:6,u=w.time/span%2;f=(u<1?u:2-u)*(clip.n-1)}
 let a=Math.floor(f)%clip.n,b=clip.i<2?(a+1)%clip.n:Math.min(a+1,clip.n-1),row=k.index*frames+clip.first
 let first=row+a,second=row+b,mix=far<26*fine?f-Math.floor(f):0
 const turn=(performance.now()-(w.changed||-1e9))/380
 if(turn<1){second=first;first=w.lastRow;mix=turn*turn*(3-2*turn)}
 else w.row=first
 l.act.setXYZW(i,first,second,mix,0);l.wear.setXYZW(i,...w.wear)
 l.o.setMatrixAt(i,m.compose(at.set(x,w.y,-s),q.setFromAxisAngle(up,Math.PI-w.yaw),size.setScalar(w.size)));l.o.count++
 if(far<60&&shown<900)shade.setMatrixAt(shown++,m.makeTranslation(x,w.y+.03,-s))
}
// Keep passers-by out of a scene and out of the camera's way.
function hidden(x,s){
 const {from,to,r}=api.hush,dx=to.x-from.x,dz=to.z-from.z,t=clamp(((x-from.x)*dx+(-s-from.z)*dz)/(dx*dx+dz*dz||1),0,1)
 return Math.hypot(x-api.hush.x,s-api.hush.s)<r||Math.hypot(x-from.x-t*dx,-s-from.z-t*dz)<1.6
}
// Change what someone is doing, blending from the pose they hold now.
function act(w,clip){if(w.clip!==clip){w.lastRow=w.row||0;w.changed=performance.now();w.clip=clip;w.time=0}}
function draw(c){
 const now=performance.now()/1000,delta=paused?0:clamp(now-last,0,.1),ease=1-Math.exp(-delta*9);last=now;tick++;shown=0;let placing=4
 fine=quality.now.models
 for(const k of kinds)for(const l of k.lods)l.o.count=0
 const jumped=Math.hypot(c.x-where[0],c.s-where[1])>60||tick-arrived<90
 if(Math.hypot(c.x-where[0],c.s-where[1])>60){arrived=tick;placing=most}
 where=[c.x,c.s]
 for(let i=quality.now.people;i<most;i++)people_[i].seen=false
 for(let i=0;i<quality.now.people;i++){
   const w=people_[i],far=w.seen?Math.hypot(w.x-c.x,w.s-c.s):1e9
   if(far>near+15){
     // Finding a pavement is slow, so spread new arrivals over several frames.
     if(tick>3&&placing--<=0){w.seen=false;continue}
     if(!start(w,c.x,c.s,w.born&&!jumped?75:8))continue
   }
   w.born=true;walk(w,delta,tick+i);w.y=land.height(w.x+w.ax,w.s+w.as,w.e.bridge?1e3:undefined);dodge(w,c,ease);show(w)
 }
 const i=Math.floor(c.x/60),j=Math.floor(c.s/60)
 for(let a=i-2;a<=i+2;a++)for(let b=j-2;b<=j+2;b++)for(const w of groups.cells.get(a*100003+b)||[]){
   if(Math.hypot(w.x-c.x,w.s-c.s)>125)continue
   w.y??=land.height(w.x,w.s);w.time+=delta;dodge(w,c,ease);if(w.ax||w.as)w.y=land.height(w.x+w.ax,w.s+w.as);show(w)
 }
 for(const w of api.extras){w.y??=land.height(w.x,w.s);w.time+=delta;if(!api.hush)dodge(w,c,ease);show(w)}
 for(const k of kinds)for(const l of k.lods)if(l.o.count){l.o.instanceMatrix.needsUpdate=l.act.needsUpdate=l.wear.needsUpdate=true}
 shade.count=shown;shade.instanceMatrix.needsUpdate=true
}
const api={draw,walkers:people_,groups,act,extras:[],hush:null}
return api
})()
