// Every farm has a local threshold frame. Feet, the lens and the tools all
// use its ground sampler. FTLC authors the activity, gaze, identity and load.
import * as T from 'three'
import {createHost} from './actors.js'
import {contact} from '../traders/contact.js'
import {clamp,ramp} from '../plains/landform.js'
import {compose,lerp,mix} from '../camera/director.js'
import {inWorld} from '../den/storyboard.js'
import {composition} from '../roam/tracking.js'
import {roomAt,worldToLocal} from '../buildings/plan.js'
import {worktable,receiptMark} from './station.js'

const {sin,cos,atan2,abs,min,max,exp,hypot}=Math
const angle=(a,b)=>atan2(sin(b-a),cos(b-a))

// A slot holds one skinned figure and a reusable receiver. A change of
// address can never append a new rig for every visited farm.
export function hostSlot(parent,plate){
  let figure,identity,shade
  function hide(){
    if(figure)figure.root.visible=shade.visible=false
  }
  function bind(seed,index,role){
    const key=seed+','+index+','+role
    if(key!==identity){
      if(figure){figure.root.removeFromParent();figure.dispose()}
      identity=key
      if(!shade){shade=contact(plate);parent.add(shade)}
      figure=createHost({seed,index,role})
      parent.add(figure.root)
    }
    return figure
  }
  function show({pos,yaw,...motion}){
    figure.root.visible=shade.visible=true
    figure.root.position.fromArray(pos)
    figure.root.rotation.y=yaw
    figure.pose(motion)
    shade.position.copy(figure.root.position)
    shade.userData.fit({action:motion.action===4?'rest':''},motion.shadow||motion.light)
  }
  return {bind,hide,show}
}

// The velocity is a displacement over the last commit. Interpolate only
// within that interval, snapping on a dropped tick, reload or camera cut.
export function workerPose(s,i,ground,old,dt,sub){
  const k=864+32*i,action=s[k+2]
  const vx=s[k+5],vz=s[k+6]
  const x=(s[k+3]-vx*(1-sub))*.001,z=(s[k+4]-vz*(1-sub))*.001
  const y=ground(x,z),speed=hypot(vx,vz)*.02
  const a=s[k+7]-s[k+3],b=s[k+8]-s[k+4]
  const facing=a||b?atan2(a,b):(old?.yaw??0)
  const heading=speed?atan2(vx,vz):facing
  const yaw=old?old.yaw+angle(old.yaw,heading)*(1-exp(-dt*10)):heading
  return {pos:[x,y,z],speed,walking:!!speed,yaw,action,peer:s[k+11],
    gaze:clamp(angle(yaw,facing),-1,1),kind:s[k+12],load:clamp(s[k+13]),
    hunger:clamp(s[k+14]*.001),fatigue:clamp(s[k+15]*.001)}
}

// Keep the ordinary threshold and stair solution. In the yard, watch
// across a working hand or a meeting, allowing both faces to stay in frame.
export function workerLens(story,workers,i){
  const {ground,site}=story,p=workers[i],[x,y,z]=p.pos
  const view=composition(site,p.pos,ground,story.open)
  const side=i?1:-1
  const other=p.peer<0?null:p.peer<2?workers[p.peer]:story.cast[p.peer-2]
  const [u,v,w]=other?.pos||p.pos
  const distance=hypot(u-x,w-z)
  const paired=!!other&&distance<2.6&&p.action>=5
  if(z<0){
    const inside=ramp(-1.28,-2.25,z)*ramp(1.52,1.12,abs(x))
    const two=paired&&w<-.8&&abs(u)<1.56
    const cx=two?(x+u)*.5:x
    // Leave room for tall ears below a lintel and keep the lens in
    // the main room when the resident takes a place near the hearth.
    const ex=two?.06:cx<0?1.28:-1.28
    view.eye=mix(view.eye,[ex,1.49,-1.94],inside)
    // Until clear of the full inward swing, remain on the latch side.
    view.eye[0]=max(view.eye[0],lerp(-.34,-1.4,ramp(-1.69,-1.93,view.eye[2])))
    view.aim=mix(view.aim,[cx,y+.91,two?(w+z)/2:z],inside)
    view.width=lerp(view.width,two?3.28:2.52,inside)
    // The room lens was designed for the shorter visitors. Give a
    // worker ear room even at a side partition in landscape.
    view.height=lerp(view.height,3.19,ramp(-.24,-1.94,z))
  }
  const yard=ramp(2.9,5.12,z)
  if(!yard)return view
  // A conversation continues for a few steps when the other worker
  // walks away. Widen the two-shot until the speaker finishes.
  const talking=p.action===9&&other
  const shift=talking?ramp(.85,2.1,w):paired?ramp(2.6,1.86,distance)*ramp(3.65,4.45,w):0
  const working=p.action===2
  const x0=x+(u-x)*shift*.5+(working?.27*side:0),z0=z+(w-z)*shift*.5
  const cross=distance>.1?(Math.sign(u-x)||side)*(w-z)/distance:0
  const angle=lerp(working?-.77*side:-side*.32,-cross*1.06,shift)
  const a=x0+sin(angle)*3.96,b=z0+cos(angle)*3.96
  const lift=max(ground(a,b)+1.22,y+1.64,y+(v-y)*shift+.97)
  view.eye=mix(view.eye,[a,lift,b],yard)
  view.aim=mix(view.aim,[x0,y+1+(v-y)*shift*.5,z0],yard)
  view.width=lerp(view.width,2.72+shift*max(.53,distance-1.08),yard)
  view.height=lerp(view.height,3.32+.45*shift,yard)
  return view
}

function approach(previous,target,dt){
  let moving=false
  const step=(a,b)=>{
    if(abs(b-a)<.001)return b
    moving=true
    return lerp(a,b,1-exp(-dt*8.6))
  }
  for(const key of ['eye','aim'])for(let j=0;j<3;j++)target[key][j]=step(previous[key][j],target[key][j])
  for(const key of ['width','height'])target[key]=step(previous[key],target[key])
  return moving
}

// Establish the household on entry, then let the usual follow camera
// carry the visitor inside. Evaluate against the approach itself, so a
// restore in the kitchen can't replay a first-arrival shot.
function arrival(story,age,receiptSide=0){
  const {site,cast,focus,ground,shot}=story
  const z=cast[focus].pos[2]
  if(z<=3.95)return
  const k=ramp(3.95,6.16,z)*ramp(125,96,age)
  // The worker's waybill hangs from the far rail of their bench.
  // Leave space for it near the portrait edge on return.
  const offset=.32*receiptSide
  const wide=inWorld(site.frame,compose('follow',[.16+offset,ground(0,13.8)+3.12,14.29],
    [offset,ground(0,7.07)+.86,6.99],receiptSide?9.76:8.96,6.39))
  for(const key of ['eye','aim'])shot[key]=mix(shot[key],wide[key],k)
  for(const key of ['span','height'])shot[key]=lerp(shot[key],wide[key],k)
  shot.moving=k<1
}

// A projected face behind a shut door or an opaque partition is never a
// touch target. Test the sill and each interior wall in the threshold frame.
function visible(story,eye,pos){
  const [x,,z]=pos,[ex,,ez]=eye
  if((z<0)!==(ez<0)){
    const at=lerp(x,ex,-z/(ez-z))
    if(story.open<.47||abs(at)>.73)return false
  }
  for(const gate of story.site.plan.portals){
    if(gate.axis!=='x'||(x<gate.x)===(ex<gate.x))continue
    const at=lerp(z,ez,(gate.x-x)/(ex-x))
    if(at<0&&abs(at-gate.z)>gate.width/2)return false
  }
  return true
}

export function household(company,plains){
  const slots=[0,1].map(()=>hostSlot(company,plains.backplate))
  const points=[{},{}],tables=[],figures=[],v=new T.Vector3()
  let address,prior,lens,focus=-1,last=-1,sub=0
  function watch(i){
    if(i!==focus)lens=null
    focus=i===0||i===1?i:-1
  }
  function hide(){
    watch(-1)
    if(!prior)return
    prior=null;last=-1
    for(let i=0;i<2;i++){
      slots[i].hide()
      points[i].shown=false
      tables[i].visible=false
    }
  }
  function prepare(s,story,dt,reduced){
    if(!s[848]||!story.site?.plan||story.site.outdoors)return hide()
    const {ground,site}=story
    const changed=address!==s[849]
    if(changed&&prior)watch(-1)
    address=s[849]
    const reset=changed||!prior||s[0]<last||s[0]-last>18
    const snap=reset||s[0]>last+1
    sub=snap||reduced?1:s[0]===last?min(1,sub+dt*20):0
    last=s[0]
    prior=slots.map((slot,i)=>{
      const k=864+32*i,seed=s[k],role=s[k+1]
      const a=workerPose(s,i,ground,reset?null:prior[i],dt,sub)
      a.seek=snap
      const figure=slot.bind(seed,i,role)
      const mark=receiptMark(s,i)
      if(figure!==figures[i]||changed||mark!==tables[i].userData.mark){
        figures[i]=figure
        if(tables[i]){
          tables[i].removeFromParent()
          tables[i].geometry.dispose()
        }
        const desk=tables[i]=worktable(i,seed,role,ground,plains.propMaterial,mark)
        company.add(desk)
      }
      let n=s[852+role]
      if(s[1370]&&s[1371]===2&&s[1375]===role&&n)--n
      if(s[865]===s[897])n=Math.floor((n+1-i)/2)
      const table=tables[i]
      table.geometry.setDrawRange(0,table.userData.amount[min(9,n)])
      return a
    })
    const inFlight=s[344+56*story.focus]
    if(inFlight)watch(-1)
    if(focus<0){
      const returning=s[1370]&&s[1378]&&s[126+story.focus]===1
      if(!inFlight&&(returning||s[135]<125))arrival(story,returning?0:s[135],
        s[1370]&&s[1378]&&s[1371]>=2?(s[1373]?1:-1):0)
    }else{
      const target=workerLens(story,prior,focus)
      const moving=lens&&!reset&&approach(lens,target,dt)
      lens=target
      const {eye,aim,width,height}=target
      story.shot=inWorld(site.frame,compose('host',eye,aim,width,height,{enclosed:eye[2]<-.055,moving:!!moving}))
      const pos=prior[focus].pos
      story.room=roomAt(site.plan,pos[0],pos[2])
    }
    // A visitor who is free to respond looks toward the farm resident
    // actually addressing them. Never override a carried object's target.
    for(const a of prior){
      const guest=story.cast[a.peer-2]
      if(!guest||a.action<5||guest.grasp||guest.rest)continue
      const [x,y,z]=a.pos,dx=x-guest.pos[0],dz=z-guest.pos[2]
      if(hypot(dx,dz)>2.6)continue
      guest.look=[x,y+1.21,z]
      guest.interest=.98
      if(guest.walk<.24)guest.yaw+=angle(guest.yaw,atan2(dx,dz))*.86
    }
  }
  function project(story,place,time,dt,reduced,indoors){
    if(!prior)return
    const {site,shot}=story,eye=worldToLocal(site.frame,...shot.eye)
    const day=plains.light,[a,b,c]=day.sun,rot=site.frame.rotation
    const ray=[a*cos(rot)-c*sin(rot),b,c*cos(rot)+a*sin(rot)]
    for(let i=0;i<2;i++){
      const p=prior[i],figure=figures[i],point=points[i]
      const [x,y,z]=p.pos,inside=ramp(.22,-.97,z)
      tables[i].visible=eye[2]>=0||story.open>.04
      const through=visible(story,eye,p.pos)
      if(!through&&story.open===0&&((z<0)!==(eye[2]<0))){
        slots[i].hide()
        point.shown=false
        continue
      }
      const shadow={sun:ray,direct:day.direct*(1-inside)}
      slots[i].show({...p,time,dt,reduced,light:day,shadow})
      if(inside)indoors(figure.uniforms,p.pos,inside,ray)
      v.set(x,y+figure.eyeHeight-(p.action===4?.26:0),z)
      company.localToWorld(v)
      point.shown=place(point,v.x,v.y,v.z,.39*site.frame.scale)!==false&&through
    }
  }
  return {prepare,project,watch,hide,points,get focus(){return focus},
    positions:()=>prior?.map(a=>a.pos)}
}
