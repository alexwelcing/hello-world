// Diegetic water and two small contact calls, generated only on opt-in.
let ctx,output
export function toggleSound(on) {
  if(!on){ctx?.suspend();return}
  if(ctx)return ctx.resume()
  ctx=new AudioContext()
  output=ctx.createGain()
  output.gain.value=.18
  output.connect(ctx.destination)
  const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
  const samples=buffer.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  const s=ctx.createBufferSource()
  s.buffer=buffer;s.loop=true
  const filter=ctx.createBiquadFilter()
  filter.type='bandpass';filter.frequency.value=750;filter.Q.value=.32
  const g=ctx.createGain();g.gain.value=.19
  s.connect(filter).connect(g).connect(output);s.start()
  const lfo=ctx.createOscillator(),amount=ctx.createGain()
  amount.gain.value=270;lfo.frequency.value=.14
  lfo.connect(amount).connect(filter.frequency);lfo.start()
}
export function call(i,splash=false){
  if(ctx?.state!=='running')return
  const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime
  const freq=splash?245:i?770:565
  osc.frequency.value=freq
  osc.frequency.exponentialRampToValueAtTime(freq*(splash?.41:1.49),now+.084)
  osc.frequency.exponentialRampToValueAtTime(freq*.81,now+.26)
  gain.gain.value=.001
  gain.gain.linearRampToValueAtTime(.53,now+.029)
  gain.gain.exponentialRampToValueAtTime(.001,now+.28)
  osc.connect(gain).connect(output);osc.start();osc.stop(now+.31)
}
