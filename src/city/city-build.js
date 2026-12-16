// Static city, part one: lighting, textures, ground, buildings, shops and bridges, filed by tile for culling.
// Small details use a finer grid than buildings and roads so that fewer are drawn.
const grid=size=>{
 const cells=new Map()
 const of=(x,s)=>{
   const i=Math.floor(x/size),j=Math.floor(s/size),k=i+','+j
   if(!cells.has(k))cells.set(k,{x:(i+.5)*size,s:(j+.5)*size,size,group:new T.Group()})
   return cells.get(k)
 }
 return {size,cells,of}
}
const farGrid=grid(252),nearGrid=grid(84),tileOf=(x,s)=>farGrid.of(x,s),nearTile=(x,s)=>nearGrid.of(x,s)
let seed=12265
function random(){seed=seed*16807%2147483647;return seed/2147483647}
const choose=a=>a[Math.floor(random()*a.length)]
// A repeatable 0 to 1 value for a position.
const scatter=(x,s)=>{const n=Math.sin(x*12.9898+s*78.233)*43758.5453;return n-Math.floor(n)}

// ---- lighting ----
const kotzeMode=new URLSearchParams(location.search).get('kotze')
const upgradeKotze=kotzeMode!=='before'
const kotzeShops=[]
const hdr=new RGBELoader().parse(decode(districtData.sky).buffer)
const env=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type)
env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.LinearSRGBColorSpace
env.flipY=true;env.magFilter=env.minFilter=T.LinearFilter;env.needsUpdate=true
scene.environment=env
// Keep rooftop photography in the reflections and use the sky above the horizon.
const skyDome=mesh(new T.SphereGeometry(1600,64,32),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{panorama:{value:env},kotzeLight:{value:0}},
 vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
 fragmentShader:`varying vec3 dir;uniform sampler2D panorama;uniform float kotzeLight;
 void main(){
   vec3 v=normalize(dir);
   vec2 uv=vec2(atan(v.z,v.x)*.159155+.5,.58+.34*max(v.y,0.));
   vec3 rgb=texture2D(panorama,uv).rgb;
   gl_FragColor=vec4(mix(vec3(.67,.61,.53),rgb/(rgb+.8),smoothstep(-.04,.27,v.y)),1.);
   float sunward=max(0.,dot(v,normalize(vec3(-177.,103.,-20.))));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(.58,.79,1.05)
     +vec3(.69,.39,.13)*pow(sunward,9.)+vec3(2.,1.6,.92)*pow(sunward,200.),kotzeLight);
   #include <colorspace_fragment>
 }`
}))
skyDome.frustumCulled=false
scene.fog=new T.FogExp2(0xd6cdc0,.00092)
scene.children.find(o=>o.isHemisphereLight).intensity=1.75
const sunlight=new T.Vector3(-110,149,-63).normalize()
sun.intensity=2.9
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
quality.listen(({shadows})=>{
 sun.castShadow=shadows>0
 if(shadows)sun.shadow.mapSize.set(shadows,shadows)
 sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.needsUpdate=true
})
Object.assign(sun.shadow.camera,{left:-125,right:125,bottom:-125,top:125,near:1,far:640})
sun.shadow.bias=-.00025;sun.shadow.normalBias=.07
sun.shadow.autoUpdate=false
scene.add(sun.target)
vehicle.traverse(o=>{if(o.isMesh)o.receiveShadow=true})

// ---- textures ----
const mapped=(map,color=0xffffff)=>new T.MeshLambertMaterial({map,color})
const loader=new T.TextureLoader()
// Textures whose sharpness at a slant follows the settings.
const sharpen=t=>{quality.listen(({textures})=>{if(t.anisotropy!==textures){t.anisotropy=textures;if(t.version)t.needsUpdate=true}});return t}
function photo(name,srgb=true){
 const t=loader.load('data:image/webp;base64,'+districtData.photos[name])
 if(srgb)t.colorSpace=T.SRGBColorSpace
 t.wrapS=t.wrapT=T.RepeatWrapping
 return sharpen(t)
}
const layerSize=640,layerCount=districtData.layers.length
const layers=new T.DataArrayTexture(new Uint8Array(layerSize*layerSize*4*layerCount).fill(150),layerSize,layerSize,layerCount)
Object.assign(layers,{format:T.RGBAFormat,type:T.UnsignedByteType,colorSpace:T.SRGBColorSpace,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
 magFilter:T.LinearFilter,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,needsUpdate:true})
sharpen(layers)
// Later duplicates lose, so "shops" names the first of its run.
const layerOf=Object.fromEntries(districtData.layerNames.map((n,i)=>[n,i]).reverse())
let texturesReady=false
Promise.all(districtData.layers.map(async(data,i)=>{
 const image=new Image();image.src='data:image/webp;base64,'+data;await image.decode()
 const c=document.createElement('canvas');c.width=c.height=layerSize
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,layerSize,layerSize)
 layers.image.data.set(g.getImageData(0,0,layerSize,layerSize).data,i*layerSize*layerSize*4)
 districtData.layers[i]=null
})).then(()=>{layers.needsUpdate=true;texturesReady=true})
// One material covers every wall and roof. The third texture coordinate picks the layer.
const wallMaterial=new T.MeshLambertMaterial({vertexColors:true})
wallMaterial.onBeforeCompile=shader=>{
 shader.uniforms.layers={value:layers}
 shader.vertexShader='attribute vec3 skin;varying vec3 vSkin;varying vec3 vWorld;varying vec3 vFace;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSkin=skin;vWorld=(modelMatrix*vec4(position,1.)).xyz;vFace=normal;')
 shader.fragmentShader='uniform sampler2DArray layers;varying vec3 vSkin;varying vec3 vWorld;varying vec3 vFace;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   vec4 skinned=texture(layers,vec3(vSkin.xy,floor(vSkin.z+.5)));
   diffuseColor.rgb*=skinned.rgb*vColor.rgb;
   // Soot gathers unevenly on large walls.
   float soot=sin(vWorld.x*.21+vWorld.y*.05)*sin(vWorld.z*.17+1.3)*sin(vWorld.y*.13);
   diffuseColor.rgb*=.95+.09*soot;`)
 .replace('#include <opaque_fragment>',`
   // Dark panes on the flats and shopfronts pick up the sky.
   float lum=dot(skinned.rgb,vec3(.3,.6,.1));
   if(vSkin.z<9.5||vSkin.z>16.5){
     vec3 look=normalize(vWorld-cameraPosition),ray=reflect(look,normalize(vFace));
     float pane=smoothstep(.05,.012,lum),edge=pow(1.-abs(dot(look,normalize(vFace))),3.);
     outgoingLight+=pane*(.05+.5*edge)*mix(vec3(.5,.42,.34),vec3(.55,.68,.85),smoothstep(-.1,.5,ray.y));
   }
   #include <opaque_fragment>`)
}
class Pile{
 constructor(){this.p=[];this.n=[];this.k=[];this.c=[];this.i=[]}
 // Corners run bottom left, bottom right, top right, top left seen from the front.
 quad(a,b,c,d,n,u0,v0,u1,v1,layer,tint){
   const o=this.p.length/3
   this.p.push(...a,...b,...c,...d)
   for(let j=0;j<4;j++){this.n.push(...n);this.c.push(...tint)}
   // The array holds images top row first.
   this.k.push(u0,-v0,layer,u1,-v0,layer,u1,-v1,layer,u0,-v1,layer)
   this.i.push(o,o+1,o+2,o,o+2,o+3)
 }
 // An upright wall from a to b (x, s), solid on its left side.
 wall(a,b,y0,y1,layer,tint,u0,v0,u1,v1){
   const dx=b[0]-a[0],ds=b[1]-a[1],l=Math.hypot(dx,ds)||1
   if(u0===undefined){u0=0;v0=0;u1=l/3.4;v1=(y1-y0)/3.4}
   this.quad([a[0],y0,-a[1]],[b[0],y0,-b[1]],[b[0],y1,-b[1]],[a[0],y1,-a[1]],[ds/l,0,dx/l],u0,v0,u1,v1,layer,tint)
 }
 // A box with w along the direction t, h up and d across it.
 box(x,y,s,w,h,d,t,layer,tint,scale=.3){
   const c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+t[0]*i*w/2-t[1]*j*d/2,s+t[1]*i*w/2+t[0]*j*d/2])
   for(let i=0;i<4;i++){const l=i%2?d:w;this.wall(c[i],c[(i+1)%4],y-h/2,y+h/2,layer,tint,0,0,l*scale,h*scale)}
   const top=c.map(([a,b])=>[a,y+h/2,-b]),under=c.map(([a,b])=>[a,y-h/2,-b])
   this.quad(...top,[0,1,0],0,0,w*scale,d*scale,layer,tint)
   this.quad(under[3],under[2],under[1],under[0],[0,-1,0],0,0,w*scale,d*scale,layer,tint.map(v=>v*.7))
 }
 flat(ring,y,layer,tint,scale=.16){
   const tri=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[]),o=this.p.length/3
   for(const [x,s] of ring){this.p.push(x,y,-s);this.n.push(0,1,0);this.c.push(...tint);this.k.push(x*scale,s*scale,layer)}
   for(const t of tri)this.i.push(...t.map(v=>v+o))
 }
 mesh(){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
   g.setAttribute('skin',new T.Float32BufferAttribute(this.k,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
   g.setIndex(this.i)
   const m=new T.Mesh(g,wallMaterial);m.castShadow=m.receiveShadow=true
   return m
 }
}
const pile=tile=>tile.pile||(tile.pile=new Pile())

// ---- ground ----
const groundPhotos={road:photo('road'),paving:photo('paving'),pavers:photo('pavers'),grass:photo('grass'),dirt:photo('dirt')}
const roadBumps=photo('roadN',false),pavingBumps=photo('pavingN',false)
// level pulls the photograph towards its mean so that cracks and stains stay faint.
function groundMaterial(map,color,bumps,depth=.6,level=0){
 const m=new T.MeshLambertMaterial({map,color,normalMap:bumps||null})
 if(bumps)m.normalScale.set(depth,depth)
 // Larger samples of the same photograph hide the tiling and read as patches and wear.
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float wide=dot(texture2D(map,vMapUv*.061+.37).rgb,vec3(.333)),mid=dot(texture2D(map,vMapUv.yx*.29).rgb,vec3(.333)),mean=dot(textureLod(map,vMapUv,9.).rgb,vec3(.333));
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*mean,${level.toFixed(2)});
   diffuseColor.rgb*=clamp((.45+.55*wide/mean)*(.65+.35*mid/mean),.5,1.5);`)}
 return m
}
const groundSkins={
 tar:[groundMaterial(groundPhotos.road,0xd2d4d8,roadBumps,.35,.5),7.5,0],
 pave:[groundMaterial(groundPhotos.paving,0xd6d2ca,pavingBumps),3.1,kerbHeight],
 plaza:[groundMaterial(groundPhotos.pavers,0xb5afa4),4.6,kerbHeight],
 grass:[groundMaterial(groundPhotos.grass,0x98a878),5,kerbHeight],
 yard:[groundMaterial(groundPhotos.dirt,0xb19c80),6,kerbHeight]
}
if(upgradeKotze){
 const tar=groundSkins.tar[0],base=tar.onBeforeCompile
 tar.onBeforeCompile=s=>{
   base(s)
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     // Project into Kotze's road axes. Polish follows the wheel tracks,
     // with dusty gutters, tar seams and a finer aggregate between lanes.
     vec2 delta=vMapUv*7.5-vec2(-639.28746,-345.13894);
     vec2 road=mat2(-.9928,-.1198,-.1198,.9928)*delta;
     float block=1.-smoothstep(51.,86.,length(delta));
     if(block>0.){
       float r=abs(road.y),track=abs(abs(r-2.55)-.83);
       float wear=1.-smoothstep(.08,.56,track+.07*sin(road.x*.47));
       float edge=smoothstep(4.6,5.72,r);
       float grain=dot(texture2D(map,vMapUv*3.7).rgb,vec3(.333))/max(.015,mean);
       float seam=1.-smoothstep(.004,.027,abs(r-4.88-.025*sin(road.x*.86)-.016*grain));
       vec3 asphalt=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.33))),.36);
       asphalt=mix(asphalt,vec3(.058,.062,.069)*(.8+.2*grain),.49);
       asphalt*=vec3(.77,.84,.94)*(.96+.1*grain-.14*wear-.45*seam);
       asphalt=mix(asphalt,asphalt*vec3(1.44,1.27,1.07),edge);
       // Weathered kerb paint and rectangular storm drain grates.
       float stripe=1.-smoothstep(.044,.05+fwidth(r),abs(r-5.36));
       float ends=1.-smoothstep(26.,27.,abs(road.x));
       asphalt=mix(asphalt,vec3(.59,.36,.065),stripe*ends*smoothstep(.43,1.23,grain));
       float grate=abs(mod(road.x+sign(road.y)*4.,16.)-8.);
       if(grate<.49&&abs(r-5.13)<.215&&ends>.5){
         float slot=step(.033,mod(grate,.071))*step(grate,.439)*step(abs(r-5.13),.173);
         asphalt=vec3(.041,.039,.037)*grain*(1.-.86*slot);
       }
       asphalt*=1.-.55*smoothstep(5.55,5.77,r);
       vec3 eye=normalize(vViewPosition);
       float sheen=pow(1.-max(0.,dot(eye,normal)),5.);
       outgoingLight=mix(outgoingLight,asphalt+vec3(.051,.063,.075)*sheen*(.4+.3*wear),block);
     }
     #include <opaque_fragment>`)
 }
}
for(const [kind,at,count,indexAt,indexCount] of cityMap.meshes){
 const flat=new Float32Array(mapBytes.buffer,at,count*2),index=new Uint16Array(mapBytes.buffer,indexAt,indexCount)
 const [material,size,lift]=groundSkins[kind],p=new Float32Array(count*3),n=new Float32Array(count*3),uv=new Float32Array(count*2)
 let mx=0,ms=0
 for(let i=0;i<count;i++){
   const x=flat[i*2],s=flat[i*2+1],dx=(land.base(x+2,s)-land.base(x-2,s))/4,ds=(land.base(x,s+2)-land.base(x,s-2))/4,l=Math.hypot(dx,1,ds)
   let y=land.base(x,s)+lift
   // Verges and lawns must not show through a bridge that leaves the ground at a shallow angle.
   if(lift){const d=land.deckAt(x,s);if(d&&y>d.z-.5&&y<d.z+1.5)y=d.z-.5}
   p.set([x,y,-s],i*3);n.set([-dx/l,1/l,ds/l],i*3);uv.set([x/size,s/size],i*2);mx+=x/count;ms+=s/count
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setAttribute('uv',new T.BufferAttribute(uv,2))
 g.setIndex(new T.BufferAttribute(index,1))
 const m=new T.Mesh(g,material);m.receiveShadow=true
 tileOf(mx,ms).group.add(m)
}
// Dry lawn breaks up the bare yards.
{
 const yard=groundSkins.yard[0],base=yard.onBeforeCompile
 yard.onBeforeCompile=q=>{
   base(q);q.uniforms.lawn={value:groundPhotos.grass}
   q.fragmentShader='uniform sampler2D lawn;\n'+q.fragmentShader.replace('#include <color_fragment>',`
     float patches=dot(texture2D(lawn,vMapUv*.043).rgb,vec3(.333))/max(.01,dot(textureLod(lawn,vMapUv,9.).rgb,vec3(.333)));
     diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(lawn,vMapUv*1.3).rgb*vec3(.66,.76,.46),smoothstep(.72,1.06,patches+.12*mid/mean-.1)*.85);`)
 }
}
// Coarse hills carry the view past the mapped streets.
{
 const [x0,s0,x1,s1]=cityMap.out,[a,b,c,d]=cityMap.play,q=36,pos=[],uv=[]
 const inside=(x,s)=>x>a-150&&x+q<c+150&&s>b-150&&s+q<d+150
 const rim=(x,s)=>land.base(x,s)-(x>a-150&&x<c+150&&s>b-150&&s<d+150?.8:0)
 for(let x=x0-540;x<x1+540;x+=q)for(let s=s0-540;s<s1+540;s+=q){
   if(inside(x,s))continue
   for(const [i,j] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){const X=x+i*q,S=s+j*q;pos.push(X,rim(X,S),-S);uv.push(X/9,S/9)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 mesh(g,groundMaterial(groundPhotos.dirt,0x8f8b70))
}
// Kerb stones: an upright face on the road side and a pale top.
{
 const [at,counts]=cityMap.kerbs,pts=new Float32Array(mapBytes.buffer,at,counts.reduce((a,b)=>a+b)*2)
 const [px0,ps0,px1,ps1]=cityMap.play,rim=(x,s)=>x<px0-149||s<ps0-149||x>px1+149||s>ps1+149
 let o=0
 for(const n of counts){
   for(let i=o;i<o+n-1;i++){
     const a=[pts[i*2],pts[i*2+1]],b=[pts[i*2+2],pts[i*2+3]],l=Math.hypot(b[0]-a[0],b[1]-a[1])
     if(l<.02||rim(...a)&&rim(...b))continue
     const over=land.deckAt((a[0]+b[0])/2,(a[1]+b[1])/2)
     if(over&&over.off<over.deck.half-.4&&over.z-land.base(...a)<1.5)continue
     // Away from the road is to the right.
     const r=[(b[1]-a[1])/l*.2,-(b[0]-a[0])/l*.2],ya=land.base(...a),yb=land.base(...b),k=pile(tileOf(...a)),tint=[.94,.92,.87],h=kerbHeight+.012
     k.quad([b[0],yb-.05,-b[1]],[a[0],ya-.05,-a[1]],[a[0],ya+h,-a[1]],[b[0],yb+h,-b[1]],[-r[0]*5,0,r[1]*5],0,0,l*.4,.1,layerOf.concrete,tint)
     k.quad([b[0],yb+h,-b[1]],[a[0],ya+h,-a[1]],[a[0]+r[0],ya+h,-a[1]-r[1]],[b[0]+r[0],yb+h,-b[1]-r[1]],[0,1,0],0,0,l*.4,.1,layerOf.concrete,tint)
   }
   o+=n
 }
}

// ---- solid walls for collisions ----
const barriers=new Hash(12,5)
// low and high limit the collision to cars on the same level.
function solidWall(a,b,low,high,thick=.5,inset=true){
 const dx=b[0]-a[0],ds=b[1]-a[1],l=Math.hypot(dx,ds)
 if(l<.05)return
 const back=inset?thick:0,x=(a[0]+b[0])/2-ds/l*back,s=(a[1]+b[1])/2+dx/l*back
 for(let i=0,n=Math.ceil(l/14);i<n;i++){
   const t=(i+.5)/n-.5,w={...fixed(x+dx*t,s+ds*t,[l/n/2,thick]),yaw:Math.atan2(-ds,dx),low,high}
   barriers.add(w,Math.hypot(l/n/2,thick))
 }
}
const post=(x,s,r,low)=>barriers.add({...fixed(x,s,[r,r]),low,high:low+6},r)

// ---- buildings ----
const footprints=new Hash(24,2),shopfronts=[],landmarks={}
const flatStyles=Object.entries(layerOf).filter(([n])=>n.startsWith('flats')).map(e=>e[1])
function shopUnit(near,far,a,b,t,y1,zmin){
 const x=(a[0]+b[0])/2,s=(a[1]+b[1])/2,l=Math.hypot(b[0]-a[0],b[1]-a[1]),y0=land.height(x+t[1]*1.2,s-t[0]*1.2),top=Math.min(y1-.15,y0+3.5)
 if(upgradeKotze&&Math.hypot(x+639,s+345)<92)kotzeShops.push({x,s,t,l,y0,top,y1})
 const pick=Math.floor(random()*(layerCount-layerOf.shops)*2),layer=layerOf.shops+(pick>>1),half=pick%2
 // Two shops share a layer. v runs up from the bottom of the image.
 const v0=half?.003:.503,v1=half?.497:.997
 far.quad([a[0],y0,-a[1]],[b[0],y0,-b[1]],[b[0],top,-b[1]],[a[0],top,-a[1]],[t[1],0,t[0]],.004,v0,.996,v1,layer,[1,1,1])
 if(y1>top)far.wall(a,b,top,y1,layerOf.plaster,[.55,.52,.48])
 far.wall(a,b,zmin-1,y0+.01,layerOf.concrete,[.6,.58,.55])
 if(l>4&&random()<.55){
   // A projecting blade sign repeats the fascia lettering.
   const px=a[0]+t[0]*.6+t[1]*.75,ps=a[1]+t[1]*.6-t[0]*.75,w=1.25,h=.5,y=y1+.55
   for(const side of [1,-1]){
     const p=[px-t[1]*w/2*side+t[0]*.05*side,ps+t[0]*w/2*side+t[1]*.05*side],q=[px+t[1]*w/2*side+t[0]*.05*side,ps-t[0]*w/2*side+t[1]*.05*side]
     near.quad([p[0],y-h/2,-p[1]],[q[0],y-h/2,-q[1]],[q[0],y+h/2,-q[1]],[p[0],y+h/2,-p[1]],[t[0]*side,0,-t[1]*side],.02,v1-.105,.98,v1,layer,[1.05,1.05,1.05])
   }
 }
 shopfronts.push({x:x+t[1]*1.7,s:s-t[0]*1.7,yaw:Math.atan2(t[1],-t[0])})
}
function hipRoof(p,ring,y,layer,tint){
 // Smallest box around the plan, tried along each wall.
 let best=null
 for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])
   if(l<1)continue
   const t=[(b[0]-a[0])/l,(b[1]-a[1])/l],us=ring.map(q=>q[0]*t[0]+q[1]*t[1]),vs=ring.map(q=>-q[0]*t[1]+q[1]*t[0])
   const u0=Math.min(...us),u1=Math.max(...us),v0=Math.min(...vs),v1=Math.max(...vs),area=(u1-u0)*(v1-v0)
   if(!best||area<best.area)best={area,t,u:(u0+u1)/2,v:(v0+v1)/2,a:(u1-u0)/2,b:(v1-v0)/2}
 }
 let {t,u,v,a,b}=best
 if(b>a){t=[-t[1],t[0]];[u,v]=[v,-u];[a,b]=[b,a]}
 const own=Math.abs(T.ShapeUtils.area(ring.map(q=>new T.Vector2(...q))))
 if(own/best.area<.66||b>11)return false
 a+=.55;b+=.55
 const h=Math.min(b*.62,4.2),ridge=Math.max(.2,a-b*.95),at=(i,j,y)=>[t[0]*(u+i)-t[1]*(v+j),y,-(t[1]*(u+i)+t[0]*(v+j))],low=y-.12
 const e=[at(-a,-b,low),at(a,-b,low),at(a,b,low),at(-a,b,low)],r=[at(-ridge,0,y+h),at(ridge,0,y+h)],k=.42,slope=Math.hypot(b,h)
 const n=(i,j)=>{const m=[t[0]*i-t[1]*j,1.4,-(t[1]*i+t[0]*j)],q=Math.hypot(...m);return m.map(w=>w/q)}
 p.quad(e[0],e[1],r[1],r[0],n(0,-1),-a*k,0,a*k,slope*k,layer,tint)
 p.quad(e[2],e[3],r[0],r[1],n(0,1),-a*k,0,a*k,slope*k,layer,tint)
 p.quad(e[1],e[2],r[1],r[1],n(1,0),-b*k,0,b*k,slope*k,layer,tint)
 p.quad(e[3],e[0],r[0],r[0],n(-1,0),-b*k,0,b*k,slope*k,layer,tint)
 p.quad(e[3],e[2],e[1],e[0],[0,-1,0],0,0,1,1,layerOf.plaster,[.5,.48,.45])
 return true
}
const ironTints=[[.95,.97,1],[.62,.8,.66],[1.05,.55,.42],[.8,.72,.64],[.55,.62,.72]]
for(const [flatRing,levels,zmin,zmax,kind,shop,special,near,flags] of cityMap.buildings){
 const L=layerOf,ring=[]
 for(let i=0;i<flatRing.length;i+=2)ring.push([flatRing[i],flatRing[i+1]])
 const cx=ring.reduce((a,p)=>a+p[0],0)/ring.length,cs=ring.reduce((a,p)=>a+p[1],0)/ring.length
 const reach=Math.max(...ring.map(p=>Math.hypot(p[0]-cx,p[1]-cs)))
 if(special){
   landmarks[special]={x:cx,s:cs,reach,low:zmin,base:zmax}
   ring.forEach((a,i)=>solidWall(a,ring[(i+1)%ring.length],zmin-3,zmax+170))
   footprints.add({x:cx,s:cs,ring,top:zmax+170},reach);continue
 }
 seed=1+Math.floor(scatter(cx,cs)*2147483000)
 const far=pile(tileOf(cx,cs)),close=pile(nearTile(cx,cs)),n=Math.max(1,Math.round(levels))
 const jitter=.84+random()*.3,warm=(random()-.5)*.09,tint=[jitter*(1+warm),jitter,jitter*(1-warm)]
 let top
 if(kind===0){
   const first=zmax+(shop?4.15:3.2),style=choose(flatStyles),shift=Math.floor(random()*4)/4
   top=first+(n-1)*3.05
   const plain=style===L['flats-brick']?L.redbrick:L.plaster,plainTint=plain===L.redbrick?tint:tint.map((v,i)=>v*[.94,.9,.82][i])
   const balconies=random()<.45&&style!==L['flats-balcony']&&style!==L['flats-grey']
   ring.forEach((a,i)=>{
     const b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])
     if(l<.05)return
     const t=[(b[0]-a[0])/l,(b[1]-a[1])/l],flag=flags[i]
     if(near&&(flag!==1||l>3))solidWall(a,b,zmin-3,top)
     if(flag===1||l<2.1){far.wall(a,b,zmin-1,top+.85,plain,plainTint);return}
     const bays=Math.max(1,Math.round(l/3.3))
     if(n>1)far.wall(a,b,first,top,style,tint,shift,0,shift+bays/4,(n-1)/4)
     far.wall(a,b,top,top+.85,L.concrete,[.92,.9,.86])
     if(flag===2&&shop&&l>3.2&&near){
       const count=Math.max(1,Math.round(l/7)),at=k=>[a[0]+t[0]*l*k/count,a[1]+t[1]*l*k/count]
       for(let k=0;k<count;k++)shopUnit(close,far,at(k),at(k+1),t,first,zmin)
       if(random()<.72){
         const x=(a[0]+b[0])/2+t[1]*1.05,s=(a[1]+b[1])/2-t[0]*1.05
         close.box(x,first-.16,s,l-.2,.24,2.1,t,L.concrete,[.72,.7,.66])
         close.box(x+t[1]*1.07,first-.06,s-t[0]*1.07,l-.2,.5,.06,t,L.plaster,choose([[.75,.18,.14],[.14,.3,.5],[.16,.38,.24],[.85,.66,.16],[.6,.58,.54]]))
       }
     }else{
       far.wall(a,b,zmax,first,style,tint.map(v=>v*.9),shift,0,shift+bays/4,.25)
       far.wall(a,b,zmin-1,zmax+.01,L.concrete,[.66,.63,.6])
     }
     if(!near||n<2||l<5)return
     const w=l/bays
     for(let f=0;f<n-1;f++){
       const y=first+f*3.05
       if(balconies&&flag===2)for(let k=i%2;k<bays;k+=3){
         const m=(k+.5)*w,x=a[0]+t[0]*m+t[1]*.6,s=a[1]+t[1]*m-t[0]*.6
         close.box(x,y+.04,s,w*.95,.16,1.2,t,L.concrete,[.84,.82,.77])
         close.box(x+t[1]*.56,y+.58,s-t[0]*.56,w*.95,.92,.07,t,L.plaster,f%3===k%2?[.5,.6,.66]:plainTint)
       }
       if(random()<.3){
         const m=(Math.floor(random()*bays)+.86)*w
         close.box(a[0]+t[0]*m+t[1]*.2,y+.6,a[1]+t[1]*m-t[0]*.2,.78,.55,.36,t,L.iron,[1.2,1.2,1.16])
       }
     }
     // String courses cast a shadow line under the parapet.
     close.box((a[0]+b[0])/2+t[1]*.1,top+.1,(a[1]+b[1])/2-t[0]*.1,l,.28,.3,t,L.concrete,[.95,.92,.87])
   })
   far.flat(ring,top+.05,L.bitumen,[.8,.79,.77])
   if(reach>7&&n>3){
     const t=[ring[1][0]-ring[0][0],ring[1][1]-ring[0][1]],l=Math.hypot(...t)||1;t[0]/=l;t[1]/=l
     far.box(cx,top+1.6,cs,Math.min(6.5,reach*.6),3.2,Math.min(4.2,reach*.4),t,plain,plainTint)
     if(near)close.box(cx+t[0]*reach*.35,top+1,cs+t[1]*reach*.35,1.8,1.9,1.8,t,L.iron,[.95,1.05,.95])
   }
 }else{
   const church=kind===2,storey=church?7.5:3.15;top=zmax+storey*(church?1:n)+.2
   const style=church?L['house-brick']:choose([L['house-cream'],L['house-brick'],L['house-cream'],L['house-blue'],L['house-pink']])
   const plain=style===L['house-brick']?L.redbrick:L.plaster
   const coat=plain===L.redbrick?tint:style===L['house-blue']?[.72*jitter,.9*jitter,jitter]:style===L['house-pink']?[1.12*jitter,.87*jitter,.77*jitter]:[1.1*jitter,1.02*jitter,.85*jitter]
   ring.forEach((a,i)=>{
     const b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])
     if(l<.05)return
     if(near)solidWall(a,b,zmin-3,top)
     if(!church&&flags[i]!==1&&l>4.5)far.wall(a,b,zmax,top,style,[jitter,jitter,jitter],0,0,Math.max(1,Math.round(l/12)),n)
     else far.wall(a,b,zmax,top,plain,coat)
     far.wall(a,b,zmin-1,zmax+.01,L.concrete,[.62,.58,.54])
   })
   const tiled=random()<.4
   if(!hipRoof(far,ring,top,tiled?L.tiles:random()<.16?L.rust:L.iron,tiled?[jitter,jitter*.9,jitter*.86]:choose(ironTints).map(v=>v*1.1)))far.flat(ring,top+.02,L.iron,choose(ironTints))
 }
 if(near)footprints.add({x:cx,s:cs,ring,top},reach)
}
// Plastered, face-brick and precast garden walls.
for(const line of cityMap.fences){
 seed=1+Math.floor(scatter(...line[0])*2147483000)
 const L=layerOf,h=1.25+random()*.95,brick=random()<.3,layer=brick?L.redbrick:random()<.5?L.plaster:L.concrete,j=.8+random()*.35
 const tint=brick?[j,j,j]:choose([[1,.94,.8],[.98,.8,.66],[.9,.9,.88],[.72,.8,.78],[1.05,1.03,.96]]).map(v=>v*j)
 for(let i=0;i+1<line.length;i++){
   const a=line[i],b=line[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])
   if(l<.1)continue
   const r=[(b[1]-a[1])/l*.11,-(b[0]-a[0])/l*.11],ya=land.base(...a)+kerbHeight,yb=land.base(...b)+kerbHeight,p=pile(tileOf(...a))
   const P=(q,d,y)=>[q[0]+r[0]*d,y,-q[1]-r[1]*d]
   p.quad(P(a,1,ya-.6),P(b,1,yb-.6),P(b,1,yb+h),P(a,1,ya+h),[r[0]*9,0,-r[1]*9],0,0,l*.3,h*.3,layer,tint)
   p.quad(P(b,-1,yb-.6),P(a,-1,ya-.6),P(a,-1,ya+h),P(b,-1,yb+h),[-r[0]*9,0,r[1]*9],0,0,l*.3,h*.3,layer,tint)
   p.quad(P(a,1,ya+h),P(b,1,yb+h),P(b,-1,yb+h),P(a,-1,ya+h),[0,1,0],0,0,l*.3,.1,L.concrete,[.9,.88,.83])
   solidWall(a,b,Math.min(ya,yb)-2,Math.max(ya,yb)+h,.16,false)
 }
}

// ---- freeway barriers and bridges ----
function jersey(line,level){
 for(let i=0;i+1<line.length;i++){
   const [a,b]=[line[i],line[i+1]],l=Math.hypot(b[0]-a[0],b[1]-a[1])
   if(l<.1)continue
   const n=[(b[1]-a[1])/l,-(b[0]-a[0])/l],ya=level(a),yb=level(b),p=pile(tileOf(a[0],a[1])),tint=i%2?[.98,.96,.92]:[.9,.88,.84],skin=layerOf.concrete
   const P=(q,d,y)=>[q[0]+n[0]*d,y,-q[1]-n[1]*d]
   for(const side of [1,-1]){
     const [A,B,YA,YB]=side>0?[a,b,ya,yb]:[b,a,yb,ya],N=[n[0]*side*.95,.25,-n[1]*side*.95]
     p.quad(P(A,.3*side,YA-.3),P(B,.3*side,YB-.3),P(B,.12*side,YB+.4),P(A,.12*side,YA+.4),N,0,0,l*.3,.2,skin,tint.map(v=>v*.86))
     p.quad(P(A,.12*side,YA+.4),P(B,.12*side,YB+.4),P(B,.08*side,YB+.9),P(A,.08*side,YA+.9),N,0,0,l*.3,.2,skin,tint)
   }
   p.quad(P(a,.08,ya+.9),P(b,.08,yb+.9),P(b,-.08,yb+.9),P(a,-.08,ya+.9),[0,1,0],0,0,l*.3,.05,skin,tint)
   solidWall(a,b,Math.min(ya,yb)-1.5,Math.max(ya,yb)+1,.24,false)
 }
}
for(const line of cityMap.rails)jersey(line,p=>land.base(...p)+.02)
for(const d of land.decks){
 // Parallel carriageways can overlap, so skip parapets that would stand on a neighbour.
 const others=land.decks.filter(o=>o!==d),skin=layerOf.concrete
 const side=(i,off)=>{
   const a=d.line[Math.max(0,i-1)],b=d.line[Math.min(d.line.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),[x,s,z]=d.line[i]
   return [x+(b[1]-a[1])/l*off,s-(b[0]-a[0])/l*off,z]
 }
 const onOther=(x,s,z)=>others.some(o=>{
   for(let i=0;i+1<o.line.length;i++){
     const [ax,as,az]=o.line[i],[bx,bs]=o.line[i+1],dx=bx-ax,ds=bs-as,t=clamp(((x-ax)*dx+(s-as)*ds)/(dx*dx+ds*ds),0,1)
     if(Math.hypot(x-ax-t*dx,s-as-t*ds)<o.half&&Math.abs(az-z)<3)return true
   }
   return false
 })
 const strip=(from,to,lift,material,size)=>{
   const pos=[],uv=[],index=[]
   d.line.forEach((_,i)=>{for(const off of [from,to]){const [x,s,z]=side(i,off);pos.push(x,z+lift,-s);uv.push(x/size,s/size)}})
   for(let i=0;i+1<d.line.length;i++)index.push(i*2,i*2+1,i*2+3,i*2,i*2+3,i*2+2)
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals()
   const m=new T.Mesh(g,material);m.receiveShadow=m.castShadow=true;scene.add(m)
 }
 const road=d.fast?d.half:d.road
 strip(-road,road,.012,groundSkins.tar[0],5.5)
 if(!d.fast)for(const k of [-1,1])strip(...(k<0?[-d.half,-road]:[road,d.half]),kerbHeight,groundSkins.pave[0],3.1)
 for(let i=0;i+1<d.line.length;i++){
   const [a0,a1]=[side(i,-d.half),side(i+1,-d.half)],[b0,b1]=[side(i,d.half),side(i+1,d.half)],p=pile(tileOf(a0[0],a0[1])),l=Math.hypot(a1[0]-a0[0],a1[1]-a0[1])||1
   const V=(q,y)=>[q[0],q[2]+y,-q[1]],dx=(a1[0]-a0[0])/l,ds=(a1[1]-a0[1])/l,tint=[.86,.84,.8]
   p.quad(V(b0,-1.15),V(b1,-1.15),V(b1,.05),V(b0,.05),[ds,0,dx],0,0,l*.3,.35,skin,tint)
   p.quad(V(a1,-1.15),V(a0,-1.15),V(a0,.05),V(a1,.05),[-ds,0,-dx],0,0,l*.3,.35,skin,tint)
   p.quad(V(a0,-1.15),V(a1,-1.15),V(b1,-1.15),V(b0,-1.15),[0,-1,0],0,0,l*.3,d.half*.6,skin,[.6,.58,.56])
 }
 for(const k of [-1,1]){
   let run=[]
   const finish=()=>{if(run.length>1)jersey(run,q=>q[2]+(d.fast?0:kerbHeight));run=[]}
   d.line.forEach((_,i)=>{const q=side(i,k*(d.half-.28)),o=side(i,k*(d.half+.4));onOther(...o)?finish():run.push(q)});finish()
 }
 let since=9
 for(let i=1;i<d.line.length-1;i++){
   const [x,s,z]=d.line[i],[px,ps]=d.line[i-1],floor=land.base(x,s),l=Math.hypot(x-px,s-ps);since+=l
   if(since<21||z-floor<3.4||[-d.half*.6,0,d.half*.6].some(o=>{const q=side(i,o);return land.beyondKerb(q[0],q[1])<.5}))continue
   since=0
   const t=[(x-px)/l,(s-ps)/l],p=pile(tileOf(x,s))
   p.box(x,(z-1+floor)/2,s,1.3,z-floor,d.half*1.1,t,skin,[.8,.78,.74]);p.box(x,z-1.5,s,1.9,.9,d.half*1.9,t,skin,[.84,.82,.78])
   solidWall([x-t[0],s-t[1]],[x+t[0],s+t[1]],floor-1,z-1.2,d.half*.55,false)
 }
}
