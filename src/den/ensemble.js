import * as T from 'three'
import {footfalls} from '../audio.js'
import {lenses} from '../character-light.js'
import {stageDen} from './storyboard.js'
import {tracker} from '../roam/tracking.js'
import {doorstep,footing} from '../plains/settlement.js'
import {ramp} from '../plains/landform.js'

const amber={
  sunDir:[-.72,.41,.56],sunTone:[1.21,.93,.68],shadeTone:[.54,.47,.43],
  bounceTone:[.21,.113,.068],rimTone:[1.06,.7,.38]
}
const keys=Object.keys(amber)
const light=Object.fromEntries(keys.map(k=>[k,new T.Vector3(...amber[k])]))

export function ensemble(stage,scene,plains){
  const company=new T.Group(),p=new T.Vector3()
  stage.add(company)
  const follow=tracker()
  const ground=(x,z)=>footing(plains.world,x,z)
  let story=null,lastPhase=0,lastAge=0,sub=0
  function release(residents){
    if(!story)return
    for(const r of residents){
      scene.add(r.root,r.shadow)
      r.root.scale.setScalar(1)
      for(const k of keys)r.mesh.material.uniforms[k]=lenses[0][k]
    }
    story=null;lastPhase=0;follow.clear()
    scene.visible=true
  }
  function stageActors(s,residents,clock,dt,reduced){
    // Interpolate at most one native tick. An import or phase cut always
    // seeks directly to its committed time, even on a throttled phone.
    sub=s[115]===lastPhase&&s[116]===lastAge?Math.min(.049,sub+dt):0
    const world=plains.world
    story=s[120]?follow.track(world,s,dt,reduced):stageDen(world,doorstep(world),s,s[116]/20+sub,reduced)
    const frame=story.site?.frame||doorstep(world)
    lastPhase=s[115];lastAge=s[116]
    scene.visible=false
    company.position.set(frame.x,frame.y,frame.z)
    company.rotation.y=frame.rotation
    company.scale.setScalar(frame.scale)
    for(const [i,r] of residents.entries()){
      if(r.root.parent!==company){
        company.add(r.root,r.shadow)
        for(const k of keys)r.mesh.material.uniforms[k]={value:lenses[0][k].value.clone()}
      }
      const {pos,yaw,look,walk,interest}=story.cast[i]
      const base=i?48:32,behavior=s[base+2],inside=story.site?.outdoors?0:ramp(.38,-1.41,pos[2])
      r.root.scale.setScalar(story.site?.scale||1)
      r.root.position.fromArray(pos)
      r.root.rotation.set(0,yaw,0)
      for(const k of keys)r.mesh.material.uniforms[k].value.lerpVectors(lenses[0][k].value,light[k],inside)
      r.mesh.material.uniforms.sunDir.value.normalize()
      const pet=!story.site&&behavior===5
      r.motion.rest+=((story.site?Number(story.cast[i].rest):behavior===3?1:0)-r.motion.rest)*(1-Math.exp(-dt*3.7))
      r.motion.pet+=((pet?.75:0)-r.motion.pet)*(1-Math.exp(-dt*7))
      r.animate({t:clock,dt,walk,ground:story.ground||ground,look:company.localToWorld(r.look.fromArray(look)),
        rest:r.motion.rest,pet:r.motion.pet,joy:pet?.69:.04,curious:interest,reduced})
      r.shadow.position.copy(r.root.position)
      r.shadow.position.y+=inside>.3?.051:.013
      r.shadow.userData.fit(r)
    }
    footfalls(story,residents)
    return story
  }
  function project(place,points,residents){
    // The stream may have moved its origin during this very draw.
    company.position.x-=plains.ox
    company.position.z-=plains.oz
    for(const [i,r] of residents.entries()){
      p.copy(r.root.position);p.y+=.68
      company.localToWorld(p)
      place(points[i?'brin':'pip'],p.x,p.y,p.z,.59)
    }
  }
  function stats(){
    const h=plains.houses.stats()
    const journey=story?.site
    return {...h,site:journey?.id,cell:journey?[journey.i,journey.j]:null,focus:story?.focus,room:story?.room||h.room,shot:h.tour?'walk':story?.shot.name||'bend',
      open:story?.open||0,phase:lastPhase,age:lastAge,
      eye:story?.shot.eye,aim:story?.shot.aim,cast:story?.cast.map(a=>a.pos)}
  }
  return {stageActors,project,stats,release,follow:follow.follow,get active(){return !!story}}
}
