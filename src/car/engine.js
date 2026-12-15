// Crossfade adjacent, pitch-corrected recordings of a BMW turbo six.
// A low thud with a short metallic rattle, scaled by impact speed.
function crashSound(ctx,speed){
  const now=ctx.currentTime,force=clamp(speed/16,.08,1),length=.18+.5*force
  const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*length),ctx.sampleRate),data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++){
    const t=i/data.length
    data[i]=(Math.random()*2-1)*(1-t)**3*(t>.12&&Math.sin(i*.011)>.2?.55:1)
  }
  for(const [type,frequency,volume] of [['lowpass',240+500*force,.95],['bandpass',2600,.3*force]]){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain()
    source.buffer=buffer;filter.type=type;filter.frequency.value=frequency;level.gain.setValueAtTime(volume*force,now)
    source.connect(filter).connect(level).connect(ctx.destination);source.start()
  }
}
function createEngine(ctx){
  const master=ctx.createGain(),tone=ctx.createBiquadFilter(),meter=ctx.createAnalyser()
  master.gain.value=0
  tone.type='lowpass';tone.Q.value=-3
  tone.connect(master).connect(meter).connect(ctx.destination)
  const layers=engineBank.map(([base,encoded])=>{
    const pcm=new Int16Array(Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0)).buffer)
    const source=ctx.createBufferSource(),level=ctx.createGain()
    source.buffer=ctx.createBuffer(1,pcm.length,16000)
    const channel=source.buffer.getChannelData(0)
    for(let i=0;i<pcm.length;i++)channel[i]=pcm[i]/32768
    level.gain.value=0;source.loop=true
    source.connect(level).connect(tone);source.start()
    return {base,source,level}
  })
  // Support the low frequencies lost to the camera microphone.
  const bass=ctx.createOscillator(),bassGain=ctx.createGain()
  bassGain.gain.value=0
  bass.connect(bassGain).connect(tone);bass.start()
  function update(car,inside,silent){
    const now=ctx.currentTime,rpm=car.rpm
    const load=car.gas*(car.shift>.04?.22:1)
    const smooth=(param,value,time=.028)=>param.setTargetAtTime(value,now,time)
    const upper=layers.findIndex(l=>l.base>=rpm)
    const hi=upper<0?layers.length-1:Math.max(1,upper),lo=hi-1
    const t=clamp((rpm-layers[lo].base)/(layers[hi].base-layers[lo].base),0,1)*Math.PI/2
    layers.forEach(({base,level,source},i)=>{
      smooth(level.gain,i===lo?Math.cos(t):i===hi?Math.sin(t):0)
      smooth(source.playbackRate,clamp(rpm/base,.4,2))
    })
    smooth(bass.frequency,rpm/20)
    smooth(bassGain.gain,.064+.045*load)
    smooth(tone.frequency,(inside?920:2400)+(inside?950:3000)*load,.06)
    smooth(master.gain,silent?0:(inside?.76:1)*(.16+.42*load+.11*rpm/7000),.018)
  }
  return {update,meter}
}
