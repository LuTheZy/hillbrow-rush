const {spec,sport,dt,createCar,step,roadLoad,walls}=require('../src/car/x5.js')
const assert=require('node:assert/strict')
const full={gas:1,turn:0,brake:0},stop={gas:0,turn:0,brake:1}
function rolling(speed){
 const c=createCar()
 c.v=speed
 c.gear=3
 for(const w of c.wheels)w.omega=speed/spec.radius
 return c
}
let c=createCar(),splits=[.3048,60*.44704,100/3.6,160/3.6],times=[]
while(c.dist<402.336&&c.tick<2400){
 step(c,full)
 if((times.length?c.v:c.dist)>=splits[0]){times.push(c.tick*dt);splits.shift()}
}
function check(name,n,target,tolerance){
 console.log(name,n.toFixed(3))
 assert.ok(Math.abs(n-target)<=tolerance,name+' outside tolerance')
}
check('0-60 mph s',times[1],5,.25)
check('0-100 km/h s',times[2],5.5,.2)
check('Quarter mile s',c.tick*dt,13.7,.3)
check('Exit mph',c.v/.44704,100.5,2)
check('EPA road load at 60 mph N',roadLoad(60*.44704),680,2)
function braking(v,wet=false){
 const c=rolling(v)
 if(wet){c.x=31;c.s=60}
 while(c.v>.01&&c.tick<1800)step(c,stop)
 return c.dist
}
check('60 mph stop m',braking(60*.44704),119*.3048,1.5)
check('100 km/h stop m',braking(100/3.6),40.5,2.5)
check('70 mph stop m',braking(70*.44704),170*.3048,2)
check('Wet 100 km/h stop m',braking(100/3.6,true),81,6)
function circle(kmh,turn,seconds=10){
 const target=kmh/3.6,c=rolling(target)
 c.x=-112
 let integral=0
 for(let i=0;i<seconds/dt;i++){
  const error=target-Math.hypot(c.v,c.u)
  integral+=error*dt
  step(c,{turn,gas:Math.max(0,Math.min(1,error*.7+integral+.08)),brake:0})
 }
 return [c.v*3.6,c.v/c.rate,c.ay/9.81,c.roll,c.u]
}
const slow=circle(50,.62),fast=circle(65,1),pad=circle(71.5,1)
console.log('circles [km/h, radius, g, roll, lateral speed]',slow,fast,pad)
check('50 km/h radius m',slow[1],30,1)
assert.ok(fast[1]>34)
check('Skidpad radius m',pad[1],45.72,1)
check('Skidpad g',pad[2],.89,.035)
function recovery(fps){
 const c=createCar()
 let slide=0
 for(let frame=0;frame<fps*6;frame++){
  for(let j=0;j<120/fps;j++){
   const i=c.tick
   step(c,{gas:+(i<420),turn:i>=370&&i<450?.7:i>=450&&i<500?-.3:0,hand:i>=390&&i<435,brake:0})
   slide=Math.max(slide,Math.abs(c.u))
  }
 }
 assert.ok(slide>2&&Math.abs(c.u)<.1&&Math.abs(c.rate)<.01)
 return c
}
assert.deepEqual(recovery(30),recovery(60))
assert.deepEqual(recovery(60),recovery(120))
for(const x of [49,73]){
 const car=createCar();car.x=x
 let peak=0
 for(let i=0;i<1100;i++){
  step(car,i<385?full:stop)
  peak=Math.max(peak,car.wheels[1].travel-car.wheels[0].travel)
 }
 assert.equal(car.v,0)
 if(x===49)assert.ok(peak>.05&&Math.abs(car.roll)<.001)
 else check('Hill hold pitch',car.pitch,.06,.001)
}
const impact=rolling(100/3.6)
impact.s=1797.5;impact.u=3
step(impact,full)
assert.ok(walls(impact)&&impact.s<=1797.54&&impact.v<0&&impact.u>2)
const reversing=createCar()
reversing.gear=0
for(let i=0;i<180;i++)step(reversing,stop)
assert.ok(reversing.v< -1&&reversing.v> -3)
for(let i=0;i<540;i++)step(reversing,stop)
assert.ok(reversing.v< -5&&reversing.v> -5.5)
for(let i=0;i<120;i++)step(reversing,{...stop,turn:1})
assert.ok(reversing.steer>0&&reversing.rate<0)
for(let i=0;i<240;i++)step(reversing,full)
assert.equal(reversing.v,0)
const bend=rolling(18)
bend.x=-80
for(let i=0;i<350;i++)step(bend,{turn:.85,gas:.25,brake:0})
const lateral=Math.abs(bend.ay)
for(let i=0;i<20;i++)step(bend,{turn:.85,gas:0,brake:1})
assert.ok(bend.ax<-5&&Math.abs(bend.ay)<lateral*.85)
const coast=rolling(35)
coast.gear=5
for(let i=0;i<120;i++)step(coast,stop)
assert.ok(coast.gear<=5)
const manual=createCar(),pull={...full,manual:true}
for(let i=0;i<600;i++)step(manual,pull)
assert.equal(manual.gear,1)
assert.ok(manual.rpm>6800&&manual.rpm<=7000)
step(manual,{...pull,shiftBy:1})
assert.equal(manual.gear,2)
for(let i=0;i<100;i++)step(manual,pull)
step(manual,{...pull,shiftBy:-1})
assert.ok(manual.shiftBlocked&&manual.gear===2)
for(let i=0;i<100;i++)step(manual,{...stop,manual:true})
step(manual,{...pull,shiftBy:-1})
assert.equal(manual.gear,1)
for(let i=0;i<500;i++)step(manual,full)
assert.ok(manual.gear>=3)
// Hillbrow setup: quick to turn, with all four wheels loaded through a flick.
for(const kmh of [30,45,60,90]){
 const car=createCar(sport)
 car.v=kmh/3.6;car.gear=3
 for(const w of car.wheels)w.omega=car.v/sport.radius
 let low=0,high=0,lean=0
 for(let i=0;i<480;i++){
  const turn=i<110?1:i<200?0:i<280?-1:i<340?1:0
  step(car,{turn,gas:i>60?.5:0,brake:i<25?.6:0},sport)
  low=Math.min(low,car.h);high=Math.max(high,car.h);lean=Math.max(lean,Math.abs(car.roll))
  assert.ok(car.wheels.every(w=>w.load>200),'Wheel lift at '+kmh)
 }
 assert.ok(high-low<.01&&lean<.08,'Bounce at '+kmh)
}
const corner=createCar(sport)
corner.v=40/3.6;corner.gear=2
for(const w of corner.wheels)w.omega=corner.v/sport.radius
while(corner.yaw<Math.PI/2&&corner.tick<600)step(corner,{turn:1,gas:.2,brake:0},sport)
check('Hillbrow 90 degree turn from 40 km/h m',corner.s,10,1.5)
// Collisions: momentum is shared by mass, energy never grows, anchors need enough energy.
const {fixed,overlap,separate,strike,shear}=require('../src/car/crash.js')
const slab=(x,s,vs,mass,half=[1,2.4])=>({...fixed(x,s,half),vs,mass,inertia:mass*(half[0]**2+half[1]**2)/3})
for(const offset of [0,.8]){
 const a=slab(offset,0,15,2135),b=slab(0,4.7,-5,1250)
 const momentum=()=>a.mass*a.vs+b.mass*b.vs
 const energy=()=>[a,b].reduce((e,o)=>e+.5*o.mass*(o.vx**2+o.vs**2)+.5*o.inertia*o.rate**2,0)
 const p=momentum(),e=energy(),hit=overlap(a,b)
 separate(a,b,hit);strike(a,b,hit)
 assert.ok(Math.abs(momentum()-p)<1e-6*Math.abs(p)&&energy()<e&&a.vs<15)
 assert.ok(!overlap(a,b)||overlap(a,b).depth<1e-9)
 if(!offset)assert.ok(b.vs>a.vs)
 else assert.ok(Math.abs(a.rate)>.01&&Math.abs(b.rate)>.01)
}
const post=fixed(0,2.45,[.11,.11]),slowCar=slab(0,0,4,2135),fastCar=slab(0,0,14,2135)
assert.equal(shear(slowCar,overlap(slowCar,post),45000,90),null)
assert.equal(slowCar.vs,4)
assert.ok(shear(fastCar,overlap(fastCar,post),45000,90))
check('Speed after felling a robot at 14 m/s',fastCar.vs,12,.5)
console.log('PASS')
