// The native tick fixes every tell, blow and landing. The render clock only
// smooths the step between samples. All links share the household palette.
import * as T from 'three'
import {clamp,ramp} from '../plains/landform.js'
import {dayCoat} from '../character-light.js'

const {atan2,sin,cos,PI,hypot,min,max,abs,sqrt}=Math
const tau=2*PI
const duration=[11,14,6,6,7,9]
const matrix=new T.Matrix4(),offset=new T.Matrix4(),angles=new T.Euler(),rotation=new T.Quaternion()
const hip=new T.Vector3(),knee=new T.Vector3(),ankle=new T.Vector3(),line=new T.Vector3(),axis=new T.Vector3()
const a=new T.Vector3(),b=new T.Vector3()
function hinge(palette,i,parent,x,y,z,pitch,yaw=0,roll=0){
  matrix.makeRotationFromEuler(angles.set(pitch,yaw,roll,'YXZ'))
  matrix.setPosition(x,y,z).multiply(offset.makeTranslation(-x,-y,-z))
  palette[i].multiplyMatrices(palette[parent],matrix)
}
function bone(target,root,end,P,Q){
  a.fromArray(end).sub(b.fromArray(root)).normalize()
  b.copy(Q).sub(P).normalize()
  rotation.setFromUnitVectors(a,b)
  target.makeRotationFromQuaternion(rotation).setPosition(P)
    .multiply(offset.makeTranslation(-root[0],-root[1],-root[2]))
}
// The hip follows the moving spine, the pads follow the terrain and the
// middle link bends forward or back depending on the species and leg.
function solve(palette,i,leg,footY,dz,pitch,spread){
  const {top,foot,upper,lower}=leg
  hip.fromArray(top).applyMatrix4(palette[0])
  ankle.fromArray(foot)
  ankle.z+=dz;ankle.y+=footY;ankle.x+=spread
  line.copy(ankle).sub(hip)
  const distance=max(.002,line.length())
  line.multiplyScalar(1/distance)
  const reach=min(upper+lower-.0001,max(abs(upper-lower)+.0001,distance))
  const along=(upper*upper-lower*lower+reach*reach)/(2*reach)
  axis.set(0,0,i<2?1:-1)
  axis.addScaledVector(line,-line.dot(axis)).normalize()
  knee.copy(hip).addScaledVector(line,along).addScaledVector(axis,sqrt(max(0,upper*upper-along*along)))
  if(distance>reach)ankle.copy(hip).addScaledVector(line,reach)
  bone(palette[6+i],top,leg.knee,hip,knee)
  bone(palette[10+i],leg.knee,foot,knee,ankle)
  palette[14+i].makeRotationX(pitch).setPosition(ankle)
    .multiply(offset.makeTranslation(-foot[0],-foot[1],-foot[2]))
}

export function animate(animal,s,k,time,age,ground,light,reduced){
  const {mesh,m,legs,scale,yaw,stride}=animal
  const {hip:h,length:l,width:w,head:z,eye:y,cheek,attack}=m
  const uniforms=mesh.material.uniforms,p=uniforms.palette.value
  dayCoat(uniforms,light)
  const phase=s[k+5],f=reduced?.13:1,t=time*(1+m.variation*.19)+m.variation*5
  const prep=phase===2?ramp(-2,m.wind,age):0
  const progress=phase===3?clamp(age/duration[attack]):0
  const stroke=phase===3?sin(PI*(.08+.92*progress)):0
  const impact=phase===5?ramp(10,0,age):0
  const slump=phase===4?ramp(12,0,age):0
  const dig=phase===9?ramp(0,4,age):0
  const rake=dig*f
  const chew=phase===6?ramp(0,4,age):dig*(.74+.22*f*cos(age*1.26))
  const aid=phase===7?1:0
  const leap=attack===1?sin(PI*progress):0
  const rear=attack===2?prep:0
  const blast=attack===5?stroke:0
  const lash=attack===4?stroke:0
  const recoil=attack===3?stroke:0
  const flex=attack===2||attack===5?0:prep
  const gait=clamp(animal.speed*.69)*f
  const run=cos(stride*tau)*gait,trot=cos(2*stride*tau)*gait
  const beat=sin(t*2.61)*f
  const glide=m.bird?gait*.127:0
  const lift=leap*(reduced?.32:.92)+glide
  const forward=.069*stroke-.114*impact-.069*flex+.05*chew
  const bob=.011*beat-.038*gait+.024*trot-.093*flex-(m.hare?.021:m.boar?.037:.061)*chew-.04*slump+.115*rear-.05*impact
  const pitch=.036*run-.075*impact-.48*rear+.133*flex+.19*chew+.18*stroke-.34*blast-.25*recoil
  mesh.position.y=animal.floor+lift
  p[0].makeRotationFromEuler(angles.set(pitch,.091*run+.49*lash,.038*run+.22*impact))
    .setPosition(.022*run,h+bob,forward).multiply(offset.makeTranslation(0,-h,0))
  const nod=chew*((m.boar?.165:m.bird?.994:m.hare?.414:.49)+.091*cos(t*13.7))+.16*aid
  const work=attack===2?.28*stroke:attack===3?.28*prep:.081*stroke
  hinge(p,1,0,0,h+.051,l*.38,nod+work-.57*blast-.084*run-.27*recoil)
  const curious=phase===0?.325*sin(t*1.1)*f:aid*.19*sin(t*4.19)*f
  hinge(p,2,1,0,y-.106,z-.09,-.34*pitch+.05*beat+.18*flex-.24*blast-.17*impact+.42*lash+.12*nod,
    curious-.111*run-.52*lash,aid*.26+.08*beat)
  hinge(p,3,2,0,y-.091,z+.076,.053+.191*prep+.656*blast+.353*stroke+.25*impact+.214*chew*(1+.76*cos(t*14)))
  for(let i=0;i<2;i++){
    const side=i?1:-1
    const twitch=f*max(0,cos(t*1.87+side*1.2))**14
    hinge(p,4+i,2,side*cheek*.73,y+.052,z-.033,-.57*flex-.227*gait+.19*beat+.42*twitch,side*(.14*beat-.23*impact),
      side*(.186*aid+.12*prep-.38*twitch-.19*impact))
    if(m.bird){
      const flap=f*sin(t*17.3)*(.49*gait+.12*prep+.33*stroke)
      const spread=clamp(.66*gait+prep+stroke+.33*impact+.14*aid)
      hinge(p,21+i,0,side*.117,h+.141,.086,.12*beat,-side*.49*spread,side*(flap-.422+.663*spread))
      hinge(p,23+i,21+i,side*.4,h+.136,-.151,-.28+.269*spread,-side*.56*spread,side*(.29*flap-.069))
    }
  }
  const wave=.313*beat+.285*run+.28*aid
  hinge(p,18,0,0,h+.074,-l,-.29+.16*beat+.57*prep+.214*gait,wave)
  hinge(p,19,18,0,h+.125,-l-.246,-.069-.19*beat,.45*wave)
  hinge(p,20,19,0,h+.208,-l-.469,.34*beat,.65*wave)
  const x=mesh.position.x,u=mesh.position.z,c=cos(yaw),d=sin(yaw)
  for(let i=0;i<legs.length;i++){
    const leg=legs[i],side=i%2?1:-1
    const q=(stride+(m.hare?(i<2?.42:0)+(i%2)*.079:((i===0||i===3)?.5:0)))%1
    const up=max(0,sin(q*tau))*gait
    const reach=(q<.5?-cos(q*tau):3-4*q)*gait*(m.boar?.117:.187)
    // Plant one paw while the other reaches, then pull through the dust.
    const scratch=i<2||m.bird?0:rake*side
    const dz=reach+.124*scratch*cos(age*.63)+.046*chew+(i<2?-.152*leap:.146*leap+.106*rear)
    const spread=side*(.046*flex+.059*slump)
    const dx=(leg.foot[0]+spread)*scale,dz0=(leg.foot[2]+dz)*scale
    const grade=clamp((ground(x+c*dx+d*dz0,u+c*dz0-d*dx)-animal.floor)/scale,-.142,.142)
    const pad=grade+max(0,-scratch*sin(age*.63))*.096+.125*up+.11*leap+(i>=2?.29*rear:0)
    solve(p,i,leg,pad,dz,.27*up+.41*leap,spread)
  }
  uniforms.eyes.value.set(clamp(.91*impact+.55*chew+f*max(0,1-abs(t%3.83-.54)*11)),curious*2)
  animal.lift=lift
  animal.tell=phase===2?.34+.66*prep:0
  animal.dust=reduced?0:phase===3&&(attack===2||attack===5)?clamp((age+.5)/duration[attack]):
    phase===4&&(attack===0||attack===1)?clamp((age+.5)/8):0
}

// A turn into the strike, planted hind feet and a return to the previous
// heading. Cast and channels belong to the visual frame, never the worker.
export function defend(s,story,pose,actors,sub,reduced,out){
  if(!pose||!s[1382]||!(s[1387]||s[1391]||s[1392]))return pose
  out.set(pose.subarray(0,448))
  for(let i=0;i<2;i++){
    const a=story.cast[i],k=368+56*i
    if(s[1391+i]){
      const flinch=ramp(0,11,s[1391+i]-sub)
      out[k]=flinch*880
      out[k+1]-=flinch*139
      out[k+2]-=flinch*118
      out[k+5]+=(i?1:-1)*flinch*323
      out[k+7]-=flinch*291
      out[k+10]-=flinch*653
      out[k+16]+=flinch*481
    }
    if(!s[1387]||s[1388]!==i)continue
    const age=14-s[1387]+sub,move=s[1389],guard=move===3,slam=move===2
    const wind=ramp(-1,2.6,age),fade=ramp(14,9,age),weight=wind*fade
    const hit=slam?9:4,swing=ramp(hit-2,hit+1,age)
    const snap=swing*ramp(hit+6,hit+1,age)
    const hop=slam?sin(PI*clamp(age/9)):0
    const act=actors[s[1390]]
    if(act){
      const target=act.mesh.position,dx=target.x-a.pos[0],dz=target.z-a.pos[2]
      const turn=atan2(dx,dz)-a.yaw
      a.yaw+=atan2(sin(turn),cos(turn))*weight
      a.look=[target.x,target.y+act.m.eye*act.scale,target.z]
      a.interest=1
    }
    if(hop>0){
      const rise=(reduced?.34:.768)*hop
      a.pos[1]+=rise
      a.altitude+=rise
    }
    const side=i?1:-1
    out[k]=weight*990
    out[k+1]-=guard?143*weight:slam?202*snap:117*weight
    out[k+2]+=guard?-70*weight:181*snap
    out[k+3]+=guard?110*weight:slam?390*snap-224*hop:-158*weight
    out[k+4]+=guard?0:slam?325*hop*side:side*(reduced?731:1631)*(-.42*weight+snap)
    out[k+5]+=side*(guard?172*weight:241*snap)
    out[k+6]-=weight*111
    out[k+9]+=guard?103*weight:450*snap
    out[k+10]-=weight*490
    out[k+12]+=weight*147
    out[k+15]+=side*451*snap
    out[k+17]+=guard?229*weight:slam?237*hop:243*snap
    out[k+18]+=guard?41*weight:(slam?136:211)*snap
    out[k+19]+=151*hop
    out[k+21]+=weight*86
    out[k+22]+=guard?0:side*115*snap
    out[k+23]+=guard?390*weight:174*snap
  }
  return out
}
