// Graphics settings. Loaded before the renderer so that the first frame already uses the saved choice.
const quality=(()=>{
const fine=(window.devicePixelRatio||1)>1.2
// Each option lists its choices as [value, label]. Presets name one value for each.
const options={
 resolution:['Resolution',[[.5,'50%'],[.65,'65%'],[.8,'80%'],[1,'100%'],[1.25,'125%'],[1.5,'150%']]],
 adaptive:['Lower resolution when slow',[[0,'Off'],[1,'On']]],
 smooth:['Edge smoothing (reloads)',[[0,'Off'],[1,'On']]],
 shadows:['Shadow detail',[[0,'Off'],[1536,'Low'],[3072,'High'],[4096,'Ultra']]],
 moving:['Moving shadows',[[0,'Off'],[1,'Vehicles'],[2,'Vehicles and people']]],
 distance:['Street detail distance',[[110,'Near'],[165,'Medium'],[260,'Far'],[400,'Very far']]],
 models:['Model detail',[[.6,'Low'],[1,'Medium'],[1.8,'High'],[3,'Ultra']]],
 traffic:['Traffic (on restart)',[[30,'Light'],[68,'Normal'],[95,'Busy'],[125,'Rush hour']]],
 people:['People',[[70,'Few'],[170,'Normal'],[300,'Busy'],[480,'Packed']]],
 textures:['Texture sharpness',[[2,'Low'],[8,'High'],[16,'Ultra']]],
 fps:['Show frame rate',[[0,'Off'],[1,'On']]]
}
const presets={
 Low:{resolution:.65,adaptive:1,smooth:0,shadows:1536,moving:0,distance:110,models:.6,traffic:30,people:70,textures:2},
 Medium:{resolution:fine?.8:1,adaptive:1,smooth:1,shadows:3072,moving:0,distance:165,models:1,traffic:68,people:170,textures:8},
 High:{resolution:1,adaptive:1,smooth:1,shadows:4096,moving:1,distance:260,models:1.8,traffic:95,people:300,textures:16},
 Ultra:{resolution:1,adaptive:0,smooth:1,shadows:4096,moving:2,distance:400,models:3,traffic:125,people:480,textures:16}
}
function graphicsCard(){
 try{
   const gl=document.createElement('canvas').getContext('webgl2',{powerPreference:'high-performance'}),info=gl.getExtension('WEBGL_debug_renderer_info')
   const name=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER));gl.getExtension('WEBGL_lose_context')?.loseContext()
   return name.replace(/^ANGLE \([^,]*, */,'').replace(/ *(\(0x|Direct3D|OpenGL).*$/,'')
 }catch{return 'Unknown graphics'}
}
const card=graphicsCard()
const suggested=/swiftshader|basic render|llvmpipe/i.test(card)?'Low':/nvidia|geforce|rtx|gtx|quadro|radeon.*(rx|pro)|\barc\b.*\d|apple m/i.test(card)?'High':'Medium'
const now={...presets[suggested],fps:0}
try{
 const saved=JSON.parse(localStorage.getItem('graphics')||'{}')
 for(const [k,[,choices]] of Object.entries(options))if(choices.some(c=>c[0]===saved[k]))now[k]=saved[k]
}catch{}
const listeners=[]
const save=()=>{try{localStorage.setItem('graphics',JSON.stringify(now))}catch{}}
function set(values){Object.assign(now,values);save();for(const f of listeners)f(now)}
const presetName=()=>Object.keys(presets).find(n=>Object.entries(presets[n]).every(([k,v])=>now[k]===v))||'Custom'
return {now,options,presets,card,suggested,set,presetName,listen(f){listeners.push(f);f(now)}}
})()
