// Build stand-alone metre-scale vehicles from the unchanged collection.
process.chdir(__dirname+'/..')
const fs=require('node:fs'), T=require('three'), assert=require('node:assert/strict')
const input='assets/collection/', out='assets/refined/'
const read=file=>JSON.parse(fs.readFileSync(file))
function u32(n){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
function pad(b,byte=0){return Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,byte)])}
function write(name,g,bin){
  const json=pad(Buffer.from(JSON.stringify(g)),32)
  bin=pad(bin)
  fs.writeFileSync(out+name+'.glb',Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+json.length+bin.length),
    u32(json.length),Buffer.from('JSON'),json,u32(bin.length),u32(0x004e4942),bin]))
}
const quat=angles=>new T.Quaternion().setFromEuler(new T.Euler(...angles.map(T.MathUtils.degToRad),'ZYX')).toArray()
const inventory=[]
// Approximate overall lengths for the fictional fleet. Source faces +Z.
const lengths={'1980s-boxy-hatchback':3.84,'1980s-boxy-sedan':4.38,'1990s-compact-hatchback':3.7,
 '1990s-family-sedan':4.5,'1990s-tuner-coupe':4.16,'blue-rally-hatchback':4.04,'drift-sedan':4.6,
 'passenger-minibus':7.4,'red-hot-hatchback':4.02,'silver-sedan-car':4.68,
 'single-cab-pickup-truck':5.12,'white-delivery-van':5.35}
for(const [name,length] of Object.entries(lengths)){
  const raw=fs.readFileSync(input+name+'.glb'), end=20+raw.readUInt32LE(12)
  const g=JSON.parse(raw.subarray(20,end))
  const p=g.meshes[0].primitives[0],{min,max}=g.accessors[p.attributes.POSITION]
  const s=length/(max[2]-min[2]),scene=g.scenes[g.scene||0]
  scene.nodes=[g.nodes.push({name,children:scene.nodes,scale:[s,s,s],rotation:quat([0,180,0]),
    translation:[(min[0]+max[0])*s/2,-min[1]*s,(min[2]+max[2])*s/2]})-1]
  write(name,g,raw.subarray(end+8))
  inventory.push({name,length,source:read(input+'credits.json')[name].source})
}
const objects=read(out+'G05_main.rca').instances.map(o=>o.properties)
const byId=new Map(objects.map(o=>[o.objectID,o]))
const g={asset:{version:'2.0',copyright:'BMW Car IT • CC BY 4.0 • digital-car-3d • adapted assembly and materials'},
 scene:0,scenes:[{nodes:[0]}],nodes:[{}],meshes:[],materials:[],buffers:[],bufferViews:[],accessors:[]}
const chunks=[],sources=new Map(),meshIDs=new Map()
let bytes=0
function material(name){
  const old=g.materials.findIndex(m=>m.name===name)
  if(old>=0)return old
  let color=0x28292e,metal=.05,rough=.64,alpha=1,glow
  if(name.endsWith('common_Paint'))[color,metal,rough]=[0x245388,.68,.23]
  else if(/Tire/.test(name))[color,rough]=[0x1b1a1a,.93]
  else if(/Caliper/.test(name))color=0xbb231b
  else if(/red/.test(name)){color=0xab0711;rough=.19;glow=[.25,.002,.001]}
  else if(/Glass_Print/.test(name))[color,rough]=[0x101218,.16]
  else if(/Glass|Lens/.test(name))[color,rough,alpha]=/clear/.test(name)?[0xd1e2f5,.12,.16]:[0x263244,.13,.58]
  else if(/Chrome|Aluminum|Rim|Brake|Emblem/.test(name)&&!name.includes('black'))
    [color,metal,rough]=[/gray|Brake/.test(name)?0x777d82:0xc4c8cf,.86,/matte|Brake/.test(name)?.44:.2]
  else if(/LightEffect_F|Emission/.test(name)){color=0xffffff;glow=[.8,.85,1]}
  else if(/LightEffect_B/.test(name)){color=0xff1010;glow=[1,.01,.01]}
  else if(/LicensePlate/.test(name))color=0xf1f1ec
  else if(/glossy/.test(name))rough=.18
  const m={name,pbrMetallicRoughness:{baseColorFactor:[...new T.Color(color).toArray(),alpha],metallicFactor:metal,roughnessFactor:rough}}
  if(alpha<1)m.alphaMode='BLEND'
  if(glow)m.emissiveFactor=glow
  return g.materials.push(m)-1
}
function mesh(ref){
  if(meshIDs.has(ref.objectID))return meshIDs.get(ref.objectID)
  if(!sources.has(ref.uri)){
    const doc=read(input+'BMW/G05/'+ref.uri)
    sources.set(ref.uri,{doc,buffer:Buffer.from(doc.buffers[0].uri.split(',')[1],'base64')})
  }
  const {doc,buffer}=sources.get(ref.uri)
  function copy(idx){
    const a=doc.accessors[idx],v=doc.bufferViews[a.bufferView]
    const block=pad(buffer.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength))
    const view=g.bufferViews.push({...v,byteOffset:bytes})-1
    chunks.push(block);bytes+=block.length
    return g.accessors.push({...a,bufferView:view})-1
  }
  const primitives=doc.meshes[ref.meshIndex].primitives.map(p=>({
    indices:copy(p.indices),attributes:{POSITION:copy(p.attributes.POSITION),NORMAL:copy(p.attributes.NORMAL)},
    material:material(doc.materials[p.material].name)
  }))
  const id=g.meshes.push({name:ref.objectName,primitives})-1
  meshIDs.set(ref.objectID,id)
  return id
}
const vector=v=>['x','y','z'].map(k=>v[k].value)
function assemble(o){
  const node={name:o.objectName,translation:vector(o.translation),scale:vector(o.scaling),rotation:quat(vector(o.rotation))}
  const id=g.nodes.push(node)-1
  if(o.mesh)node.mesh=mesh(byId.get(o.mesh))
  const children=(o.children?.properties||[]).map(c=>byId.get(c.value)).filter(c=>c.translation&&c.enabled!==false&&c.visibility!==false)
  // Ramses draws the half-width bonnet, brightwork and rear seats twice.
  // Share the geometry and reflect the second instance across the car centre.
  if(children.length)node.children=children.flatMap(child=>{
    const index=assemble(child)
    if((child.instanceCount?.value??1)===1)return [index]
    assert.equal(child.instanceCount.value,2)
    const original=g.nodes[index]
    const mirror={...original,name:original.name+'_opposite',scale:[...original.scale],translation:[...original.translation]}
    mirror.scale[2]*=-1
    mirror.translation[2]*=-1
    return [index,g.nodes.push(mirror)-1]
  })
  return id
}
const root=assemble(objects.find(o=>o.objectName==='G05_full'))
g.nodes[0]={name:'X5',children:[root],scale:[.01,.01,.01],rotation:quat([0,-90,0]),translation:[0,-.0021,-1.518]}
assert.equal(sources.size,15)
g.buffers=[{byteLength:bytes}]
write('X5',g,Buffer.concat(chunks))
console.log(g.nodes.length,g.meshes.length,bytes)
inventory.unshift({name:'X5',length:4.94,source:'https://github.com/bmwcarit/digital-car-3d/tree/6261f53b5ac63c6686039d106fbbbfb693339d72/G05'})
fs.writeFileSync(out+'inventory.json',JSON.stringify(inventory,null,2))
