// The native tick fixes every tell, blow and landing. The render clock only
// smooths the step between samples. All links share the household palette.
import * as T from 'three'
import {clamp,ramp} from '../plains/landform.js'
import {dayCoat} from '../character-light.js'

const {atan2,sin,cos,PI,hypot,min,max,abs,sqrt}=Math
const tau=2*PI
const duration=[11,14,6,6,7,9,12,16,8,6,7,10,12,16,8,6,14,14,10,16]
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
  const intent=s[k+18]
  const aid=phase===7?1:phase===1&&intent===11?.51:0
  const cover=intent===9?(phase===7?1:phase===1?.41:0):0
  const share=intent===10?aid:0
  const fly=phase===3&&attack===19
  const flight=fly?clamp(age/12):0
  const leap=fly?4*flight*(1-flight):attack===1?sin(PI*progress):0
  const lower=attack===12?prep+.93*stroke:0
  const quake=attack===13?prep+.85*sin(2*PI*progress)**2:0
  const cast=attack===14?stroke:0
  const fan=attack===15?stroke:0
  const curl=attack===16?ramp(0,.18,progress)*ramp(1,.82,progress):0
  const sidestep=attack===17?(s[k+19]%2?1:-1)*sin(tau*progress)*f:0
  const howl=attack===18?stroke:0
  const wheel=attack===6?stroke:0
  const spin=attack===6&&!reduced?tau*2*progress:0
  const burrow=phase===3&&attack===7
  const buried=burrow&&s[k+6]>=2&&s[k+6]<12
  const dive=burrow?ramp(0,2,age)*ramp(13,11,age):0
  const erupt=burrow?sin(PI*clamp((age-12)/4)):0
  const gust=attack===8?stroke:0
  const bite=attack===10?stroke:0
  const swallow=attack===10?slump:0
  const call=attack===11?stroke:0
  const rear=attack===2?prep:.56*call+.62*erupt+.53*quake+.31*howl
  mesh.visible=!buried
  mesh.rotation.y=yaw+spin
  const blast=attack===5?stroke:0
  const lash=attack===4?stroke:0
  const recoil=attack===3||attack===9?stroke:fan
  const flex=attack===2||attack===5||attack===13?0:prep+.39*cover
  const gait=clamp(animal.speed*.69)*f
  const run=cos(stride*tau)*gait,trot=cos(2*stride*tau)*gait
  const beat=sin(t*2.61)*f
  const low=m.tortoise||m.badger||m.porcupine||m.armadillo||m.gator
  const glide=m.bat?(.186+.063*beat+.156*gait)*(1-chew):m.bird?gait*(m.heron||m.crane?.037:m.owl?.198:.127):0
  const land=fly?sin(PI*clamp((age-12)/4)):0
  const lift=leap*(reduced?.32:fly?1.86:.92)+glide+.52*erupt*f-.87*dive+.113*wheel*f
  const forward=.069*stroke-.114*impact-.069*flex+.05*chew+.129*bite-.081*swallow+.079*gust+.091*cast
  const bob=(.011*beat-.038*gait+.024*trot-.093*flex-(m.hare?.021:m.boar?.037:.061)*chew-.04*slump+.115*rear-.05*impact-.067*land-.038*lower)*(low?.49:m.hare?.78:1)
  const pitch=(.036*run-.075*impact-.48*rear+.133*flex+.19*chew+.18*stroke-.34*blast-.25*recoil+.26*dive-.21*wheel-.12*swallow
    +.57*leap*(2*flight-1)*(fly?1:0)+.099*lower-.213*howl)*(low?.48:1)
  mesh.position.y=animal.floor+lift
  const sway=m.tortoise||m.armadillo?.137:m.badger||m.skunk?.084:m.stag||m.crane?.023:.038
  const bend=.091*run+.49*lash+.41*gust+.39*sidestep-.34*fan
  const bank=sway*run+.22*impact+.19*wheel+.29*sidestep+.19*cover
  p[0].makeRotationFromEuler(angles.set(pitch,bend,bank))
    .setPosition(.022*run,h+bob,forward).multiply(offset.makeTranslation(0,-h,0))
  const dip=low?.016:m.bison?.126:m.boar||m.skunk?.165:m.heron||m.crane?.873:m.bird?.994:m.hare?.386:m.stag?.86:m.fox?.412:.49
  const nod=chew*(dip+(low?.029:.091)*cos(t*13.7))+.16*aid+.213*share*f*sin(5.88*t)
  const work=attack===2?.28*stroke:attack===3?.28*prep:
    .081*stroke+(low?.07:.197)*lower-.383*howl-.092*cast+.117*quake+.575*curl
  hinge(p,1,0,0,h+.051,l*.38,nod+work-.57*blast-.084*run-.27*recoil-.18*gust-.24*swallow-.21*call)
  const curious=phase===0?.325*sin(t*1.1)*f:aid*.19*sin(t*4.19)*f
  hinge(p,2,1,0,y-.106,z-.09,-.34*pitch+.05*beat+.18*flex-.24*blast-.17*impact+.42*lash+.12*nod+.358*curl-.308*howl,
    curious*(m.owl||m.mantis?2.1:1)-.111*run-.52*lash-.75*gust-.411*sidestep+.77*fan,aid*.26+.08*beat+.142*swallow)
  // The jaw shuts halfway through the bite and works during recovery.
  const gape=.053+.191*prep+.656*blast+.353*stroke+.25*impact+.214*(chew+swallow)*(1+.76*cos(t*14))
  const clampDown=bite*(.51-.97*ramp(.21,.54,progress))
  const jaw=max(.016,gape+clampDown+.53*call+.374*gust+.389*cast+.463*howl-.48*curl)
  hinge(p,3,2,0,y-.091,z+.076,m.gator?jaw*.38:jaw)
  for(let i=0;i<2;i++){
    const side=i?1:-1
    const twitch=f*max(0,cos(t*1.87+side*1.2))**14
    hinge(p,4+i,2,side*cheek*.73,y+.052,z-.033,-.57*flex-.227*gait+.19*beat+.42*twitch,side*(.14*beat-.23*impact),
      side*(.186*aid+.12*prep-.38*twitch-.19*impact))
    if(m.bat){
      const sweep=f*sin(22.1*t)*(.483+.24*gait+.17*stroke)
      const opening=.188*beat+.217*prep+.372*leap+.26*fan
      hinge(p,21+i,0,side*.117,h+.141,.086,-.119,-side*(.16-opening+.653*curl),side*(sweep+opening))
      hinge(p,23+i,21+i,side*.438,h+.297,.021,.069,side*(.221-.52*opening),side*(.392*sweep-.244))
    }else if(m.mantis){
      const lunge=stroke+.362*cover+.271*aid
      const poise=.167*beat+.382*prep-.428*lunge+.131*side*run
      hinge(p,21+i,1,side*.048,h+.226,.19,-poise,side*(.312*prep-.24*lunge),side*(.32*prep-.064*beat))
      hinge(p,23+i,21+i,side*.387,h+.411,.524,.24+.31*beat-1.39*lunge,side*.142*prep)
    }else if(m.porcupine){
      const bristle=.066*beat+.513*prep+.411*stroke+.36*cover-.177*chew
      hinge(p,21+i,0,side*.062,h+.093,0,.54*bristle,side*.181*run,-side*bristle)
    }else if(m.bird){
      const beatRate=m.heron||m.crane?10.4:m.owl?13.6:17.3
      const flap=f*(sin(t*beatRate)*(.49*gait+.12*prep+.33*stroke)+gust*cos(progress*PI)*1.46)
      const spread=clamp(.66*gait+prep+stroke+.33*impact+.14*aid+.31*leap-.88*curl)
      hinge(p,21+i,0,side*.117,h+.141,.086,.12*beat,-side*.49*spread,side*(flap-(m.owl?.251:.422)+.663*spread))
      hinge(p,23+i,21+i,side*.4,h+.136,-.151,-.28+.269*spread,-side*.56*spread,side*(.29*flap-.069))
    }
  }
  if(m.knot){
    p[25].copy(p[1])
    const knot=m.knot
    hinge(p,26,25,knot[0],knot[1],knot[2],.103*beat+.278*run+.37*gait+.217*prep,
      .231*f*sin(t*5.44)+.32*sidestep,.21*beat)
  }
  const wave=(.313*beat+.285*run+.28*aid)*(m.fox?1.54:m.tortoise?.24:m.gator?1.32:1)
  if(m.tailArc){
    for(let i=0;i<3;i++){
      const pt=m.tailArc[i]
      hinge(p,18+i,i?17+i:0,pt[0],pt[1],pt[2],
        .096*beat+.201*prep-.12*run+.141*stroke,.34*wave,.192*f*sin(4.2*t-.41*i))
    }
  }else{
    const droop=m.fox?.183:m.gator||m.armadillo?-.198:m.bison?.011:-.29
    hinge(p,18,0,0,h+.074,-l,droop+(m.gator?.24:1)*(.16*beat+.57*prep+.214*gait)-.59*curl,wave)
    hinge(p,19,18,0,h+.125,-l-.246,-.069-(m.gator?.061:.19)*beat-.91*curl,.45*wave)
    hinge(p,20,19,0,h+.208,-l-.469,(m.gator?.093:.34)*beat-.85*curl,.65*wave)
  }
  const x=mesh.position.x,u=mesh.position.z,c=cos(yaw+spin),d=sin(yaw+spin)
  for(let i=0;i<legs.length;i++){
    const leg=legs[i],side=i%2?1:-1
    const bound=m.hare||m.stag||m.ram
    const beatOffset=bound?(i<2?.42:0)+(i%2)*(m.stag?.158:.079):
      m.tortoise||m.armadillo?i*.25:(i===0||i===3)?.5:0
    const q=(stride+beatOffset)%1
    const up=max(0,sin(q*tau))*gait
    const reach=(q<.5?-cos(q*tau):3-4*q)*gait*(low?.082:m.boar?.117:m.stag||m.heron||m.crane?.24:.187)
    // Plant one paw while the other reaches, then pull through the dust.
    const scratch=i<2||m.bird?0:rake*side
    const dz=reach+.124*scratch*cos(age*.63)+.046*chew+(i<2?-.152*leap+.153*curl:.146*leap+.106*rear-.161*curl)
    const spread=side*(.046*flex+.059*slump-.07*curl)+.093*sidestep
    const dx=(leg.foot[0]+spread)*scale,dz0=(leg.foot[2]+dz)*scale
    const grade=clamp((ground(x+c*dx+d*dz0,u+c*dz0-d*dx)-animal.floor)/scale,-.142,.142)
    const pad=grade+max(0,-scratch*sin(age*.63))*.096+(low?.067:m.heron||m.crane?.208:.125)*up+.11*leap+.41*h*curl+(i>=2?.29*rear:0)
    solve(p,i,leg,pad,dz,.27*up+.41*leap,spread)
  }
  if(attack===16&&progress&&!reduced)tumble(animal,p,progress)
  uniforms.eyes.value.set(clamp(.91*impact+.55*chew+f*max(0,1-abs(t%3.83-.54)*11)),curious*2)
  animal.lift=max(0,mesh.position.y-animal.floor)
  animal.buried=buried
  animal.tell=phase===2?.34+.66*prep:0
  animal.dust=reduced?0:fly?clamp((age-11.5)/4.5):
    phase===3&&attack===13?clamp((age%8+.5)/8):
    phase===3&&attack===18?clamp((age+.5)/10):
    phase===3&&(attack===12||attack===16||attack===17)?clamp((age%5+.4)/6):
    cover?.45+.24*beat:burrow?clamp((age-11.5)/4.5):
    phase===3&&(attack===2||attack===5||attack===6||attack===8||attack===11)?clamp((age+.5)/duration[attack]):
    phase===4&&(attack===0||attack===1)?clamp((age+.5)/8):0
}

// Rotate the solved chain about its folded centre, never the root at the
// feet. Lift the spine over an end-on turn of its longer axis.
function tumble(animal,p,progress){
  const {m,scale,mesh}=animal
  const axis=m.hip+.074,angle=2*tau*progress
  matrix.makeRotationX(angle).setPosition(0,axis,0).multiply(offset.makeTranslation(0,-axis,0))
  for(let i=0;i<p.length;i++)p[i].premultiply(matrix)
  // At most a few thousand dots, only on active rolls. Real horns and
  // quills drive the contact height instead of a guessed body radius.
  const {position,link}=animal.geometry.attributes
  const pos=position.array,bone=link.array
  let lowest=Infinity
  for(let j=0,i=0;j<position.count;j++,i+=3){
    const m=p[bone[j]].elements
    lowest=min(lowest,m[1]*pos[i]+m[5]*pos[i+1]+m[9]*pos[i+2]+m[13])
  }
  mesh.position.y-=scale*lowest
}

// A turn into the strike, planted hind feet and a return to the previous
// heading. Cast and channels belong to the visual frame, never the worker.
export function defend(s,story,pose,actors,sub,reduced,out){
  if(!pose||!s[1382]||!(s[1387]||s[1391]||s[1392]||s[1534]||s[1535]))return pose
  out.set(pose.subarray(0,448))
  for(let i=0;i<2;i++){
    const a=story.cast[i],k=368+56*i
    if(s[1534+i]){
      const drag=ramp(0,7,s[1534+i]-sub)
      out[k+1]-=68*drag
      out[k+3]+=123*drag
      out[k+5]+=110*drag*(i?1:-1)
      out[k+21]-=47*drag
    }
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
    if(move===4){
      // Settle on the rear hocks, then show the pads of the lead paw.
      // A light MIX keeps the hand IK active. The other paw stays planted.
      const kneel=ramp(0,5,age)*fade,offer=ramp(3,9,age)*fade
      out[k]=kneel*216
      out[k+1]-=kneel*208
      out[k+2]-=kneel*72
      out[k+3]-=kneel*141
      out[k+5]+=side*kneel*126
      out[k+6]+=kneel*144
      out[k+7]-=offer*187
      out[k+10]-=kneel*285
      out[k+12]+=kneel*259
      out[k+21]+=kneel*66
      out[k+23]-=offer*603
      if(!s[269+11*i]){
        a.reach=offer
        const x=side*.134,z=.769,c=cos(a.yaw),d=sin(a.yaw)
        a.grasp=[a.pos[0]+x*c+z*d,a.pos[1]+.311,a.pos[2]+z*c-x*d]
      }
      continue
    }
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
