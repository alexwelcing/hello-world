// Camera time is supplied by the shot owner. No accumulated frame times or
// hidden tween state. Scrubbing backwards and restoring a checkpoint select
// the same segment, cut, focal plane and framing.
import {clamp,ramp} from '../plains/landform.js'

export const lerp=(a,b,t)=>a+(b-a)*t
export const mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t))
export const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])

// Cubic Hermite rail with slope limiting at each turn. Zero endpoint
// velocities permit a cut to a waiting composition without coasting.
export function rail(...keys){
  if(!keys.length||keys.some(([t,...v],i)=>keys[i].length!==keys[0].length||
    ![t,...v].every(Number.isFinite)||i>0&&t<=keys[i-1][0]))throw Error('Invalid camera keys')
  const tangents=keys.map(([time,...v],j)=>v.map((y,i)=>{
    if(j===0||j===keys.length-1)return 0
    const prev=keys[j-1],next=keys[j+1]
    const l=(y-prev[i+1])/(time-prev[0]),r=(next[i+1]-y)/(next[0]-time)
    return l*r<=0?0:2*l*r/(l+r)
  }))
  return t=>{
    if(t<=keys[0][0])return keys[0].slice(1)
    const j=keys.findIndex(k=>k[0]>=t)
    if(j<0)return keys[keys.length-1].slice(1)
    const a=keys[j-1],b=keys[j],d=b[0]-a[0],u=(t-a[0])/d
    return tangents[j-1].map((m,i)=>lerp(a[i+1],b[i+1],u*u*(3-2*u))+
      u*(1-u)*d*((1-u)*m-u*tangents[j][i]))
  }
}

// Span is measured at the plane of attention. A portrait phone needs a
// wider vertical gate, while a landscape screen must still include heads
// and feet. Match both constraints before applying the lens limits.
export function gate(eye,aim,span,height,aspect){
  const d=Math.max(.05,length(eye,aim))
  const fov=clamp(360/Math.PI*Math.atan(Math.max(height,span/aspect)/(2*d)),23,103)
  return {fov,span:2*d*aspect*Math.tan(fov*Math.PI/360)}
}
export function compose(name,eye,aim,span,height,options={}){
  return {name,eye,aim,span,height,moving:false,enclosed:false,...options}
}

// Shots may supply a tracking target instead of an absolute aim rail.
// Reduced motion cuts to a single authored position in each segment.
export function edit(...shots){
  if(shots[0]?.at!==0||shots.some((shot,i)=>i&&shot.at<=shots[i-1].at))
    throw Error('Shots require increasing cut times starting at zero')
  return (time,cast,reduced)=>{
    let index=0
    while(index+1<shots.length&&time>=shots[index+1].at)index++
    const shot=shots[index],local=Math.max(0,time-shot.at)
    const t=reduced?(shot.still??0):local
    const [x,y,z,w,h]=shot.rail(t)
    return compose(shot.name,[x,y,z],shot.target(t,cast,reduced),w,h,{
      moving:!reduced&&local<shot.duration,enclosed:!!shot.enclosed
    })
  }
}

// Analytic focus pull between an ensemble and a reactive close-up.
export function attention(base,detail,elapsed,duration){
  const f=ramp(0,.78,Math.min(elapsed,duration-elapsed))
  if(!f)return base
  return compose(detail.name,mix(base.eye,detail.eye,f),mix(base.aim,detail.aim,f),
    lerp(base.span,detail.span,f),lerp(base.height,detail.height,f),
    {moving:f<1,enclosed:base.enclosed&&detail.enclosed})
}
