// Bake Microsoft Rocketbox avatars into compact instanced crowds: node bake-people.mjs <folder holding node_modules/meshoptimizer>
// Writes assets/people/people.json and people.bin. Only the three.js FBX loader needs a browser.
import {createRequire} from 'node:module';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url'
const require=createRequire(import.meta.url),{chromium}=require('playwright-core'),here=path.join(import.meta.dirname,'..')
const {MeshoptSimplifier:M}=await import(pathToFileURL(path.join(process.argv[2],'node_modules/meshoptimizer/meshopt_simplifier.js')))
await M.ready
const src=here+'/assets/people/source/',names=fs.readdirSync(src).filter(f=>/^[A-Z].*\.fbx$/.test(f)).map(f=>f.slice(0,-4))
const browser=await chromium.launch({channel:'msedge'}),page=await browser.newPage()
page.on('pageerror',e=>console.log(e.message))
await page.route('http://local/**',r=>{
 const u=decodeURIComponent(new URL(r.request().url()).pathname)
 if(u==='/')return r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>'})
 const f=u.startsWith('/three/')?here+'/node_modules'+u:src+u
 if(!fs.existsSync(f))return r.fulfill({status:404,body:''})
 r.fulfill({contentType:f.endsWith('.js')?'text/javascript':'application/octet-stream',body:fs.readFileSync(f)})
})
await page.goto('http://local/')
const clips=[['walk',24],['stroll',24],['idle',36],['talk',48]]
const result=await page.evaluate(async([names,clips])=>{
 const T=await import('three'),{FBXLoader}=await import('/three/examples/jsm/loaders/FBXLoader.js')
 console.warn=()=>{}
 const loader=new FBXLoader(),get=async n=>loader.parse(await(await fetch('/'+n+'.fbx')).arrayBuffer(),'')
 const files={M:['m_walk_neutral','m_walk_cool_01','m_idle_neutral_01','m_gestic_talk_neutral_01'],F:['f_walk_neutral','f_walk_stroll_01','f_idle_neutral_02','f_gestic_talk_neutral_01']}
 const anims={M:[],F:[]}
 for(const k of 'MF')for(const n of files[k])anims[k].push((await get(n)).animations[0])
 const out=[]
 for(const name of names){
   const root=await get(name);let skin;root.traverse(o=>{if(o.isSkinnedMesh)skin=o})
   root.updateMatrixWorld(true)
   const bones=skin.skeleton.bones,g=skin.geometry
   // Fingers follow the hand and face bones follow the head.
   const keep=[],slot=bones.map(b=>{
     let o=b
     while(/Finger|Cheek|Mouth|Eye|brow|Nose|Caninus|lip|Lip|Jaw|Tongue|Masseter/.test(o.name)||!bones.includes(o))o=o.parent
     if(!keep.includes(o))keep.push(o)
     return keep.indexOf(o)
   })
   const n=g.attributes.position.count,tile=new Uint8Array(n)
   const mats=[].concat(skin.material)
   for(const {start,count,materialIndex} of g.groups.length?g.groups:[{start:0,count:n,materialIndex:0}])tile.fill(/head/.test(mats[materialIndex].name)?1:/opacity/.test(mats[materialIndex].name)?2:0,start,start+count)
   // Vertices in metres, upright, in the bind pose.
   const pos=[],nor=[],v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(skin.matrixWorld)
   for(let i=0;i<n;i++){
     v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(skin.matrixWorld);pos.push(v.x/100,v.y/100,v.z/100)
     v.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nm).normalize();nor.push(v.x,v.y,v.z)
   }
   const si=[],sw=[]
   for(let i=0;i<n;i++){
     const w={}
     for(let k=0;k<4;k++){const b=slot[g.attributes.skinIndex.getComponent(i,k)];w[b]=(w[b]||0)+g.attributes.skinWeight.getComponent(i,k)}
     const e=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,3);while(e.length<3)e.push([0,0])
     const sum=e.reduce((a,b)=>a+b[1],0);si.push(...e.map(x=>+x[0]));sw.push(...e.map(x=>x[1]/sum))
   }
   const bind=keep.map(b=>skin.skeleton.boneInverses[bones.indexOf(b)].clone())
   const unbind=skin.bindMatrix.clone().multiply(skin.matrixWorld.clone().invert())
   const down=new T.Matrix4().makeScale(.01,.01,.01),up=new T.Matrix4().makeScale(100,100,100)
   const sex=/Female/.test(name)?'F':'M',frames=[],speeds=[],mixer=new T.AnimationMixer(root)
   for(const [k,clip] of anims[sex].entries()){
     mixer.stopAllAction();const action=mixer.clipAction(clip);action.play()
     const total=clips[k][1],feet=[],pelvis=root.getObjectByName('Bip01_Pelvis'),from=new T.Vector3()
     const first=frames.length;let lowest=1e9
     for(let f=0;f<total;f++){
       mixer.setTime(k<2?clip.duration*f/total:2+f/total*(k===2?5:6));root.updateMatrixWorld(true)
       pelvis.getWorldPosition(v);if(!f)from.copy(v)
       // Idle clips are cut short and play back and forth. Keep the sway, drop the travel.
       const shift=new T.Matrix4().makeTranslation(-v.x,0,-v.z)
       const foot=['L','R'].map(q=>root.getObjectByName('Bip01_'+q+'_Toe0').getWorldPosition(new T.Vector3()).applyMatrix4(shift))
       feet.push(foot);lowest=Math.min(lowest,foot[0].y,foot[1].y)
       frames.push(keep.map((b,i)=>down.clone().multiply(shift).multiply(b.matrixWorld).multiply(bind[i]).multiply(unbind).multiply(up)))
     }
     // A planted foot moves back at walking speed.
     let travel=0
     for(let f=1;f<total;f++){
       const s=feet[f][0].y<feet[f][1].y?0:1;travel+=Math.hypot(feet[f][s].x-feet[f-1][s].x,feet[f][s].z-feet[f-1][s].z)/100
     }
     speeds.push([+clip.duration.toFixed(3),+(travel/clip.duration*total/(total-1)).toFixed(2)])
   }
   out.push({name,sex,pos,nor,uv:[...g.attributes.uv.array],tile:[...tile],si,sw,bones:keep.length,frames:frames.map(f=>f.map(m=>{const e=m.elements;return[e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14]]}).flat()).flat(),speeds})
   mixer.uncacheRoot(root)
 }
 return out
},[names,clips])
await browser.close()
const chunks=[];let size=0
const store=a=>{while(size%4){chunks.push(Buffer.alloc(1));size++}const at=size,b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);chunks.push(b);size+=b.length;return at}
const half=x=>{const f=new Float32Array([x]),i=new Int32Array(f.buffer)[0],s=i>>16&0x8000;let e=(i>>23&255)-112,m=i>>13&1023;if(e<=0)return s;return s|e<<10|m}
const people=[]
for(const p of result){
 // Weld identical corners first so the simplifier sees a connected surface.
 const seen=new Map(),index=[],keep=[]
 for(let i=0;i<p.tile.length;i++){
   const key=[...p.pos.slice(i*3,i*3+3).map(v=>Math.round(v*2e4)),...p.uv.slice(i*2,i*2+2).map(v=>Math.round(v*4096)),p.tile[i],...p.nor.slice(i*3,i*3+3).map(v=>Math.round(v*6))].join()
   if(!seen.has(key)){seen.set(key,keep.length);keep.push(i)}
   index.push(seen.get(key))
 }
 const n=keep.length,pos=new Float32Array(n*3),attr=new Float32Array(n*5)
 const P=new Int16Array(n*4),N=new Int8Array(n*4),U=new Uint16Array(n*2),B=new Uint8Array(n*4),W=new Uint8Array(n*4)
 keep.forEach((o,i)=>{
   for(let k=0;k<3;k++){pos[i*3+k]=p.pos[o*3+k];P[i*4+k]=Math.round(p.pos[o*3+k]*10000);N[i*4+k]=Math.round(p.nor[o*3+k]*127);attr[i*5+k]=p.nor[o*3+k];B[i*4+k]=p.si[o*3+k];W[i*4+k]=Math.round(p.sw[o*3+k]*255)}
   const t=p.tile[o],u=Math.min(.998,Math.max(.002,p.uv[o*2])),v=1-Math.min(.998,Math.max(.002,p.uv[o*2+1]))
   attr[i*5+3]=u;attr[i*5+4]=v;P[i*4+3]=t
   U[i*2]=Math.round((u+(t===1?1:0))*.5*65535);U[i*2+1]=Math.round((v+(t===2?1:0))*.5*65535)
 })
 const full=new Uint32Array(index),lods=[2600,1000,300].map(tris=>{
   let [a,err]=M.simplifyWithAttributes(full,pos,3,attr,5,[.15,.15,.15,.5,.5],null,tris*3,.2,[])
   if(a.length>tris*3*1.25)[a,err]=M.simplifySloppy(full,pos,3,null,tris*3,.3)
   const q=new Uint16Array(a);return[store(q),q.length]
 })
 people.push({name:p.name,sex:p.sex,count:n,pos:store(P),nor:store(N),uv:store(U),bone:store(B),weight:store(W),lods,bones:p.bones,frames:store(new Uint16Array(p.frames.map(half))),speeds:p.speeds})
 console.log(p.name,n,lods.map(l=>l[1]/3).join('/'),p.bones,JSON.stringify(p.speeds),'height',Math.max(...p.pos.filter((_,i)=>i%3===1)).toFixed(2))
}
fs.writeFileSync(here+'/assets/people/people.json',JSON.stringify({clips,people}))
fs.writeFileSync(here+'/assets/people/people.bin',Buffer.concat(chunks));console.log(size>>10,'KB')
