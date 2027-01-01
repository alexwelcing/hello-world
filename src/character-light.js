// Shared light rigs in display RGB. The dry sky is cooler than the ground.
// Keep the pale side of a horn intact as it crosses from daylight into dusk.
import {Vector3} from 'three'
const vec=(x,y,z)=>new Vector3(x,y,z)
function setup(direction,key,shade,bounce,rim){
  return {sunDir:{value:vec(...direction).normalize()},sunTone:{value:vec(...key)},
    shadeTone:{value:vec(...shade)},bounceTone:{value:vec(...bounce)},rimTone:{value:vec(...rim)}}
}
export const lenses=[
  setup([.74,.59,-.29],[1.25,1.15,.98],[.67,.64,.62],[.117,.084,.055],[1.,.80,.48]),
  setup([-.67,.73,.52],[1.19,1.12,.96],[.57,.55,.53],[.112,.093,.062],[1.,.81,.58]),
  setup([.64,.82,.38],[1.14,1.09,1.],[.57,.58,.65],[.091,.087,.069],[.98,.89,.73]),
  setup([-.77,.47,.46],[1.02,.97,.94],[.45,.48,.55],[.109,.081,.061],[.90,.81,.65]),
  setup([-.58,.49,.31],[1.28,1.01,.78],[.65,.50,.45],[.117,.060,.018],[1.,.65,.34]),
  setup([.64,.61,.48],[1.11,.98,.85],[.51,.46,.50],[.125,.095,.076],[.97,.79,.64]),
  setup([-.66,.8,.55],[1.04,1.02,.94],[.41,.46,.52],[.061,.054,.047],[.96,.84,.69])
]

const beam=new Vector3()
// Detach the preset rig before tracking the sun. Course portraits can
// still use the same preset concurrently without receiving garden light.
export function dayCoat(u,day){
  if(u.sunDir===lenses[0].sunDir){
    for(const k in lenses[0])u[k]={value:u[k].value.clone()}
  }
  u.sunDir.value.fromArray(day.sun)
  u.shadeTone.value.fromArray(day.sky)
  u.sunTone.value.copy(u.shadeTone.value).lerp(beam.fromArray(day.beam),.56+.44*day.direct)
  u.bounceTone.value.fromArray(day.ground)
  u.rimTone.value.copy(beam).multiplyScalar(.72+.13*day.direct)
}
