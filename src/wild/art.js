import * as T from 'three'
import {cards} from './cards.js'
import {skin} from './skin.js'
import {animate,defend} from './pose.js'
import {Response} from './reaction.js'
import {tracks} from './tracks.js'
import {material} from '../traders/coat.js'
import {looseFruit} from '../roam/yard-fittings.js'
import {ramp} from '../plains/landform.js'
import {compose,mix,lerp} from '../camera/director.js'
import {inWorld} from '../den/storyboard.js'
import {flight} from './flight.js'
import {contactShot} from './contact-shot.js'

const {sin,cos,atan2,hypot,min,exp}=Math
const wheel=(a,b)=>atan2(sin(b-a),cos(b-a))

export function wildlife(company,plains){
  const points=Array.from({length:7},()=>({shown:false}))
  const animals=[],v=new T.Vector3(),out=new Float32Array(448)
  const pair=[new Response(),new Response()]
  const root=new T.Group()
  root.name='Prairie visitors'
  company.add(root)
  let marks,fruit,projectile,previous,latest,sub
  function hide(){
    if(!latest)return
    latest=previous=null
    root.visible=false
    for(const point of points)point.shown=false
  }
  function bind(i,card,variant,guest){
    let a=animals[i]
    if(a&&a.m.id===card.id&&a.variant===variant&&a.m.guest===guest)return a
    const parts=skin(card,variant,guest)
    let mesh=a?.mesh
    if(!a){
      mesh=new T.Mesh(parts.geometry,material(card.body))
      root.add(mesh)
    }else{
      mesh.geometry.dispose()
      mesh.geometry=parts.geometry
      mesh.material.uniforms.species.value=card.body
    }
    mesh.name=card.name
    const scale=card.scale*(.941+.118*parts.m.variation)
    mesh.scale.setScalar(scale)
    a={...parts,variant,mesh,scale,stride:parts.m.variation,yaw:0,response:new Response()}
    animals[i]=a
    return a
  }
  // The camera can keep its expensive landscape plate while the pack is
  // moving. Reframe only if a body reaches the edge, or if the whole group
  // has closed up enough for a substantially tighter view.
  const duel=contactShot()
  let lens,following=false,watching=false
  function composePack(story,n,reset,dt,reduced){
    const {ground,shot,cast,focus,site}=story
    const approach=ramp(3.16,4.94,cast[focus].pos[2])
    if(!approach||shot.name!=='follow'||story.room!=='outside'){
      lens=null
      return
    }
    let left=0,right=0
    // A foreground animal appears appreciably larger on a portrait phone.
    function include(x,z){
      const scale=1/(1-.074*(z-7.46))
      left=min(left,x*scale)
      right=Math.max(right,x*scale)
    }
    for(const a of cast)if(a.pos[2]>3.8)include(a.pos[0],a.pos[2])
    for(let i=0;i<n;i++){
      const p=animals[i]?.mesh.position
      if(p)include(p.x,p.z)
    }
    const span=Math.max(6.68,right-left+2.14)
    if(reset||!lens)lens={x:0,w:0,tx:0,tw:0,mix:0}
    if(reduced){lens.tx=0;lens.tw=11.58}
    else if(left<lens.tx-lens.tw*.5+.61||right>lens.tx+lens.tw*.5-.61||span<lens.tw-2.52){
      lens.tx=(left+right)/2
      lens.tw=span
    }
    const follow=reset||!lens.w||reduced?1:1-exp(-dt*5.16)
    const adjust=(a,b)=>Math.abs(a-b)<.021?b:lerp(a,b,follow)
    lens.x=adjust(lens.x,lens.tx);lens.w=adjust(lens.w,lens.tw)
    const x=lens.x,y=ground(x,7.46),lift=n>4?7.72:6.71
    const wide=compose('pack',[x+.24,y+lift,15.94],[x,y+.58,7.46],lens.w,7.38)
    // Keep a little room ahead of the animal. The dead band lets the
    // landscape hold still during idle head turns and small steps.
    const companion=animals[latest[1527]-1]
    const close=following&&companion?1:0
    lens.mix=adjust(lens.mix,close)
    let moving=approach<1||lens.mix!==close||lens.mix<1&&(lens.x!==lens.tx||lens.w!==lens.tw)
    if(lens.mix&&companion){
      const {x,z}=companion.mesh.position
      const size=companion.scale
      if(lens.cx==null||Math.abs(x-lens.cx)>.45*size||Math.abs(z-lens.cz)>.71*size){
        lens.cx=x+.24*Math.sin(companion.yaw)
        lens.cz=z+.22*Math.cos(companion.yaw)
      }
      lens.px=adjust(lens.px??x,lens.cx)
      lens.pz=adjust(lens.pz??z,lens.cz)
      moving||=lens.px!==lens.cx||lens.pz!==lens.cz
      const u=lens.px,v=lens.pz,h=ground(u,v)
      const w=Math.max(3.38,3.38*size)
      const t=ramp(0,1,lens.mix)
      // Look over a near shoulder when another creature steps between
      // us and the kerchief. Hold the higher angle until the crowd clears.
      const blocked=(sx,sz)=>sz>z-.15&&sz<z+1.88&&Math.abs(sx-x+.16*(sz-z))<.78
      const crowd=cast.some(a=>blocked(a.pos[0],a.pos[2]))||
        animals.some(a=>a!==companion&&a.mesh.visible&&blocked(a.mesh.position.x,a.mesh.position.z))
      lens.hold=crowd?.68:Math.max(0,(lens.hold||0)-dt)
      const rise=reduced||lens.hold?1:0
      lens.rise=adjust(lens.rise??rise,rise)
      moving||=lens.rise!==rise
      wide.eye=mix(wide.eye,[u-.83,h+2.91+2.02*lens.rise,v+5.06],t)
      wide.aim=mix(wide.aim,[u,h+size*.62,v],t)
      wide.span=lerp(wide.span,w,t)
      wide.height=lerp(wide.height,w*.9,t)
    }
    if(duel(wide,story,animals,latest,dt,reset,reduced,following,watching))moving=true
    const target=inWorld(site.frame,wide)
    for(const k of ['eye','aim'])shot[k]=mix(shot[k],target[k],approach)
    for(const k of ['span','height'])shot[k]=lerp(shot[k],target[k],approach)
    shot.moving=moving
  }
  function prepare(s,story,pose,time,dt,reduced){
    const n=s[1382]
    if(!n||!story.site?.plan||story.site.outdoors){
      hide()
      return pose
    }
    if(!marks){
      marks=tracks(plains.backplate,8)
      projectile=flight(plains.propMaterial)
      fruit=new T.Mesh(looseFruit(),plains.propMaterial)
      fruit.name='Wild apple'
      root.add(marks.mesh,projectile.mesh,fruit)
    }
    root.visible=true
    const {site,ground}=story
    const reset=!latest||latest[849]!==s[849]||s[1383]<latest[1383]||s[1383]>latest[1383]+18
    const seek=reset||s[1383]>latest[1383]+1
    if(seek||s[1383]!==latest[1383]){
      previous=seek?s:latest
      sub=seek||reduced?1:0
    }else sub=min(1,sub+dt*20)
    latest=s
    const sample=k=>(previous[k]*(1-sub)+s[k]*sub)*.001
    const light=plains.light
    marks.begin(light,site.frame.rotation)
    fruit.visible=s[1384]>0
    if(fruit.visible){
      const x=s[1385]*.001,z=s[1386]*.001,y=ground(x,z)
      fruit.position.set(x,y+.008,z)
      marks.mark(x,y,z,0,.238,.248,0,0,0)
    }
    for(let i=0;i<points.length;i++){
      const k=i===6?1540:1400+20*i,card=cards[s[k]]
      if(i>=n||!card){
        const a=animals[i]
        if(a)a.mesh.visible=false
        points[i].shown=false
        continue
      }
      const a=bind(i,card,s[k+19],s[1527]===i+1)
      const snap=reset||previous[k]!==s[k]||previous[k+19]!==s[k+19]
        ||(s[1527]===i+1)!==(previous[1527]===i+1)
      const x=snap?s[k+1]*.001:sample(k+1),z=snap?s[k+2]*.001:sample(k+2)
      a.floor=ground(x,z)
      a.mesh.visible=true
      a.mesh.position.set(x,a.floor,z)
      const phase=s[k+5],vx=s[k+3],vz=s[k+4]
      const motion=a.response
      motion.sample(s,snap?null:previous,i+2,sub,reduced,a)
      const same=!snap&&previous[k+5]===phase
      const age=motion.native?s[k+6]-(same?1-sub:0):s[k+6]+sub
      const lock=phase===2||phase===3
      const steer=phase===3&&(card.attack===12||card.attack===16||card.attack===17&&age>=6)
      const eating=phase===6&&fruit.visible
      const dx=s[eating?1385:k+8]-s[k+1],dz=s[eating?1386:k+9]-s[k+2]
      const heading=(!lock||steer)&&!eating&&(vx||vz)?atan2(vx,vz):dx||dz?atan2(dx,dz):a.yaw
      // Facing and lift use the same interval as the foot placements.
      // Native wheel headings already include the animal's rotation.
      a.yaw=motion.native?motion.yaw:snap||reduced?heading:
        a.yaw+wheel(a.yaw,heading)*(1-exp(-dt*(lock?23:12)))
      a.mesh.rotation.y=a.yaw
      a.speed=hypot(vx,vz)*.02
      a.stride=snap?a.m.variation:(a.stride+dt*min(3.65,a.speed/(a.scale*(a.m.tortoise||a.m.badger||a.m.armadillo?.332:a.m.boar?.49:a.m.stag?.942:.75))))%1
      animate(a,s,k,time,age,ground,light,reduced)
      const width=a.scale*(a.m.bison?.547:a.m.tortoise?.512:a.m.boar||a.m.ram?.48:.376)
      const release=s[1746+i]
      const front=phase===3?age:phase===4&&age===0&&release>=300?release%100:-1
      marks.mark(x,a.floor,z,a.yaw,width,a.m.eye*a.scale,a.lift,a.tell,a.dust,card.attack,a.buried,card.reach*.001,front)
      if(card.attack===14&&phase===3)projectile.cast(a,s,k,age)
      if(s[k+17]||(!snap&&previous[k+17]))projectile.shot(s,previous,k+15,sub,a,ground,time,reduced,snap,i)
      if(card.attack===15){
        const b=1560+6*i
        projectile.shot(s,previous,b,sub,a,ground,time,reduced,snap,i)
        projectile.shot(s,previous,b+3,sub,a,ground,time,reduced,snap,i)
      }
    }
    const posed=defend(s,story,pose,animals,sub,reduced,out,pair,previous)
    projectile.end(s,story.cast)
    if(!s[1527]||!s[1399])following=false
    if(s[1399])composePack(story,n,reset,dt,reduced)
    else lens=null
    return posed
  }
  function project(story,place){
    if(!latest)return
    const frame=story.site.frame
    for(let i=0;i<latest[1382];i++){
      const a=animals[i]
      const point=points[i]
      if(!a?.mesh.visible){point.shown=false;continue}
      v.copy(a.mesh.position)
      v.y+=a.scale*(a.m.hip+.098)
      company.localToWorld(v)
      point.shown=story.room==='outside'&&place(point,v.x,v.y,v.z,.45*a.scale*frame.scale)!==false
    }
  }
  return {prepare,project,points,hide,observe(value){watching=value},watch(value){following=value}}
}
