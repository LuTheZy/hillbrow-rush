const black=0x11101b,glass=0x272439,head=flat(0xfff4d6),tail=flat(0xff162e)
function car(color,player=false){
  let g=new T.Group()
  scene.add(g)
  const box=(...args)=>part(g,...args)
  box(0,.39,0,2.04,.35,4.46,black)
  box(0,.65,0,2.08,.55,4.42,color)
  box(0,.93,-1.4,1.96,.12,1.58,color)
  box(0,1.12,.13,1.84,.48,1.94,glass)
  box(0,1.17,-.93,1.81,.11,.83,glass).rotation.x=-.58
  box(0,1.16,1.27,1.8,.12,1.04,glass).rotation.x=.49
  box(0,1.39,.08,1.81,.1,1.51,color)
  box(0,.98,1.91,2,.15,.75,color)
  box(0,.79,2.22,2,.31,.06,black)
  box(0,.48,2.26,.5,.18,.035,white)
  for(let s of [-1,1]){
    box(s*.69,.8,2.265,.55,.1,.04,tail)
    box(s*.7,.81,-2.22,.53,.14,.05,head)
    box(s*1.05,1,-.68,.32,.14,.23,black)
    box(s*.92,1.17,1.28,.1,.15,1.1,color).rotation.x=.49
    if(player){
      box(s*.71,1.16,2,.09,.32,.14,black)
      box(s*.76,.32,2.25,.23,.12,.09,0x898691)
    }
    for(let z of [-1.43,1.42]){
      for(let [x,r,m] of [[.96,.398,black],[1.122,.255,0x655971]]){
        box(s*x,.4,z,1,1,1,m,new T.CylinderGeometry(r,r,x<1?.32:.02,16)).rotation.z=Math.PI/2
      }
    }
  }
  if(player){
    box(0,1.33,2,2.27,.07,.33,black)
    box(0,.8,2.26,.9,.038,.04,tail)
    box(0,.23,0,2.15,.09,4.62,black)
  }
  box(0,.043,0,2.23,.015,4.64,new T.MeshBasicMaterial({color:0x100920,transparent:true,opacity:.59}))
  return g
}
const hero=car(0xff4d0b,true),traffic=[]
for(let i=0;i<18;i++){
  const model=car(pick([white,0x3896ad,0xb34155,0xd8ac4a,0x58546a]))
  let axis=i%2,dir=pick([-1,1])
  model.rotation.y=axis?(dir>0?Math.PI:0):-dir*Math.PI/2
  traffic.push({model,axis,dir,lane:120*(i%7-3)+(axis?1:-1)*dir*2.5,t:rand()*720-360,v:8+rand()*8})
}
const route=[[0,240],[0,120],[-120,120],[-240,120],[-240,0],[-240,-120],[-120,-120],[0,-120],[120,-120],[120,0],[240,0],[240,120],[240,240],[120,240],[0,240]]
const gate=new T.Group(),lime=flat(0xc7ff48)
scene.add(gate)
for(let s of [-1,1])part(gate,s*9,4,0,.38,8,.38,lime)
part(gate,0,8,0,18.4,.42,.4,lime)
part(gate,0,4,0,18,8,.15,new T.MeshBasicMaterial({color:0xc7ff48,transparent:true,opacity:.12,depthWrite:false}))
let x,z,yaw,v,heading,fuel,cp=-1,elapsed=0,paused=false,best=0,notice=0,cooldown=0
try{best=Number(localStorage.hillbrowBest)||0}catch{}
const keys=new Set(),down=(...codes)=>codes.some(code=>keys.has(code))
let audio,osc,volume,muted=false
function sound(){
  if(audio||!window.AudioContext)return
  audio=new AudioContext()
  osc=audio.createOscillator();osc.type='triangle'
  volume=audio.createGain();volume.gain.value=0
  osc.connect(volume).connect(audio.destination);osc.start()
}
function tell(msg,seconds=1.6){$('message').textContent=msg;notice=seconds}
function reset(){
  x=-2.5;z=302;yaw=heading=v=0;fuel=100;elapsed=0;cooldown=0
  if(cp>=0)cp=0
  tell('')
}
reset()
function pause(value){
  paused=value;keys.clear();tell(value?'PAUSED  /  P TO RESUME':'')
  if(volume)volume.gain.value=0
}
onblur=()=>pause(true)
onkeydown=e=>{
  if(e.repeat)return
  sound()
  if(e.code==='KeyP'){pause(!paused);return}
  if(paused)pause(false)
  keys.add(e.code)
  if(e.code==='KeyM'){muted=!muted;tell(muted?'SOUND OFF':'SOUND ON',1)}
  if(e.code==='KeyR')reset()
  if(e.code==='Enter'){cp=0;reset();tell('TOWER RUN',1)}
  if(e.code==='Escape'){cp=-1;tell('FREE ROAM')}
}
onkeyup=e=>keys.delete(e.code)
const offset=n=>n-Math.round(n/120)*120
function blocked(a,b,r=1.25){
  return Math.max(Math.abs(a),Math.abs(b))>370-r ||
    Math.min(Math.abs(offset(a)),Math.abs(offset(b)))>10-r
}
function drive(dt){
  notice-=dt
  if(notice<=0)$('message').textContent=''
  if(cp>=0)elapsed+=dt
  const gas=down('KeyW','ArrowUp'),brake=down('KeyS','ArrowDown')
  const turn=Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft'))
  const drift=down('Space'),nitro=gas&&down('ShiftLeft','ShiftRight')&&fuel>0&&v>1
  fuel=nitro?Math.max(0,fuel-30*dt):Math.min(100,fuel+8*dt)
  if(brake)v-=dt*(v>0?32:10)
  else if(gas)v+=dt*(nitro?33:16)
  else v-=Math.sign(v)*Math.min(Math.abs(v),dt*5)
  v=T.MathUtils.clamp(v*Math.exp(-dt*(drift?.95:.21)),-12,Math.max(nitro?67:49,v-dt*13))
  yaw+=turn*dt*Math.min(1,Math.abs(v)/6)*Math.sign(v)*(drift?2.55:1.85-Math.abs(v)*.012)
  const straight=Math.round(yaw/(Math.PI/2))*Math.PI/2
  if(!turn&&!drift&&Math.abs(straight-yaw)<.105)yaw+=(straight-yaw)*(1-Math.exp(-dt*8))
  heading+=(yaw-heading)*(1-Math.exp(-dt*(drift?3.6:13)))
  let dx=Math.sin(heading)*v*dt,dz=-Math.cos(heading)*v*dt
  if(!blocked(x+dx,z))x+=dx
  else v*=.87
  if(!blocked(x,z+dz))z+=dz
  else v*=.87
  cooldown-=dt
  for(let t of traffic){
    t.t+=dt*t.dir*t.v
    if(Math.abs(t.t)>375)t.t=-374*t.dir
    let p=t.model.position
    p.set(t.axis?t.lane:t.t,0,t.axis?t.t:t.lane)
    if(cooldown<=0&&Math.hypot(p.x-x,p.z-z)<2.65){
      v*=-.24;cooldown=1.3;tell('IMPACT',.6)
    }
  }
  if(cp>=0&&Math.hypot(route[cp][0]-x,route[cp][1]-z)<10){
    if(++cp===route.length){
      const record=!best||elapsed<best
      if(record){best=elapsed;try{localStorage.hillbrowBest=best}catch{}}
      tell((record?'NEW BEST  ':'FINISH  ')+elapsed.toFixed(2)+' s',5)
      cp=-1
    }else fuel=Math.min(100,fuel+12)
  }
  if(volume){
    osc.frequency.value=45+(Math.abs(v)%13)*6
    volume.gain.value=muted?0:gas?.065:.022
  }
}
const ctx=$('map').getContext('2d')
function minimap(){
  const c=ctx
  c.fillStyle='#14122bea';c.fillRect(0,0,400,400)
  c.save();c.translate(200,200);c.rotate(-yaw);c.scale(.97,.97);c.translate(-x,-z)
  c.strokeStyle='#686780';c.lineWidth=18;c.beginPath()
  for(let i=-360;i<=360;i+=120){
    c.moveTo(i,-369);c.lineTo(i,369);c.moveTo(-369,i);c.lineTo(369,i)
  }
  c.stroke()
  if(cp>=0){
    c.strokeStyle='#c7ff48';c.lineWidth=6;c.beginPath();c.moveTo(x,z)
    route.slice(cp).forEach(p=>c.lineTo(...p));c.stroke()
    c.fillStyle='white';c.beginPath();c.arc(...route[cp],11,0,7);c.fill()
  }
  c.fillStyle='#ffa563'
  for(let {model} of traffic)c.fillRect(model.position.x-4,model.position.z-4,8,8)
  c.restore()
  c.fillStyle='#66faff';c.strokeStyle='#12122a';c.lineWidth=4;c.beginPath()
  c.moveTo(200,174);c.lineTo(220,220);c.lineTo(200,212);c.lineTo(180,220);c.closePath();c.fill();c.stroke()
}
function render(){
  hero.position.set(x,0,z);hero.rotation.y=-yaw
  let a=Math.sin(heading),b=-Math.cos(heading),distance=7.6
  while(distance>1&&blocked(x-distance*a,z-distance*b,-3))distance-=.25
  camera.position.set(x-distance*a,3.45+(7.6-distance)*.45,z-distance*b)
  camera.lookAt(x+a*9,1.22,z+b*9)
  camera.fov=61+Math.abs(v)*.22;camera.updateProjectionMatrix()
  sky.position.copy(camera.position)
  gate.visible=cp>=0
  if(cp>=0){
    const [u,w]=route[cp],prev=route[cp-1]||[0,302]
    gate.position.set(u,0,w);gate.rotation.y=u===prev[0]?0:Math.PI/2
    let angle=Math.atan2(u-x,z-w)-yaw
    let arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)%8+8)%8]
    $('mode').textContent=arrow+' '+Math.round(Math.hypot(u-x,w-z))+' M  /  '+elapsed.toFixed(2)+' s'
    const next=route[cp+1]
    let cue='FINISH'
    if(next){
      const cross=(u-prev[0])*(next[1]-w)-(w-prev[1])*(next[0]-u)
      cue=cross>0?'RIGHT':cross<0?'LEFT':'STRAIGHT'
    }
    $('hint').textContent=cue+' AT '+(cp+1)+' / '+route.length+'   ·   ESC EXIT'
  }else{
    $('mode').textContent='FREE ROAM'
    $('hint').textContent='[ ENTER ]  TOWER RUN'+(best?'  ·  '+best.toFixed(2)+' s':'')
  }
  $('zone').textContent=z<-160?'NORTH RIDGE':x<-90?'GOLD MARKET':x>90?'EAST PARK':'TOWER DISTRICT'
  $('speed').textContent=String(Math.round(Math.abs(v)*3.6)).padStart(3,'0')
  $('gear').textContent=v<-.1?'R':v<.1?'N':1+Math.floor(v/13)
  $('boost').style.width=fuel+'%'
  minimap()
  renderer.render(scene,camera)
}
let last=performance.now()
function frame(now){
  let dt=Math.min(.1,(now-last)/1000);last=now
  if(!paused){
    while(dt>0){let step=Math.min(dt,1/90);drive(step);dt-=step}
    render()
  }
  requestAnimationFrame(frame)
}
render()
requestAnimationFrame(frame)
