// Analog cluster and interactive map. Canvas sizes are CSS pixels scaled for the display.
const hudFont='Bahnschrift, "DIN Alternate", "Arial Narrow", Arial, sans-serif'
const signal='#ff3b2f',routeColor='#ffd21f'
function fit(canvas){
  const ratio=Math.min(devicePixelRatio||1,2),w=canvas.clientWidth,h=canvas.clientHeight
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
  }
  const ctx=canvas.getContext('2d')
  ctx.setTransform(ratio,0,0,ratio,0,0)
  return {ctx,w,h}
}
function write(ctx,s,x,y,size,color='#fff',weight=600){
  ctx.font=weight+' '+size+'px '+hudFont;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle=color;ctx.fillText(s,x,y)
}

const topSpeed=260,dialStart=Math.PI*.75,dialSweep=Math.PI*1.5
const dialAngle=v=>dialStart+dialSweep*clamp(v,0,1)
let face=null
// The dial is drawn on a 300 unit square centred on the needle.
function dialFace(size){
  if(face?.width===size)return face
  face=document.createElement('canvas');face.width=face.height=size
  const g=face.getContext('2d')
  g.scale(size/300,size/300);g.translate(150,150)
  const glass=g.createRadialGradient(0,0,30,0,0,148)
  glass.addColorStop(0,'#0b0d11f5');glass.addColorStop(.8,'#0b0d11d8');glass.addColorStop(1,'#0b0d1190')
  g.fillStyle=glass;g.beginPath();g.arc(0,0,148,0,7);g.fill()
  for(const [from,to,color] of [[0,1,'#ffffff24'],[6500/7200,1,'#ff3b2f99']]){
    g.beginPath();g.arc(0,0,141,dialAngle(from),dialAngle(to));g.strokeStyle=color;g.lineWidth=7;g.stroke()
  }
  for(let v=0;v<=topSpeed;v+=5){
    const a=dialAngle(v/topSpeed),major=v%20===0,x=Math.cos(a),y=Math.sin(a)
    const inner=major?112:v%10===0?119:123
    g.beginPath();g.moveTo(x*inner,y*inner);g.lineTo(x*129,y*129)
    g.strokeStyle=major?'#fff':'#ffffff80';g.lineWidth=major?3:1.3;g.stroke()
    if(major)write(g,v,x*95,y*95,v%40?14:19,v%40?'#ffffffa8':'#fff')
  }
  return face
}
function drawDial(c,speed){
  const canvas=$('dial')
  if(!canvas.clientWidth)return
  const {ctx,w}=fit(canvas)
  ctx.clearRect(0,0,w,w)
  ctx.drawImage(dialFace(canvas.width),0,0,w,w)
  ctx.save();ctx.scale(w/300,w/300);ctx.translate(150,150)
  const revs=dialAngle(c.rpm/7200),hot=c.rpm>6300
  ctx.beginPath();ctx.arc(0,0,141,dialStart,revs)
  ctx.strokeStyle=hot?signal:'#fff';ctx.lineWidth=7;ctx.stroke()
  ctx.save();ctx.rotate(dialAngle(speed/topSpeed))
  ctx.shadowColor='#ff3b2faa';ctx.shadowBlur=12
  ctx.beginPath();ctx.moveTo(36,-4);ctx.lineTo(125,-1.3);ctx.lineTo(125,1.3);ctx.lineTo(36,4);ctx.closePath()
  ctx.fillStyle=signal;ctx.fill();ctx.restore()
  ctx.beginPath();ctx.arc(0,0,39,0,7);ctx.fillStyle='#14171d';ctx.fill()
  ctx.strokeStyle=hot?signal:'#ffffff3d';ctx.lineWidth=hot?4:2;ctx.stroke()
  // Pedal travel sits either side of the digital readout.
  for(const [side,value,color] of [[-1,c.brake,signal],[1,c.gas,'#fff']]){
    ctx.beginPath();ctx.roundRect(side*54-3,84,6,30,3);ctx.fillStyle='#ffffff26';ctx.fill()
    ctx.beginPath();ctx.roundRect(side*54-3,114-30*value,6,30*value,3);ctx.fillStyle=color;ctx.fill()
  }
  ctx.restore()
}

// Map coordinates are x east and s north in metres.
const mapView={open:false,x:0,s:0,scale:2.6,mini:1.35,drag:null,waypoint:null,resume:false}
const mapLimits=inDistrict?district.limits:{x:[-146,108],s:[-100,1800]}
function guide(c){
  const goal=mission?.goal(),to=goal?.to||mapView.waypoint,from=[c.x,c.s]
  if(!to)return null
  if(!inDistrict)return {path:[from,to],length:Math.hypot(to[0]-c.x,to[1]-c.s)}
  // Search again only a few times a second.
  const now=performance.now()
  if(mapView.route?.to!==to||now-mapView.route.at>400)mapView.route={to,at:now,...district.navigate(from,to,c.yaw)}
  return mapView.route
}
function line(ctx,points,color,width){
  ctx.beginPath()
  for(const [x,s] of points)ctx.lineTo(x,-s)
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin=ctx.lineCap='round';ctx.stroke()
}
function drawGround(ctx,c){
  if(!inDistrict){
    ctx.fillStyle='#2b3038';ctx.fillRect(-146,-1800,254,1900)
    line(ctx,[[0,-95],[0,1795]],'#59616d',12)
    for(let s=0;s<=1800;s+=100)line(ctx,[[-6,s],[6,s]],'#ffffff90',.8)
    ctx.fillStyle='#3d6f93';ctx.fillRect(25,-180,12,130)
    ctx.fillStyle='#777e8a';ctx.fillRect(65,-140,16,120)
    line(ctx,[[-23,110],[-23,385]],'#8c94a0',3);line(ctx,[[50,0],[50,60]],'#8c94a0',3)
    for(const r of [30,45.72]){ctx.beginPath();ctx.arc(-82,-50,r,0,7);ctx.strokeStyle='#8c94a0';ctx.lineWidth=1.6;ctx.stroke()}
    return
  }
  const view=ctx.getTransform(),scale=Math.hypot(view.a,view.b),ratio=ctx.canvas.width/ctx.canvas.clientWidth
  // Centre of the view in map coordinates.
  const p=view.inverse().transformPoint({x:ctx.canvas.width/2,y:ctx.canvas.height/2})
  district.plan(ctx,scale/ratio,[p.x,-p.y,Math.hypot(ctx.canvas.width,ctx.canvas.height)/2/scale])
  if(scale/ratio<.8)return
  const seen=new Set()
  for(const {node,heading,lit,i} of district.robots){
    const key=node+','+heading
    if(!lit||seen.has(key))continue
    seen.add(key)
    const [x,s]=streets.nodes[node]
    if(Math.hypot(x-p.x,s+p.y)>260)continue
    ctx.beginPath();ctx.arc(x-Math.sin(heading)*8,-s+Math.cos(heading)*8,1.9,0,7)
    ctx.fillStyle=['#ff4b3e','#ffbe2e','#4fe08a'][i];ctx.fill()
  }
}
function drawNames(ctx,scale,heading){
  const upright=(s,x,y,size,color)=>{
    ctx.save();ctx.translate(x,-y);ctx.rotate(heading);ctx.scale(1/scale,1/scale)
    ctx.lineWidth=4;ctx.strokeStyle='#15181dd0';ctx.lineJoin='round'
    ctx.font='600 '+size+'px '+hudFont;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.strokeText(s,0,0);ctx.fillStyle=color;ctx.fillText(s,0,0);ctx.restore()
  }
  if(!inDistrict){
    // Stagger the neighbouring start names.
    stations.forEach(([name,x,s],i)=>upright(name,i===1?-82:x,i===1?50:s-(i%2?8:16),13,'#fff'))
    return
  }
  // Main roads claim space first. Names that would overlap are left out.
  const taken=[],m=ctx.getTransform(),ratio=ctx.canvas.width/ctx.canvas.clientWidth
  for(const {name,x,s,e} of district.labels){
    if(scale<(e.rank>=3?.3:.95))continue
    const p=m.transformPoint({x,y:-s}),px=p.x/ratio,py=p.y/ratio,w=name.length*3.6+6
    if(px<0||py<0||px>ctx.canvas.clientWidth||py>ctx.canvas.clientHeight||taken.some(q=>Math.abs(q[0]-px)<q[2]+w&&Math.abs(q[1]-py)<17))continue
    taken.push([px,py,w]);upright(name,x,s,12,'#fff')
  }
}
function drawRoute(ctx,scale,route){
  if(!route)return
  line(ctx,route.path,'#15181d',9/scale+1.4);line(ctx,route.path,routeColor,5.5/scale+1)
}
function pin(ctx,scale,heading,[x,s]){
  ctx.save();ctx.translate(x,-s);ctx.rotate(heading);ctx.scale(1/scale,1/scale)
  ctx.beginPath();ctx.arc(0,-17,9,Math.PI*.83,Math.PI*.17);ctx.lineTo(0,0);ctx.closePath()
  ctx.fillStyle=routeColor;ctx.fill();ctx.strokeStyle='#15181d';ctx.lineWidth=2;ctx.stroke()
  ctx.beginPath();ctx.arc(0,-17,3.4,0,7);ctx.fillStyle='#15181d';ctx.fill();ctx.restore()
}
function token(ctx,{text,color,ink},r=11){
  ctx.beginPath();ctx.arc(0,0,r,0,7);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#15181d';ctx.lineWidth=2;ctx.stroke();write(ctx,text,0,1,r*1.4,ink,700)
}
function drawMission(ctx,scale,heading){
  for(const q of mission?.icons()||[]){ctx.save();ctx.translate(q.x,-q.s);ctx.rotate(heading);ctx.scale(1/scale,1/scale);token(ctx,q);ctx.restore()}
}
function drawActors(ctx,scale,c){
  if(inDistrict)for(const {body:b} of district.traffic.live){
    ctx.save();ctx.translate(b.x,-b.s);ctx.rotate(b.yaw)
    ctx.fillStyle='#fff';ctx.fillRect(-1.5,-3,3,6);ctx.restore()
  }
  ctx.save();ctx.translate(c.x,-c.s);ctx.rotate(c.yaw);ctx.scale(1/scale,1/scale)
  shape(ctx,[[0,-14],[10,11],[0,6],[-10,11]],signal,'#fff',2.4);ctx.restore()
}
function drawMini(c,route){
  const canvas=$('map')
  if(!canvas.clientWidth)return
  const {ctx,w,h}=fit(canvas),scale=mapView.mini*w/220
  ctx.fillStyle='#22262d';ctx.fillRect(0,0,w,h)
  const cy=h*.64
  ctx.save();ctx.translate(w/2,cy);ctx.rotate(-c.yaw);ctx.scale(scale,scale);ctx.translate(-c.x,c.s)
  drawGround(ctx,c);drawRoute(ctx,scale,route)
  if(inDistrict&&scale>.6)drawNames(ctx,scale,c.yaw)
  if(mapView.waypoint)pin(ctx,scale,c.yaw,mapView.waypoint)
  drawMission(ctx,scale,c.yaw);drawActors(ctx,scale,c);ctx.restore()
  // Hold north and an off-screen waypoint at the frame edge.
  const rim=(angle,draw)=>{
    const x=Math.sin(angle),y=-Math.cos(angle)
    const reach=Math.min((w/2-15)/Math.abs(x||1e-6),(y<0?cy-15:h-cy-15)/Math.abs(y||1e-6))
    ctx.save();ctx.translate(w/2+x*reach,cy+y*reach);draw(reach);ctx.restore()
  }
  rim(-c.yaw,()=>{
    ctx.beginPath();ctx.arc(0,0,10,0,7);ctx.fillStyle='#15181d';ctx.fill();write(ctx,'N',0,1,13)
  })
  for(const q of mission?.icons()||[]){
    const d=Math.hypot(q.x-c.x,q.s-c.s)*scale
    rim(Math.atan2(q.x-c.x,q.s-c.s)-c.yaw,reach=>{if(d>reach)token(ctx,q,9)})
  }
  if(mapView.waypoint){
    const [x,s]=mapView.waypoint,d=Math.hypot(x-c.x,s-c.s)*scale
    rim(Math.atan2(x-c.x,s-c.s)-c.yaw,reach=>{
      if(d<reach)return
      ctx.beginPath();ctx.arc(0,0,7,0,7);ctx.fillStyle=routeColor;ctx.fill()
      ctx.strokeStyle='#15181d';ctx.lineWidth=2;ctx.stroke()
    })
  }
}
function drawAtlas(c,route){
  const {ctx,w,h}=fit($('atlas'))
  ctx.fillStyle='#191c21';ctx.fillRect(0,0,w,h)
  ctx.save();ctx.translate(w/2,h/2);ctx.scale(mapView.scale,mapView.scale);ctx.translate(-mapView.x,mapView.s)
  drawGround(ctx,c);drawRoute(ctx,mapView.scale,route);drawNames(ctx,mapView.scale,0)
  if(mapView.waypoint)pin(ctx,mapView.scale,0,mapView.waypoint)
  drawMission(ctx,mapView.scale,0)
  drawActors(ctx,mapView.scale,c);ctx.restore()
}
function zoomMap(factor,x=0,y=0){
  const old=mapView.scale,next=clamp(old*factor,inDistrict?.2:.25,9)
  mapView.x+=x/old-x/next;mapView.s-=y/old-y/next;mapView.scale=next
}
function zoomMini(factor){mapView.mini=clamp(mapView.mini*factor,.45,4)}
function setWaypoint(point){
  mapView.waypoint=point&&[clamp(point[0],...mapLimits.x),clamp(point[1],...mapLimits.s)]
  // Mark the spot on the road that the route reaches.
  if(point&&inDistrict)mapView.waypoint=district.navigate([c.x,c.s],mapView.waypoint,c.yaw).path.at(-1)
  $('clearRoute').hidden=!point
}
function toggleMap(open=!mapView.open){
  if(open===mapView.open)return
  mapView.open=open;$('atlasPanel').hidden=!open
  keys.clear();pendingShift=0
  if(open){
    mapView.resume=!paused;paused=true
    const {clientWidth:w,clientHeight:h}=$('atlas')
    mapView.scale=inDistrict?1:1.6
    mapView.x=c.x;mapView.s=c.s
  }else if(mapView.resume)paused=false
}
// Build the graphics sheet from the option list.
function toggleGraphics(){$('graphics').hidden=!$('graphics').hidden}
{
  const rows=$('choices'),selects={}
  for(const name of Object.keys(quality.presets)){
    const b=document.createElement('button');b.textContent=name;b.dataset.preset=name
    b.onclick=()=>{const smooth=quality.now.smooth;quality.set(quality.presets[name]);if(smooth!==quality.now.smooth)location.reload();b.blur()}
    $('presets').append(b)
  }
  for(const [k,[title,choices]] of Object.entries(quality.options)){
    const label=document.createElement('label'),select=selects[k]=document.createElement('select')
    for(const [value,text] of choices)select.append(new Option(text,value))
    select.onchange=()=>{quality.set({[k]:+select.value});select.blur();if(k==='smooth')location.reload()}
    label.append(title,select);rows.append(label)
  }
  $('card').textContent=quality.card+'  ·  suggested: '+quality.suggested
  quality.listen(now=>{
    for(const k in selects)selects[k].value=now[k]
    for(const b of $('presets').children)b.classList.toggle('active',b.dataset.preset===quality.presetName())
    $('fps').hidden=!now.fps
  })
  $('graphicsButton').onclick=e=>{toggleGraphics();e.currentTarget.blur()};$('closeGraphics').onclick=toggleGraphics
}
function toggleHelp(){$('help').hidden=!$('help').hidden}
function drawHud(o,speed){
  drawDial(o,speed)
  let route=guide(o)
  const goal=mission?.goal()
  if(route&&!goal&&Math.hypot(mapView.waypoint[0]-o.x,mapView.waypoint[1]-o.s)<(inDistrict?9:6)){
    setWaypoint(null);tell('Destination reached');route=null
  }
  $('trip').textContent=route?Math.round(route.length)+' m '+(goal?goal.text:'to waypoint'):'N to open map'
  if(mapView.open)drawAtlas(o,route)
  else drawMini(o,route)
}
{
  const atlas=$('atlas'),mini=$('map')
  const spot=e=>{
    const box=atlas.getBoundingClientRect()
    return [e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2]
  }
  mini.onclick=()=>toggleMap(true)
  mini.addEventListener('wheel',e=>{e.preventDefault();zoomMini(Math.exp(-e.deltaY*.0015))},{passive:false})
  atlas.addEventListener('wheel',e=>{e.preventDefault();zoomMap(Math.exp(-e.deltaY*.0015),...spot(e))},{passive:false})
  atlas.onpointerdown=e=>{
    if(e.button)return
    atlas.setPointerCapture(e.pointerId)
    mapView.drag={x:e.clientX,y:e.clientY,fromX:mapView.x,fromS:mapView.s,moved:false}
  }
  atlas.onpointermove=e=>{
    const d=mapView.drag
    if(!d)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(Math.hypot(dx,dy)>5)d.moved=true
    if(d.moved){
      mapView.x=clamp(d.fromX-dx/mapView.scale,...mapLimits.x)
      mapView.s=clamp(d.fromS+dy/mapView.scale,...mapLimits.s)
    }
  }
  atlas.onpointerup=e=>{
    const d=mapView.drag;mapView.drag=null
    if(!d||d.moved)return
    const [x,y]=spot(e)
    setWaypoint([mapView.x+x/mapView.scale,mapView.s-y/mapView.scale])
  }
  atlas.onpointercancel=()=>mapView.drag=null
  atlas.oncontextmenu=e=>{e.preventDefault();setWaypoint(null)}
  const press=(id,fn)=>$(id).onclick=e=>{fn();e.currentTarget.blur()}
  press('zoomIn',()=>zoomMap(1.4));press('zoomOut',()=>zoomMap(1/1.4))
  press('miniIn',()=>zoomMini(1.35));press('miniOut',()=>zoomMini(1/1.35))
  press('findCar',()=>{mapView.x=c.x;mapView.s=c.s})
  press('clearRoute',()=>setWaypoint(null))
  press('closeMap',()=>toggleMap(false));press('helpButton',toggleHelp);press('closeHelp',toggleHelp)
}
