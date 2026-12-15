// The street network: edges between junctions, lanes for left-hand traffic, signals and route finding.
const streets=(()=>{
 const {nodes,names,signals}=cityMap
 const rank={motorway:5,trunk:5,primary:4,secondary:4,tertiary:3,residential:2,unclassified:2,living_street:1,busway:0}
 const edges=cityMap.edges.map((e,id)=>{
   const cum=[0]
   for(let i=1;i<e.line.length;i++)cum.push(cum[i-1]+Math.hypot(e.line[i][0]-e.line[i-1][0],e.line[i][1]-e.line[i-1][1]))
   const base=e.kind.replace('_link','')
   return {...e,id,cum,length:cum.at(-1),street:names[e.name],rank:e.fast?5:(rank[base]??2)-(e.kind.includes('_link')?1.5:0),link:e.kind.includes('_link')}
 })
 // Point and heading at a distance along an edge. off is metres to the right.
 function at(e,d,off=0,out={}){
   const {line,cum}=e
   let i=1
   while(i<cum.length-1&&cum[i]<d)i++
   const a=line[i-1],b=line[i],l=cum[i]-cum[i-1]||1e-6,t=(d-cum[i-1])/l,tx=(b[0]-a[0])/l,ts=(b[1]-a[1])/l
   out.x=a[0]+t*l*tx+off*ts;out.s=a[1]+t*l*ts-off*tx;out.tx=tx;out.ts=ts
   return out
 }
 const arms=nodes.map(()=>[])
 const ways=[]
 for(const e of edges){
   const total=e.one?e.lanes:Math.max(2,e.lanes)
   for(const back of e.one?[false]:[false,true]){
     const n=e.one?total:Math.max(1,back?Math.floor(total/2):Math.ceil(total/2))
     const room=e.one?e.width-(e.parking?4.4:.9):e.width/2-(e.parking?2.2:.35),lw=Math.min(3.5,room/n)
     const line=back?[...e.line].reverse():e.line,cum=back?e.cum.map(c=>e.length-c).reverse():e.cum
     const first=e.one?-n*lw/2:-n*lw
     const w={id:ways.length,edge:e,back,line,cum,length:e.length,lanes:Array.from({length:n},(_,k)=>first+(k+.5)*lw),lw,
       from:back?e.b:e.a,to:back?e.a:e.b,start:e.trim[back?1:0],end:e.length-e.trim[back?0:1],
       speed:e.fast?20.5:e.link?11.5:[6,8,10.5,13,14.5,20][Math.floor(e.rank)]}
     ways.push(w)
   }
 }
 for(const e of edges){arms[e.a].push(e);if(e.b!==e.a)arms[e.b].push(e)}
 const into=nodes.map(()=>[]),outof=nodes.map(()=>[])
 for(const w of ways){into[w.to].push(w);outof[w.from].push(w)}
 const bearing=(w,end)=>{const p=at(w,end?w.length-Math.min(4,w.length/2):Math.min(4,w.length/2));return Math.atan2(p.tx,p.ts)}
 for(const w of ways){w.enter=bearing(w,false);w.leave=bearing(w,true)}
 const phase=(time,axis)=>{
   const n=(time+axis*12)%24
   return n<9?2:n<11?1:0
 }
 const groups=new Map(),signal=new Map()
 for(const [node,g] of signals){
   if(!groups.has(g)){
     const top=[...into[node],...outof[node]].sort((a,b)=>b.edge.rank-a.edge.rank)[0]
     groups.set(g,{main:top?top.leave:0,offset:g*7%24})
   }
   signal.set(node,groups.get(g))
 }
 // Lamp for traffic arriving on a heading: 0 red, 1 amber, 2 green.
 function lamp(node,heading,time){
   const g=signal.get(node)
   return g?phase(time+g.offset,Math.abs(Math.cos(heading-g.main))>.707?0:1):2
 }
 const index=new Hash(40,30)
 for(const e of edges)for(let d=0;d<e.length+9;d+=18){const p=at(e,Math.min(d,e.length));index.add({x:p.x,s:p.s,e},9)}
 // Closest street to a point, preferring the level the car is on.
 function nearest(x,s,filter){
   let best=null
   const seen=new Set()
   for(const {e} of index.near(x,s)){
     if(seen.has(e)||filter&&!filter(e))continue
     seen.add(e)
     for(let i=1;i<e.line.length;i++){
       const [ax,as]=e.line[i-1],[bx,bs]=e.line[i],dx=bx-ax,ds=bs-as,q=dx*dx+ds*ds||1e-9,t=clamp(((x-ax)*dx+(s-as)*ds)/q,0,1)
       const away=Math.hypot(x-ax-t*dx,s-as-t*ds)
       if(!best||away<best.away)best={e,away,d:e.cum[i-1]+t*Math.sqrt(q),x:ax+t*dx,s:as+t*ds}
     }
   }
   return best
 }
 function nearestAny(x,s,filter){
   const hit=nearest(x,s,filter)
   if(hit)return hit
   let best=null
   for(const e of edges){
     if(filter&&!filter(e))continue
     for(let i=0;i<e.line.length;i++){const d=Math.hypot(e.line[i][0]-x,e.line[i][1]-s);if(!best||d<best.away)best={e,away:d,d:e.cum[i],x:e.line[i][0],s:e.line[i][1]}}
   }
   return best
 }
 const drivable=e=>e.rank>0
 const slice=(e,a,b)=>{
   const p=at(e,a),q=at(e,b),mid=e.line.filter((_,i)=>a<b?e.cum[i]>a&&e.cum[i]<b:e.cum[i]>b&&e.cum[i]<a)
   return [[p.x,p.s],...(a<b?mid:mid.reverse()),[q.x,q.s]]
 }
 // Quickest legal route between two points. One-way streets are respected.
 function navigate(from,to,yaw=0){
   const a=nearestAny(...from,drivable),b=nearestAny(...to,drivable)
   const cost=new Float64Array(nodes.length).fill(Infinity),via=new Array(nodes.length),open=[]
   const push=(n,c,w)=>{if(c<cost[n]){cost[n]=c;via[n]=w;open.push([c,n])}}
   const p=at(a.e,a.d),facing=p.tx*Math.sin(yaw)+p.ts*Math.cos(yaw)
   push(a.e.b,a.e.length-a.d+(facing<-.3?70:0),null)
   if(!a.e.one)push(a.e.a,a.d+(facing>.3?70:0),null)
   let direct=Infinity
   if(a.e===b.e&&(b.d>=a.d||!a.e.one))direct=Math.abs(b.d-a.d)+((b.d-a.d)*facing<-3?70:0)
   while(open.length){
     let k=0
     for(let i=1;i<open.length;i++)if(open[i][0]<open[k][0])k=i
     const [c,n]=open[k];open[k]=open.at(-1);open.pop()
     if(c>cost[n])continue
     for(const w of outof[n])if(drivable(w.edge))push(w.to,c+w.length*(12/w.speed)+(Math.cos(w.enter-(via[n]?via[n].leave:w.enter))<.5?9:0),w)
   }
   const viaA=cost[b.e.a]+b.d,viaB=b.e.one?Infinity:cost[b.e.b]+b.e.length-b.d
   let path
   if(direct<=Math.min(viaA,viaB))path=slice(a.e,a.d,b.d)
   else if(Math.min(viaA,viaB)===Infinity)path=[[a.x,a.s],[b.x,b.s]]
   else{
     let n=viaA<=viaB?b.e.a:b.e.b
     path=n===b.e.a?slice(b.e,0,b.d):slice(b.e,b.e.length,b.d)
     while(via[n]){path=[...via[n].line.slice(0,-1),...path];n=via[n].from}
     path=[...slice(a.e,a.d,n===a.e.b?a.e.length:0).slice(0,-1),...path]
   }
   return {path,length:path.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0)}
 }
 // A lane position on a named street near a point, heading as close to yaw as the street allows.
 function spot(name,x,s,yaw,lane=0){
   let best=null
   for(const w of ways){
     if(w.edge.street!==name)continue
     for(let d=w.start+6;d<w.end-6;d+=3){
       const p=at(w,d,w.lanes[Math.min(lane,w.lanes.length-1)]),h=Math.atan2(p.tx,p.ts),score=Math.hypot(p.x-x,p.s-s)+60*(1-Math.cos(h-yaw))
       if(!best||score<best.score)best={score,x:p.x,s:p.s,yaw:h,bridge:w.edge.bridge,way:w,d}
     }
   }
   return best
 }
 return {nodes,edges,ways,arms,into,outof,at,signal,phase,lamp,nearest,navigate,spot,names,drivable}
})()
