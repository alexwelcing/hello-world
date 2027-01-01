import * as T from 'three'
import {looseObjects} from './loose.js'
import {clamp} from '../plains/landform.js'
import {compose,attention} from '../camera/director.js'
import {inWorld} from './storyboard.js'

// This is a read-only replica of two committed poses. Never integrate
// velocity in a render frame, especially through a bounce or tab restore.
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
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
function sample(s,i){
  const k=145+i*10
  return {x:s[k]/1000,y:s[k+1]/1000,z:s[k+2]/1000,rx:s[k+6]/1000,
    ry:s[k+7]/1000,rz:s[k+8]/1000,radius:s[193+i]/1000}
}
export function roomPlay(company){
  let layer,prior,last,clock=0,age=-1,room=''
  const bodies=[{},{},{}],hits=[{},{},{}]
  const facing=[.54,-.56],grasp=new T.Vector3()
  let lens,cut=-60
  function hide(){
    if(layer)layer.root.visible=false
    for(const h of hits)h.shown=false
    prior=last=lens=null;room=''
  }
  function pose(s,story,dt,reduced,lights,frame){
    if(!s[144]||s[144]===3){hide();return}
    if(!layer){
      layer=looseObjects()
      company.add(layer.root)
    }
    const key=story.site?story.site.i+','+story.site.j:'den'
    const reset=!last||room!==key||s[0]<age||s[0]>age+3
    if(reset||s[0]!==age){
      prior=last
      last=bodies.map((_,i)=>sample(s,i))
      clock=0
      if(reset){prior=last;lens=null;cut=-60}
      age=s[0];room=key
    }else clock+=dt
    const f=reduced?1:Math.min(1,clock*20)
    for(let i=0;i<3;i++){
      const a=prior[i],b=last[i],out=bodies[i]
      for(let j=0;j<6;j++){
        const k=keys[j]
        out[k]=a[k]+f*(j<3?b[k]-a[k]:turn(a[k],b[k]))
      }
      out.radius=b.radius
    }
    layer.update(bodies,lights)
    if(s[115]!==6){lens=null;return}
    for(let i=0;i<2;i++){
      const p=story.cast[i],k=175+i*9,focus=s[k+4]-1,gesture=s[(i?48:32)+2]
      const x=(s[k]-s[k+2]*(1-f)*.05)*.001,z=(s[k+1]-s[k+3]*(1-f)*.05)*.001
      p.pos[0]=x;p.pos[2]=z
      p.walk=clamp(Math.hypot(s[k+2],s[k+3])*.00085)
      const b=bodies[focus]
      if(gesture===5)p.look=[x,1.11,0]
      else if(b){
        p.look=[b.x,b.y+.04,b.z]
        p.interest=s[k+5]?.62:.92
        const strike=s[k+7]/21
        const d=Math.hypot(b.x-x,b.z-z)
        p.reach=reduced?0:Math.max(strike,!s[k+5]&&b.y<.85?clamp((1.06-d)*2.6)*.76:0)
        if(p.reach){
          const t=Math.min(1,.68/Math.max(.01,d))
          p.grasp=[x+(b.x-x)*t,.08+Math.min(.32,b.y*.77)+strike*.15,z+(b.z-z)*t]
        }
      }else if(gesture===4){
        const peer=175+(1-i)*9
        p.look=[s[peer]*.001,.73,s[peer+1]*.001]
      }
      const yaw=p.walk>.38?Math.atan2(s[k+2],s[k+3]):Math.atan2(p.look[0]-x,p.look[2]-z)
      if(s[116]===0||reset)facing[i]=p.yaw
      if(p.walk>.38||b||gesture===5||gesture===4)facing[i]+=turn(facing[i],yaw)*(1-Math.exp(-dt*(reduced?4:8)))
      p.yaw=facing[i]
    }
    // Hold the plate while the two silhouettes read. Reframe only when
    // someone approaches an edge or passes in front of the other.
    const [a,b]=story.cast.map(c=>c.pos)
    if(s[116]<42)lens=null
    const view=lens||hearth
    const [left,near]=projected(view,a),[right,far]=projected(view,b)
    const edge=Math.max(Math.abs(left),Math.abs(right))
    if(s[116]>=42 && (edge>.86||Math.min(near,far)<1.66||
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
    for(let i=0;i<3;i++){
      const h=hits[i],b=bodies[i]
      h.local=b
      const pos=company.localToWorld(origin.set(b.x,b.y+.04,b.z))
      const depth=-viewPos.copy(pos).applyMatrix4(camera.matrixWorldInverse).z
      const projected=pos.project(camera)
      h.shown=depth>.04&&projected.z<1&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1
      h.x=(projected.x+1)*.5*width;h.y=(1-projected.y)*.5*height
      h.r=Math.max(24,height*.5*camera.projectionMatrix.elements[5]*b.radius*company.scale.x/Math.max(.1,depth))
      h.dx=right.x;h.dz=right.z
    }
  }
  return {pose,project,paw,hide,hits}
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
