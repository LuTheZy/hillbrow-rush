// Capture the same stopped frame from three angles with the actual game renderer.
const {chromium}=require('playwright-core'),fs=require('node:fs')
const dir='docs/kotze'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:1440,height:810},offline:true})
 p.on('pageerror',e=>{console.error(e);process.exitCode=1})
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1300));process.exitCode=1}})
 await p.addInitScript(()=>{let seed=55;Math.random=()=> (seed=seed*16807%2147483647)/2147483647;window.requestAnimationFrame=()=>0})
 const version=process.argv[2]||'after'
 await p.goto(require('node:url').pathToFileURL(process.cwd()+'/index.html').href+'?kotze='+version+'&capture',{timeout:120000})
 await p.waitForFunction(()=>typeof mission!=='undefined'&&texturesReady,null,{polling:150,timeout:120000})
 await p.evaluate(()=>{
   quality.set({...quality.presets.High,adaptive:0})
   mission.begin();mission.nextBeat()
   for(let i=0;i<60;i++)tick()
   mission.dolly.time=1;mission.lucky.time=2
   draw(1,.016)
 })
 await p.waitForTimeout(800)
 for(const [id,from,to,fov] of [
   ['street',[-7.5,4.1,2.55],[5,.7,1.72],50],
   ['car',[4.9,3.25,1.23],[0,.1,1.08],39],
   ['shops',[6,7.6,1.65],[1,-1.7,1.69],54]
 ]){
 const data=await p.evaluate(({from,to,fov})=>{
   const f=mission.film,k=f.g.side
   const at=([a,b,h])=>[a,b-k+1.3,h]
   f.shot={from:at(from),look:at(to),fov}
   draw(1,.016)
   return renderer.domElement.toDataURL('image/png').split(',')[1]
 },{from,to,fov})
 fs.writeFileSync(dir+'/'+id+'-'+version+'.png',Buffer.from(data,'base64'))
 console.log(id,await p.evaluate(()=>renderer.info.render))
 }
 }finally{await browser.close()}
})()
