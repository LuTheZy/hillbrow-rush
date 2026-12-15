// Reduce the refined vehicles to three levels of detail: node bake-fleet.mjs <folder holding node_modules/meshoptimizer>
// Writes assets/fleet/fleet.json and fleet.bin.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url'
const {MeshoptSimplifier:M}=await import(pathToFileURL(path.join(process.argv[2],'node_modules/meshoptimizer/meshopt_simplifier.js')));await M.ready
const here=import.meta.dirname+'/../assets/',names=['1980s-boxy-hatchback','1980s-boxy-sedan','1990s-compact-hatchback','1990s-family-sedan','red-hot-hatchback','silver-sedan-car','single-cab-pickup-truck','white-delivery-van','passenger-minibus']
const chunks=[];let size=0
const store=b=>{while(size%4){chunks.push(Buffer.alloc(1));size++}const at=size;b=Buffer.from(b.buffer,b.byteOffset,b.byteLength);chunks.push(b);size+=b.length;return at}
const fleet=names.map(name=>{
 const b=fs.readFileSync(here+'refined/'+name+'.glb'),end=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,end)),root=g.nodes[1],p=g.meshes[0].primitives[0]
 const read=(i,n)=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],at=end+8+(v.byteOffset||0)+(a.byteOffset||0),Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];return new Type(b.buffer.slice(b.byteOffset+at,b.byteOffset+at+a.count*n*Type.BYTES_PER_ELEMENT))}
 const pos=read(p.attributes.POSITION,3),nor=read(p.attributes.NORMAL,3),uv=read(p.attributes.TEXCOORD_0,2),index=new Uint32Array(read(p.indices,1)),n=pos.length/3
 // The refined node turns the model to face -Z.
 const N=new Int8Array(n*4),U=new Uint16Array(n*2),attr=new Float32Array(n*5),half=[0,0,0]
 for(let i=0;i<n;i++){
   for(let k=0;k<3;k++){const s=k===1?1:-1;pos[i*3+k]=pos[i*3+k]*root.scale[k]*s+root.translation[k];nor[i*3+k]*=s;N[i*4+k]=Math.round(nor[i*3+k]*127);attr[i*5+k]=nor[i*3+k];half[k]=Math.max(half[k],Math.abs(pos[i*3+k]))}
   for(let k=0;k<2;k++){U[i*2+k]=Math.round(Math.min(1,Math.max(0,uv[i*2+k]))*65535);attr[i*5+3+k]=uv[i*2+k]}
 }
 const lods=[index.length/3,3600,700].map((t,k)=>{
   let a=index
   // The middle level keeps texture seams intact. The far level ignores them and is drawn with sampled vertex colours.
   if(k===1)[a]=M.simplifyWithAttributes(index,pos,3,attr,5,[.2,.2,.2,3,3],null,t*3,.5,[])
   if(k===2)[a]=M.simplifySloppy(index,pos,3,null,t*3,.5)
   return[store(new Uint16Array(a)),a.length]
 })
 const v=g.bufferViews[g.images[g.textures[g.materials[p.material].pbrMetallicRoughness.baseColorTexture.index].source].bufferView],at=end+8+(v.byteOffset||0)
 console.log(name,lods.map(l=>l[1]/3).join('/'),half.map(v=>v.toFixed(2)).join(' '))
 return{name,count:n,pos:store(pos),nor:store(N),uv:store(U),lods,half:half.map(v=>+v.toFixed(3)),image:[store(b.subarray(at,at+v.byteLength)),v.byteLength]}
})
fs.mkdirSync(here+'fleet',{recursive:true});fs.writeFileSync(here+'fleet/fleet.json',JSON.stringify(fleet));fs.writeFileSync(here+'fleet/fleet.bin',Buffer.concat(chunks));console.log(size>>10,'KB')
