const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1024,height:640}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await page.goto(pathToFileURL(__dirname+'/index.html').href)
 await page.screenshot({path:'preview.png'})
 assert.deepEqual(errors,[])
 await page.keyboard.press('Enter')
 await page.keyboard.down('w')
 await page.keyboard.down('Shift')
 console.log(await page.evaluate(()=>{
   for(let i=0;i<240;i++)drive(1/120)
   render()
   return {z,v,cp,fuel}
 }))
 assert.ok(await page.evaluate(()=>v>0&&z<302&&fuel<100))
 await page.keyboard.press('r')
 assert.ok(await page.evaluate(()=>cp===0&&z>295))
 await page.keyboard.up('w')
 await page.keyboard.up('Shift')
 assert.ok(await page.evaluate(()=>{
   for(const p of route){[x,z]=p;drive(.01)}
   render()
   return cp===-1&&best>0&&!gate.visible&&blocked(35,35)&&!blocked(0,35)
 }))
 await page.keyboard.press('p')
 assert.ok(await page.evaluate(()=>paused))
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await browser.close()}
})()
