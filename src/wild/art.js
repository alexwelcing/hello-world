import * as T from 'three'
import {cards} from './cards.js'
import {skin} from './skin.js'
import {animate,defend} from './pose.js'
import {tracks} from './tracks.js'
import {material} from '../traders/coat.js'
import {looseFruit} from '../roam/yard-fittings.js'
import {ramp} from '../plains/landform.js'
import {compose,mix,lerp} from '../camera/director.js'
import {inWorld} from '../den/storyboard.js'
import {batch} from '../plains/mesh.js'

const {sin,cos,atan2,hypot,min,exp,PI}=Math
const wheel=(a,b)=>atan2(sin(b-a),cos(b-a))

// A hard seed in flight. Fletching and the hollow of the broken husk
// establish its direction even on a low frame rate device.
function seed(){
  const m=batch(0,0)
  for(let i=0;i<7;i++){
    const p=(j,r,z)=>[r*cos(2*PI*j/7),r*sin(2*PI*j/7),z]
    m.tri(p(i,.106,0),p(i+1,.106,0),[0,0,.168],i%2?0xffcb5e:0xf5882d)
    m.tri(p(i,.106,0),p(i+1,.106,0),[0,0,-.163],0x722e1c)
    m.tri(p(i,.082,-.061),p(i+1,.082,-.061),p(i+.5,.162,-.311-.075*(i%2)),0xfbdd89)
  }
  return m.finish()
}

export function wildlife(company,plains){
  const points=Array.from({length:6},()=>({shown:false}))
  const animals=[],v=new T.Vector3(),out=new Float32Array(448)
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
  function bind(i,card,variant){
    let a=animals[i]
    if(a&&a.m.id===card.id&&a.variant===variant)return a
    const parts=skin(card,variant)
    let mesh=a?.mesh,shot=a?.shot
    if(!a){
      mesh=new T.Mesh(parts.geometry,material(card.body))
      shot=new T.Mesh(projectile,plains.propMaterial)
      shot.name='Thrown seed'
      root.add(mesh,shot)
    }else{
      mesh.geometry.dispose()
      mesh.geometry=parts.geometry
      mesh.material.uniforms.species.value=card.body
    }
    mesh.name=card.name
    const scale=card.scale*(.941+.118*parts.m.variation)
    mesh.scale.setScalar(scale)
    a={...parts,variant,mesh,shot,scale,stride:parts.m.variation,yaw:0}
    animals[i]=a
    return a
  }
  // The camera can keep its expensive landscape plate while the pack is
  // moving. Reframe only if a body reaches the edge, or if the whole group
  // has closed up enough for a substantially tighter view.
  let lens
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
    if(reset||!lens)lens={x:0,w:0,tx:0,tw:0}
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
    const target=inWorld(site.frame,wide)
    for(const k of ['eye','aim'])shot[k]=mix(shot[k],target[k],approach)
    for(const k of ['span','height'])shot[k]=lerp(shot[k],target[k],approach)
    shot.moving=approach<1||lens.x!==lens.tx||lens.w!==lens.tw
  }
  function prepare(s,story,pose,time,dt,reduced){
    const n=s[1382]
    if(!n||!story.site?.plan||story.site.outdoors){
      hide()
      return pose
    }
    if(!marks){
      marks=tracks(plains.backplate,7)
      projectile=seed()
      fruit=new T.Mesh(looseFruit(),plains.propMaterial)
      fruit.name='Wild apple'
      root.add(marks.mesh,fruit)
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
      const k=1400+20*i,card=cards[s[k]]
      if(i>=n||!card){
        const a=animals[i]
        if(a)a.mesh.visible=a.shot.visible=false
        points[i].shown=false
        continue
      }
      const a=bind(i,card,s[k+19])
      const snap=reset||previous[k]!==s[k]
      const x=snap?s[k+1]*.001:sample(k+1),z=snap?s[k+2]*.001:sample(k+2)
      a.floor=ground(x,z)
      a.mesh.visible=true
      a.mesh.position.set(x,a.floor,z)
      const phase=s[k+5],age=s[k+6]+sub,vx=s[k+3],vz=s[k+4]
      const lock=phase===2||phase===3
      const eating=phase===6&&fruit.visible
      const dx=s[eating?1385:k+8]-s[k+1],dz=s[eating?1386:k+9]-s[k+2]
      const heading=!lock&&!eating&&(vx||vz)?atan2(vx,vz):dx||dz?atan2(dx,dz):a.yaw
      a.yaw=snap||reduced?heading:a.yaw+wheel(a.yaw,heading)*(1-exp(-dt*(lock?23:12)))
      a.mesh.rotation.y=a.yaw
      a.speed=hypot(vx,vz)*.02
      a.stride=snap?a.m.variation:(a.stride+dt*min(3.65,a.speed/(a.scale*(a.m.tortoise||a.m.badger?.332:a.m.boar?.49:a.m.stag?.942:.75))))%1
      animate(a,s,k,time,age,ground,light,reduced)
      const width=a.scale*(a.m.tortoise?.512:a.m.boar||a.m.ram?.48:.376)
      marks.mark(x,a.floor,z,a.yaw,width,a.m.eye*a.scale,a.lift,a.tell,a.dust,card.attack,a.buried)
      a.shot.visible=s[k+17]>0
      if(a.shot.visible){
        const flying=previous[k+17]>s[k+17]
        const u=flying?sample(k+15):s[k+15]*.001,v=flying?sample(k+16):s[k+16]*.001
        const skip=card.attack===9&&!reduced
        const hop=skip?.133+.541*Math.abs(sin((s[k+17]-sub)*PI/6)):.5
        a.shot.position.set(u,ground(u,v)+hop,v)
        const angle=flying?atan2(s[k+15]-previous[k+15],s[k+16]-previous[k+16]):a.yaw
        a.shot.rotation.set(skip?time*14:0,angle,reduced?0:time*19,'YXZ')
      }
    }
    if(s[1399])composePack(story,n,reset,dt,reduced)
    else lens=null
    return defend(s,story,pose,animals,sub,reduced,out)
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
  return {prepare,project,points,hide}
}
