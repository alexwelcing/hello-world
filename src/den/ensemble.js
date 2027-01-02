import {wildlife} from '../wild/art.js'
import {household} from '../households/scene.js'
import {scuffs} from './scuff.js'
import {roomPlay} from './playfield.js'
import {supportPose} from './support.js'
import {freightPack} from './freight-pack.js'
import * as T from 'three'
import {footfalls} from '../audio.js'
import {borrow} from './window-light.js'
import {dayCoat,lenses} from '../character-light.js'
import {compose,attention} from '../camera/director.js'
import {stageDen,inWorld} from './storyboard.js'
import {tracker} from '../roam/tracking.js'
import {yardStage} from '../roam/yard-stage.js'
import {doorstep,footing} from '../plains/settlement.js'
import {ramp,site} from '../plains/landform.js'
import {practicalLights} from '../buildings/fittings.js'

const keys=Object.keys(lenses[0])
const home={lamp:[.71,1.274,-5],stove:[-1.327,.66,-4.885]}
const light=Object.fromEntries(keys.map(k=>[k,new T.Vector3()]))
const up=new T.Vector3(0,1,0)
// Use local metres for the warm falloff. Rotate the mixed direction
// into the normal space of the coat, even on a turned farmstead.
function incident(pos,frame,fixtures,open,main,day,local){
  const [x,,z]=pos,{lamp,stove}=fixtures
  const reach=main?ramp(main.minX-.18,main.minX+.12,x)*ramp(main.maxX+.18,main.maxX-.12,x):1
  const near=(p,k)=>reach*k/(1+(x-p[0])**2+(z-p[2])**2)
  const flame=near(stove,1.51),wick=near(lamp,1.16),warm=flame+wick
  const half=site.width*.5,a=open*1.6406095
  const edge=.043-half+(2*half-.014)*(Math.cos(a)+.212*Math.sin(a))
  const ray=x-.212*z
  const sun=day.direct*ramp(edge-.28,edge+.26,ray)*ramp(half+.28,half-.26,ray)*ramp(.01,.27,open)*ramp(-4.25,-3.1,z)
  const fade=1-day.direct
  light.sunDir.set(-.31+local.x*day.direct*.71+flame*(stove[0]-x)+wick*(lamp[0]-x)+sun*.58,
    .71,.64+.49*local.z*day.direct+sun*.88-warm*.81)
    .applyAxisAngle(up,frame.rotation).normalize()
  light.sunTone.set(.79+.18*warm+.23*sun,.762+.084*warm+.17*sun,.769+.022*warm+.12*sun)
  light.sunTone.multiplyScalar(1-.197*fade)
  light.shadeTone.set(.384+.118*warm+.14*sun-.122*fade,.397+.056*warm+.092*sun-.074*fade,.445+.039*sun-.024*fade)
  light.bounceTone.set(.139+.154*warm,.092+.057*warm,.065+.02*warm)
  light.rimTone.set(.771+.357*warm+.31*sun,.698+.066*warm+.23*sun,.63-.111*warm)
}
export function ensemble(stage,scene,plains){
  const company=new T.Group(),p=new T.Vector3()
  stage.add(company)
  const follow=tracker(),play=roomPlay(company,plains.backplate),dust=scuffs(company)
  const family=household(company,plains),yard=yardStage(company,plains)
  const wild=wildlife(company,plains)
  const contactPose=new Float32Array(448)
  const freight=freightPack(plains.propMaterial)
  const level=()=>0
  const ground=(x,z)=>footing(plains.world,x,z)
  let lastPlan,fixtures,deckLens
  let story=null,lastPhase=0,lastAge=0,sub=0
  function release(residents){
    if(!story)return
    freight.hide()
    for(const r of residents){
      scene.add(r.root,r.shadow)
      r.root.scale.setScalar(1)
      borrow(r.mesh.material.uniforms,null,0,null)
      for(const k of keys)r.mesh.material.uniforms[k]=lenses[0][k]
    }
    story=null;lastPhase=0;follow.clear()
    deckLens=null
    play.relight(null,0,null)
    wild.hide()
    family.hide()
    yard.hide()
    dust.hide()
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
    family.prepare(s,story,dt,reduced)
    yard.pose(s,story,clock,dt,reduced)
    const live=s[115]===6&&s[208]===1
    const active=live||s[208]===2||!!story.yardPose
    const contact=active?supportPose(s,story,story.yardPose||story.pose||s,play.bodies,contactPose):null
    const pose=wild.prepare(s,story,contact,clock,dt,reduced)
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
      }
      const {pos,yaw,look,walk,interest}=story.cast[i]
      const base=i?48:32,behavior=s[base+2],inside=story.site?.outdoors||live&&pos[0]< -4.3?0:ramp(.38,-1.41,pos[2])
      r.motion.inside=inside
      r.root.scale.setScalar(story.site?.scale||1)
      r.root.position.fromArray(pos)
      // The rotating contact chain is anchored at the heading sampled by
      // FTLC on entry. Ease away from idle tracking while the back coils.
      const k=336+56*i
      let heading=yaw
      if(!story.cast[i].response&&pose&&pose[k]===3){
        const angle=Math.atan2(pose[k+30],pose[k+31])-yaw
        heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*pose[k+32]*.001
      }
      r.root.rotation.set(0,heading,0)
      const pet=!story.site&&behavior===5
      r.motion.rest+=((story.site?Number(story.cast[i].rest):behavior===3?1:0)-r.motion.rest)*(1-Math.exp(-dt*3.7))
      r.motion.pet+=((pet?.75:0)-r.motion.pet)*(1-Math.exp(-dt*7))
      const h=266+11*i,height=story.cast[i].altitude||0,elevated=active&&height>.006
      const airborne=elevated&&!s[h+2],carrying=story.yardPose?story.cast[i].hauling:active&&!!s[h+3]
      r.animate({t:clock,dt,walk,carrying,pose,response:story.cast[i].response,flight:airborne?s[h+1]*.001:0,
        ground:elevated?story.cast[i].surface||null:live?level:story.ground||ground,look:company.localToWorld(r.look.fromArray(look)),
        rest:r.motion.rest,pet:r.motion.pet,grip:story.cast[i].reach,grasp:play.paw(story.cast[i].grasp),joy:pet?.69:.04,curious:interest,reduced})
      r.motion.onTop=elevated&&!airborne
      r.motion.platform=live&&pos[0]<-4.3
      r.shadow.position.copy(r.root.position)
      if(elevated)r.shadow.position.y-=height
      r.shadow.position.y+=inside>.3?.051:.013
    }
    if(s[608]&&s[120])freight.fit(residents[s[605]])
    else freight.hide()
    dust.update(s,story,reduced)
    footfalls(story,residents)
    return story
  }
  function project(place,points,residents,clock,dt,reduced){
    // The stream may have moved its origin during this very draw.
    company.position.x-=plains.ox
    company.position.z-=plains.oz
    company.updateMatrix()
    const day=plains.light,room=plains.houses.lights,frame=story.site?.frame||doorstep(plains.world)
    play.relight(day,frame.rotation,room)
    for(const [i,r] of residents.entries()){
      const u=r.mesh.material.uniforms,inside=r.motion.inside
      dayCoat(u,day)
      u.exteriorKey.value=(1-inside)*day.direct
      borrow(u,day,frame.rotation,room,inside)
      if(inside){
        u.roomFromWorld.value.copy(company.matrix).invert()
        incident(story.cast[i].pos,frame,fixtures||home,story.open,story.site?.plan?.rooms[0],day,u.localSun.value)
        for(const k of keys)u[k].value.lerp(light[k],inside)
        u.sunDir.value.normalize()
      }
      r.shadow.userData.fit(r,day.direct,inside,r.motion.platform)
      p.copy(r.root.position);p.y+=.68
      company.localToWorld(p)
      place(points[i?'brin':'pip'],p.x,p.y,p.z,.59)
    }
    family.project(story,place,clock,dt,reduced,(u,pos,inside,ray)=>{
      incident(pos,frame,fixtures||home,story.open,story.site.plan.rooms[0],day,{x:ray[0],z:ray[2]})
      for(const key of keys)u[key].value.lerp(light[key],inside)
      u.sunDir.value.normalize()
    })
    wild.project(story,place)
    play.pads(residents)
  }
  function stats(){
    const h=plains.houses.stats()
    const journey=story?.site
    return {...h,site:journey?.id,cell:journey?[journey.i,journey.j]:null,focus:story?.focus,room:story?.room||h.room,shot:h.tour?'walk':story?.shot.name||'bend',
      open:story?.open||0,phase:lastPhase,age:lastAge,
      eye:story?.shot.eye,aim:story?.shot.aim,objects:play.hits,cast:story?.cast.map(a=>a.pos),
      yard:yard.points,wild:wild.points,hostFocus:family.focus,hosts:family.positions(),hostPoints:family.points}
  }
  return {play,yard,wild,stageActors,project,stats,release,
    follow(i){family.watch(-1);follow.follow(i)},get active(){return !!story},
    watchHost:family.watch,hosts:family.points,get hostFocus(){return family.focus}}
}
