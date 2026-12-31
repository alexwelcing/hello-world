// Diegetic water and two small contact calls, generated only on opt-in.
let ctx,output,noise,water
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
  s.buffer=noise=buffer;s.loop=true
  const filter=ctx.createBiquadFilter()
  filter.type='bandpass';filter.frequency.value=750;filter.Q.value=.32
  const g=water=ctx.createGain();g.gain.value=.19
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

// Reuse the creek's noise buffer for short, resonant wood impacts. The
// timing source is the committed phase clock, so a paused visit is silent
// and a checkpoint load cannot play a backlog of footsteps.
function wood(hz,volume,seconds,slide=1){
  const now=ctx.currentTime
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),out=ctx.createGain()
  src.buffer=noise
  filter.type='bandpass'
  filter.Q.value=seconds>.35?24:3.4
  filter.frequency.setValueAtTime(hz,now)
  filter.frequency.exponentialRampToValueAtTime(hz*slide,now+seconds*.72)
  out.gain.setValueAtTime(.0001,now)
  out.gain.exponentialRampToValueAtTime(volume,now+(seconds>.35?.12:.008))
  out.gain.exponentialRampToValueAtTime(.0001,now+seconds)
  src.connect(filter).connect(out).connect(output)
  src.start(now,now%3);src.stop(now+seconds)
}
let lastPhase=-1,lastAge=0,level
export function acoustics(s){
  const phase=s[115],age=s[116],prev=phase===lastPhase?lastAge:-1
  lastAge=age;lastPhase=phase
  if(ctx?.state!=='running')return
  const target=[.19,.15,.12,.13,.12,.06,.019,.11][phase]
  if(level!==target){
    water.gain.setTargetAtTime(target,ctx.currentTime,.32)
    level=target
  }
  if(age-prev>6)return
  const crosses=t=>prev<t&&age>=t
  if((phase===3&&crosses(5))||(phase===7&&crosses(2))){
    wood(2330,.84,.14)
    wood(428,1.1,1.14,.62)
  }
  if(phase===5&&crosses(111))wood(180,.91,.99,1.71)
  if(phase===5&&crosses(134)){wood(93,1.66,.42);wood(1706,.51,.11)}
  const walking=phase===1&&age>49&&age<174||phase===5&&age<113||phase===7&&age>5
  if(walking&&Math.floor(prev/6)!==Math.floor(age/6)){
    const heavy=Math.floor(age/6)%2===0
    wood(heavy?131:162,heavy?.55:.4,.23,.81)
    wood(heavy?978:1450,.13,.073,.66)
  }
}
