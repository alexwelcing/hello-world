import {edit,rail,compose,attention,mix} from '../camera/director.js'
import {localToWorld} from '../buildings/plan.js'
import {ramp} from '../plains/landform.js'
import {footing} from '../plains/settlement.js'
import {blocking,hinge} from './blocking.js'

const porch=[0,1.29,4.88,3.17,3.71]
const den=[0,1.29,-.395,3.68,2.95]
const inside=[0,.87,-4.12]
const address=[0,1.03,.14]
const entrance=compose('sill',porch.slice(0,3),address,...porch.slice(3))
const pair=compose('hearth',den.slice(0,3),inside,...den.slice(3),{enclosed:true})
const approach=edit(
  {at:0,name:'discovery',duration:2.35,still:1.74,
    rail:rail([0,0,2.36,6.5,5.27,5.91],[2.35,-.38,3.32,6.88,6.88,6.53]),
    target:rail([0,0,1.04,0],[2.35,.94,2.82,-1.62])},
  {at:2.35,name:'bridge',duration:4.13,still:2.16,
    rail:rail([0,-.79,1.66,14.04,4.62,4.54],[2,.21,2.17,11.2,4.25,4.66],[4.13,1.38,2.21,8.59,4.13,4.5]),
    target:(t,cast,reduced)=>{
      const [x,y,z]=cast[0].pos
      return reduced?[0,.64,4.86]:[.18*x,.81+y*.51,z-.72]
    }},
  {at:6.48,name:'porch',duration:2.52,still:2.52,
    rail:rail([0,-.39,1.56,6.61,4.43,4.26],[2.52,...porch]),
    target:rail([0,0,.87,1.14],[2.52,...address])})
const latch=edit({at:0,name:'latch',duration:2.3,still:1.1,
  rail:rail([0,.43,1.19,1.49,1.52,1.64],[1.1,.36,1.18,1.32,1.5,1.71],[2.3,.18,1.21,1.15,1.46,1.58]),
  target:rail([0,.47,.94,-.14],[1,.25,.93,-.41],[2.3,0,1.03,-.73])})
const entry=edit(
  {at:0,name:'reverse',duration:2.78,still:.61,
    rail:rail([0,1.28,.94,-4.54,3.73,2.83],[2.78,1.51,1.08,-4.64,3.79,3.03]),
    target:(t,cast,reduced)=>reduced?[0,.8,-.71]:mix([0,.91,.31],[-.07,.74,-1.11],ramp(.47,2.78,t))},
  {at:2.78,name:'through',duration:4.12,still:2.8,
    rail:rail([0,.11,1.23,1.54,2.61,2.28],[1.4,.04,1.13,-.49,3.07,2.67],[2.51,0,1.11,-1.79,2.85,2.43],[3.22,0,1.12,-1.81,2.85,2.41],[4.12,...den]),
    target:rail([0,.07,.74,-1.55],[2,0,.81,-3.14],[4.12,...inside])})
const leave=edit(
  {at:0,name:'return',duration:2.88,still:1.22,
    rail:rail([0,-.12,1.46,-4.69,4.23,3.81],[2.88,-.43,1.34,-4.65,4.11,3.8]),
    target:rail([0,0,.71,-2.11],[2.88,0,.74,.26])},
  {at:2.88,name:'steps',duration:1.62,still:.5,
    rail:rail([0,.51,1.36,5.83,4.12,3.97],[1.62,.66,1.42,6.54,4.36,3.98]),
    target:rail([0,0,.84,.05],[1.62,0,.6,2.18])})

// Camera and cast share a reference frame even across a world-origin shift.
export function inWorld(frame,local){
  return {...local,eye:localToWorld(frame,...local.eye),aim:localToWorld(frame,...local.aim),
    span:local.span*frame.scale,height:local.height*frame.scale}
}
export function stageDen(world,frame,s,t,reduced){
  const phase=s[115]
  const cast=[0,1].map(i=>blocking(world,frame,s,phase,t,i))
  const open=hinge(phase,t)
  let shot
  if(phase===1){
    shot=approach(t,cast,reduced)
    if(shot.name==='discovery')return {cast,open,shot}
    if(shot.name==='bridge')shot.eye[1]=Math.max(shot.eye[1],footing(world,shot.eye[0],shot.eye[2])+1.33)
  }else if(phase===3)shot=latch(t,cast,reduced)
  else if(phase===5)shot=entry(t,cast,reduced)
  else if(phase===6){
    shot=pair
    if(!reduced)for(let i=0;i<2;i++){
      const base=32+16*i
      if(s[base+2]!==5)continue
      const [x,,z]=cast[i].pos
      const portrait=compose(i?'brin':'pip',[x*.53,1.05,-1.21],[x,.74,z],1.97,2.01,{enclosed:true})
      shot=attention(pair,portrait,s[base+3]/20,i?2.1:1.5)
    }
  }else if(phase===7)shot=leave(t,cast,reduced)
  else shot=entrance
  return {cast,open,shot:inWorld(frame,shot)}
}
