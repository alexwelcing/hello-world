// Addressed strips on the graded shoulders of farmyards. A tile owns its
// plots even where a row crosses its edge. They move with the tile origin.
import {SIZE,hash,clamp} from './landform.js'
import {parcels,threshold} from './settlement.js'
import {wheatPlot} from './crop.js'
import {district} from './district.js'
import {road} from './lines.js'

export function strips(world,i,j,uniforms){
  const patches=[],plots=parcels(world,i,j)
  const localX=i*SIZE,localZ=j*SIZE
  function plot(x,z,rotation,width,depth,side){
    const c=Math.cos(rotation),s=Math.sin(rotation)
    function dry(u,v){
      const a=x+c*u+s*v,b=z-s*u+c*v,[stream,w]=world.row(a,b)
      return Math.abs(a-stream)>w+.18&&Math.abs(road(world,a,b))>1.72
    }
    for(const u of [-width/2,0,width/2])for(const v of [-depth/2,0,depth/2])if(!dry(u,v))return
    const ground=(u,v)=>world.surface(x+c*u+s*v,z-s*u+c*v)
    const seed=hash(i,j,world.seed+2679+side)
    const plot=wheatPlot({seed,width,depth,ground,uniforms})
    plot.mesh.rotation.y=rotation
    const offsetX=x-localX,offsetZ=z-localZ
    const retention=clamp(.34+.49*world.drainageAt(x,z).flow-.28*world.exposure(x,z))
    patches.push({...plot,offsetX,offsetZ,side,retention,seed})
  }
  if(!i&&!j){
    // Behind the play area. The two visitor paths remain clear.
    for(const side of [-1,1])plot(2.29*side,-3.54,.04*side,1.72,2.54,side)
  }else{
    const house=plots.find(([type])=>type==='house')
    if(!house){
      // The narrow outfields are visual cover. They have no second store
      // of grain. Leave scoured slopes and the station approach alone.
      if(plots.length||(Math.abs(i)<=1&&Math.abs(j)<=2))return patches
      const rng=world.random(i,j,947),region=district(i,j)
      const chance=[.23,.34,.32,.76,.15,.21,.43,.08][region]
      if(rng()>=chance)return patches
      const x=localX+9*(rng()-.5),z=localZ+9*(rng()-.5)
      if(world.exposure(x,z)>.72)return patches
      const high=world.surface(x,z)
      for(const a of [-4,4])for(const b of [-6,6]){
        if(Math.abs(world.surface(x+a,z+b)-high)>1.2)return patches
      }
      plot(x,z,(rng()-.5)*.31,4.2+1.2*rng(),7.7+2.4*rng(),rng()<.5?-1:1)
      return patches
    }
    const frame=threshold(world,house)
    const {rotation,scale}=frame,c=Math.cos(rotation)*scale,s=Math.sin(rotation)*scale
    for(const side of [-1,1]){
      const u=5.73*side,v=5.32
      const x=frame.x+c*u+s*v,z=frame.z-s*u+c*v
      // Leave a break beside an old mill or wagon.
      let start=0
      for(const [type,a,b] of plots)if(type==='wagon'||type==='mill'){
        const across=((a-x)*c-(b-z)*s)/(scale*scale)
        const along=((a-x)*s+(b-z)*c)/(scale*scale)
        if(Math.abs(across)<3.3&&along> -6&&along<3)start=Math.max(start,6+along)
      }
      if(start<6)plot(x+s*start/2,z+c*start/2,rotation,3.34*scale,(8-start)*scale,side)
    }
  }
  return patches
}

// Two offset plantings make the standing crop and yesterday's cut visible
// together. The native phase is 20 Hz. Neither frame rate nor time hidden
// moves it forward. Before the market exists only the ambient clock runs.
export function growing(s,ambient,bed){
  const native=s.length>=848&&s[718]
  const phase=native?s[844]:s[0]%12000
  const age=(phase+(bed.side<0?6000:0))%12000
  const drought=native?s[846]*.001:1-ambient.moisture
  const stress=clamp(drought*.84+.14-bed.retention*.27)
  const growth=clamp((age-500)/10100)*(.99-.19*stress)
  return {growth,stress,cut:age<500}
}

export function farmAir(ecology,s){
  if(!s[816]||s.length<848)return ecology
  // Short rain wets the surface promptly. Longer root stress controls
  // live cover. Some airborne dust can still arrive from upwind.
  const roots=s[845]/1000,dry=s[846]/1000,source=s[847]/1000
  return {...ecology,moisture:clamp(.42*ecology.moisture+.58*roots),
    cover:clamp(.4*ecology.cover+.6*(1-dry)),
    dust:clamp(.65*ecology.dust+.35*source)}
}
