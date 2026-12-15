// Rigid bodies on the ground plane: x east, s north, yaw clockwise from north.
// A body has x, s, yaw, vx, vs, rate, mass, inertia and half extents [right, forward].
const fixed=(x,s,half)=>({x,s,yaw:0,vx:0,vs:0,rate:0,mass:Infinity,inertia:Infinity,half})
const axesOf=yaw=>[[Math.cos(yaw),-Math.sin(yaw)],[Math.sin(yaw),Math.cos(yaw)]]
const along=(a,b)=>a[0]*b[0]+a[1]*b[1]
const limit=(n,l,h)=>Math.min(h,Math.max(l,n))
// Shallowest separating axis. The normal n points from b towards a.
function overlap(a,b){
  const dx=a.x-b.x,ds=a.s-b.s
  if(Math.hypot(dx,ds)>Math.hypot(...a.half)+Math.hypot(...b.half))return null
  const own=axesOf(a.yaw),other=axesOf(b.yaw)
  const reach=(axes,h,n)=>h[0]*Math.abs(along(axes[0],n))+h[1]*Math.abs(along(axes[1],n))
  let depth=Infinity,n,ownAxis
  for(const [i,axis] of [...other,...own].entries()){
    const offset=along(axis,[dx,ds])
    const gap=reach(own,a.half,axis)+reach(other,b.half,axis)-Math.abs(offset)
    if(gap<=0)return null
    if(gap<depth-1e-9){
      const sign=offset<0?-1:1
      depth=gap;n=[axis[0]*sign,axis[1]*sign];ownAxis=i>1
    }
  }
  // Nearest corner in direction d. A flush face averages to its midpoint.
  const corner=(body,axes,d)=>[body.x,body.s].map((p,k)=>axes.reduce((sum,axis,i)=>sum+axis[k]*body.half[i]*limit(along(axis,d)*20,-1,1),p))
  const point=ownAxis?corner(b,other,n):corner(a,own,[-n[0],-n[1]])
  return {n,depth,point}
}
function leverage(body,point,d){
  const twist=(point[1]-body.s)*d[0]-(point[0]-body.x)*d[1]
  return {twist,ease:1/body.mass+twist*twist/body.inertia,speed:body.vx*d[0]+body.vs*d[1]+body.rate*twist}
}
function push(body,d,twist,impulse){
  body.vx+=impulse*d[0]/body.mass;body.vs+=impulse*d[1]/body.mass
  body.rate+=impulse*twist/body.inertia
}
function separate(a,b,{n,depth}){
  const share=b.mass===Infinity?1:a.mass===Infinity?0:b.mass/(a.mass+b.mass)
  a.x+=n[0]*depth*share;a.s+=n[1]*depth*share
  b.x-=n[0]*depth*(1-share);b.s-=n[1]*depth*(1-share)
}
// Equal and opposite impulses along the contact normal, plus scraping friction.
function strike(a,b,hit,bounce=.12,scrape=.3){
  const {n,point}=hit,p=leverage(a,point,n),q=leverage(b,point,n)
  const closing=q.speed-p.speed
  if(closing<=0)return {closing:0,impulse:0}
  const impulse=(1+(closing>1?bounce:0))*closing/(p.ease+q.ease)
  push(a,n,p.twist,impulse);push(b,n,q.twist,-impulse)
  const t=[-n[1],n[0]],u=leverage(a,point,t),w=leverage(b,point,t)
  const drag=limit((w.speed-u.speed)/(u.ease+w.ease),-scrape*impulse,scrape*impulse)
  push(a,t,u.twist,drag);push(b,t,w.twist,-drag)
  return {closing,impulse}
}
// Snap an anchored object when the impact carries enough energy. The body pays
// that energy and then accelerates the loose mass. Returns null if it holds.
function shear(a,hit,energy,mass){
  const p=leverage(a,hit.point,hit.n),closing=-p.speed
  if(closing<=0||.5*closing*closing/p.ease<=energy)return null
  const left=Math.sqrt(closing*closing-2*p.ease*energy)/(1+mass*p.ease)
  const impulse=(closing-left)/p.ease
  push(a,hit.n,p.twist,impulse)
  return {closing,impulse}
}
// Braked tyres: easier to shunt along the wheels than across them.
function skid(body,dt){
  const [right,ahead]=axesOf(body.yaw),slow=(v,g)=>Math.sign(v)*Math.max(0,Math.abs(v)-g*9.81*dt)
  const v=[body.vx,body.vs],r=slow(along(v,right),.75),f=slow(along(v,ahead),.42)
  body.vx=right[0]*r+ahead[0]*f;body.vs=right[1]*r+ahead[1]*f
  body.rate=Math.sign(body.rate)*Math.max(0,Math.abs(body.rate)-.7*9.81*1.1*body.mass/body.inertia*dt)
  body.x+=body.vx*dt;body.s+=body.vs*dt;body.yaw+=body.rate*dt
}
if(typeof module!=='undefined')module.exports={fixed,overlap,separate,strike,shear,skid}
