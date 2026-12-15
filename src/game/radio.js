// Car radio for free roam. Every track is synthesised from the notes below, so there are no recordings to load.
const radio=(()=>{
const hz=n=>440*2**((n-69)/12)
// Instruments. Each schedules one note on a channel {ctx,out,echo,noise} at a time in seconds.
function voice(ch,at,{note,to=note,length,level,type='sine',attack=.006,cut=0,wobble=0,echo=0}){
 const {ctx}=ch,o=ctx.createOscillator(),g=ctx.createGain();o.type=type
 o.frequency.setValueAtTime(hz(note),at);if(to!==note)o.frequency.exponentialRampToValueAtTime(hz(to),at+Math.min(.14,length*.6))
 g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+attack);g.gain.exponentialRampToValueAtTime(.0008,at+length)
 let end=o
 if(cut){const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=cut;o.connect(f);end=f}
 if(wobble){const l=ctx.createOscillator(),d=ctx.createGain();l.frequency.value=5.2;d.gain.setValueAtTime(0,at);d.gain.linearRampToValueAtTime(wobble,at+Math.min(.3,length));l.connect(d).connect(o.detune);l.start(at);l.stop(at+length)}
 end.connect(g).connect(ch.out)
 if(echo){const s=ctx.createGain();s.gain.value=echo;g.connect(s).connect(ch.echo)}
 o.start(at);o.stop(at+length+.02)
}
function hiss(ch,at,length,level,type,frequency){
 const {ctx}=ch,n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=ch.noise;f.type=type;f.frequency.value=frequency
 g.gain.setValueAtTime(level,at);g.gain.exponentialRampToValueAtTime(.0008,at+length);n.connect(f).connect(g).connect(ch.out);n.start(at,Math.random()*.2);n.stop(at+length)
}
const kick=(ch,at,level=.6)=>voice(ch,at,{note:50,to:31,length:.24,level})
const clap=(ch,at,level=.2)=>{for(const d of [0,.012,.026])hiss(ch,at+d,.13,level*.7,'bandpass',1700)}
const hat=(ch,at,level,length=.04)=>hiss(ch,at,length,level,'highpass',7500)
const rim=(ch,at,level=.12)=>voice(ch,at,{note:86,to:79,length:.05,level,type:'triangle'})
const log=(ch,at,note,length,level=.5)=>{voice(ch,at,{note:note+12,to:note,length,level,type:'triangle'});voice(ch,at,{note,length:length*1.2,level:level*.6})}
const pad=(ch,at,notes,length,level,cut)=>{for(const note of notes)voice(ch,at,{note,length,level:level*2.2,type:'sawtooth',attack:.25,cut})}
const organ=(ch,at,notes,length,level)=>{for(const note of notes){voice(ch,at,{note,length,level:level*1.5,attack:.01});voice(ch,at,{note:note+12,length:length*.8,level:level*.7,attack:.01})}}
const lead=(ch,at,note,length,level,type='triangle',cut=2600)=>voice(ch,at,{note,length:Math.max(.16,length),level:level*2,type,attack:.02,cut,wobble:14,echo:.35})

// A melody line is written as [step, note, length in steps] for each bar.
const sing=(ch,at,k,line,beat,...how)=>{for(const [s,n,l] of line||[])if(s===k)lead(ch,at,n,l*beat*1.15,...how)}
// Form: one entry for every eight bars. d drums, b bass, c chords, l lead.
const tracks=[
 {name:'Ponte Sunset',bpm:112,swing:.08,form:['dbc','dbcl','dbc','cl','dbc','dbcl','dbcl','dc'],
  chords:[[57,60,64,71],[53,57,60,64],[60,64,67,71],[55,59,62,64]],roots:[33,29,36,31],
  tune:[[[0,76,3],[6,74,2],[10,72,4]],[[2,69,6]],[[0,67,3],[4,71,2],[8,72,6]],[[4,74,2],[8,71,7]],[[0,76,3],[6,79,2],[10,76,4]],[[2,72,4],[8,69,4]],[[0,71,2],[4,72,2],[8,76,6]],[[2,74,3],[8,67,8]]],
  play(ch,at,k,bar,on,beat){
   const n=bar%4,r=this.roots[n]
   if(on('d')){if(k%4===0)kick(ch,at,.5);hat(ch,at,k%4===2?.1:.035,k%4===2?.08:.03);if([3,6,11,14].includes(k))rim(ch,at);if(k===4||k===12)clap(ch,at,.13)}
   if(on('b')){const hit=(bar%2?{0:0,3:0,6:7,10:0,11:12,14:5}:{0:0,5:0,7:0,10:7,13:0,15:-2})[k];if(hit!==undefined)log(ch,at,r+hit,.36,.46)}
   if(on('c')){if(k===0)pad(ch,at,this.chords[n],beat*17,.028,900);if(k===3||k===10)organ(ch,at,this.chords[n].slice(1),.22,.035)}
   if(on('l'))sing(ch,at,k,this.tune[bar%8],beat,.12)
  }},
 {name:'Rank 13',bpm:103,swing:.1,form:['dbc','dbcl','dbc','dbcl','db','cl','dbcl','dbcl'],
  chords:[[58,62,67],[58,63,67],[58,62,65],[57,60,65]],roots:[31,27,34,29],
  tune:[[[0,79,2],[3,79,1],[6,77,2],[10,74,4]],[[0,75,2],[3,75,1],[6,74,2],[10,70,4]],[[2,74,2],[6,77,2],[10,79,4]],[[0,77,2],[4,74,2],[8,72,6]]],
  play(ch,at,k,bar,on,beat){
   const n=bar%4,r=this.roots[n]
   if(on('d')){if(k%4===0)kick(ch,at,.62);if(k===4||k===12)clap(ch,at,.24);if(k%4===2)hat(ch,at,.14,.11);else if(k%2)hat(ch,at,.04);if(bar%8===7&&k>11)clap(ch,at,.14)}
   if(on('b')){const hit={0:0,3:0,6:0,8:12,11:7,14:5}[k];if(hit!==undefined){voice(ch,at,{note:r+hit,length:.28,level:.42,type:'sawtooth',cut:420});voice(ch,at,{note:r+hit,length:.3,level:.3})}}
   if(on('c')&&[2,6,10,13].includes(k))organ(ch,at,this.chords[n],.17,.07)
   if(on('l'))sing(ch,at,k,this.tune[bar%4],beat,.085,'square',1900)
  }},
 {name:'Rockey Nights',bpm:126,swing:.3,form:['dbc','dbcl','dbcl','bc','dbcl','dbc','bcl','dbcl'],
  chords:[[57,60,65],[58,62,65],[57,60,65],[58,60,64]],walk:[[29,33,36,38],[34,38,41,38],[36,33,29,33],[36,40,43,40]],
  tune:[[[0,72,3],[4,77,3],[8,76,2],[10,74,2],[12,72,4]],[[2,74,2],[4,70,4],[10,74,2],[12,77,4]],[[0,81,5],[6,79,2],[8,77,4]],[[2,76,2],[4,79,4],[10,76,2],[12,72,4]],[[0,69,2],[2,72,2],[4,77,6],[12,81,3]],[[0,82,4],[6,81,2],[8,77,6]],[[0,77,2],[2,76,2],[4,74,2],[6,72,6]],[[4,67,2],[6,70,2],[8,72,7]]],
  play(ch,at,k,bar,on,beat){
   const n=bar%4
   if(on('d')){if(k===0||k===8)kick(ch,at,.42);if(k===4||k===12)hiss(ch,at,.16,.1,'bandpass',2400);if(k%4===0||k===6||k===14)hat(ch,at,.1,.13)}
   if(on('b')&&k%4===0){const note=this.walk[n][k/4];voice(ch,at,{note,length:beat*4.2,level:.5,type:'triangle',cut:700});voice(ch,at,{note:note+12,length:.12,level:.08,type:'triangle'})}
   if(on('c')&&(k===2||k===6||k===10||k===14))organ(ch,at,this.chords[n],k===6||k===14?.2:.12,.055)
   if(on('l'))sing(ch,at,k,this.tune[bar%8],beat,.12,'sawtooth',1500)
  }},
 {name:'M31 Midnight',bpm:122,swing:0,form:['bc','dbc','dbcl','dbcl','cl','dbc','dbcl','dbcl'],
  chords:[[62,65,69],[58,62,65],[60,65,69],[60,64,67]],roots:[38,34,29,36],
  tune:[[[0,81,6],[8,79,3],[12,77,4]],[[0,74,10]],[[0,77,6],[8,79,3],[12,81,4]],[[0,79,10],[12,76,3]],[[0,81,6],[8,84,3],[12,81,4]],[[0,82,6],[8,81,6]],[[0,77,4],[6,76,4],[12,74,4]],[[0,76,14]]],
  play(ch,at,k,bar,on,beat){
   const n=bar%4,q=this.chords[n]
   if(on('d')){if(k%4===0)kick(ch,at,.6);if(k===4||k===12)clap(ch,at,.2);hat(ch,at,k%4===2?.1:.03,k%4===2?.07:.03)}
   if(on('b')&&k%2===0)voice(ch,at,{note:this.roots[n]+(k%8===6?12:0),length:.2,level:k%4?.36:.22,type:'sawtooth',cut:520})
   if(on('c')){if(k===0)pad(ch,at,q,beat*17,.03,1100);voice(ch,at,{note:q[[0,1,2,1][k%4]]+(k%8>3?24:12),length:.13,level:.04,type:'square',cut:2200,echo:.3})}
   if(on('l'))sing(ch,at,k,this.tune[bar%8],beat,.085,'sawtooth',2300)
  }}
]
const bars=64
function channel(ctx,to){
 const out=ctx.createGain(),echo=ctx.createDelay(1),back=ctx.createGain(),wet=ctx.createGain(),limit=ctx.createDynamicsCompressor()
 const noise=ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate),d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
 echo.delayTime.value=.36;back.gain.value=.32;wet.gain.value=.6;limit.threshold.value=-10;limit.ratio.value=8
 echo.connect(back).connect(echo);echo.connect(wet).connect(out);out.connect(limit).connect(to)
 return {ctx,out,echo,noise}
}
// Schedule one sixteenth of a track. Returns its length.
function note(ch,track,step_,at){
 const beat=60/track.bpm/4,k=step_%16,bar=step_>>4,layers=track.form[(bar>>3)%track.form.length]
 track.play(ch,at+(k%2?beat*track.swing:0),k,bar,l=>layers.includes(l),beat)
 return beat
}

// Choices: each track, then the player's own music.
const own=tracks.length
let choice=0,ch=null,step_=0,next=0,told=false
try{const n=+localStorage.getItem('radio');if(Number.isInteger(n)&&n>=0&&n<=own)choice=n}catch{}
const label=()=>choice===own?'Your music  ·  game music off':'♪  '+tracks[choice].name
function silence(){if(!ch)return;const old=ch;old.out.gain.setTargetAtTime(0,old.ctx.currentTime,.05);setTimeout(()=>old.out.disconnect(),600);ch=null}
function tune(n){
 choice=n;step_=0;silence();told=true;tell(label())
 try{localStorage.setItem('radio',n)}catch{}
}
function update(roaming){
 if(!audio)return
 const on=roaming&&!muted&&!paused&&choice!==own
 if(!on){if(ch)silence();return}
 if(!ch){ch=channel(audio,audio.destination);ch.out.gain.value=.34;next=audio.currentTime+.08;if(!told){told=true;tell(label()+'   (J to change)')}}
 if(next<audio.currentTime)next=audio.currentTime+.05
 while(next<audio.currentTime+.25){
   next+=note(ch,tracks[choice],step_,next)
   if(++step_>=bars*16){tune((choice+1)%own);return}
 }
}
return {update,skip:()=>tune((choice+1)%(own+1)),tune,tracks,channel,note,bars,own,get choice(){return choice},get ownMusic(){return choice===own}}
})()
