// Ground heights, kerbs and bridge decks from the compiled map. x east, s north, heights in metres.
const decode=str=>Uint8Array.from(atob(str),ch=>ch.charCodeAt(0))
const cityMap=districtData.map,mapBytes=decode(districtData.mapBin)
// Objects are filed under every cell they could touch, so a lookup reads one cell.
class Hash{
 constructor(size=12,reach=4){this.size=size;this.reach=reach;this.cells=new Map()}
 key(x,s){return Math.floor(x/this.size)*100003+Math.floor(s/this.size)}
 each(o,r,fn){
   const q=this.size;r+=this.reach
   for(let i=Math.floor((o.x-r)/q);i<=Math.floor((o.x+r)/q);i++)for(let j=Math.floor((o.s-r)/q);j<=Math.floor((o.s+r)/q);j++)fn(i*100003+j)
 }
 add(o,r){this.each(o,r,k=>{const c=this.cells.get(k);c?c.push(o):this.cells.set(k,[o])});return o}
 remove(o,r){this.each(o,r,k=>{const c=this.cells.get(k),i=c?c.indexOf(o):-1;if(i>=0)c.splice(i,1)})}
 near(x,s){return this.cells.get(this.key(x,s))||Hash.none}
}
Hash.none=[]
const kerbHeight=.17
const land=(()=>{
 const [W,H,at]=cityMap.raster,raster=new Int16Array(mapBytes.buffer,at,W*H),[ox,os]=cityMap.out,cell=cityMap.cell
 function base(x,s){
   const u=clamp((x-ox)/cell,0,W-1.001),v=clamp((s-os)/cell,0,H-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*W+i
   return .01*((raster[k]*(1-a)+raster[k+1]*a)*(1-b)+(raster[k+W]*(1-a)+raster[k+W+1]*a)*b)
 }
 // Kerb rings keep the road on their left.
 const [kerbAt,counts]=cityMap.kerbs,points=new Float32Array(mapBytes.buffer,kerbAt,counts.reduce((a,b)=>a+b)*2)
 const size=4,files=new Map(),step=2,[x0,s0,x1,s1]=cityMap.play,left=x0-160,low=s0-160
 const cols=Math.ceil((x1-x0+320)/step),rows=Math.ceil((s1-s0+320)/step),tar=new Uint8Array(cols*rows),cuts=Array.from({length:rows},()=>[])
 let start=0
 for(const n of counts){
   for(let i=start;i<start+n-1;i++){
     const ax=points[i*2],as=points[i*2+1],bx=points[i*2+2],bs=points[i*2+3]
     for(let p=Math.floor((Math.min(ax,bx)-.6)/size);p<=Math.floor((Math.max(ax,bx)+.6)/size);p++)
       for(let q=Math.floor((Math.min(as,bs)-.6)/size);q<=Math.floor((Math.max(as,bs)+.6)/size);q++){
         const k=p*100003+q,c=files.get(k);c?c.push(i):files.set(k,[i])
       }
     for(let j=Math.max(0,Math.ceil((Math.min(as,bs)-low)/step-.5));j<rows;j++){
       const s=low+(j+.5)*step
       if(s>=Math.max(as,bs))break
       if((as<=s)!==(bs<=s))cuts[j].push(ax+(s-as)/(bs-as)*(bx-ax))
     }
   }
   start+=n
 }
 cuts.forEach((c,j)=>{
   c.sort((a,b)=>a-b)
   for(let k=0;k+1<c.length;k+=2)for(let i=Math.max(0,Math.ceil((c[k]-left)/step-.5));i<cols&&left+(i+.5)*step<c[k+1];i++)tar[j*cols+i]=1
 })
 // Distance from the kerb, positive on the pavement side. Beyond half a metre only the sign is known.
 function beyondKerb(x,s){
   const near=files.get(Math.floor(x/size)*100003+Math.floor(s/size))
   let best=.6,side=0,lean=0
   if(near)for(const i of near){
     const ax=points[i*2],as=points[i*2+1],dx=points[i*2+2]-ax,ds=points[i*2+3]-as,q=dx*dx+ds*ds||1e-9
     const t=clamp(((x-ax)*dx+(s-as)*ds)/q,0,1),d=Math.hypot(x-ax-t*dx,s-as-t*ds),cross=(dx*(s-as)-ds*(x-ax))/Math.sqrt(q)
     if(d<best-1e-6||d<best+1e-6&&Math.abs(cross)>lean){best=d;lean=Math.abs(cross);side=cross>0?-1:1}
   }
   if(side)return side*best
   const i=Math.floor((x-left)/step),j=Math.floor((s-low)/step)
   return i>=0&&j>=0&&i<cols&&j<rows&&tar[j*cols+i]?-1:1
 }
 const decks=cityMap.decks.map(d=>{
   const xs=d.line.map(p=>p[0]),ss=d.line.map(p=>p[1])
   return {...d,box:[Math.min(...xs)-d.half,Math.min(...ss)-d.half,Math.max(...xs)+d.half,Math.max(...ss)+d.half]}
 })
 // The bridge deck over or under a point: its height and the distance from its centre line.
 function deckAt(x,s){
   let found=null
   for(const d of decks){
     if(x<d.box[0]||s<d.box[1]||x>d.box[2]||s>d.box[3])continue
     for(let i=0;i+1<d.line.length;i++){
       const [ax,as,az]=d.line[i],[bx,bs,bz]=d.line[i+1],dx=bx-ax,ds=bs-as,q=dx*dx+ds*ds,t=((x-ax)*dx+(s-as)*ds)/q,c=clamp(t,0,1)
       if(i===0&&t*Math.sqrt(q)<-.4||i+2===d.line.length&&(t-1)*Math.sqrt(q)>.4)continue
       const off=Math.hypot(x-ax-c*dx,s-as-c*ds)
       if(off<=d.half&&(!found||off<found.off))found={z:az+c*(bz-az),off,deck:d}
     }
   }
   return found
 }
 // h picks the level when a bridge crosses. Without it the lower ground is used.
 function height(x,s,h){
   const g=base(x,s)+kerbHeight*clamp(beyondKerb(x,s)/.3,0,1)
   if(h===undefined)return g
   const d=deckAt(x,s)
   if(!d||h<d.z-2.6)return g
   // Near an abutment the ground and the deck meet, and the deck wins.
   const top=d.z+(d.deck.fast?0:kerbHeight*clamp((d.off-d.deck.road)/.3,0,1))
   return g>top+.6?g:top
 }
 return {base,height,beyondKerb,deckAt,decks}
})()
// The crowded, built-up west. Houses and gardens lie east of the freeway.
const dense=(x,s)=>x<140&&s>-900&&s<720
