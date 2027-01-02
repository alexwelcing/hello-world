import * as T from 'three'
import {heights} from './profiles.js'
import {movableObjects,foothold} from './movable.js'
import {threshingDeck} from './deck.js'
import {looseObjects} from './loose.js'
import {clamp} from '../plains/landform.js'
import {compose,attention} from '../camera/director.js'
import {inWorld} from './storyboard.js'

// This is a read-only replica of two committed poses. Never integrate
// velocity in a render frame, especially through a bounce or tab restore.
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
// Share the root's interpolation interval, never extrapolate FTLC. A turn
// passes 2π just as recovery begins. Use the short arc to prevent a second,
// backwards sweep. Skipped ticks, resets and reduced motion seek directly.
export function interpolatePose(s,prior,f,out){
  if(f>=1||s.length<448||!prior||prior.length<448||prior[0]+1!==s[0]||prior[2]!==s[2])return s
  // The pose ends at word 448. A live frame can also carry bond and
  // market state, neither of which belongs in this draw buffer.
  for(let i=0;i<448;i++)out[i]=s[i]
  for(let k=336;k<448;k+=56){
    if(!s[k]&&!prior[k])continue
    if(!s[k]){
      out[k]=prior[k]
      out[k+30]=prior[k+30]
      out[k+31]=prior[k+31]
    }
    for(let j=k+32;j<k+56;j++){
      const delta=j===k+36?1000*turn(prior[j]*.001,s[j]*.001):s[j]-prior[j]
      out[j]=prior[j]+f*delta
    }
  }
  return out
}
const viewPos=new T.Vector3(),axis=new T.Vector3(),origin=new T.Vector3(),up=new T.Vector3(0,1,0)
// Evaluate the narrow portrait gate. Keep each camera inside the walls
// and above the furniture. Prefer views broadside to the pair, leaving
// room for their horns, tails and the next flight across the rug.
const hearth=compose('hearth',[0,1.29,-.395],[0,.87,-4.12],3.68,2.95,{enclosed:true})
const angles=[[0,1.84,-.26],[-1.92,1.91,-.31],[1.88,1.94,-.31],
  [-3.91,2.09,-1.58],[3.91,1.93,-1.68],[-3.74,1.92,-4.53],[3.92,2.11,-4.49],
  [-.13,1.83,-4.76],[2.06,2.04,-5.19]]
function projected({eye,aim,span},[x,,z]){
  const dx=aim[0]-eye[0],dy=aim[1]-eye[1],dz=aim[2]-eye[2]
  const d=Math.hypot(dx,dy,dz)
  x-=eye[0];z-=eye[2]
  const depth=(dx*x+dy*(.68-eye[1])+dz*z)/d
  const lateral=(dx*z-dz*x)/Math.hypot(dx,dz)
  return [lateral/(Math.max(.01,depth)*Math.min(.53,.5*span/d)),depth]
}
function angle(a,b){
  const x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5
  const span=Math.max(4.15,Math.hypot(a[0]-b[0],a[2]-b[2])+2.4)
  let best,score=-Infinity
  for(const eye of angles){
    const shot=compose('hearth',eye,[x,.61,z],span,3.35,{enclosed:true})
    const [u,d]=projected(shot,a),[v,e]=projected(shot,b)
    const rank=Math.min(1,Math.abs(u-v))*4-Math.abs(d-e)*.48
      -8*Math.max(0,Math.abs(u)-.6,Math.abs(v)-.6)-Math.abs(Math.min(d,e)-3.9)*.62
      -6*Math.max(0,2.72-Math.min(d,e))
    if(rank>score){best=shot;score=rank}
  }
  return best
}

const keys=['x','y','z','rx','ry','rz']
// Finger targets in metres. The length and radius of a long handle's
// projected capsule need not match those of the broad end or entire hull.
const radii=[0,.301,.418,.168,.281,.38,.153,.291,.354,.132,.328,.419,.104]
const spans=[0,0,.33,.29,0,.28,.37,0,.403,.224,0,.32,.262]
const widths=[0,0,.65,.74,0,.72,.68,0,.56,.79,0,.66,.67]
const outdoors=(x,z)=>x< -4.3||z>=0
// Older den snapshots have no mask, or zeroes at the new offsets.
// A streamed parcel with a real zero mask must remain empty.
export const activeMask=s=>s[208]===2?(s[326]??511):(s[326]||511)
function sample(s,i,mask){
  // Slots are draw addresses. A different persistent ID in that slot
  // must snap to its own location, never interpolate from its predecessor.
  const id=s[327+i]||0,hidden=!(mask&(1<<i))
  if(i<3){
    const k=145+i*10
    return {id,hidden,x:s[k]/1000,y:s[k+1]/1000,z:s[k+2]/1000,rx:s[k+6]/1000,
      ry:s[k+7]/1000,rz:s[k+8]/1000,radius:s[193+i]/1000}
  }
  const k=212+(i-3)*9,r=290+(i-3)*6
  const q=new T.Quaternion()
  if(s[r]||s[r+1]||s[r+2]||s[r+3])q.set(s[r],s[r+1],s[r+2],s[r+3]).normalize()
  else q.setFromAxisAngle(up,s[k+7]*.001)
  return {id,hidden,kind:s[k],x:s[k+1]/1000,y:s[k+2]/1000,z:s[k+3]/1000,q}
}

// Travel uses the walker's local terrain datum, including in a rebased
// survey frame. Cache the normal for sleeping bodies. Keep the curved
// ground approximation bounded at stair edges and the raised porch.
function contact(out,story,farm,reset){
  const {x,z}=out
  out.outdoors=farm?!!story.site.outdoors||z>=0:outdoors(x,z)
  if(!reset&&out.fx===x&&out.fz===z)return
  out.fx=x;out.fz=z
  out.dx=out.dz=0
  if(!farm){
    out.floor=out.outdoors?0:(out.kind?.035:.04)
    return
  }
  const {ground}=story
  out.floor=ground(x,z)
  if(out.outdoors){
    out.dx=clamp((ground(x+.2,z)-ground(x-.2,z))/.4,-.55,.55)
    out.dz=clamp((ground(x,z+.2)-ground(x,z-.2))/.4,-.55,.55)
  }
}
export function roomPlay(company,plate){
  const poseFrame=new Float32Array(448)
  let layer,prior,last,clock=0,age=-1,room='',deck,fittings
  const bodies=Array.from({length:9},()=>({q:new T.Quaternion(),center:new T.Vector3()}))
  const tilt=new T.Quaternion(),normal=new T.Vector3()
  const hits=bodies.map(()=>({shown:false}))
  const props=[bodies.slice(3,6),bodies.slice(6)]
  const supports=[foothold(),foothold()]
  const facing=[.54,-.56],grasp=new T.Vector3()
  let lens,cut=-60
  function hide(){
    if(layer)layer.root.visible=false
    if(deck)deck.visible=false
    if(fittings)for(const group of fittings)group.root.visible=false
    for(const h of hits)h.shown=false
    prior=last=lens=null;room=''
  }
  function pose(s,story,dt,reduced,lights,frame){
    if(!s[144]||s[144]===3){hide();return}
    if(!layer){
      layer=looseObjects()
      company.add(layer.root)
    }
    const farm=s[144]===2,handling=s[208]===1||s[208]===2
    if(handling&&!fittings){
      fittings=[movableObjects(plate),movableObjects(plate)]
      company.add(fittings[0].root,fittings[1].root)
    }
    if(handling&&!farm&&!deck){
      deck=threshingDeck()
      company.add(deck)
    }
    if(deck)deck.visible=handling&&!farm
    const site=story.site
    const key=site?[site.i,site.j,site.ni,site.nj,handling].join(','):handling?'house':'den'
    // Dropped ticks break interpolation, but the lens still describes
    // this room. Discarding it would force a new plate after every slow
    // frame, even when both actors remain comfortably inside the gate.
    const changed=!last||room!==key||s[0]<age
    const reset=changed||s[0]>age+(farm?1:3)
    if(reset||s[0]!==age){
      prior=last
      last={s,count:handling?9:3,mask:activeMask(s)}
      last.poses=Array.from({length:last.count},(_,i)=>sample(s,i,last.mask))
      clock=0
      if(reset)prior=last
      if(changed){lens=null;cut=-60}
      age=s[0];room=key
    }else clock+=dt
    const f=reduced?1:Math.min(1,clock*20)
    story.pose=interpolatePose(s,prior.s,f,poseFrame)
    for(let i=0;i<last.count;i++){
      const b=last.poses[i],out=bodies[i],prev=prior.poses[i]
      out.id=b.id;out.hidden=b.hidden
      if(out.hidden)continue
      const a=prev.hidden||prev.id!==b.id||prev.kind!==b.kind?b:prev
      for(let j=0;j<(i<3?6:3);j++){
        const k=keys[j]
        out[k]=a[k]+f*(j<3?b[k]-a[k]:turn(a[k],b[k]))
      }
      out.kind=b.kind
      contact(out,story,farm,reset||prev.hidden)
      if(i<3){
        out.radius=b.radius
        out.center.set(out.x,out.y+out.floor,out.z)
      }else{
        out.radius=radii[b.kind]
        out.q.slerpQuaternions(a.q,b.q,f)
        if(out.dx||out.dz){
          tilt.setFromUnitVectors(up,normal.set(-out.dx,1,-out.dz).normalize())
          out.q.premultiply(tilt)
        }
        out.y+=out.floor
        out.center.set(0,heights[b.kind]*.5,0).applyQuaternion(out.q)
          .add(origin.set(out.x,out.y,out.z))
      }
    }
    // An empty slot cannot retain its predecessor's image or shadow.
    // Skip both draw calls when an entire batch has moved elsewhere.
    const {mask}=last
    layer.update(mask&7?bodies:null,lights)
    if(fittings)for(let j=0;j<2;j++){
      const active=handling&&(mask&(7<<(3+3*j)))
      fittings[j].update(active?props[j]:null,lights,farm)
    }
    for(let i=last.count;i<hits.length;i++)hits[i].shown=false
    if(story.yardPose||(farm ? !handling : s[115]!==6)){lens=null;return}
    for(let i=0;i<2;i++){
      const p=story.cast[i],k=175+i*9,h=266+i*11,gesture=farm?0:s[(i?48:32)+2]
      const held=handling?s[h+3]:0,task=handling?s[h+4]:0
      const focus=(held||(handling&&s[288+i])||(!farm&&s[k+4]))-1
      const vx=s[farm?128+i*2:k+2],vz=s[farm?129+i*2:k+3]
      if(!farm){
        p.pos[0]=(prior.s[k]+f*(s[k]-prior.s[k]))*.001
        p.pos[2]=(prior.s[k+1]+f*(s[k+1]-prior.s[k+1]))*.001
        p.altitude=handling?(prior.s[h]+f*(s[h]-prior.s[h]))*.001:0
        p.pos[1]=p.altitude
        p.walk=clamp(Math.hypot(vx,vz)*.00085)
      }
      const [x,y,z]=p.pos
      const support=handling?s[h+2]:0
      if(support)p.surface=supports[i](bodies[2+support],y)
      const b=bodies[focus]?.hidden?null:bodies[focus]
      if(gesture===5&&!held)p.look=[x,y+1.11,0]
      else if(b){
        const {x:cx,y:cy,z:cz}=b.center
        p.look=[cx,cy,cz]
        const waiting=!farm&&s[k+5]
        p.interest=held?1:waiting?.62:.92
        p.rest=false
        const strike=farm?0:s[k+7]/21
        const d=Math.hypot(cx-x,cz-z)
        if(held){
          // Use the centre of the actual constrained body. Lag and strain
          // belong to the solver and remain visible in reduced motion.
          p.reach=1
          p.grasp=[cx,cy,cz]
        }else if(task!==5&&!reduced){
          const facingEdge=task===4?b.radius:0
          p.reach=Math.max(strike,!waiting&&cy-y<.91?clamp((1.06+facingEdge-d)*2.6)*.76:0)
          if(p.reach){
            const t=clamp((d-facingEdge)/Math.max(.01,d),0,.71/Math.max(.01,d))
            p.grasp=[x+(cx-x)*t,Math.max(y+.12,Math.min(y+.43,cy))+strike*.15,z+(cz-z)*t]
          }
        }
      }else if(farm){
        facing[i]=p.yaw
        continue
      }else if(gesture===4){
        const peer=175+(1-i)*9
        p.look=[s[peer]*.001,.73,s[peer+1]*.001]
      }else if(task===6||p.walk>.38)p.look=[x+vx*.001,y+.72,z+vz*.001]
      const yaw=p.walk>.38&&!held&&(vx||vz)?Math.atan2(vx,vz):Math.atan2(p.look[0]-x,p.look[2]-z)
      if(reset||(!farm&&s[116]===0))facing[i]=held?yaw:p.yaw
      if(p.walk>.38||b||gesture===5||gesture===4)facing[i]+=turn(facing[i],yaw)*(1-Math.exp(-dt*(held?18:reduced?4:8)))
      p.yaw=facing[i]
    }
    if(farm){lens=null;return}
    // Hold the plate while the two silhouettes read. Reframe only when
    // someone approaches an edge or passes in front of the other.
    const [a,b]=story.cast.map(c=>c.pos)
    if(s[116]<42){lens=null;cut=-60}
    const view=lens||hearth
    const [left,near]=projected(view,a),[right,far]=projected(view,b)
    const edge=Math.max(Math.abs(left),Math.abs(right))
    if(s[116]>=42 && s[116]-cut>=14 && (edge>.86||Math.min(near,far)<1.66||
        (s[116]-cut>53&&(edge>.69||Math.abs(left-right)<.39)))){
      lens=angle(a,b)
      cut=s[116]
    }
    if(lens){
      let shot=lens
      for(let i=0;i<2&&!reduced;i++){
        const j=i?48:32
        if(s[j+2]!==5)continue
        const [x,,z]=story.cast[i].pos
        const close=compose(i?'brin':'pip',lens.eye,[x,.74,z],2.06,2.12,{enclosed:true})
        shot=attention(lens,close,s[j+3]/20,i?2.1:1.5)
      }
      story.shot=inWorld(frame,shot)
    }
  }
  function paw(v){return v?company.localToWorld(grasp.fromArray(v)):null}
  function project(camera,width,height){
    if(!last)return
    const right=axis.set(1,0,0).applyQuaternion(camera.quaternion).applyAxisAngle(up,-company.rotation.y)
    for(let i=0;i<last.count;i++){
      const h=hits[i],b=bodies[i]
      h.id=b.id
      if(b.hidden){h.shown=false;continue}
      // The grasp and the pick point share the body's orientation.
      // Follow the plank of a seat even after it lands on its side.
      if(b.kind===1||b.kind%3===2){
        origin.set(0,heights[b.kind]*.43,0).applyQuaternion(b.q).add(b.center)
      }else origin.copy(b.center)
      const local=h.local??={}
      local.x=origin.x;local.y=origin.y-.04;local.z=origin.z
      local.radius=b.radius;local.outdoors=b.outdoors
      const pos=company.localToWorld(origin)
      const depth=-viewPos.copy(pos).applyMatrix4(camera.matrixWorldInverse).z
      const projected=pos.project(camera)
      h.shown=depth>.04&&projected.z<1&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1
      h.x=(projected.x+1)*.5*width;h.y=(1-projected.y)*.5*height
      h.r=Math.max(24,height*.5*camera.projectionMatrix.elements[5]*b.radius*company.scale.x/Math.max(.1,depth))
      h.dx=right.x;h.dz=right.z
      // Use the projected long axis of a fork or bench. A finger down
      // on the tip should still catch it when it has rolled end-on.
      if(h.shown&&spans[b.kind]){
        const segment=h.segment??={}
        const length=spans[b.kind]
        origin.set(length,0,0).applyQuaternion(b.q)
        origin.x+=local.x;origin.y+=local.y+.04;origin.z+=local.z
        const tip=company.localToWorld(origin).project(camera)
        segment.x=(tip.x+1)*.5*width-h.x
        segment.y=(1-tip.y)*.5*height-h.y
        segment.r=Math.max(24,h.r*widths[b.kind])
      }else h.segment=null
    }
  }
  function dispose(){
    hide()
    layer?.dispose()
    deck?.dispose()
    if(fittings)for(const group of fittings)group.dispose()
    deck=fittings=layer=null
  }
  function relight(day,yaw,room){
    layer?.relight(day,yaw,room)
    if(fittings)for(const batch of fittings)batch.relight(day,yaw,room)
  }
  function pads(residents){
    if(fittings)for(const batch of fittings)batch.pads(residents)
  }
  return {pose,project,paw,hide,hits,bodies,dispose,relight,pads}
}

export function pickDistance(h,x,y){
  const dx=x-h.x,dy=y-h.y,a=h.segment
  if(!a)return Math.hypot(dx,dy)/h.r
  const t=clamp((dx*a.x+dy*a.y)/Math.max(.01,a.x*a.x+a.y*a.y),-1,1)
  return Math.hypot(dx-a.x*t,dy-a.y*t)/a.r
}

// Quantise only on release. Screen right is the active lens's right,
// including the reverse shot and a turned house on a distant parcel.
export function impulse(scene,id,h,dx,dy,ms){
  const d=Math.hypot(dx,dy),tap=d<7
  const strength=tap?108:clamp(37+d*.6+32*d/Math.max(22,ms),45,241)
  const x=tap?0:dx/d,z=tap?-1:dy/d
  const u=Math.round(strength*(x*h.dx-z*h.dz)),v=Math.round(strength*(x*h.dz+z*h.dx))
  const lift=tap?22:Math.round(clamp(5+strength*.165+Math.max(0,-z)*17,6,60))
  return 0x20000000|(scene<<26)|(id<<24)|(lift<<18)|((v+256)<<9)|(u+256)
}
