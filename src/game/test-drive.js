const stations=inDistrict?district.starts:[
 ['Sprint',0,0,'Full throttle • brake after 100 km/h'],
 ['Circle',-112,50,'Follow orange at 50 km/h • outer white 45.72 m'],
 ['Slalom',-23,100,'25 m spacing • follow orange marks'],
 ['Wet',31,0,'Blue strip • 48% grip'],
 ['Kerb',49,0,'Right wheels • 75 mm at 35 m'],
 ['Hill',73,0,'6% grade • stop and hold S']
]
const setup=inDistrict?sport:spec,params={...setup},keys=new Set(),buttons=[]
const compareKotze=inDistrict&&['before','after'].includes(kotzeMode)&&!new URLSearchParams(location.search).has('capture')
let c,previous,station=0,paused=false,record=[],play=null,rows=[],start,braking,warning='',until=0
if(compareKotze){
  station=stations.findIndex(s=>s[0]==='Kotze')
  const spot=reserved[0],x=spot.x-23*Math.sin(spot.yaw)-3.6*Math.cos(spot.yaw),s=spot.s-23*Math.cos(spot.yaw)+3.6*Math.sin(spot.yaw)
  stations[station]=['Kotze',x,s,'Kotze Street · '+kotzeMode,spot.yaw,land.height(x,s)]
  quality.now.fps=1
  $('fps').hidden=false
}
let cameraAngle,shiftDelay,acc=0,dropped=0,last=performance.now(),audio,engine,muted=false
const speedOf=o=>Math.hypot(o.v,o.u)*3.6
// Dense trim that cannot be made out through the tinted glass from outside.
const cabin=[]
body.traverse(o=>{if(/Door_._interior|Dashboard|Tailgate_U_interior/.test(o.name))cabin.push(o)})
const cameras=['Far chase','Close chase','Cockpit']
let cameraMode=0
let manual=false,pendingShift=0
function toggleGearbox(){
  if(play){tell('R to take control');return}
  manual=!manual
  pendingShift=0
  keys.delete('KeyA');keys.delete('KeyD')
  c.manual=manual
  tell(manual?'MANUAL  ·  A − / D +  ·  ← → steer':'AUTOMATIC')
}
$('gearbox').onclick=e=>{toggleGearbox();e.currentTarget.blur()}
function tell(msg){warning=msg;until=performance.now()+1800}
function reset(index=station,replay=null,place=stations[index]){
  station=index
  const [,x,s,hint]=place
  c=createCar(params);c.manual=replay?!!replay[0]?.manual:manual
  pendingShift=0;c.x=x;c.s=s;c.yaw=place[4]||0
  if(inDistrict){
    // Start at rest on the slope, on the right level where roads cross.
    const a=Math.sin(c.yaw),b=Math.cos(c.yaw),level=place[5]+.5
    c.pitch=(ground(x+a*1.4,s+b*1.4,level)-ground(x-a*1.4,s-b*1.4,level))/2.8
    c.roll=(ground(x+b*.8,s-a*.8,level)-ground(x-b*.8,s+a*.8,level))/1.6
    c.h=ground(x,s,level)
  }
  previous={...c}
  shiftDelay=acc=dropped=0;start=braking=null;paused=false
  cameraAngle=c.yaw
  record=[];play=replay;rows=[];keys.clear();warning=''
  $('hint').textContent=hint
  buttons.forEach((b,i)=>b.classList.toggle('active',i===index))
  for(const id of ['launch','quarter','stop'])$(id).textContent='—'
  mission?.onReset()
}
stations.forEach(([name],i)=>{
  const b=document.createElement('button')
  b.textContent=(i+1)+' '+name;b.onclick=()=>{reset(i);b.blur()}
  buttons.push(b);$('stations').append(b)
})
const switchArea=document.createElement('button')
switchArea.textContent=inDistrict?'Proving ground':'Hillbrow'
switchArea.onclick=()=>location.search=inDistrict?'?lab':'?city'
$('stations').append(switchArea)
if(inDistrict){
  document.title='Hillbrow Rush • Johannesburg'
  $('runKeys').innerHTML='<b>1–'+stations.length+'</b> Choose a start'
  document.querySelector('.times').hidden=true
}
for(const key of ['grip','brake','steer','damper','antiRoll','efficiency']){
  const label=document.createElement('label'),slider=document.createElement('input'),value=document.createElement('span')
  slider.type='range';slider.min=70;slider.max=key==='efficiency'?115:130;slider.value=100
  slider.oninput=()=>{value.textContent=slider.value+'%'}
  slider.onchange=()=>{params[key]=setup[key]*slider.value/100;reset();slider.blur()}
  slider.oninput();label.append(key,slider,value);$('tune').append(label)
}
function sound(){
  if(!window.AudioContext)return
  if(!audio){audio=new AudioContext();engine=createEngine(audio)}
  if(audio.state==='suspended')audio.resume()
}
addEventListener('pointerdown',sound)
const columns='tick,time_s,x_m,forward_m,distance_m,speed_kmh,throttle,brake,turn,hand,reverseToggle,gear,rpm,long_g,right_g,yaw_rad,yaw_rad_s,roll_rad,pitch_rad,grip,brakeScale,steerScale,damper,antiRoll,efficiency,'+
 ['FL','FR','RL','RR'].flatMap(id=>['rpm','steer_rad','angle_rad','slip','N','compression_m','Fx_N','Fy_N'].map(k=>id+'_'+k)).join(',')+',manual,shiftBy'
function download(){
  const csv=[columns,...rows.map(r=>r.map(n=>Number(n.toFixed(6))).join(','))].join('\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}))
  a.download='X5-'+stations[station][0]+'-'+Date.now()+'.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
// A repeatable standing start followed by a stop. No speed or position overrides.
function demo(){
  const inputs=Array.from({length:2520},(_,i)=>({
    gas:Number(i<1710),brake:Number(i>=1710),turn:0,hand:false,reverse:false
  }))
  reset(0,inputs)
  tell('Automatic benchmark • R to take control')
}
onkeydown=e=>{
  if(e.repeat||/INPUT|SELECT/.test(e.target.tagName)&&e.code.startsWith('Arrow'))return
  sound()
  if(mission?.key(e))return
  keys.add(e.code)
  if(e.code==='KeyN')toggleMap()
  if(e.code==='KeyH')toggleHelp()
  if(e.code==='KeyO')toggleGraphics()
  if(e.code==='Escape'){toggleMap(false);$('help').hidden=$('graphics').hidden=true}
  const zoom={Equal:1.35,NumpadAdd:1.35,Minus:1/1.35,NumpadSubtract:1/1.35}[e.code]
  if(zoom)mapView.open?zoomMap(zoom):zoomMini(zoom)
  if(mapView.open)return
  if(e.code==='KeyR')reset()
  if(e.code==='KeyP'){paused=!paused;keys.clear();pendingShift=0}
  if(e.code==='KeyG')toggleGearbox()
  if(manual&&!paused&&!play&&c.gear&&(e.code==='KeyA'||e.code==='KeyD')){
    pendingShift=e.code==='KeyD'?1:-1
  }
  if(e.code==='KeyT')$('data').hidden=!$('data').hidden
  if(e.code==='KeyU')$('tune').hidden=!$('tune').hidden
  if(e.code==='KeyM'){muted=!muted;tell(muted?'Sound off':'Sound on')}
  if(e.code==='KeyJ'&&inDistrict)radio.skip()
  if(e.code==='KeyX')download()
  if(e.code==='KeyV'){
    cameraMode=(cameraMode+1)%cameras.length
    tell(cameras[cameraMode])
  }
  if(e.code==='KeyB'&&!inDistrict)demo()
  if(e.code==='KeyL'&&record.length)reset(station,record)
  if(/^Digit[1-6]$/.test(e.code)&&+e.code.slice(-1)<=stations.length)reset(+e.code.slice(-1)-1)
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{paused=true;keys.clear();pendingShift=0;engine?.update(c,false,true)}
const key=(a,b)=>Number(keys.has(a)||keys.has(b))
function controls(){
  const pad=navigator.getGamepads?.()[0],axis=pad?.axes[0]||0
  const turn=key('ArrowRight',manual?null:'KeyD')-key('ArrowLeft',manual?null:'KeyA')||Math.sign(axis)*Math.max(0,(Math.abs(axis)-.09)/.91)**1.5
  const shiftBy=c.shift<=dt&&c.gear?pendingShift:0
  if(shiftBy||!c.gear)pendingShift=0
  const input={gas:key('KeyW','ArrowUp')||pad?.buttons[7]?.value||0,
    brake:key('KeyS','ArrowDown')||pad?.buttons[6]?.value||0,
    hand:!!(keys.has('Space')||pad?.buttons[0]?.pressed),turn,reverse:false,manual,shiftBy}
  // Record the actual direction change so playback and scripted stops stay exact.
  const opposite=c.gear===0?input.gas>0&&!input.brake:input.brake>0&&!input.gas
  if(!opposite||input.hand)shiftDelay=0
  else if(speedOf(c)>.05)shiftDelay=Math.round(.25/dt)
  else if(shiftDelay>0)shiftDelay--
  else input.reverse=true
  return input
}
function tick(){
  if(mission?.before())return
  const input=play?play[c.tick]:mission?mission.control(controls()):controls()
  if(!input){paused=true;play=null;return}
  previous={...c}
  if(input.reverse){
    c.gear=c.gear===0?1:0
    c.shift=c.gas=c.brake=0
  }
  if(record.length<120*300)record.push(input)
  if(!start&&input.gas&&c.gear>0&&speedOf(c)<1)start=c.tick+1
  step(c,input,params)
  if(c.shiftBlocked)tell('Downshift blocked · RPM too high')
  const hit=walls(c)
  if(hit){
    if(hit===true)tell('Wall contact')
    else if(hit.label){
      tell(hit.label)
      if(audio&&!muted)crashSound(audio,hit.speed)
    }
    braking=null
  }
  mission?.after(hit)
  if(mission?.film)return
  const speed=speedOf(c),before=speedOf(previous)
  if(start){
    const time=(c.tick-start+1)*dt
    if(before<100&&speed>=100&&$('launch').textContent==='—')$('launch').textContent=time.toFixed(2)+' s'
    if(c.dist>=402.336&&previous.dist<402.336)$('quarter').textContent=time.toFixed(2)+' s · '+Math.round(speed)+' km/h'
  }
  if(input.brake&&before>=100&&speed<100)braking=previous.dist+(c.dist-previous.dist)*(before-100)/(before-speed)
  if(!input.brake&&speed>1)braking=null
  if(braking!==null&&speed<.3){$('stop').textContent=(c.dist-braking).toFixed(2)+' m';braking=null}
  if(c.tick<=36000)rows.push([c.tick,c.tick*dt,c.x,c.s,c.dist,speed,input.gas,input.brake,input.turn,+input.hand,+input.reverse,
    c.gear,c.rpm,c.ax/gravity,c.ay/gravity,c.yaw,c.rate,c.roll,c.pitch,params.grip,params.brake,params.steer,params.damper,params.antiRoll,params.efficiency,
    ...c.wheels.flatMap(w=>[w.omega*30/Math.PI,w.steer,w.angle,w.slip,w.load,w.travel,w.fx,w.fy]),+c.manual,input.shiftBy||0])
}
function draw(alpha,delta){
  const o={...c}
  for(const k of ['x','s','h','yaw','pitch','roll'])o[k]=previous[k]+alpha*(c[k]-previous[k])
  showCar(o)
  const speed=speedOf(c)
  cameraAngle+=(o.yaw-cameraAngle)*(1-Math.exp(-delta*7))
  const look=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'))
  const back=keys.has('KeyC')
  const target=back?Math.PI:look*Math.PI/2
  document.body.classList.toggle("driver",cameraMode===2&&!target)
  if(cameraMode===2){
    $('projection').textContent=Math.round(speed)
    instruments(o,Math.round(speed))
    if(!target)updateMirror(o)
    // Use the rear window for a clear sightline past the headrests.
    cam.position.set(back?0:-.376,back?1.38:1.365,back?1.86:.18)
    body.localToWorld(cam.position)
    cam.rotation.set((back?-.1:-.18)+(target?0:o.pitch)-(back?o.pitch:0),-o.yaw-target-(back?0:.054),0,'YXZ')
    cam.fov=back?68:65
  }else{
    const close=cameraMode===1
    const side=Number(!back&&look!==0)
    const angle=target?o.yaw+target:cameraAngle
    const a=Math.sin(angle),b=Math.cos(angle)
    const d=close?5.85+speed*.004-side*.55:8.1+speed*.006-side*1.5
    const ahead=(close?3:6)*(1-side)
    // Tilt with the road so that hills stay in view.
    const rise=inDistrict?o.pitch*Math.cos(angle-o.yaw)*.8:0
    cam.position.set(o.x-a*d,o.h-rise*d+(close?2.38-side*.73:3.25-side*1.35),-o.s+b*d)
    if(inDistrict)district.camera(o,cam)
    cam.lookAt(o.x+ahead*a,1.03+o.h+rise*ahead+(inDistrict&&!side?.49:0),-o.s-ahead*b)
    cam.fov=(close?56:51)+speed*.065+(inDistrict&&!side?6:0)
  }
  const filming=mission?.shoot(cam,alpha)
  poseDriver(o,cameraMode===2&&!filming,look,back)
  if(filming)document.body.classList.remove('driver')
  cabin.forEach(o=>o.visible=cameraMode===2||!!filming||quality.now.models>1.5)
  cam.updateProjectionMatrix()
  if(inDistrict){cam.updateMatrixWorld();mission.draw(o,alpha);district.update(mission.focus(o),alpha)}
  kotzeScene?.update(o)
  renderer.render(scene,cam)
  $('notice').textContent=mapView.open?'':paused?'Paused. Press P to resume':performance.now()<until?warning:play?'Replay':''
  $('speed').textContent=Math.round(speed)
  $('rpm').textContent=Math.round(c.rpm)+' rpm';$('gear').textContent=gearLabel(c)
  $('gearbox').textContent=c.manual?'G · MANUAL':'G · AUTO'
  $('gearbox').classList.toggle('active',c.manual)
  $('driveKeys').textContent=c.manual?'↑↓ ←→ drive · A− D+ shift':'WASD / arrows'
  drawHud(o,speed)
  $('gforce').textContent=(c.ax/gravity).toFixed(2)+' g forward\n'+(c.ay/gravity).toFixed(2)+' g side'+(c.damage>.005?'\nDamage '+Math.round(c.damage*100)+'%':'')
  $('run').textContent=inDistrict?district.street(o).toLowerCase().replace(/\b\w/g,x=>x.toUpperCase()):(c.tick>=36000?'Log full':stations[station][0])+', '+c.dist.toFixed(0)+' m'
  $('radius').textContent=Math.abs(c.rate)>.025&&speed>5?(speed/3.6/Math.abs(c.rate)).toFixed(1)+' m':'—'
  if(!$('data').hidden)$('data').textContent=[
   '120 Hz   '+(c.tick*dt).toFixed(2)+' s    lost '+dropped.toFixed(2)+' s',
   'Yaw '+(c.rate*57.296).toFixed(1)+'°/s    Roll '+(c.roll*57.296).toFixed(1)+'°',
   'Gas '+Math.round(c.gas*100)+'%   Brake '+Math.round(c.brake*100)+'%',
   '     load N   slip %   angle°   mm',
   ...c.wheels.map((w,i)=>['FL','FR','RL','RR'][i]+[w.load,w.slip*100,w.angle*57.296,w.travel*1000].map((n,j)=>n.toFixed(j===1||j===2?1:0).padStart(8)).join(''))
  ].join('\n')
  engine?.update(c,cameraMode===2,muted||paused)
  radio.update(inDistrict&&mission.mode==='free')
}
let pace=1/60,settled=0,counted=performance.now(),framesDrawn=0
function frame(now){
  const delta=Math.max(0,(now-last)/1000);last=now
  // Trade resolution for smoothness when frames stay slow.
  if(delta<.2){
    pace+=(delta-pace)*.02
    if(++settled>180&&quality.now.adaptive&&pace>1/34&&detail>.65){detail-=.12;settled=0;onresize()}
  }
  if(!paused){
    dropped+=Math.max(0,delta-.2);acc+=Math.min(delta,.2)
    while(acc>=dt&&!paused){tick();acc-=dt}
  }
  draw(paused?1:acc/dt,delta)
  framesDrawn++
  if(now-counted>500){
    if(quality.now.fps)$('fps').textContent=Math.round(framesDrawn*1000/(now-counted))+' fps  '+renderer.domElement.width+' × '+renderer.domElement.height
    counted=now;framesDrawn=0
  }
  requestAnimationFrame(frame)
}
reset();requestAnimationFrame(frame)

