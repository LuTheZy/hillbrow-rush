process.chdir(__dirname+'/..')
const fs=require('node:fs'),{chromium}=require('playwright-core')
const out='assets/refined/', fleet=require(process.cwd()+'/'+out+'inventory.json')
;(async()=>{
 const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage()
 page.on('pageerror',console.error)
 await page.route('**/*',route=>{
   const file=decodeURIComponent(new URL(route.request().url()).pathname.slice(1))
   if(!file)return route.fulfill({contentType:'text/html',body:'<script type="importmap">'+JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js'}})+'</script>'})
   if(!file.includes('..')&&(file.startsWith(out)||file==='assets/collection/rooftop_day.hdr'||file.startsWith('node_modules/three/')))return route.fulfill({path:file})
   return route.abort()
 })
 await page.goto('http://local.test/')
 await page.evaluate(async()=>{
   const T=await import('three')
   const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
   const {RGBELoader}=await import('/node_modules/three/examples/jsm/loaders/RGBELoader.js')
   const r=new T.WebGLRenderer({antialias:true})
   r.toneMapping=T.ACESFilmicToneMapping
   const env=await new RGBELoader().loadAsync('/assets/collection/rooftop_day.hdr')
   env.mapping=T.EquirectangularReflectionMapping
   const sheet=document.createElement('canvas')
   sheet.width=840;sheet.height=5*150
   const ctx=sheet.getContext('2d')
   ctx.fillStyle='#394354';ctx.fillRect(0,0,sheet.width,sheet.height)
   window.sheet=()=>sheet.toDataURL('image/jpeg',.92).split(',')[1]
   window.draw=async({name,length},i)=>{
     const scene=new T.Scene(),cam=new T.PerspectiveCamera(29,16/9,.1,100)
     r.setSize(i?720:1120,i?405:630)
     scene.background=new T.Color(0x394354)
     scene.environment=env
     const car=(await new GLTFLoader().loadAsync('/assets/refined/'+name+'.glb')).scene
     scene.add(car,new T.HemisphereLight(0xffffff,0xaaaabb,1.35))
     const key=new T.DirectionalLight(0xffeddf,2)
     key.position.set(4,7,-3);scene.add(key)
     const bounds=new T.Box3().setFromObject(car,true),size=bounds.getSize(new T.Vector3())
     const wheels=[]
     car.traverse(o=>{
       if(o.name.startsWith('Pivot_G05_Wheel_'))wheels.push(o.getWorldPosition(new T.Vector3()).toArray())
     })
     const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
       transparent:true,depthWrite:false,
       vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
       fragmentShader:'varying vec2 p;void main(){vec2 d=abs(p);float f=length(d*d*d);gl_FragColor=vec4(.026,.039,.065,.78*(1.-smoothstep(.14,1.,f)));}'
     }))
     shadow.rotation.x=-Math.PI/2;shadow.scale.set(size.x*1.38,size.z*1.2,1);scene.add(shadow)
     const images={}
     for(const [tag,x,y,z] of [['front',.9,.4,-1],['rear',-.85,.35,1],['side',1,.08,0]]){
       const center=new T.Vector3(0,size.y*.36,0)
       cam.position.set(x,y,z).normalize().multiplyScalar(length*1.54).add(center)
       cam.lookAt(center)
       r.render(scene,cam)
       images[tag]=r.domElement.toDataURL('image/jpeg',.91).split(',')[1]
       if(tag==='front')ctx.drawImage(r.domElement,i%3*280,Math.floor(i/3)*150,280,150)
     }
     const triangles=r.info.render.triangles-2
     shadow.geometry.dispose();shadow.material.dispose()
     if(name==='X5'){
       for(const part of ['001_Hood_paint','001_Exterior_Chrome_Matte','001_Seats_B_common_general']){
         const half=car.getObjectByName(part),other=car.getObjectByName(part+'_opposite')
         if(!half||!other||half.geometry!==other.geometry)throw Error(part)
         const a=new T.Box3().setFromObject(half,true),b=new T.Box3().setFromObject(other,true)
         if(Math.abs(a.min.x+b.max.x)>.002||Math.abs(a.max.x+b.min.x)>.002)throw Error(part+' symmetry')
       }
     }
     car.traverse(o=>{if(o.isMesh){o.geometry.dispose();for(let m of [].concat(o.material)){Object.values(m).forEach(t=>{if(t?.isTexture)t.dispose()});m.dispose()}}})
     return {images,size:size.toArray(),min:bounds.min.toArray(),wheels,triangles}
   }
 })
 const report=[]
 for(const [i,item] of fleet.entries()){
   const {images,...metrics}=await page.evaluate(([item,i])=>window.draw(item,i),[item,i])
   for(const [tag,data] of Object.entries(images))fs.writeFileSync(out+item.name+'-'+tag+'.jpg',Buffer.from(data,'base64'))
   report.push({...item,...metrics})
   console.log(item.name,metrics.size.map(v=>v.toFixed(3)).join(' '),metrics.min[1].toFixed(4),i?'':metrics.wheels)
 }
 fs.writeFileSync(out+'fleet.jpg',Buffer.from(await page.evaluate(()=>window.sheet()),'base64'))
 fs.writeFileSync(out+'report.json',JSON.stringify(report,null,2))
 for(const {name,length,size,min,wheels} of report){
   if(Math.abs(size[2]-length)>.03||Math.abs(min[1])>.01||Math.abs(min[0]+size[0]/2)>.02||Math.abs(min[2]+size[2]/2)>.02||name==='X5'&&wheels.length!==4)throw Error(name+' bounds or pivots')
 }
 fs.writeFileSync(out+'fleet.js','const fleet='+JSON.stringify(report)+';\n')
 await page.unrouteAll()
 await page.goto(require('url').pathToFileURL(process.cwd()+'/'+out+'index.html').href)
 await page.evaluate(async()=>{
   const cards=document.querySelectorAll('section button')
   if(cards.length!==13)throw Error('Missing vehicles')
   for(const card of cards){
     card.click()
     for(const angle of document.querySelectorAll('nav button')){
       angle.click()
       const hero=document.querySelector('#hero')
       await hero.decode()
       if(!hero.src.endsWith('-'+angle.textContent.toLowerCase()+'.jpg'))throw Error(hero.src)
     }
   }
 })
 console.log('Verified 39 gallery views')
 }finally{await browser.close()}
})()
