import {rail,lerp,mix} from '../camera/director.js'
import {ramp,clamp} from '../plains/landform.js'
import {worldToLocal} from '../buildings/plan.js'
import {footing} from '../plains/settlement.js'

const {PI,sin}=Math
const porch=[[-.32,1.05,2.74],[.46,2.35,3.37]]
const hearth=[[-.86,-3.71,.54],[.91,-3.96,-.56]]
const across=[
  rail([2.35,-.59,8.94],[4.8,-.48,5.91],[7.08,-.33,2.67],[8.93,...porch[0].slice(0,2)]),
  rail([2.35,.54,10.25],[4.94,.48,7.14],[7.16,.39,3.96],[8.99,...porch[1].slice(0,2)])]
const into=[
  rail([0,-.32,1.05],[1,.07,-.18],[2.3,.12,-1.98],[3.92,-.8,-3.53],[4.54,-.86,-3.71]),
  rail([.56,.46,2.35],[1.8,.21,.91],[2.66,.13,-.33],[4.61,.43,-3.02],[5.9,.91,-3.96])]
const out=[
  rail([0,-.86,-3.71],[1.64,-.01,-1.7],[2.7,.02,.13],[4.56,-.47,3.05]),
  rail([.76,.91,-3.96],[2.36,.46,-2.17],[3.63,.21,.08],[4.61,.33,1.56])]

export function hinge(phase,t){
  if(phase===3)return ramp(.27,2.05,t)
  if(phase===4)return 1
  if(phase===5)return 1-ramp(5.26,6.84,t)
  if(phase===7)return ramp(.1,1.52,t)
  return 0
}

// Only the native clock determines a crossing. Pip leads, Brin waits
// for a clear sill. The first cut spans the unobserved part of the walk.
export function blocking(world,frame,s,phase,t,i){
  const base=32+16*i,rest=hearth[i]
  let [x,z,yaw]=porch[i],walk=0,look=[.48,1.02,-.14],interest=.7
  if(phase===1&&t<2.35){
    const a=s[base]/1000,b=s[base+1]/1000
    const pos=worldToLocal(frame,a,world.surface(a,b),b)
    return {pos,yaw:lerp((i?-.63:.64)-frame.rotation,PI+.21,ramp(.05,1.59,t)),look,walk,interest:1}
  }
  if(phase===1){
    ;[x,z]=across[i](t)
    yaw=lerp(PI,yaw,ramp(7.4,8.94,t))
    walk=ramp(0,.5,9-t)
    interest=.23
  }
  if(phase===3||phase===4){
    const f=phase===3?ramp(.31,1.79,t):1
    look=mix(look,[.08,.67,-3.84],f)
    yaw+=f*(i?.07:.17)
  }
  if(phase===5){
    ;[x,z]=into[i](t)
    const turn=ramp(i?5.01:3.63,i?6.71:5.42,t)
    const steer=sin(ramp(i?2.89:1.78,i?5.2:4,t)*PI)*(i?-.42:.55)
    yaw=lerp(lerp(porch[i][2]+(i?.07:.17),PI,ramp(0,.94,t))+steer,rest[2]+(i?2*PI:0),turn)
    walk=ramp(i?.56:0,i?1.04:.38,t)*(1-ramp(i?5.3:3.96,i?6.04:4.72,t))
    look=mix([x,.54,z-1.98],[0,1.14,-.2],turn)
    interest=.56
  }
  if(phase===6){
    ;[x,z,yaw]=rest
    const act=s[base+2]
    look=act===4?[hearth[1-i][0],.78,hearth[1-i][1]]:
      act===10?[i?-1.66:1.38,1.18,-2.4]:[0,.93,-.08]
    interest=act===10?.57:act===4?.35:.07
  }
  if(phase===7){
    ;[x,z]=out[i](t)
    if(s[144]===1){
      // Join the exit from wherever the last contact left this resident.
      const k=175+i*9,remaining=1-ramp(i?.76:0,i?2.36:1.64,t)
      x+=remaining*(s[k]*.001-rest[0])
      z+=remaining*(s[k+1]*.001-rest[1])
    }
    yaw=lerp(rest[2],i?-.03:.04,ramp(0,1.45,t))
    walk=ramp(i?.76:0,i?1.1:.52,t)
    look=[0,.55,z+2.9]
    interest=.25
  }
  return {pos:[x,footing(world,x,z),z],yaw,walk:clamp(walk),look,interest}
}
