// Static city, part two: road paint, street furniture, trees, landmarks and the upload to the GPU.

// ---- road paint ----
const paintMaterial=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6})
const roadLevel=(e,x,s)=>{const d=e.bridge&&land.deckAt(x,s);return d?d.z+.012:land.base(x,s)}
const white=[.86,.85,.8],yellow=[.9,.62,.1]
// The border option drops a line where another carriageway joins on that side.
function stripe(e,from,to,off,width,color,border){
 for(let d=from;d<to-.05;){
   const end=Math.min(to,d+6),p=streets.at(e,d),q=streets.at(e,end),tile=tileOf(p.x,p.s),b=tile.paint||(tile.paint={p:[],c:[],i:[]}),o=b.p.length/3
   if(border&&!e.bridge){const out=off+Math.sign(off)*1.5;if(land.beyondKerb((p.x+q.x)/2+p.ts*out,(p.s+q.s)/2-p.tx*out)<0){d=end;continue}}
   for(const [m,k] of [[p,-1],[p,1],[q,1],[q,-1]]){
     const x=m.x+m.ts*(off+k*width/2),s=m.s-m.tx*(off+k*width/2);b.p.push(x,roadLevel(e,x,s)+.022,-s);b.c.push(...color)
   }
   b.i.push(o,o+1,o+2,o,o+2,o+3);d=end
 }
}
for(const e of streets.edges){
 const a=e.trim[0],b=e.length-e.trim[1],h=e.width/2
 if(b-a<3||!e.rank)continue
 const fwd=streets.ways.find(w=>w.edge===e&&!w.back),rev=streets.ways.find(w=>w.edge===e&&w.back)
 const dash=(off,on,gap)=>{for(let d=a+1;d<b-1;d+=on+gap)stripe(e,d,Math.min(b-.5,d+on),off,e.fast?.15:.11,white)}
 for(const [w,k] of [[fwd,1],[rev,-1]])if(w)for(let i=0;i+1<w.lanes.length;i++)dash(k*(w.lanes[i]+w.lw/2),e.fast?4.5:3,e.fast?7.5:4.5)
 if(rev)e.rank>=3||scatter(a,e.id)<.4?stripe(e,a,b,0,.12,white):dash(0,3,4)
 if(e.fast){stripe(e,a,b,-h+.55,.14,yellow,true);stripe(e,a,b,h-.55,.14,white,true)}
 else if(e.rank>=2.5&&!e.link)stripe(e,a,b,-h+.35,.1,yellow,true)
 for(const [node,back] of [[e.a,true],[e.b,false]]){
   const w=back?rev:fwd
   if(!streets.signal.has(node)||b-a<14)continue
   const d=back?a:b,dir=back?1:-1,span=(n,m)=>[Math.min(d+dir*n,d+dir*m),Math.max(d+dir*n,d+dir*m)]
   if(streets.arms[node].length>2&&!e.fast)for(let o=-h+.6;o<h-.4;o+=1)stripe(e,...span(.4,3),o,.5,white)
   if(w)stripe(e,...span(4,4.4),(back?-1:1)*(w.lanes[0]+w.lanes.at(-1))/2,w.lanes.length*w.lw,white)
 }
}

// ---- instanced details ----
const cylinder=new T.CylinderGeometry(.5,.5,1,8),sphere=new T.SphereGeometry(.5,5,4),plane=new T.PlaneGeometry(),disc=new T.CircleGeometry(.5,16)
const plainMaterial=new T.MeshLambertMaterial()
// Anchored objects that break: energy to snap the fixing in J, loose mass in kg, height in m.
// A 2.1 tonne car needs about 23 km/h to fell a robot and 37 km/h for a street light.
const kinds={
 robot:{energy:45000,mass:90,tall:4,label:'Robot down'},
 light:{energy:110000,mass:180,tall:9,label:'Street light down'},
 sign:{energy:5000,mass:25,tall:3,label:'Sign down'},
 bin:{energy:1500,mass:45,tall:1.2,label:'Bin hit'},
 stall:{energy:6000,mass:110,label:'Stall wrecked'}
}
const props=[],propIndex=new Hash(12,5)
let parts=null,floorY=0,drawFar=false
const tints=new Map(),tintOf=c=>{if(!tints.has(c))tints.set(c,new T.Color(c));return tints.get(c)}
// Plain colours share one material. Textured pieces bring their own.
function put(x,y,s,w,h,d,look,rot=0,geo=cube,tilt=0){
 const colored=typeof look==='number',material=colored?plainMaterial:look,tile=drawFar?tileOf(x,s):nearTile(x,s),store=tile.batches||(tile.batches=new Map()),key=material.uuid+geo.uuid
 if(!store.has(key))store.set(key,{geo,material,list:[],colors:colored?[]:null})
 const b=store.get(key)
 if(parts)parts.push({batch:b,index:b.list.length})
 b.list.push(new T.Matrix4().compose(new T.Vector3(x,y+floorY,-s),new T.Quaternion().setFromEuler(new T.Euler(tilt,rot,0,'YXZ')),new T.Vector3(w,h,d)))
 if(colored)b.colors.push(tintOf(look))
}
// Collect the instances drawn by build so they can move together later.
function prop(kind,x,s,w,l,build,yaw=0){
 parts=[];floorY=land.height(x,s);build()
 const made={...fixed(x,s,[w,l]),yaw,kind:kinds[kind],name:kind,parts,broken:false,motion:null,low:floorY-1,high:floorY+4,floor:floorY}
 parts=null;floorY=0;props.push(made);propIndex.add(made,Math.hypot(w,l));return made
}
const black=0x202124,grey=0x96938b,robotYellow=0xefa910
const pole=(x,y,s,r,h,m)=>put(x,y,s,r,h,r,m,0,cylinder)
const sign=(x,y,s,w,h,mat,rot=0)=>put(x,y,s,w,h,1,mat,rot,plane)
const streetSigns=new Map()
function signBoard(name,bg='#143e46',fg='#fbf8ed',w=768,h=144){
 const k=name+bg+w
 if(!streetSigns.has(k))streetSigns.set(k,mapped(texture(w,h,c=>{
   rect(c,0,0,w,h,9,bg);rect(c,5,5,w-10,h-10,8,fg);rect(c,10,10,w-20,h-20,6,bg)
   const lines=name.split('\n');lines.forEach((l,i)=>label(c,l,w/2,h*(i+.52)/lines.length,Math.min(h/lines.length*.6,w*1.55/Math.max(8,l.length)),fg,700))
 })))
 return streetSigns.get(k)
}
function roundSign(n){
 const k='limit'+n
 if(!streetSigns.has(k)){
   const m=mapped(texture(128,128,c=>{
     for(const [r,col] of [[64,'#ddd'],[62,'#bd1819'],[49,'white']]){c.beginPath();c.arc(64,64,r,0,7);c.fillStyle=col;c.fill()}
     label(c,String(n),64,69,62,'#18181c',700)
   }));m.alphaTest=.5;streetSigns.set(k,m)
 }
 return streetSigns.get(k)
}
const hazard=mapped(texture(512,64,c=>{
 c.fillStyle='#f7f2df';c.fillRect(0,0,512,64)
 for(let x=-64;x<560;x+=102)shape(c,[[x,0],[x+51,0],[x+12,64],[x-39,64]],'#ca301e')
}))
const cover=mapped(texture(128,128,c=>{
 c.beginPath();c.arc(64,64,63,0,7);c.fillStyle='#2d2c29';c.fill();c.beginPath();c.arc(64,64,56,0,7);c.fillStyle='#5b5956';c.fill();c.clip()
 for(let x=0;x<128;x+=9)for(let y=0;y<128;y+=9)rect(c,x,y,6,6,1,'#3a3a37')
}));cover.alphaTest=.5
// Traffic lights. Lamps live in one mesh and only change colour.
const robotLamps=[],lampMesh=new T.InstancedMesh(disc,new T.MeshBasicMaterial(),3000)
lampMesh.frustumCulled=false
function robot(x,s,heading,node,name){
 const rot=-heading,a=Math.sin(rot),b=Math.cos(rot),heads=[]
 const made=prop('robot',x,s,.11,.11,()=>{
   pole(x,1.92,s,.14,3.84,robotYellow);pole(x,.25,s,.23,.5,black)
   put(x,3.36,s,.51,1.4,.32,black,rot);put(x+.162*a,3.36,s-.162*b,.52,1.4,.02,0xece7d6,rot);put(x+.175*a,3.36,s-.175*b,.47,1.34,.02,0x101314,rot)
   for(let i=0;i<3;i++){
     const y=3.77-i*.41
     put(x+.29*a,y+.16,s-.29*b,.39,.045,.3,black,rot)
     heads.push(robotLamps.length)
     lampMesh.setMatrixAt(robotLamps.length,new T.Matrix4().compose(new T.Vector3(x+.2*a,y+floorY,-s+.2*b),new T.Quaternion().setFromEuler(new T.Euler(0,rot,0)),new T.Vector3(.31,.31,1)))
     robotLamps.push({node,heading,i,made:null,lit:null})
   }
   if(name)sign(x+.1*a,2.32,s-.1*b,2.1,.4,signBoard(name),rot)
 })
 for(const h of heads)robotLamps[h].made=made
}
// Kerbside spots kept free of parked cars and street furniture for the mission scenes.
const reserved=[streets.spot('Kotze Street',-640,-343,-Math.PI/2),streets.spot('Rockey Street',985,579,Math.PI/2)]
const keptClear=(x,s,r)=>reserved.some(p=>Math.hypot(p.x-x,p.s-s)<r)
const onPavement=(x,s)=>land.beyondKerb(x,s)>.25&&!keptClear(x,s,13)
const busy=new Set(['Pretoria Street','Kotze Street','Raleigh Street','Rockey Street','Claim Street','Twist Street','Quartz Street','Edith Cavell Street','Abel Road','Hunter Street','Esselen Street','Van der Merwe Street','Banket Street','Fife Avenue'])
const stalls=[],trees=[],poles=[]
const [px0,ps0,px1,ps1]=cityMap.play,within=(x,s,m=0)=>x>px0-m&&x<px1+m&&s>ps0-m&&s<ps1+m
function stall(x,s,yaw){
 const rot=-yaw,t=[Math.cos(yaw),-Math.sin(yaw)],f=[Math.sin(yaw),Math.cos(yaw)],X=(u,v)=>x+t[0]*u+f[0]*v,S=(u,v)=>s+t[1]*u+f[1]*v
 stalls.push({x,s,yaw})
 prop('stall',x,s,.8,1.45,()=>{
   for(const u of [-.74,.74])for(const v of [-1.4,1.4])pole(X(u,v),1.2,S(u,v),.05,2.3,grey)
   const fabric=choose([0x234b38,0xd67418,0xa62419,0x136c8d,0xe0d8c4,0x2f3f86])
   put(x,2.4,s,2.1,.07,3.3,fabric,rot);put(X(1.03,0),2.24,S(1.03,0),.04,.3,3.3,fabric,rot);put(X(-1.03,0),2.24,S(-1.03,0),.04,.3,3.3,fabric,rot)
   put(x,.42,s,1.05,.78,2.8,0x604631,rot)
   const fruit=random()<.7
   for(let z=0;z<6;z++){
     const v=z*.46-1.15,col=choose([0xe98814,0xd5441c,0x6c8d32,0xd9b92c,0x8a2f3f,0x4f7c2c])
     put(X(0,v),.86,S(0,v),1,.11,.43,fruit?0x9b794d:0x3b5f96,rot)
     if(fruit)for(let n=0;n<9;n++){const u=.8*random()-.4,w=v-.16+random()*.32;put(X(u,w),.96+random()*.07,S(u,w),.14,.13,.14,col,0,sphere)}
     else for(let n=0;n<4;n++)put(X(n*.24-.36,v),1,S(n*.24-.36,v),.2,.18,.34,choose([0x1d2c55,0xc8322d,0xe9e4da,0x2a2a2c,0xe2a83a]),rot)
   }
 },yaw)
}
for(const e of streets.edges){
 const a=e.trim[0]+3,b=e.length-e.trim[1]-3,h=e.width/2,mid=streets.at(e,e.length/2)
 if(!e.rank||b-a<6||!within(mid.x,mid.s,140))continue
 seed=1+(e.id*7919%2147483000)
 const city=dense(mid.x,mid.s),lively=busy.has(e.street)
 if(e.fast){
   // Tall freeway lights stand on the outer verge.
   for(let d=a+12;d<b;d+=38){
     const p=streets.at(e,d,-h-1.35),yaw=Math.atan2(p.tx,p.ts)
     if(e.bridge||land.deckAt(p.x,p.s)||land.beyondKerb(p.x,p.s)<.4)continue
     prop('light',p.x,p.s,.13,.13,()=>{
       pole(p.x,5.6,p.s,.17,11.2,grey)
       put(p.x+p.ts*1.5,11.1,p.s-p.tx*1.5,3.2,.09,.1,grey,-yaw);put(p.x+p.ts*3.1,11.03,p.s-p.tx*3.1,1.2,.16,.4,0x44464a,-yaw)
     })
   }
   continue
 }
 if(e.bridge)continue
 const side=e.id%2?1:-1
 let last=null
 for(let d=a+random()*8;d<b;d+=30){
   const p=streets.at(e,d,side*(h+.65))
   if(!onPavement(p.x,p.s)||land.deckAt(p.x,p.s))continue
   const yaw=Math.atan2(p.tx,p.ts),ix=-p.ts*side,is=p.tx*side
   drawFar=true;prop('light',p.x,p.s,.11,.11,()=>{
     if(city){pole(p.x,4.6,p.s,.135,9.2,grey);pole(p.x,.65,p.s,.22,1.3,black);put(p.x+ix*1.3,9.1,p.s+is*1.3,2.7,.07,.08,grey,-yaw);put(p.x+ix*2.6,9.03,p.s+is*2.6,1.05,.15,.36,0x3a3c40,-yaw)}
     else{pole(p.x,4.4,p.s,.22,8.8,0x5d4a38);put(p.x,8.2,p.s,1.7,.1,.1,0x5d4a38,-yaw);put(p.x+ix*.8,7.3,p.s+is*.8,1.6,.05,.06,grey,-yaw);put(p.x+ix*1.6,7.26,p.s+is*1.6,.6,.12,.26,0xd8d6cc,-yaw)}
   });drawFar=false
   if(!city){
     const y=land.base(p.x,p.s)
     if(last)for(const u of [-.75,0,.75])poles.push([last.x+last.ts*u,last.y+8.3,last.s-last.tx*u,p.x+p.ts*u,y+8.3,p.s-p.tx*u])
     last={...p,y}
   }
 }
 const leafy=scatter(e.id,3)<(city?(lively?.35:.62):.6),jacaranda=scatter(e.name,9)<(city?.12:.4)
 if(leafy)for(const k of [-1,1])for(let d=a+3+random()*5;d<b;d+=city?13:17){
   const p=streets.at(e,d,k*(h+1.15))
   if(random()<.2||!onPavement(p.x,p.s)||land.deckAt(p.x,p.s))continue
   trees.push({x:p.x,s:p.s,size:city?.95+random()*.5:.75+random()*.5,bloom:jacaranda&&random()<.85})
 }
 const treeNear=(x,s,r)=>trees.slice(-80).some(t=>Math.hypot(t.x-x,t.s-s)<r)
 for(const k of [-1,1])for(let d=a+random()*20;d<b;d+=lively?24:58){
   const p=streets.at(e,d,k*(h+.75)),yaw=Math.atan2(p.tx,p.ts),color=choose([0x244733,0x244733,0x2d5d8a,0x454a4d])
   if(!onPavement(p.x,p.s)||random()<.35||treeNear(p.x,p.s,1))continue
   prop('bin',p.x,p.s,.33,.33,()=>{put(p.x,.6,p.s,.6,1.05,.66,color,-yaw);put(p.x,1.16,p.s,.66,.1,.74,black,-yaw)})
 }
 if(lively||city&&random()<.16)for(const k of [-1,1])for(let d=a+6+random()*12;d<b-4;d+=lively?17:40){
   const p=streets.at(e,d,k*(h+1.35))
   if(random()<.42||!onPavement(p.x,p.s)||treeNear(p.x,p.s,2.6)||propIndex.near(p.x,p.s).some(q=>Math.hypot(q.x-p.x,q.s-p.s)<2.4))continue
   stall(p.x,p.s,Math.atan2(p.tx,p.ts)+(k>0?Math.PI:0))
 }
 for(let d=a+12+random()*20;d<b;d+=46){
   const p=streets.at(e,d,(random()-.5)*e.width*.5)
   put(p.x,land.base(p.x,p.s)+.024,p.s,.78,.78,1,cover,0,plane,-Math.PI/2)
 }
 if(e.rank>=3&&b-a>40){
   const p=streets.at(e,a+14,-h-.6),yaw=Math.atan2(p.tx,p.ts)
   if(onPavement(p.x,p.s))prop('sign',p.x,p.s,.05,.05,()=>{pole(p.x,1.5,p.s,.07,3,grey);sign(p.x-p.tx*.05,2.75,p.s-p.ts*.05,.72,.72,roundSign(60),-yaw)})
 }
}
for(const w of streets.ways){
 const end=w.line.at(-1)
 if(!streets.signal.has(w.to)||!w.edge.rank||w.edge.bridge||w.end-w.start<9||!within(end[0],end[1],40))continue
 const h=w.edge.width/2,d=Math.max(w.start+2,w.end-4.6),cross=streets.arms[w.to].find(e=>e!==w.edge&&e.street!==w.edge.street&&e.street)
 for(const k of w.edge.width>8?[-1,1]:[-1]){
   let p=null
   for(const extra of [.55,1.1,1.8]){p=streets.at(w,d,k*(h+extra));if(onPavement(p.x,p.s))break;p=null}
   if(p&&!propIndex.near(p.x,p.s).some(q=>q.name==='robot'&&Math.hypot(q.x-p.x,q.s-p.s)<1))robot(p.x,p.s,Math.atan2(p.tx,p.ts),w.to,k<0&&cross?cross.street:null)
 }
}
lampMesh.count=robotLamps.length
for(let i=0;i<robotLamps.length;i++)lampMesh.setColorAt(i,tintOf(0x151515))
scene.add(lampMesh)
function showLamps(time){
 const state=new Map();let changed=false
 robotLamps.forEach((l,i)=>{
   const k=l.node+','+l.heading
   if(!state.has(k))state.set(k,streets.lamp(l.node,l.heading,time))
   const lit=state.get(k)===l.i&&!l.made.broken
   if(lit!==l.lit){l.lit=lit;changed=true;lampMesh.setColorAt(i,tintOf(l.made.broken?0x050505:lit?[0xff2a18,0xffb01a,0x2cff9a][l.i]:[0x2e0b09,0x2e2208,0x08261a][l.i]))}
 })
 if(changed)lampMesh.instanceColor.needsUpdate=true
}
// Overhead freeway signs, billboards and the limit of the driveable roads.
drawFar=true
function gantry(street,x,s,yaw,lines){
 const q=streets.spot(street,x,s,yaw,0)
 if(!q)return
 const e=q.way.edge,p=streets.at(q.way,q.d),h=e.width/2,y=roadLevel(e,p.x,p.s),rot=-q.yaw
 for(const k of [-1,1]){const u=streets.at(q.way,q.d,k*(h+1));put(u.x,y+3.4,u.s,.3,7.6,.3,grey,rot);post(u.x,u.s,.2,y)}
 put(p.x,y+7,p.s,e.width+2.4,.25,.25,grey,rot)
 lines.forEach((l,i)=>{
   const w=(e.width-.4)/lines.length,u=streets.at(q.way,q.d-.2,-h+w*(i+.5)+.2)
   sign(u.x,y+7.1,u.s,w-.3,1.9,signBoard(l,'#14437e','#f6f6f0',512,240),rot)
 })
}
gantry('Joe Slovo Drive',183,-150,Math.PI,['M31 SOUTH\nEllis Park','Doornfontein'])
gantry('Joe Slovo Drive',175,75,0,['M31 NORTH\nHoughton','Berea\nHillbrow'])
gantry('Joe Slovo Drive',180,620,Math.PI,['M31 SOUTH\nEllis Park','M10\nSaratoga Ave'])
gantry('Joe Slovo Drive',190,-700,0,['M31 NORTH\nBerea','Yeoville\nM18'])
function billboard(x,s,yaw,w,h,lift,text,bg,fg){
 const y=land.base(x,s),rot=-yaw,f=[Math.sin(yaw),Math.cos(yaw)]
 for(const k of [-.32,.32]){const X=x+Math.cos(yaw)*w*k,S=s-Math.sin(yaw)*w*k;pole(X,y+lift/2,S,.4,lift,0x3a3d42);post(X,S,.3,y)}
 put(x,y+lift+h/2,s,w,h,.35,0x2a2c30,rot)
 sign(x-f[0]*.2,y+lift+h/2,s-f[1]*.2,w-.3,h-.3,signBoard(text,bg,fg,1024,Math.round(1024*h/w)),rot)
}
for(const [x,s,yaw,text,bg,fg] of [[203,-60,Math.PI,'PONTE LIVING\nFlats from R2 900','#b5241f','#fff3d6'],[152,180,0,'JOZITEL 5G\nAll network','#101a40','#ffd21f'],[206,480,Math.PI,'KOTA CORNER\nRockey St','#f0a818','#2a1610'],[150,-660,0,'RADIO RIDGE\n94.2','#19593c','#f9f4de']])
 if(land.beyondKerb(x,s)>.5&&!footprints.near(x,s).some(f=>Math.hypot(f.x-x,f.s-s)<12))billboard(x,s,yaw,11,4.6,6.5,text,bg,fg)
for(const [a,b] of [[[px0,ps0],[px1,ps0]],[[px1,ps0],[px1,ps1]],[[px1,ps1],[px0,ps1]],[[px0,ps1],[px0,ps0]]])solidWall(a,b,-500,500,3,false)
for(const e of streets.edges)for(let d=0;d<e.length;d+=1.5){
 const p=streets.at(e,d),q=streets.at(e,Math.min(e.length,d+1.5))
 if(within(p.x,p.s,-3)===within(q.x,q.s,-3))continue
 const r=-Math.atan2(p.tx,p.ts),y=roadLevel(e,p.x,p.s)
 for(let o=-e.width/2;o<e.width/2+1;o+=2.1){const u=streets.at(e,d,o);put(u.x,y+.45,u.s,2,.9,.5,0xd5d1c6,r);for(const k of [-1,1])sign(u.x+p.tx*.27*k,y+.6,u.s+p.ts*.27*k,1.9,.4,hazard,k>0?r+Math.PI:r)}
}
drawFar=false

// ---- trees ----
const leafMap=photo('leaves');leafMap.wrapS=leafMap.wrapT=T.ClampToEdgeWrapping
const leafMaterial=new T.MeshLambertMaterial({map:leafMap,side:T.DoubleSide,alphaTest:.38})
leafMaterial.onBeforeCompile=s=>{
 // Lift the photographed green to a neutral tone so each tree can carry its own colour. Both card faces share one normal.
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','vec4 leaf=texture2D(map,vMapUv);diffuseColor.a=leaf.a;diffuseColor.rgb*=dot(leaf.rgb,vec3(.4,.55,.05))*6.4;')
 .replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
}
function crownGeometry(cards,variant){
 const pos=[],nor=[],uv=[],idx=[];let k=variant*977+31
 const r=()=>{k=k*16807%2147483647;return k/2147483647}
 for(let i=0;i<cards;i++){
   const a=i*2.4,up=(i+.5)/cards,ring=Math.sqrt(Math.max(.05,1-(up*1.5-.62)**2*.9)),c=new T.Vector3(Math.cos(a)*ring*1.75,4.4+up*3.1,Math.sin(a)*ring*1.75)
   const q=new T.Quaternion().setFromEuler(new T.Euler((r()-.5)*1.5,a+r()*1.6,(r()-.5)*.9,'YXZ')),size=2.3+r(),cell=Math.floor(r()*4),o=pos.length/3
   for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     const v=new T.Vector3(x*size*.62,y*size*.62,0).applyQuaternion(q).add(c),n=v.clone().sub(new T.Vector3(0,4.6,0)).normalize()
     pos.push(v.x,v.y,v.z);nor.push(n.x*.7,Math.max(.25,n.y),n.z*.7);uv.push((cell%2+(x+1)*.49+.01)/2,1-((cell>>1)+(1-y)*.49+.01)/2)
   }
   idx.push(o,o+1,o+2,o,o+2,o+3)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx)
 return g
}
function trunkGeometry(variant){
 const pos=[],nor=[],idx=[];let k=variant*577+11
 const r=()=>{k=k*16807%2147483647;return k/2147483647}
 const limb=(from,to,r0,r1)=>{
   const dir=to.clone().sub(from).normalize(),side=new T.Vector3(dir.y,-dir.x,.01).normalize(),other=side.clone().cross(dir),o=pos.length/3
   for(const [c,rad] of [[from,r0],[to,r1]])for(let i=0;i<6;i++){const a=i/6*6.2832,n=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other,Math.sin(a));pos.push(c.x+n.x*rad,c.y+n.y*rad,c.z+n.z*rad);nor.push(n.x,n.y,n.z)}
   for(let i=0;i<6;i++){const j=(i+1)%6;idx.push(o+i,o+6+j,o+j,o+i,o+6+i,o+6+j)}
 }
 const fork=new T.Vector3((r()-.5)*.3,2.5,(r()-.5)*.3);limb(new T.Vector3(0,-.4,0),fork,.23,.16)
 for(let i=0;i<4;i++){
   const a=i*1.57+r(),end=new T.Vector3(Math.cos(a)*1.3,4.7+r()*.8,Math.sin(a)*1.3);limb(fork,end,.12,.065)
   limb(end,end.clone().add(new T.Vector3(Math.cos(a+.5)*.6,1.1,Math.sin(a+.5)*.6)),.06,.025)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setIndex(idx);return g
}
const inRing=(x,s,ring)=>{let o=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[c,d]=ring[j];if((b>s)!==(d>s)&&x<(c-a)*(s-b)/(d-b)+a)o=!o}return o}
const indoors=(x,s,m=0)=>footprints.near(x,s).some(f=>inRing(x,s,f.ring)||m&&f.ring.some(p=>Math.hypot(p[0]-x,p[1]-s)<m))
{
 seed=4711
 for(const [x,s] of cityMap.trees)if(land.beyondKerb(x,s)>.4)trees.push({x,s,size:.8+random()*.6})
 for(const ring of cityMap.parks){
   const xs=ring.map(p=>p[0]),ss=ring.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ss),d=Math.max(...ss)
   for(let i=0,n=Math.min(260,(b-a)*(d-c)/230);i<n;i++){const x=a+random()*(b-a),s=c+random()*(d-c);if(inRing(x,s,ring)&&land.beyondKerb(x,s)>.5&&!indoors(x,s,3)&&!land.deckAt(x,s))trees.push({x,s,size:.9+random()*.9,bloom:random()<.12})}
 }
 // Garden trees behind the houses.
 for(let i=0;i<2600;i++){const x=140+random()*(px1-140),s=ps0+random()*(ps1-ps0);if(land.beyondKerb(x,s)>.5&&!indoors(x,s,2.6)&&!land.deckAt(x,s)&&(streets.nearest(x,s)?.away??99)>10)trees.push({x,s,size:.6+random()*.75,bloom:random()<.16,shrub:random()<.3})}
}
const crowns=[0,1].map(v=>crownGeometry(16,v)),trunks=[0,1].map(trunkGeometry)
const greens=[0x5f7d2c,0x6d8a33,0x4f6f2b,0x7b8c3a,0x587534],blooms=[0x8d6fc4,0x9a7bd0,0x7f63b8]
if(upgradeKotze){
 const p=reserved[0],a=Math.sin(p.yaw),b=Math.cos(p.yaw)
 for(const [along,side,size] of [[-25,7,1.1],[-15,-7,.92],[11,-7.1,1.12],[19,7,1],[33,-7.3,1.1],[39,7,.88]]){
   const x=p.x+along*a+side*b,s=p.s+along*b-side*a
   if(land.beyondKerb(x,s)>.65&&!indoors(x,s,2))trees.push({x,s,size,bloom:along===19||along===-15})
 }
}
trees.forEach((t,i)=>{
 const v=i%2,y=land.height(t.x,t.s),rot=scatter(t.x,t.s)*6.28,h=t.size*(t.shrub?.5:1),tile=tileOf(t.x,t.s),b=tile.batches||(tile.batches=new Map()),tones=t.bloom?blooms:greens
 for(const [kind,geo,material,color] of [['trunk'+v,trunks[v],plainMaterial,t.bloom?0x6a5c4d:0x8b8069],['crown'+v,crowns[v],leafMaterial,tones[i%tones.length]]]){
   if(!b.has(kind))b.set(kind,{geo,material,list:[],colors:[]})
   const q=b.get(kind);q.list.push(new T.Matrix4().compose(new T.Vector3(t.x,y,-t.s),new T.Quaternion().setFromEuler(new T.Euler(0,rot,0)),new T.Vector3(h*(1+.2*v),h,h*(1+.2*v))));q.colors.push(tintOf(color))
 }
 if(!t.shrub)post(t.x,t.s,.2*t.size,y-1)
})
// Overhead lines sag between wooden poles.
for(const [ax,ay,as,bx,by,bs] of poles){
 const tile=nearTile(ax,as),w=tile.wires||(tile.wires=[]);let p=null
 for(let i=0;i<=6;i++){const t=i/6,q=[ax+(bx-ax)*t,ay+(by-ay)*t-2.2*t*(1-t),-(as+(bs-as)*t)];if(p)w.push(...p,...q);p=q}
}

// ---- landmarks ----
{
 const group=new T.Group();scene.add(group)
 const tower=(x,s,y,r,h,m,segments=72)=>{const o=mesh(new T.CylinderGeometry(r,r,h,segments,1),m,group);o.position.set(x,y,-s);o.castShadow=true;return o}
 const cement=new T.MeshLambertMaterial({color:0xb3ada2}),dark=new T.MeshLambertMaterial({color:0x2d2c2b})
 const p=landmarks[1],q=landmarks[2]
 if(p){
   const r=p.reach-.4,floors=54,step=173/floors,y0=p.base,rnd=(i,j)=>scatter(i+.31,j+.77)
   const bands=texture(2048,512,c=>{
     for(let j=0;j<4;j++){
       const y=j*128
       c.fillStyle='#9b9489';c.fillRect(0,y,2048,128)
       for(let i=0;i<64;i++){
         const x=i*32,k=rnd(i,j)
         rect(c,x+3,y+40,26,62,0,'#191d20')
         rect(c,x+4,y+41,k<.4?10:22,60,0,['#8f8a7c','#5d646a','#a39a8d','#3b444c','#74614e','#2a3238'][Math.floor(k*6)])
         rect(c,x+15,y+40,2,62,0,'#b9b5ac');if(rnd(j,i)<.12)rect(c,x+5,y+84,22,15,0,['#b33c30','#dad5c8','#3f6ea0'][i%3])
       }
       rect(c,0,y,2048,26,0,'#aaa398');rect(c,0,y+26,2048,12,0,'#5b5750');rect(c,0,y+104,2048,5,0,'#d0c9bc')
       for(let i=0;i<500;i++)rect(c,rnd(i,j+9)*2048,y+rnd(i+4,j)*128,2,24,0,'#4a443a22')
     }
   })
   bands.wrapS=bands.wrapT=T.RepeatWrapping;bands.repeat.set(1,floors/4);bands.anisotropy=8
   tower(p.x,p.s,y0+173/2,r,173,[new T.MeshLambertMaterial({map:bands}),cement,cement])
   // Slab edges and service shafts give the drum its ribbed outline.
   const slabs=new T.InstancedMesh(new T.CylinderGeometry(r+.42,r+.42,.3,72,1),cement,floors)
   for(let i=0;i<floors;i++)slabs.setMatrixAt(i,new T.Matrix4().makeTranslation(p.x,y0+i*step,-p.s))
   slabs.castShadow=true;slabs.frustumCulled=false;group.add(slabs)
   for(let i=0;i<9;i++){const a=i/9*6.2832,o=mesh(cube,cement,group);o.scale.set(1.5,174,.9);o.position.set(p.x+Math.cos(a)*(r+.2),y0+87,-p.s+Math.sin(a)*(r+.2));o.rotation.y=-a+Math.PI/2}
   const crown=texture(4096,256,c=>{c.fillStyle='#c81d20';c.fillRect(0,0,4096,256);for(let i=0;i<4;i++)label(c,'jozitel',512+i*1024,128,215,'#fff',700)});crown.anisotropy=8
   tower(p.x,p.s,y0+178.5,r+.5,11,[mapped(crown),cement,cement]);tower(p.x,p.s,y0+184.4,r+.8,.9,cement)
   tower(p.x,p.s,(p.low+y0)/2+1,r+1.2,y0-p.low+5,cement)
 }
 if(q){
   const at=(r,h,y,m=cement)=>tower(q.x,q.s,q.base+y,r/2,h,m,32)
   for(const [r,h,y] of [[22,12,6],[8,200,100],[20,24,182],[25,5,199],[12,26,214],[4,30,240],[1.6,18,261]])at(r,h,y)
   for(let i=0;i<6;i++)at(20.4,1.9,173+i*3.6,dark)
   at(25.4,1.6,199,dark)
 }
}

// ---- upload ----
for(const tile of [...farGrid.cells.values(),...nearGrid.cells.values()]){
 if(tile.pile){tile.group.add(tile.pile.mesh());tile.pile=null}
 if(tile.paint){
   const {p,c,i}=tile.paint,g=new T.BufferGeometry(),n=new Float32Array(p.length)
   for(let k=1;k<n.length;k+=3)n[k]=1
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setIndex(i)
   const m=new T.Mesh(g,paintMaterial);m.receiveShadow=true;tile.group.add(m);tile.paint=null
 }
 if(tile.wires){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(tile.wires,3))
   tile.group.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x2a2625})));tile.wires=null
 }
 for(const b of tile.batches?.values()||[]){
   const m=new T.InstancedMesh(b.geo,b.material,b.list.length)
   b.list.forEach((q,i)=>m.setMatrixAt(i,q));b.colors?.forEach((q,i)=>m.setColorAt(i,q))
   m.receiveShadow=b.geo!==plane;m.castShadow=b.geo!==plane
   // Poles and trunks drop out before the buildings do.
   if(tile.size>100&&b.material===plainMaterial){if(!tile.mid){tile.mid=new T.Group();tile.group.add(tile.mid)}tile.mid.add(m)}
   else tile.group.add(m)
   b.mesh=m
 }
 scene.add(tile.group)
}
function showTiles(x,s){
 for(const t of nearGrid.cells.values())t.group.visible=Math.hypot(t.x-x,t.s-s)<quality.now.distance
 for(const t of farGrid.cells.values())if(t.mid)t.mid.visible=Math.max(Math.abs(t.x-x),Math.abs(t.s-s))<126+Math.max(150,quality.now.distance*1.4)
}
