// Refinish existing panels so collisions, wheel travel and brake signals stay intact.
function finishX5(){
 const plate=texture(768,160,ctx=>{
   ctx.fillStyle='#e5e7dc';ctx.fillRect(0,0,768,160)
   ctx.strokeStyle='#142747';ctx.lineWidth=6;ctx.strokeRect(7,7,754,146)
   label(ctx,'HR 26 JB GP',384,84,92,'#11284a',800)
   for(const x of [25,743])rect(ctx,x-5,75,10,10,5,'#323232')
 })
 const paint=new T.MeshPhysicalMaterial({color:0x09529e,roughness:.25,metalness:.54,clearcoat:1,clearcoatRoughness:.064})
 const windows=new Set()
 vehicle.updateMatrixWorld(true)
 vehicle.traverse(o=>{
   if(!o.isMesh)return
   const name=o.parent.name,m=o.material
   if(m.name.endsWith('_Paint'))o.material=paint
   if(m.name.endsWith('_Chrome')||m.name.includes('Rim_Paint')){
     m.color.set(0x8894a2);m.metalness=.91;m.roughness=.21
   }
   if(m.name.endsWith('_Tire'))m.color.set(0x101115)
   if(m.name.includes('Plastic_'))m.color.set(0x11161d)
   if(m.name.includes('Glass_')&&m.transparent&&m.opacity>.35){
     m.color.set(0x101e2b);m.roughness=.075;m.metalness=.32;m.opacity=.66
     windows.add(m)
   }
   if(name.includes('Brake_Caliper')){
     o.material=m.clone();o.material.color.set(0xd4200d);o.material.metalness=.35
   }
   if(/LicensePlate_[FB]$/.test(name)){
     // The original GLB has no UVs. Project in body space onto both sloped plates.
     const front=name.endsWith('F'),a=o.geometry.attributes.position,uv=[],v=new T.Vector3()
     for(let i=0;i<a.count;i++){
       v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)
       uv.push(.5+v.x/(front?-.52:.52),.5+(v.y-(front?.516:.9505))/.11)
     }
     o.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
     o.material=new T.MeshStandardMaterial({map:plate,roughness:.48})
   }
   if(name==='012_Headlights_Lens'){
     // Sample the real cover to follow its curvature around each wing.
     const ray=new T.Raycaster(),light=new T.MeshBasicMaterial({color:0xe6faff})
     for(const side of [-1,1])for(const start of [.493,.683]){
       const points=[]
       for(let j=0;j<=20;j++){
         const x=start+j*.008,y=.871+(x-.48)*.12-.058*Math.max(0,1-j/4)
         ray.set(new T.Vector3(x*side,y,-3),new T.Vector3(0,0,1))
         const hit=ray.intersectObject(o,false)[0]
         if(hit)points.push(hit.point.add(new T.Vector3(side*.003,0,-.005)))
       }
       if(points.length>2)mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),22,.009,6),light,body)
     }
   }
 })
 panel(body,.076,.076,0,.971,-2.344,badge,-.96,Math.PI)
 panel(body,.077,.077,0,1.12,2.396,badge,-.31)
 // One static reflection capture for the block. Exclude the player, people
 // and traffic so that moving objects never get frozen in the paint.
 let probe,active=false
 return (near,shops)=>{
   const local=near&&texturesReady&&quality.now.models>=1
   if(local===active)return
   if(local&&!probe){
     const sceneCopy=new T.Scene()
     sceneCopy.background=env;sceneCopy.environment=env
     const key=sun.clone(false)
     key.position.copy(sunlight)
     sceneCopy.add(key,new T.HemisphereLight(0xe3efff,0xc6a99e,1.25))
     const p=reserved[0]
     for(const grid of [farGrid,nearGrid])for(const tile of grid.cells.values()){
       if(Math.hypot(tile.x-p.x,tile.s-p.s)>tile.size*.72+65)continue
       for(const o of tile.group.children)if(o.material===wallMaterial||o.material===groundSkins.tar[0])sceneCopy.add(o.clone(false))
     }
     sceneCopy.add(shops.clone())
     probe=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
     const lens=new T.CubeCamera(.2,110,probe)
     lens.position.set(p.x,land.height(p.x,p.s)+1.45,-p.s)
     lens.update(renderer,sceneCopy)
   }
   active=local
   for(const m of [paint,...windows]){
     m.envMap=local?probe.texture:null
     m.envMapIntensity=local?1.68:.84
     m.needsUpdate=true
   }
 }
}
