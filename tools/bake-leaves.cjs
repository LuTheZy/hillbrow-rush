// Render foliage cards from the Poly Haven tree: node bake-leaves.cjs. Writes assets/city/leaves.webp and bark.webp.
process.chdir(__dirname+'/..')
const {chromium}=require('playwright-core'),fs=require('fs')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'}),page=await browser.newPage()
 page.on('pageerror',e=>console.log(e.message))
 await page.route('http://local/**',r=>{
   const u=decodeURIComponent(new URL(r.request().url()).pathname)
   if(u==='/')return r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'})
   if(!fs.existsSync(process.cwd()+u))return r.fulfill({status:404,body:''})
   r.fulfill({contentType:u.endsWith('.js')?'text/javascript':u.endsWith('.jpg')?'image/jpeg':'application/octet-stream',body:fs.readFileSync(process.cwd()+u)})
 })
 await page.goto('http://local/')
 const out=await page.evaluate(async()=>{
   const T=await import('three'),{GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
   const {scene:tree}=await new GLTFLoader().loadAsync('/assets/city/island_tree_02/island_tree_02.gltf')
   const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(1024,1024);r.setClearColor(0,0)
   const s=new T.Scene();s.add(tree,new T.HemisphereLight(0xffffff,0x9aa080,3.1));const sun=new T.DirectionalLight(0xfff0d8,2.2);sun.position.set(-3,6,4);s.add(sun)
   tree.traverse(o=>{if(o.isMesh&&!/leaves|branches/.test(o.material.name))o.visible=false;if(o.isMesh){o.material.side=T.DoubleSide;o.material.metalness=0}})
   const sheet=document.createElement('canvas');sheet.width=sheet.height=1024;const c=sheet.getContext('2d')
   const views=[[0,2.4,9,1.75,1.7],[9,2.4,1,1.75,1.7],[-6,5,-6,1.3,1.25],[0.1,11,.9,1.7,1.7]]
   views.forEach(([x,y,z,w,h],i)=>{
     const cam=new T.OrthographicCamera(-w*1.35,w*1.35,h*1.35,-h*1.35,.1,40);cam.position.set(x,y,z+.95);cam.lookAt(.05,2.35,.95);r.render(s,cam)
     c.drawImage(r.domElement,i%2*512+3,(i>>1)*512+3,506,506)
   })
   // Bleed leaf colour under the transparent pixels so distant mip levels do not turn dark.
   const d=c.getImageData(0,0,1024,1024),p=d.data;let sum=[0,0,0],n=0
   for(let i=0;i<p.length;i+=4)if(p[i+3]>200){sum[0]+=p[i];sum[1]+=p[i+1];sum[2]+=p[i+2];n++}
   for(let i=0;i<p.length;i+=4)if(p[i+3]<8){for(let k=0;k<3;k++)p[i+k]=sum[k]/n;p[i+3]=1}
   c.putImageData(d,0,0)
   return [sheet.toDataURL('image/webp',.86),sum.map(v=>v/n|0)+' cover '+(n/p.length*4).toFixed(2)]
 })
 fs.writeFileSync(process.cwd()+'/assets/city/leaves.webp',Buffer.from(out[0].split(',')[1],'base64'))
 fs.copyFileSync(process.cwd()+'/assets/city/island_tree_02/textures/island_tree_02_diff_1k.jpg',process.cwd()+'/assets/city/bark.jpg')
 console.log(out[1],out[0].length>>10);await browser.close()
})()
