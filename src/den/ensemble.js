import {roomPlay} from './playfield.js'
import * as T from 'three'
import {footfalls} from '../audio.js'
import {lenses} from '../character-light.js'
import {compose,attention} from '../camera/director.js'
import {stageDen,inWorld} from './storyboard.js'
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
  const level=()=>0
  const ground=(x,z)=>footing(plains.world,x,z)
  let lastPlan,fixtures,deckLens
  let story=null,lastPhase=0,lastAge=0,sub=0
  function release(residents){
    if(!story)return
    for(const r of residents){
      scene.add(r.root,r.shadow)
      r.root.scale.setScalar(1)
      for(const k of keys)r.mesh.material.uniforms[k]=lenses[0][k]
    }
    story=null;lastPhase=0;follow.clear()
    deckLens=null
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
    const live=s[115]===6&&s[208]===1
    const active=live||s[208]===2
    if(!live)deckLens=null
    if(live){
      story.open=ramp(0,40,s[210])
      const [a,b]=story.cast.map(p=>p.pos)
      const left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0])
      const z=Math.max(a[2],b[2])
      if(right>=-4.45)deckLens=null
      if(left< -4.45||z>-.41||s[209]&&s[210]>9){
        // Let the leading resident motivate the cut. Once both are on
        // the deck the fixed wide angle reuses the landscape depth pass.
        let shot
        if(right< -4.45){
          // Hold the landscape pass while both players fit the gate.
          // Recompose for a tighter two-shot after they cross the deck.
          const x=(left+right)*.5,mid=(a[2]+b[2])*.5
          const span=Math.max(5.25,right-left+3.1+Math.abs(a[2]-b[2])*.24)
          const frameChanged=!deckLens||Math.abs(x-deckLens.aim[0])+(right-left)/2>deckLens.span*.37||
            Math.abs(mid-deckLens.aim[2])>2||span<deckLens.span-2.6
          if(reduced)shot=compose('deck',[-8.5,4.39,6.72],[-8,.63,-1.72],9.45,5.74)
          else{
            if(frameChanged)deckLens=compose('deck',[x-.86,3.46,Math.max(2.2,mid+5.72)],
              [x,.69,mid],span,Math.max(4.05,3.26+Math.abs(a[2]-b[2])*.5))
            shot=deckLens
          }
        }else if(left> -1.62){
          shot=compose('sill',[.22,1.4,4.9],[0,.85,-.63],4.98,3.52)
        }else{
          shot=compose('porch',[-3.65,2.08,7.97],[-3.24,.68,.25],9.29,4.84)
        }
        for(let i=0;i<2&&!reduced;i++){
          const j=32+i*16
          if(s[j+2]!==5)continue
          const [x,y,z]=story.cast[i].pos
          const close=compose(i?'brin':'pip',shot.eye,[x,y+.74,z],2.15,2.16)
          shot=attention(shot,close,s[j+3]/20,i?2.1:1.5)
        }
        story.shot=inWorld(frame,shot)
      }
    }
    for(const [i,r] of residents.entries()){
      if(r.root.parent!==company){
        company.add(r.root,r.shadow)
        for(const k of keys)r.mesh.material.uniforms[k]={value:lenses[0][k].value.clone()}
      }
      const {pos,yaw,look,walk,interest}=story.cast[i]
      const base=i?48:32,behavior=s[base+2],inside=story.site?.outdoors||live&&pos[0]< -4.3?0:ramp(.38,-1.41,pos[2])
      if(inside)incident(pos,frame,fixtures||home,story.open,plan?.rooms[0])
      r.root.scale.setScalar(story.site?.scale||1)
      r.root.position.fromArray(pos)
      r.root.rotation.set(0,yaw,0)
      for(const k of keys)r.mesh.material.uniforms[k].value.lerpVectors(lenses[0][k].value,light[k],inside)
      r.mesh.material.uniforms.sunDir.value.normalize()
      const pet=!story.site&&behavior===5
      r.motion.rest+=((story.site?Number(story.cast[i].rest):behavior===3?1:0)-r.motion.rest)*(1-Math.exp(-dt*3.7))
      r.motion.pet+=((pet?.75:0)-r.motion.pet)*(1-Math.exp(-dt*7))
      const h=266+11*i,height=story.cast[i].altitude||0,elevated=active&&height>.006
      const airborne=elevated&&!s[h+2],carrying=active&&!!s[h+3]
      r.animate({t:clock,dt,walk,carrying,flight:airborne?s[h+1]*.001:0,
        ground:elevated?story.cast[i].surface||null:live?level:story.ground||ground,look:company.localToWorld(r.look.fromArray(look)),
        rest:r.motion.rest,pet:r.motion.pet,grip:story.cast[i].reach,grasp:play.paw(story.cast[i].grasp),joy:pet?.69:.04,curious:interest,reduced})
      r.shadow.position.copy(r.root.position)
      if(airborne)r.shadow.position.y-=height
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
