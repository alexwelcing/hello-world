import * as T from 'three'
import {lenses} from '../character-light.js'
import {stageDen} from './storyboard.js'
import {doorstep} from '../plains/settlement.js'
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
  let story=null,lastPhase=0,lastAge=0,sub=0
  function release(residents){
    if(!story)return
    for(const r of residents){
      scene.add(r.root,r.shadow)
      for(const k of keys)r.mesh.material.uniforms[k]=lenses[0][k]
    }
    story=null;lastPhase=0
    scene.visible=true
  }
  function stageActors(s,residents,clock,dt,reduced){
    // Interpolate at most one native tick. An import or phase cut always
    // seeks directly to its committed time, even on a throttled phone.
    sub=s[115]===lastPhase&&s[116]===lastAge?Math.min(.049,sub+dt):0
    const frame=doorstep(plains.world)
    story=stageDen(plains.world,frame,s,s[116]/20+sub,reduced)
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
      const base=i?48:32,behavior=s[base+2],inside=ramp(.38,-1.41,pos[2])
      r.root.position.fromArray(pos)
      r.root.rotation.set(0,yaw,0)
      for(const k of keys)r.mesh.material.uniforms[k].value.lerpVectors(lenses[0][k].value,light[k],inside)
      r.mesh.material.uniforms.sunDir.value.normalize()
      const pet=behavior===5
      r.motion.rest+=((behavior===3?1:0)-r.motion.rest)*(1-Math.exp(-dt*3.7))
      r.motion.pet+=((pet?.75:0)-r.motion.pet)*(1-Math.exp(-dt*7))
      r.animate({t:clock,dt,walk,look:company.localToWorld(r.look.fromArray(look)),
        rest:r.motion.rest,pet:r.motion.pet,joy:pet?.69:.04,curious:interest,reduced})
      r.shadow.position.copy(r.root.position)
      r.shadow.position.y+=inside>.3?.051:.013
      r.shadow.userData.fit(r)
    }
    return story
  }
  function project(place,points,residents){
    for(const [i,r] of residents.entries()){
      p.copy(r.root.position);p.y+=.68
      company.localToWorld(p)
      place(points[i?'brin':'pip'],p.x,p.y,p.z,.59)
    }
  }
  function stats(){
    const h=plains.houses.stats()
    return {...h,shot:h.tour?'walk':story?.shot.name||'bend',
      open:story?.open||0,phase:lastPhase,age:lastAge,
      eye:story?.shot.eye,aim:story?.shot.aim,cast:story?.cast.map(a=>a.pos)}
  }
  return {stageActors,project,stats,release,get active(){return !!story}}
}
