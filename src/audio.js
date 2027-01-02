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
// The first two support counters are forepaw landings, not time cues.
// Discard missed sounds across an interruption or a change of site.
const contacts=[0,0]
let visit=-1,leaf=0
export function footfalls(story,residents){
  if(!story.site)return
  const clock=ctx?.state==='running'
  const next=story.ground
  const fresh=next!==visit
  visit=next
  for(const [i,r] of residents.entries()){
    const {pads,speed}=r.support.pose
    const count=pads[0].contacts+pads[1].contacts,changed=count>contacts[i]
    contacts[i]=count
    if(!clock||fresh||!changed||speed<.17)continue
    const [x,,z]=story.cast[i].pos
    const level=(i===story.focus?1:.29)*(i?.84:1)
    if(story.site.outdoors||z>3.1)wood(i?935:727,.18*level,.122,.57)
    else{
      const soft=z<-.7&&z> -4.3&&Math.abs(x)<1.15
      wood(i?173:129,(soft?.17:.48)*level,.21,.84)
      if(!soft)wood(i?1420:1040,.095*level,.08,.76)
    }
  }
  if(clock&&!fresh){
    if(leaf===0&&story.open>0)wood(370,.72,1.12,.67)
    if(leaf>0&&story.open===0)wood(103,.97,.37)
  }
  leaf=story.open
}
// Filtered noise from the existing sound switch. Never play a backlog on
// resume. Each completed landing carries its own 60 Hz timestamp.
const strikes=[-1,-1]
let previous=-1
function impact(s){
  const now=s[0]*3+s[1],continuous=now>previous&&now-previous<=12
  previous=now
  if(!s[344]&&!s[359]){strikes.fill(-1);return}
  for(let i=0;i<2;i++){
    const b=336+i*56,kind=s[b+22],age=s[b+21],stamp=now-age
    if(!kind||stamp===strikes[i])continue
    strikes[i]=stamp
    if(!continuous||age>10||ctx?.state!=='running')continue
    if(kind===3)wood(720,.56,.24,.42)
    if(kind===3&&!s[b+5])continue
    const power=kind===4?1.62:kind===2?1:.76
    wood(i?116:139,power,.26,.59)
    wood(i?464:584,.29*power,.105,.63)
    if(s[b+5])wood(1520,.23,.133,.74)
  }
}
// The old iron has a short noisy strike followed by independently
// decaying inharmonic modes. A missed frame cannot retrigger the alarm.
function clang(){
  wood(1770,.86,.11,.53)
  const now=ctx.currentTime
  for(const [hz,gain,tail] of [[391,.36,1.24],[912,.24,.94],[1771,.14,.67],[3159,.1,.32]]){
    const mode=ctx.createOscillator(),volume=ctx.createGain()
    mode.frequency.value=hz
    volume.gain.setValueAtTime(gain,now)
    volume.gain.exponentialRampToValueAtTime(.0001,now+tail)
    mode.connect(volume).connect(output)
    mode.start(now);mode.stop(now+tail)
  }
}
let yardTick=-1
function yardContacts(s){
  const before=yardTick
  yardTick=s[978]>=1&&s[978]<=3?s[982]:-1
  if(before<0||yardTick<=before||yardTick-before>5||ctx?.state!=='running')return
  const elapsed=yardTick-before
  if(s[984]&&s[984]<=elapsed)clang()
  if(s[1004]===1&&s[1005]<elapsed)wood(882,.46,.29,.28)
  if(s[992]<=before)return
  switch(s[991]){
    case 2:wood(2840,.84,.14,.58);wood(565,.63,.25);break
    case 5:case 16:wood(217,.61,.23,1.29);break
    case 6:case 7:wood(110,1.3,.34,.51);wood(1210,.45,.12);break
    case 9:case 17:wood(137,1.12,.21,.5);wood(605,.98,.16,.74);break
  }
}
let lastPhase=-1,lastAge=0,level
export function acoustics(s){
  impact(s)
  yardContacts(s)
  const phase=s[115],age=s[116],prev=phase===lastPhase?lastAge:-1
  lastAge=age;lastPhase=phase
  if(ctx?.state!=='running')return
  const target=s[120]?.007:[.19,.15,.12,.13,.12,.06,.019,.11][phase]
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
