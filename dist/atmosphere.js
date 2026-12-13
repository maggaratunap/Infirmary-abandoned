// The wind bed and wildlife calls are synthesized locally after an input gesture.
export function ambience(){
 let ctx,master,canopy,timer,level=.35,day=1
 function mix(){
  if(!ctx)return
  const t=ctx.currentTime
  master.gain.setTargetAtTime(document.hidden?0:level*.52,t,.15)
  canopy.frequency.setTargetAtTime(420+day*570,t,.8)
 }
 function call(){
  if(ctx.state!=='running'||!level||document.hidden)return
  const night=day<.42, base=night?3250:1550+Math.random()*650
  for(let i=0;i<(night?5:2);i++){
   const start=ctx.currentTime+.015+i*(night?.11:.25)
   const end=start+(night?.07:.16),tone=ctx.createOscillator(),env=ctx.createGain()
   tone.frequency.setValueAtTime(base+i*(night?0:110),start)
   tone.frequency.exponentialRampToValueAtTime(base*(night?.97:1.45),end)
   env.gain.setValueAtTime(.0001,start)
   env.gain.exponentialRampToValueAtTime(night?.023:.047,start+.018)
   env.gain.exponentialRampToValueAtTime(.0001,end)
   tone.connect(env).connect(master);tone.start(start);tone.stop(end+.01)
   tone.onended=()=>{tone.disconnect();env.disconnect()}
  }
 }
 function schedule(){call();timer=setTimeout(schedule,day<.42?1350+Math.random()*1800:4200+Math.random()*6500)}
 function unlock(){
  if(!level)return
  if(!ctx){
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!Audio)return
   ctx=new Audio();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)
   canopy=ctx.createBiquadFilter();canopy.type='lowpass';canopy.Q.value=.45
   const len=ctx.sampleRate*4,buf=ctx.createBuffer(1,len,ctx.sampleRate),samples=buf.getChannelData(0)
   let last=0
   for(let i=0;i<len;i++){last=(last+.072*(Math.random()*2-1))/1.034;samples[i]=last*Math.min(1,i/512,(len-i)/512)}
   const wind=ctx.createBufferSource(),swell=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain()
   wind.buffer=buf;wind.loop=true;swell.gain.value=.8;lfo.frequency.value=.085;depth.gain.value=.24
   lfo.connect(depth).connect(swell.gain);wind.connect(canopy).connect(swell).connect(master)
   wind.start();lfo.start();mix();timer=setTimeout(schedule,1900)
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 }
 for(const e of ['pointerdown','keydown','click'])window.addEventListener(e,unlock,{passive:true})
 document.addEventListener('visibilitychange',mix)
 window.addEventListener('pagehide',()=>{clearTimeout(timer);if(ctx)ctx.suspend().catch(()=>{})})
 window.addEventListener('pageshow',e=>{if(e.persisted&&ctx){clearTimeout(timer);schedule();unlock()}})
 return {set(volume,daylight){level=volume/100;day=daylight;mix()},unlock}
}
