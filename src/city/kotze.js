// Street dressing for the block around the Kotze Street mission.
const kotzeScene=inDistrict&&upgradeKotze?(()=>{
 const origin=reserved[0],sin=Math.sin(origin.yaw),cos=Math.cos(origin.yaw)
 const group=new T.Group(),boxes=[],bulbs=[],leaves=[]
 scene.add(group)
 const shopNames=['KOTZE HARDWARE','CITY BARBERS','GOLDEN LOAF','KASI MOBILE','BRAAM PRINT','JOZI TEXTILES','HILLBROW RECORDS','FRESH MARKET','CITY SHOES','MAMA’S KITCHEN']
 const palette=['#18444a','#8e3020','#1f3145','#583129','#135a53']
 const ivory='#fff0c6',iron='#242629',gold='#ffb637'
 // A single atlas keeps lettering sharp without a material per sign.
 const atlas=texture(2048,2048,ctx=>{
   for(let i=0;i<16;i++){
     const x=i%2*1024,y=(i>>1)*256
     ctx.save();ctx.translate(x,y)
     const panel=i===0?'#792215':i===1?'#004f48':palette[i%5]
     ctx.fillStyle=panel;ctx.fillRect(0,0,1024,256)
     const type=(str,y,size,col,font='Arial')=>{
       ctx.fillStyle=col;ctx.textAlign='center';ctx.font='bold '+size+'px '+font
       ctx.fillText(str,512,y,950)
     }
     if(i===14){
       ctx.fillStyle='#132427';ctx.fillRect(0,0,1024,256)
       type('KOTZE ST',184,155,ivory)
     }else if(i===15){
       ctx.fillStyle='#173438';ctx.fillRect(0,0,1024,256)
       type('MOGODU  •  PAP  •  CHAKALAKA',105,64,ivory)
       type('KOTA   R35       /       PLATE   R65',202,60,gold)
     }else{
       for(let j=0;j<32;j++){
         ctx.fillStyle=j%2?gold:ivory
         ctx.beginPath();ctx.moveTo(j*32,5);ctx.lineTo(j*32+16,26);ctx.lineTo(j*32+32,5);ctx.fill()
       }
       type(i===0?'DOLLY’S':i===1?'ADDIS COFFEE':shopNames[(i-2)%10],163,i<2?149:119,ivory,i<2?'Georgia':'Arial')
       type(i===0?'K I T C H E N    •    E S T.   1 9 8 6':i===1?'R O A S T E R S    /    J O Z I':'K O T Z E    •    H I L L B R O W',227,39,gold)
     }
     ctx.restore()
   }
 })
 atlas.anisotropy=8
 const signs=new T.BufferGeometry(),pos=[],uv=[],indices=[]
 const v=new T.Vector3(),q=new T.Quaternion(),size=new T.Vector3()
 const matrix=(x,y,z,w,h,d,yaw,tilt=0,roll=0)=>new T.Matrix4().compose(v.set(x,y,z),q.setFromEuler(new T.Euler(tilt,yaw,roll,'YXZ')),size.set(w,h,d))
 let index=0
 for(const shop of kotzeShops){
   const {x,s,l,t,y0,top,y1}=shop,along=(x-origin.x)*sin+(s-origin.s)*cos,side=(x-origin.x)*cos-(s-origin.s)*sin
   if(Math.abs(side)>17||Math.abs(along)>70||Math.abs(t[0])<.9||l<3)continue
   const kitchen=side<0&&Math.abs(along+3.27)<1,coffee=side<0&&Math.abs(along-4.48)<1
   const id=kitchen?0:coffee?1:2+(index++%10),paint=kitchen?'#ad3820':coffee?'#12524d':palette[id%5]
   const yaw=Math.atan2(t[1],t[0]),h=top-y0
   const at=(u,y,z)=>[x+t[0]*u+t[1]*z,y0+y,-s-t[1]*u+t[0]*z]
   function box(u,y,z,w,b,d,color,tilt=0,roll=0,batch=boxes){
     batch.push([matrix(...at(u,y,z),w,b,d,yaw,tilt,roll),color])
   }
   function sign(u,y,z,w,b,n){
     const offset=pos.length/3
     for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
       pos.push(...at(u+(i-.5)*w,y+(j-.5)*b,z))
       uv.push((n%2+.004+i*.992)/2,1-((n>>1)+.01+(1-j)*.98)/8)
     }
     indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3)
   }
   // Steel reveals, lintels and striped canvas awnings.
   box(0,h-.36,.115,l-.04,.86,.22,iron)
   sign(0,h-.36,.231,l-.12,.79,id)
   for(const r of [-1,1]){
     box(r*(l/2-.105),1.33,.1,.2,2.86,.24,iron)
     box(r*(l/2-.105),1.25,.23,.105,2.51,.04,paint)
   }
   if(id<2||id%3===0){
     const n=25
     for(let j=0;j<n;j++){
       const a=l*((j+.5)/n-.5),col=j%2?paint:'#e9cd97'
       box(a,h-.91,.86,l/n+.003,.045,1.76,col,.19)
       box(a,h-1.15,1.71,l/n+.003,.18,.04,col)
     }
     for(let j=-1;j<=1;j++)box(j*l*.453,h-1.13,.85,.044,.044,1.72,iron,-.12)
     box(0,h-.89,.28,l*.8,.045,.07,'#ffd48e',0,0,bulbs)
   }
   if(id<2){
     // Replace the duplicated shop photos with recessed counters and backlit shelves.
     box(0,1.22,.035,l-.1,2.94,.06,'#140e0b')
     box(0,.42,.22,l-.24,.98,.4,paint)
     for(let j=0;j<38;j++)box(l*((j+.5)/38-.5)*.95,.43,.43,.027,.83,.03,'#63341f')
     box(0,.939,.29,l-.19,.09,.67,'#ca9263')
     for(const a of [-.31,0,.31]){
       box(a*l,1.77,.245,.075,1.61,.45,'#553424')
       box(a*l,1.77,.48,.038,1.61,.04,'#b87c43')
     }
     for(let j=0;j<4;j++){
       const u=(j-1.5)*l*.226
       for(const y of [1.23,1.64]){
         box(u,y,.17,1.36,.045,.25,'#996633')
         for(let i=0;i<10;i++){
           const r=scatter(i+j,y),x=u+(i-4.5)*.118
           box(x,y+.12,.18,.089,.19,.088,['#b43211','#eaaa27','#6a8b44','#b65a24'][i%4])
           box(x,y+.113,.228,.082,.062,.006,'#f0d19b')
           box(x,y+.226,.18,.044,.06+r*.04,.044,iron)
         }
       }
       box(u,2.4,.6,.018,.5,.018,iron)
       box(u,2.14,.6,.29,.09,.24,'#ad622c')
       box(u,2.075,.6,.21,.049,.18,'#ffd884',0,0,bulbs)
     }
     for(let j=0;j<23;j++)box((j-11)*l*.042,1.74,.51,.019,1.52,.02,iron)
     if(kitchen){
       sign(-1.76,1.82,.56,2.65,.84,15)
       box(l/2-.89,3.89,.16,1.76,.49,.12,iron)
       sign(l/2-.89,3.89,.225,1.72,.45,14)
     }
     // Ceramic planters with individual angled leaves.
     for(const r of [-1,1]){
       const u=r*(l*.5-.52)
       box(u,.28,.88,.48,.58,.48,'#9c4927')
       box(u,.54,.88,.54,.09,.54,'#c57343')
       for(let j=0;j<29;j++){
         const a=j*2.4,f=scatter(j,r),len=.27+f*.43
         box(u+Math.cos(a)*.22,.62+len*.35,.88+Math.sin(a)*.22,.117,len,.078,
           j%3?'#386337':'#759140',Math.sin(a)*.94,-Math.cos(a)*.94,leaves)
       }
     }
   }
   // Upper-floor frames, sills and railings add depth to the flat window photographs.
   const base=y1-y0
   for(let j of [-1,1]){
     const u=l*j*.245,w=l*.43
     box(u,base+.11,.26,w,.17,.56,'#b1a48d')
     box(u,base+1.02,.52,w,.06,.055,iron)
     box(u,base+.31,.52,w,.048,.055,iron)
     for(let i=0;i<=14;i++)box(u+w*(i/14-.5),base+.63,.52,.029,.84,.029,iron)
   }
 }
 function batch(items,g,mat,cast){
   const o=new T.InstancedMesh(g,mat,items.length)
   items.forEach(([m,color],i)=>{o.setMatrixAt(i,m);o.setColorAt(i,new T.Color(color))})
   o.castShadow=cast;o.receiveShadow=cast;group.add(o)
 }
 batch(boxes,cube,new T.MeshStandardMaterial({roughness:.76}),true)
 batch(leaves,new T.SphereGeometry(.63,6,4),new T.MeshLambertMaterial(),true)
 batch(bulbs,cube,new T.MeshBasicMaterial(),false)
 signs.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 signs.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 signs.setIndex(indices);signs.computeVertexNormals()
 mesh(signs,new T.MeshLambertMaterial({map:atlas,emissiveMap:atlas,emissive:0x777777}),group)
 const car=finishX5()
 return {update(o){
   const d=Math.hypot(o.x-origin.x,o.s-origin.s)
   group.visible=d<150
   car(d<66,group)
 }}
})():null
