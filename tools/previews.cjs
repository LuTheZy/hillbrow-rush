process.chdir(__dirname+'/..')
const fs=require('node:fs'), path=require('node:path'), {chromium}=require('playwright-core')
const root='assets/collection/', files=Object.keys(require(process.cwd()+'/'+root+'files.json'))
const out=root+'renders/'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage()
 await page.route('**/*',route=>{
   const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1))
   if(!file)return route.fulfill({contentType:'text/html',body:'<script type="importmap">'+JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js'}})+'</script>'})
   if(!file.includes('..')&&(file.startsWith(root)||file.startsWith('node_modules/three/')))return route.fulfill({path:file})
   return route.abort()
 })
 await page.goto('http://local.test/')
 await page.evaluate(async()=>{
   const T=await import('three')
   const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
   const {RGBELoader}=await import('/node_modules/three/examples/jsm/loaders/RGBELoader.js')
   const r=new T.WebGLRenderer({antialias:true})
   r.setSize(640,360)
   r.toneMapping=T.ACESFilmicToneMapping
   const env=await new RGBELoader().loadAsync('/assets/collection/rooftop_day.hdr')
   env.mapping=T.EquirectangularReflectionMapping
   window.draw=async list=>{
     const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,640/360,.001,5000)
     let triangles=0
     if(list[0].endsWith('.hdr')){
       const t=await new RGBELoader().loadAsync(list[0])
       const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:t}))
       scene.add(plane)
       const ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
       ortho.position.z=1
       r.render(scene,ortho)
       t.dispose();plane.geometry.dispose();plane.material.dispose()
     }else{
       scene.background=new T.Color(0x353943)
       scene.environment=env
       const group=new T.Group()
       scene.add(group,new T.HemisphereLight(0xffffff,0xbcbaba,1))
       for(const src of list){
         const g=await new GLTFLoader().loadAsync(src)
         group.add(g.scene)
       }
       const bounds=new T.Box3().setFromObject(group,true),size=bounds.getSize(new T.Vector3())
       group.position.sub(bounds.getCenter(new T.Vector3()))
       cam.position.set(.65,.38,1).normalize().multiplyScalar(Math.max(size.y*2.25,Math.hypot(size.x,size.z)*1.45))
       cam.lookAt(0,0,0)
       r.render(scene,cam)
       triangles=r.info.render.triangles
       group.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(let m of [].concat(o.material)){Object.values(m).forEach(t=>{if(t?.isTexture)t.dispose()});m.dispose()}}})
     }
     return {triangles,img:r.domElement.toDataURL('image/jpeg',.88).split(',')[1]}
   }
 })
 const names=files.filter(n=>/\.(glb|gltf|hdr)$/.test(n)&&!n.startsWith('BMW/'))
 const stats={}
 for(const file of ['BMW',...names]){
   const list=file==='BMW'?files.filter(n=>n.startsWith('BMW/')&&n.endsWith('.gltf')):[file]
   const name=path.parse(file).name
   const result=await page.evaluate(list=>window.draw(list),list.map(n=>'/'+root+n))
   fs.writeFileSync(out+name+'.jpg',Buffer.from(result.img,'base64'))
   stats[name]=result.triangles
   console.log(name,result.triangles)
 }
 fs.writeFileSync(out+'stats.json',JSON.stringify(stats))
 }finally{await browser.close()}
})()
