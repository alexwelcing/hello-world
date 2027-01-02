import {compose,lerp} from '../camera/director.js'
import {inWorld} from '../den/storyboard.js'
import {localToWorld,worldToLocal,roomAt} from '../buildings/plan.js'
import {clamp,ramp,site} from '../plains/landform.js'
import {stairs} from '../plains/settlement.js'
import {farmstead} from './sites.js'
import {range} from './range.js'
import {yardShot,atYard,inYard} from './yard-shot.js'

// Construct the height query once per visit. Pads sample the actual land,
// individual stair treads, porch and the raised face of the woven runner.
export function floorAt(world,farm){
  const {frame,plan}=farm
  const {steps,lower}=stairs(world,frame)
  const rise=(site.floor-lower)/(steps+1),end=site.porch+steps*site.tread
  const rug=plan.furniture.find(b=>b.kind==='runner')
  return (x,z)=>{
    if(z<0){
      const edge=Math.min(rug.width*.5-Math.abs(x-rug.x),rug.depth*.5-Math.abs(z-rug.z))
      return .004+.034*ramp(-.01,.04,edge)
    }
    if(z<site.porch&&Math.abs(x)<3.89)return 0
    if(z<end&&Math.abs(x)<site.stairWidth/2)return -rise*(1+Math.floor((z-site.porch)/site.tread))
    const [wx,y,wz]=localToWorld(frame,x,0,z)
    return (world.surface(wx,wz)-y)/frame.scale
  }
}

const {sin,cos,atan2,exp,hypot,abs,min,max}=Math
const ease=(dt,k)=>1-exp(-dt*k)
const rooms=['outside','main','west','east']
function actor(s,i,old,ground,dt,reset,sub,altitude){
  const base=i*2,goal=s[126+i]
  const vx=s[128+base],vz=s[129+base]
  // Interpolate a single committed interval behind the motor. Neither a
  // dropped frame nor a reload can project the body through a closed gate.
  const x=(s[121+base]-vx*(1-sub))*.001
  const z=(s[122+base]-vz*(1-sub))*.001
  const moving=!!(vx||vz),speed=hypot(vx,vz)*.02
  const turn=moving?atan2(vx,vz):goal===1?Math.PI:old?.yaw??atan2(-x,-z-2.63)
  const yaw=reset?turn:old.yaw+atan2(sin(turn-old.yaw),cos(turn-old.yaw))*ease(dt,9)
  const y=ground(x,z)+altitude
  const peer=1-i
  const look=moving?[x+1.44*sin(yaw),y+.76,z+1.44*cos(yaw)]:
    [s[121+peer*2]*.001,y+.82,s[122+peer*2]*.001]
  const walk=reset?clamp(speed):lerp(old.walk,clamp(speed),ease(dt,13))
  return {pos:[x,y,z],altitude,yaw,walk,look,interest:goal===6?.04:moving?.43:.82,rest:goal===6&&!altitude,goal}
}

// The lens follows the resident, never a prerecorded camera path. Its
// boom stays in the centre room. To see around a partition, intersect
// the line of sight with its opening and shift along the clear aisle.
export function composition(farm,pos,ground,open){
  const [x,y,z]=pos,side=Math.sign(x)
  const gate=farm.plan.portals.find(p=>p.axis==='x'&&Math.sign(p.x)===side)
  const inYard=ramp(1.2,5.4,z)
  const interior=ramp(-.24,-2.46,z)
  const threshold=1-inYard
  const across=gate?ramp(.4,abs(gate.x),abs(x))*interior:0
  const follow=z+3.55+inYard*.64
  const inner=lerp(-.69,-2.06,ramp(.03,.99,abs(x)))
  let ez=lerp(follow,inner,interior)
  let ex=lerp(.24,x*.53-.84,inYard)
  if(z< -1.3){
    const shoulder=1.33-2.61*ramp(.16,1.32,x)
    ex=lerp(ex,shoulder,ramp(-1.3,-2.18,z))
  }
  if(across){
    // Come up to the jamb as a resident turns out of view. The ray
    // runs back from its shoulders through the centre of the opening.
    const beyond=abs(x)-abs(gate.x)
    ex=lerp(ex,gate.x-side*.32,ramp(-.19,1.08,beyond))
    const aim=gate.z+(gate.z-z)*abs(gate.x-ex)/max(.36,beyond)
    const stop=clamp(aim,-4.31,-1.93)
    ez=lerp(ez,lerp(gate.z,stop,ramp(-.16,.49,beyond)),across)
  }
  if(z< -1.98&&open<1)ez=lerp(min(ez,-1.99),ez,ramp(.68,1,open))
  // Cross the sill inside the clear opening before sliding sideways.
  ex=lerp(clamp(ex,-.32,.41),ex,ramp(.08,-.65,ez)+ramp(1.1,3.8,ez))
  // A tight turn can pass under the boom. Crane gently above the horns
  // instead of zooming into the back of the skull.
  const high=ramp(2.05,.52,hypot(ex-x,ez-z))
  const lift=lerp(1.73,1.42+.99*high,interior)
  const ey=lerp(ground(ex,ez)+lift,1.81,threshold*(1-interior))+.33*inYard
  const aim=[x*.96,y+.77,z-.53*inYard]
  const distance=hypot(ex-x,ey-aim[1],ez-z)
  const width=lerp(clamp(distance*1.04,2.44,3.1),4.02,inYard)
  return {eye:[ex,ey,ez],aim,width,height:lerp(2.22,4.08,inYard)}
}

export function tracker(){
  const yard=yardShot()
  let siteData,ground,field,lastWorld,prior,sub=0,age=-1,lens,focus=0
  let previous=[0,0],heights=[0,0]
  function clear(){age=-1;focus=0;prior=lens=null;yard.reset()}
  function track(world,s,dt,reduced){
    const road=s[136]===3||s[136]===5
    const fresh=lastWorld!==world||siteData?.id!==s[120]||!!field!==road||
      s[120]===4&&(siteData.i!==s[137]||siteData.j!==s[138])
    const reset=lastWorld!==world||age<0||s[135]<age||s[135]-age>18
    if(fresh){
      const before=siteData?.frame
      lastWorld=world
      field=road?range(world,s[137],s[138],s[139],s[140]):null
      siteData=field?.site||farmstead(world,s[120],s[137],s[138])
      ground=field?.ground||floorAt(world,siteData)
      if(before&&!reset&&lens){
        const after=siteData.frame
        // Transfer the lens and headings rather than cutting to a new
        // pose at a gate or a change of floating origin.
        for(const k of ['eye','aim'])lens[k]=worldToLocal(after,...localToWorld(before,...lens[k]))
        lens.width*=before.scale/after.scale
        lens.height*=before.scale/after.scale
        for(const a of prior)a.yaw+=before.rotation-after.rotation
      }
    }
    const seek=fresh||reset||s[135]>age+1
    if(seek||s[135]!==age){
      previous=heights
      heights=s[208]===2?[s[266]*.001,s[277]*.001]:[0,0]
    }
    sub=seek||reduced?1:s[135]===age?min(1,sub+dt*20):0
    age=s[135]
    const cast=[0,1].map(i=>actor(s,i,prior?.[i],ground,dt,reset,sub,lerp(previous[i],heights[i],sub)))
    if(road&&inYard(s)&&!reset&&prior)for(let i=0;i<2;i++)cast[i].yaw=prior[i].yaw
    prior=cast
    const open=s[125]/1000
    const pos=cast[focus].pos,room=road?'outside':roomAt(siteData.plan,pos[0],pos[2])
    const camp=road&&atYard(s)
    if(!camp)yard.reset()
    const target=camp?yard.track(s,cast,ground,siteData,dt,reduced):
      road?field.track(cast,focus,dt,reduced):composition(siteData,pos,ground,open)
    // A broadside in the practice yard keeps the jaws, hocks and full tail
    // arc in view. Return through the normal gate well before the steps.
    if(!road&&s[344+56*focus]&&!reduced){
      const [x,y,z]=pos,side=ramp(2.35,5.85,z)
      if(side){
        const ex=x+3.75,ez=z-.97
        target.eye[0]=lerp(target.eye[0],ex,side)
        target.eye[1]=lerp(target.eye[1],ground(ex,ez)+1.34,side)
        target.eye[2]=lerp(target.eye[2],ez,side)
        target.aim[1]=lerp(target.aim[1],y+.89,side)
        target.aim[2]=lerp(target.aim[2],z-.09,side)
        target.width=lerp(target.width,3.27,side)
      }
    }
    // Let a vault lift the aim, without dragging the boom through the
    // same arc as the feet. A supported stance keeps its full elevation.
    if(!camp&&!s[268+11*focus])target.aim[1]-=.58*cast[focus].altitude
    let moving=reset
    if(reset||!lens)lens=target
    else{
      const alpha=ease(dt,reduced?5:10),boom=ease(dt,road?(reduced?2.7:4.8):reduced?5:10)
      let weight=alpha
      const go=(a,b)=>{
        if(abs(a-b)<.001)return b
        moving=true
        return lerp(a,b,weight)
      }
      for(const key of ['eye','aim']){
        weight=key==='eye'?boom:alpha
        for(let i=0;i<3;i++)lens[key][i]=go(lens[key][i],target[key][i])
      }
      for(const key of ['width','height'])lens[key]=go(lens[key],target[key])
    }
    const shot=compose(camp?'yard':road?'trail':'follow',lens.eye,lens.aim,lens.width,lens.height,{moving,enclosed:!road&&lens.eye[2]<-.055})
    return {cast,open,ground,site:siteData,focus,yardPose:camp&&inYard(s)?yard.pose:null,room:rooms.includes(room)?room:'outside',
      shot:inWorld(siteData.frame,shot)}
  }
  return {clear,track,follow(i){if(i!==focus)lens=null;focus=i===1?1:0}}
}
