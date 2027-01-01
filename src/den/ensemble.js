import {roomPlay} from './playfield.js'
import * as T from 'three'
import {footfalls} from '../audio.js'
import {lenses} from '../character-light.js'
import {stageDen} from './storyboard.js'
import {tracker} from '../roam/tracking.js'
import {doorstep,footing} from '../plains/settlement.js'
import {ramp,site} from '../plains/landform.js'
import {practicalLights} from '../buildings/fittings.js'

const keys=Object.keys(lenses[0])
const home={lamp:[.71,1.274,-5],stove:[-1.327,.66,-4.885]}
const light=Object.fromEntries(keys.map(k=>[k,new T.Vector3()]))
const up=new T.Vector3(0,1,0)
// Use local metres for the warm falloff. Rotate the mixed direction
// into the normal space of the coat, even on a turned farmstead.
function incident(pos,frame,fixtures,open,main){
  const [x,,z]=pos,{lamp,stove}=fixtures
  const reach=main?ramp(main.minX-.18,main.minX+.12,x)*ramp(main.maxX+.18,main.maxX-.12,x):1
  const near=(p,k)=>reach*k/(1+(x-p[0])**2+(z-p[2])**2)
  const flame=near(stove,1.51),wick=near(lamp,1.16),warm=flame+wick
  const half=site.width*.5,a=open*1.6406095
  const edge=.043-half+(2*half-.014)*(Math.cos(a)+.212*Math.sin(a))
  const ray=x-.212*z
  const sun=ramp(edge-.28,edge+.26,ray)*ramp(half+.28,half-.26,ray)*ramp(.01,.27,open)*ramp(-4.25,-3.1,z)
  light.sunDir.set(-.68+flame*(stove[0]-x)+wick*(lamp[0]-x)+sun*.58,.71,.63+sun*.88-warm*.81)
    .applyAxisAngle(up,frame.rotation).normalize()
  light.sunTone.set(.84+.32*warm+.49*sun,.806+.123*warm+.37*sun,.781+.032*warm+.18*sun)
  light.shadeTone.set(.384+.118*warm+.14*sun,.397+.056*warm+.092*sun,.445+.039*sun)
  light.bounceTone.set(.139+.154*warm,.092+.057*warm,.065+.02*warm)
  light.rimTone.set(.771+.357*warm+.31*sun,.698+.066*warm+.23*sun,.63-.111*warm)
}
export function ensemble(stage,scene,plains){
  const company=new T.Group(),p=new T.Vector3()
  stage.add(company)
  const follow=tracker(),play=roomPlay(company)
  const ground=(x,z)=>footing(plains.world,x,z)
  let lastPlan,fixtures
  let story=null,lastPhase=0,lastAge=0,sub=0
  function release(residents){
    if(!story)return
    for(const r of residents){
      scene.add(r.root,r.shadow)
      r.root.scale.setScalar(1)
      for(const k of keys)r.mesh.material.uniforms[k]=lenses[0][k]
    }
    story=null;lastPhase=0;follow.clear()
    play.hide()
    scene.visible=true
  }
  function stageActors(s,residents,clock,dt,reduced){
    // Interpolate at most one native tick. An import or phase cut always
    // seeks directly to its committed time, even on a throttled phone.
    sub=s[115]===lastPhase&&s[116]===lastAge?Math.min(.049,sub+dt):0
    const world=plains.world
    story=s[120]?follow.track(world,s,dt,reduced):stageDen(world,doorstep(world),s,s[116]/20+sub,reduced)
    const frame=story.site?.frame||doorstep(world)
    const plan=story.site?.plan
    if(plan!==lastPlan){
      lastPlan=plan
      fixtures=plan?practicalLights(plan):null
    }
    lastPhase=s[115];lastAge=s[116]
    scene.visible=false
    company.position.set(frame.x,frame.y,frame.z)
    company.rotation.y=frame.rotation
    company.scale.setScalar(frame.scale)
    play.pose(s,story,dt,reduced,fixtures,frame)
    for(const [i,r] of residents.entries()){
      if(r.root.parent!==company){
        company.add(r.root,r.shadow)
        for(const k of keys)r.mesh.material.uniforms[k]={value:lenses[0][k].value.clone()}
      }
      const {pos,yaw,look,walk,interest}=story.cast[i]
      const base=i?48:32,behavior=s[base+2],inside=story.site?.outdoors?0:ramp(.38,-1.41,pos[2])
      if(inside)incident(pos,frame,fixtures||home,story.open,plan?.rooms[0])
      r.root.scale.setScalar(story.site?.scale||1)
      r.root.position.fromArray(pos)
      r.root.rotation.set(0,yaw,0)
      for(const k of keys)r.mesh.material.uniforms[k].value.lerpVectors(lenses[0][k].value,light[k],inside)
      r.mesh.material.uniforms.sunDir.value.normalize()
      const pet=!story.site&&behavior===5
      r.motion.rest+=((story.site?Number(story.cast[i].rest):behavior===3?1:0)-r.motion.rest)*(1-Math.exp(-dt*3.7))
      r.motion.pet+=((pet?.75:0)-r.motion.pet)*(1-Math.exp(-dt*7))
      r.animate({t:clock,dt,walk,ground:story.ground||ground,look:company.localToWorld(r.look.fromArray(look)),
        rest:r.motion.rest,pet:r.motion.pet,grip:story.cast[i].reach,grasp:play.paw(story.cast[i].grasp),joy:pet?.69:.04,curious:interest,reduced})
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
      eye:story?.shot.eye,aim:story?.shot.aim,objects:play.hits,cast:story?.cast.map(a=>a.pos)}
  }
  return {play,stageActors,project,stats,release,follow:follow.follow,get active(){return !!story}}
}
