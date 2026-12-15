// Local axes are forward and right. Positive yaw turns right. SI throughout.
const dt=1/120, gravity=9.81
const inDistrict=typeof location!=='undefined'&&!new URLSearchParams(location.search).has('lab')
const spec={
  mass:2135, wheelbase:2.975, track:[1.666,1.685], radius:.366,
  gears:[3.712,5.25,3.36,2.172,1.72,1.316,1,.822,.64], final:3.385,
  height:.64, yawInertia:4100, wheelInertia:2.3, efficiency:.862, frontDrive:.42,
  spring:30000, damper:3300, antiRoll:13500,
  grip:1, brake:1, steer:1, lateral:1.055, longitudinal:.985,
  steerRate:4.6, vectoring:0
}
// Street setup for Hillbrow. The proving ground keeps the measured X5 figures.
const sport={...spec, lateral:1.5, longitudinal:1.15, steer:1.35, steerRate:5,
  yawInertia:3000, vectoring:20000,
  // Extra grip needs a low centre and near-critical damping to keep the inside wheels down.
  height:.45, spring:38000, damper:8500, antiRoll:12800}
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
const approach=(x,y,d)=>x+clamp(y-x,-d,d)
function roadLoad(speed){
  const mph=Math.abs(speed)/.44704
  return 4.44822*(61.9-.35*mph+.03111*mph*mph)
}
function torque(rpm){
  return Math.min(450,250000*30/(Math.PI*rpm))*clamp((7200-rpm)/700,0,1)
}
function createCar(p=spec){
  const wheels=[0,1,2,3].map(i=>({
    front:i<2, f:(i<2?1:-1)*p.wheelbase/2, r:(i%2?1:-1)*p.track[i>>1]/2,
    omega:0, spin:0, travel:0, load:p.mass*gravity/4, angle:0, slip:0, steer:0
  }))
  return {x:0,s:0,h:0,v:0,u:0,yaw:0,rate:0,roll:0,pitch:0,dh:0,dr:0,dp:0,
    ax:0,ay:0,gas:0,brake:0,steer:0,gear:1,rpm:750,shift:0,manual:false,shiftBlocked:false,dist:0,tick:0,damage:0,wheels}
}
const gearLabel=c=>c.gear?(c.manual?'M':'D')+c.gear:'R'
// Test fixtures. The ramp has a 6% grade and a level crest.
// h selects the level where a bridge passes over another road.
function ground(x,s,h){
  if(inDistrict)return district.height(x,s,h)
  if(x>65&&x<81)return .06*clamp(Math.min(s-20,140-s),0,50)*clamp(Math.min(x-65,81-x)/3,0,1)
  if(x>49&&x<51)return .075*clamp(Math.min(s-35,37-s)*4,0,1)
  return 0
}
const slick=(x,s)=>!inDistrict&&x>25&&x<37&&s>50&&s<180
function step(c,input,p=spec){
  const {v,u,rate,wheels}=c, speed=Math.abs(v), M=p.mass, R=p.radius
  const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw)
  const reverse=c.gear===0, dir=reverse?-1:1
  const pedal=reverse?input.brake:input.gas
  const brake=reverse?input.gas:input.brake
  c.gas=approach(c.gas,brake?0:pedal,dt*(reverse&&pedal>c.gas&&!brake?2.5:6))
  c.brake=approach(c.brake,brake,dt*16)
  const lock=(reverse?.46/(1+.022*speed*speed):Math.min(.575,.054+33/(49+speed*speed)))*p.steer
  // The wheels follow the same steering input in either gear and in every view.
  c.steer=approach(c.steer,input.turn*lock,dt*lock*(input.turn?(reverse?2.4:p.steerRate):p.steerRate+1.4))
  c.shift=Math.max(0,c.shift-dt)
  const shaft=speed/R*p.final*30/Math.PI
  let gear=c.gear
  const holdCorner=Math.abs(c.ay)>4&&shaft*p.gears[gear]>1600&&shaft*p.gears[gear]<6300
  c.manual=!!input.manual
  c.shiftBlocked=false
  if(!reverse&&!c.shift){
    if(c.manual){
      const next=clamp(gear+Math.sign(input.shiftBy||0),1,8)
      if(next<gear&&shaft*p.gears[next]>7000)c.shiftBlocked=true
      else gear=next
    }else if(!holdCorner){
      if(!brake&&gear<8&&shaft*p.gears[gear]>2300+c.gas*4200)gear++
      else if(gear>1&&shaft*p.gears[gear-1]<1550+c.gas*4250)gear--
    }
    if(gear!==c.gear)c.shift=.14
  }
  c.gear=gear
  const ratio=p.gears[gear]*p.final
  c.rpm=approach(c.rpm,Math.min(7100,Math.max(750+1650*c.gas,shaft*p.gears[gear])),dt*24000)
  const limiter=c.manual&&!reverse?clamp((7000-shaft*p.gears[gear])/100,0,1):1
  const drive=(1-.35*c.damage)*dir*c.gas*torque(c.rpm)*ratio*p.efficiency*(c.shift>.04?.25:1)*limiter*
    (reverse?.34*clamp((5.5-speed)/1.5,0,1):clamp((67.5-speed)*3,0,1))
  const resistance=roadLoad(speed)+(reverse?2400:220)*(1-c.gas)
  let forward=-resistance*clamp(v*3,-1,1),right=0,moment=0,up=-M*gravity,roll=0,pitch=0
  for(const w of wheels){
    const x=c.x+sin*w.f+cos*w.r,s=c.s+cos*w.f-sin*w.r
    const travel=ground(x,s,c.h)-c.h-c.pitch*w.f-c.roll*w.r
    w.damp=clamp((travel-w.travel)/dt,-1.5,1.5)
    w.travel=travel
    w.surface=slick(x,s)?.48:1
    w.slopeX=(ground(x+.05,s,c.h)-ground(x-.05,s,c.h))*10
    w.slopeS=(ground(x,s+.05,c.h)-ground(x,s-.05,c.h))*10
  }
  for(const [i,w] of wheels.entries()){
    const load=w.load=w.travel<-.14?0:clamp(M*gravity/4+p.spring*w.travel+
      p.damper*w.damp+p.antiRoll*(w.travel-wheels[i^1].travel),0,4*M*gravity/4)
    up+=load
    roll+=load*w.r
    pitch+=load*w.f
    const a=w.steer=w.front?Math.atan2(Math.tan(c.steer),1-w.r*Math.tan(c.steer)/p.wheelbase):0
    const ca=Math.cos(a),sa=Math.sin(a)
    const vx=v-rate*w.r,vy=u+rate*w.f
    const along=ca*vx+sa*vy, across=ca*vy-sa*vx
    const grip=load*w.surface*p.grip*clamp(1.08-.08*load/(M*gravity/4),.8,1.08)
    const limit=grip*p.longitudinal
    const hand=input.hand&&!w.front
    const motor=drive*(w.front?p.frontDrive:1-p.frontDrive)/2
    const braking=hand?5000:c.brake*p.brake*(w.front?3450:1780)
    // Backward Euler on the linear slip region keeps wheel speed stable near rest.
    const k=dt/p.wheelInertia, denom=Math.max(3,Math.abs(along))
    const stiffness=12*limit/denom
    const free=w.omega+k*motor
    const stopped=approach(free,0,k*braking)
    const locked=hand||Math.abs(free+k*R*stiffness*along)<=k*braking
    const predicted=locked?0:(stopped+k*R*stiffness*along)/(1+k*R*R*stiffness)
    const cap=limit*(hand?1:1-.14*Math.min(1,Math.abs(across)/1.8))
    const fx=clamp(stiffness*(predicted*R-along),-cap,cap)
    w.omega=approach(free-k*R*fx,0,k*braking)
    // Idealised ABS and traction control keep rolling wheels near peak slip.
    if(load&&!hand)w.omega=clamp(w.omega,(along-.105*denom)/R,(along+.105*denom)/R)
    w.spin+=w.omega*dt
    w.slip=(w.omega*R-along)/denom
    w.angle=Math.atan2(across,Math.max(2,Math.abs(along)))
    const combined=Math.sqrt(Math.max(0,1-(fx/(limit||1))**2))
    const fy=-grip*p.lateral*Math.tanh(w.angle*(w.front?10:12))*(hand?.1:combined)
    w.fx=fx;w.fy=fy
    const F=fx*ca-fy*sa,Y=fx*sa+fy*ca
    forward+=F-load*(sin*w.slopeX+cos*w.slopeS)
    right+=Y-load*(cos*w.slopeX-sin*w.slopeS)
    moment+=Y*w.f-F*w.r
    pitch+=F*p.height
    roll+=Y*p.height
  }
  // Torque vectoring pulls yaw towards the rate requested by the wheel, within grip.
  if(p.vectoring&&!reverse&&!input.hand&&speed>1){
    const most=p.lateral*p.grip*gravity*.95/speed
    // Ease the request off once the tail runs wide, so a held key cannot spin the car.
    const slide=Math.max(0,-u/Math.max(v,3)*Math.sign(rate)-.08)
    const wanted=clamp(v*Math.tan(c.steer)/p.wheelbase,-most,most)*clamp(1-slide*6,0,1)
    moment+=clamp(p.vectoring*(wanted-rate),-16000,16000)*clamp(speed/5,0,1)
  }
  c.dh+=up/M*dt;c.h+=c.dh*dt
  c.dp+=pitch/3700*dt;c.pitch+=c.dp*dt
  c.dr+=roll/1150*dt;c.roll+=c.dr*dt
  c.ax=forward/M;c.ay=right/M
  // Simcade stability assist. Fade in once body slip exceeds about 7 degrees.
  const assist=input.hand?0:clamp((Math.abs(u)/Math.max(speed,5)-.125)*8,0,1)
  c.rate+=(moment/p.yawInertia-assist*rate*2.6)*dt
  c.v+=(c.ax+rate*u)*dt;c.u+=(c.ay-rate*v)*dt
  // City streets are steep, so the car holds itself once stopped.
  if(!pedal&&Math.abs(c.v)<.075&&Math.abs(c.u)<.1&&(brake||Math.abs(c.ax)<(inDistrict?2.5:.2))){
    c.v=c.u=c.rate=c.ax=c.ay=0
    for(const w of wheels)w.omega=0
  }
  c.yaw+=c.rate*dt
  c.x+=(sin*c.v+cos*c.u)*dt;c.s+=(cos*c.v-sin*c.u)*dt
  c.dist+=Math.hypot(c.v,c.u)*dt;c.tick++
}
// Boundary contact uses the projected extent of the body. Keep tangential speed.
function walls(c){
  if(inDistrict)return district.contact(c)
  const a=Math.sin(c.yaw),b=Math.cos(c.yaw)
  const width=Math.abs(b)+2.46*Math.abs(a),length=Math.abs(a)+2.46*Math.abs(b)
  const x=clamp(c.x,-146+width,108-width),s=clamp(c.s,-100+length,1800-length)
  if(x===c.x&&s===c.s)return false
  let vx=c.v*a+c.u*b,vs=c.v*b-c.u*a
  if((x-c.x)*vx<0)vx*=-.08
  if((s-c.s)*vs<0)vs*=-.08
  c.v=vx*a+vs*b;c.u=vx*b-vs*a;c.x=x;c.s=s
  c.rate*=.7
  for(const w of c.wheels)w.omega=c.v/spec.radius
  return true
}
if(typeof module!=='undefined')module.exports={dt,spec,sport,createCar,step,roadLoad,walls}


