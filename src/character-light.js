// Art-directed sRGB lighting for the miniature stage. Shared immutable
// uniforms per location. The material palette is independent of the rig.
import {Vector3} from 'three'
const vec=(x,y,z)=>new Vector3(x,y,z)
function setup(direction,key,shade,bounce,rim){
  return {sunDir:{value:vec(...direction).normalize()},sunTone:{value:vec(...key)},
    shadeTone:{value:vec(...shade)},bounceTone:{value:vec(...bounce)},rimTone:{value:vec(...rim)}}
}
export const lenses=[
  setup([-.51,.86,.45],[1.12,1.045,.974],[.65,.55,.66],[.025,.105,.096],[1.,.88,.54]),
  setup([-.6,.76,.54],[1.14,1.06,.94],[.69,.55,.63],[.106,.101,.039],[1.,.81,.37]),
  setup([.55,.86,.42],[1.08,1.048,1.],[.58,.61,.74],[.056,.132,.151],[.94,.98,1.]),
  setup([-.69,.77,.61],[1.09,.968,1.12],[.49,.43,.72],[.126,.076,.221],[.39,.94,1.]),
  setup([-.55,.58,.38],[1.19,.97,.89],[.69,.47,.66],[.138,.074,.119],[1.,.69,.31]),
  setup([.5,.78,.66],[1.,1.,1.17],[.52,.44,.69],[.107,.117,.19],[.68,.73,1.]),
  setup([-.66,.8,.55],[.969,1.13,1.14],[.56,.5,.78],[.076,.172,.158],[.39,1.,.91])
]

// A shallow, paired cornea and a forward muzzle. This operates before skinning,
// in bind space, so both mesh tiers move with the original skull. The paw,
// arm lengths and all procedural attachment frames remain unchanged.
export function faceRelief(g){
  const {chart,position}=g.attributes
  for(let j=0;j<position.count;j++){
    if(chart.getZ(j)<.12)continue
    const x=Math.abs(chart.getX(j)),y=chart.getY(j)+.082
    const socket=((x-.41)/.253)**2+((y-.065)/.26)**2
    const snout=(x/.32)**2+((y+.15)/.27)**2
    const brow=(Math.abs(x-.4)/.46)**2+((y-.315-x*.11)/.14)**2
    const delta=.019*Math.exp(-socket)+.041*Math.exp(-snout)+.009*Math.exp(-brow)
    position.setZ(j,position.getZ(j)+delta)
  }
  g.computeVertexNormals()
  return g
}
