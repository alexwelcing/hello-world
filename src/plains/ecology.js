// The simulation clock drives a compressed growing season. Reconstruct the
// preceding weather at a point, even if the region has never been rendered.
// All rates are per simulation second. Storage and cover are fractions.
import {clamp,ramp,noise} from './landform.js'

const period=153
function front(seed,x,z,seconds){
  // Advect the front eastward. Position, speed and precipitation vary
  // continuously across districts. The storm ends before the next cycle.
  const t=seconds-.063*x-.021*z-12*noise(x/347,z/381,seed+541)
  const cycle=Math.floor(t/period),phase=t-period*cycle
  const key=seed+Math.imul(cycle,371)
  const intensity=clamp(.77+.51*noise(x/271,z/404,key+731))
  const begin=36+13*noise(x/588,z/358,key+729)
  const end=begin+19+23*intensity
  const rain=intensity*ramp(begin,begin+8,phase)*(1-ramp(end-13,end,phase))
  const wind=.37+.51*ramp(begin-22,begin-8,phase)*(1-ramp(begin,end,phase))
    +.22*noise(x/286-phase*.021,z/419+phase*.004,key+80)*ramp(0,10,phase)*(1-ramp(132,153,phase))
  return {rain,wind}
}

// A shallow soil bucket and two plant cohorts. New shoots can establish
// into perennial bunchgrass. Drought exhausts shoots faster than old roots.
// Excess rainfall leaves as runoff rather than accumulating indefinitely.
export function waterBalance(state,rain,wind,dt){
  const {moisture,shoots,roots}=state
  const input=.061*rain*dt
  const uptake=Math.min(1-moisture,input*(.79+.18*roots))
  const runoff=input-uptake
  const evaporation=Math.min(moisture+uptake,dt*(.004+.0029*wind+.0019*roots)*(1-.74*rain))
  const drainage=Math.min(moisture+uptake-evaporation,dt*.022*Math.max(0,moisture-.36))
  const wet=ramp(.13,.58,moisture)
  const germ=.042*wet*Math.max(0,1-shoots-roots)
  const establishment=.023*shoots*wet
  state.moisture=clamp(moisture+uptake-evaporation-drainage)
  state.roots=clamp(roots+dt*(establishment-.012*roots*(1-wet)))
  state.shoots=clamp(shoots+dt*(germ-establishment-.051*shoots*(1-wet)),0,1-state.roots)
  state.runoff=runoff
  state.drainage=drainage
  state.evaporation=evaporation
  state.input=input
  return state
}

export function weather(seed,x,z,seconds){
  const state={moisture:.04,shoots:0,roots:.16}
  // Four storm intervals cover the lifetime of actively growing shoots.
  // Fixed cost for a new game, a restored save or a distant survey.
  const {rain,wind}=front(seed,x,z,seconds)
  for(let k=152;k>=0;k--){
    const f=front(seed,x,z,seconds-k*4-2)
    waterBalance(state,f.rain,f.wind,4)
  }
  const {moisture,shoots,roots}=state
  const cover=clamp(roots+.74*shoots)
  const dust=clamp((.19+wind*1.14)*(1-.81*moisture)*(1-.67*cover)*(1-rain))
  return {rain,wind,moisture,cover,dust,shoots,roots,runoff:state.runoff/4}
}

// Three bits of water-holding capacity travel with each plant and terrain
// vertex. The shader restores the blue channel to the quantization midpoint.
// No additional GPU attribute or second terrain buffer is required.
export function retention(survey,exposure){
  return Math.round(7*clamp(.17+.77*survey.bank+.89*survey.flow-.148*exposure))
}
export function encode(color,storage){return (color&0xfffff8)|storage}

// The same transfer function is evaluated per vertex by both plant passes.
// High-capacity alluvial soils retain growth longer after a storm.
export function response(state,capacity){
  const wet=clamp(state.moisture*(.74+.47*capacity)+.16*capacity)
  const live=clamp(state.cover*(.59+.73*capacity)+.14*capacity)
  return {wet,live}
}
export const responseGLSL=`
  uniform vec4 ecology;
  vec2 response(float capacity){
    return clamp(ecology.yz*vec2(.74+.47*capacity,.59+.73*capacity)+
      capacity*vec2(.16,.14),0.,1.);
  }
`

// Local gusts still vary within a county front. Attenuate beyond the
// home watershed so a market gale does not dictate every distant farm.
export function countyFront(ambient,forecast,pump,distance){
  const influence=1-ramp(65,190,distance)
  if(!influence)return ambient
  const mix=(a,b)=>a+(b-a)*influence
  const rain=mix(ambient.rain,forecast===3?.68+.32*ambient.rain:0)
  const wind=mix(ambient.wind,[.24,.73,.94,.49][forecast]+.14*ambient.wind)
  const dust=mix(ambient.dust,[.12,.68,.95,0][forecast]+.046*ambient.dust)
  const moisture=mix(ambient.moisture,clamp(ambient.moisture*.65+pump*.031+.39*rain))
  return {...ambient,rain,wind,dust,moisture}
}
