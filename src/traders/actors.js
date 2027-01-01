// A local pose solver. No action, inventory or travel decision is made here.
import * as T from 'three'
import {J,sides,tailor} from './forge.js'
import {clothe,shoulder,hip} from './tailoring.js'
import {material} from './coat.js'
import {face} from './faces.js'
import {dayCoat} from '../character-light.js'
const {max,min,sin,cos,atan2,acos,hypot,PI,abs}=Math
const clamp=v=>max(0,min(v,1))
const tau=PI*2
const t1=hypot(.271,.046),t2=hypot(.247,.046)
const upperBind=atan2(.046,.271),lowerBind=atan2(-.046,.247)

// One resident skin each for Ada (0), Orris (1) and Moth (2). Feet at y=0,
// face +Z. Caller owns the root transform. Pass elapsed time and dt in
// seconds, walking flag, speed in m/s, and daylight() as light. Fatigue,
// hunger and load are normalised, gaze runs from -1 to 1. Kind follows
// native goods order. 'trade', 'work', 'eat', 'talk' and 'rest' add to
// the default stance. Reduced dampens the stride and stops idle fidgets.
export function createTrader(id){
  if(!Number.isInteger(id)||id<0||id>2)throw new RangeError('Unknown Mercy Switch trader')
  const g=tailor(id)
  clothe(g,id)
  face(g,id)
  const root=new T.Group(),mesh=new T.Mesh(g.finish(),material(id))
  root.name=['Ada Pike','Orris Vane','Moth Bell'][id]
  mesh.name=root.name+' • travelling rig'
  root.add(mesh)
  const u=mesh.material.uniforms,bones=u.palette.value
  const euler=new T.Euler(),m=new T.Matrix4(),offset=new T.Matrix4()
  const w=shoulder[id]
  let gait=0,walkingWeight=0,last=-1,bite=0,gesture=0,hush=0
  function pivot(link,parent,x,y,z,pitch,turn=0,roll=0,scale=1,order='YXZ'){
    m.makeRotationFromEuler(euler.set(pitch,turn,roll,order))
    if(scale!==1)m.scale(scaler.setScalar(scale))
    m.setPosition(x,y,z)
    m.multiply(offset.makeTranslation(-x,-y,-z))
    bones[link].multiplyMatrices(bones[parent],m)
  }
  const scaler=new T.Vector3()
  function pose({time=0,dt=0,speed=1,walking=false,action='idle',reduced=false,light,
    fatigue=0,hunger=0,load=0,kind=id,gaze=0}={}){
    if(light?.sun)dayCoat(u,light)
    const seek=last<0||time<last||time-last>.7
    const advance=seek?0:clamp(dt||time-last)
    last=time
    const motion=+!!walking
    walkingWeight+=(motion-walkingWeight)*(seek?1:1-Math.exp(-advance*17))
    const step=walkingWeight*(reduced?.45:1)
    const stride=.446
    const cadence=min(2.38,max(.46,speed/(2*stride)))
    gait=(gait+advance*cadence*walkingWeight)%1
    const t=time+id*7.17,beat=tau*gait,breath=sin(t*(id===1?2.74:2.12))*(reduced?0:1)
    const meal=action==='eat',rest=action==='rest',talk=action==='talk'
    const present=action==='trade'||action==='work'
    const weight=clamp(load),tired=clamp(fatigue),hungry=clamp(hunger)
    const ease=seek||reduced?1:1-Math.exp(-advance*13)
    bite+=((meal?1:0)-bite)*ease
    gesture+=((present?1:0)-gesture)*ease
    hush+=((rest?.67:0)-hush)*ease
    const offer=reduced?.84:.835+.165*sin(t*4.2)
    const lift=gesture*offer+bite*offer*.908
    const eyeTime=(t+.2*sin(.84*t))%(id===2?5.7:4.73)
    u.eyes.value.set(clamp(hush+.22*tired+(reduced?0:max(0,1-abs(eyeTime-.21)*9.45))),
      max(-1,min(1,gaze+(reduced?0:.39*sin(.73*t)+.22*sin(t*2.36)))))
    const roll=sin(beat)*step,bob=step*(-.02*cos(beat*2)-.032)
    const rise=bob-.169*hush-.008*tired+.001*breath,shift=.028*roll
    bones[J.hips].makeTranslation(shift,rise,0)
    const lean=.082*step+.048*weight+.072*tired+.039*hungry+.148*hush
    const sway=(reduced?0:.046*sin(.94*t))
    pivot(J.body,J.hips,0,.658,0,lean+.011*breath,.131*roll+sway,-.062*roll+.155*hush)
    const look=gaze*.43+(reduced?0:.17*sin(t*.72)+.087*sin(1.63*t))
    pivot(J.head,J.body,0,1.35,.011,-lean*.97+.04*breath+.035*cos(beat*2)*step+.118*tired+.146*hush+.055*bite,
      -.101*roll+look*(1-bite)+.31*bite,.044*roll+sway)
    pivot(J.jaw,J.head,0,1.438,.167,(meal||talk||present)&&!reduced?.06+.056*cos(t*12):.005+.014*breath)
    pivot(J.tail,J.hips,0,.63,-.159,-.08+.118*breath,.276*roll+.196*breath)
    pivot(J.bundle,J.body,0,1.092,-.285,-.066-.056*roll,0,0,weight>.001?.643+.357*weight:.0001)
    // Several consignments share this rig. Collapse inactive packets to
    // the pack pin so a shipment change never rebuilds or swaps a mesh.
    for(let i=0;i<4;i++){
      const packet=bones[J.cargo+i]
      if(i===kind)packet.copy(bones[J.bundle])
      else packet.makeScale(0,0,0).setPosition(0,1.092,-.285)
    }
    pivot(J.muffler,J.body,-.2,1.246,-.151,.093*breath,.12+.206*step+.1*roll,.112*breath)
    for(const s of sides){
      const j=s>0?1:0,hx=s*hip[id],phase=(gait+.5*j)%1
      const earLag=t*.83+s*1.87
      const flick=reduced?0:Math.pow(max(0,cos(earLag)),14)
      pivot(J.ear+j,J.head,s*.167,1.778,-.08,-.065-.25*flick+.091*step*sin(beat+.27)-tired*.21,0,
        s*(.079*breath-.161*flick-.32*hush))
      const swing=step*s*cos(beat),reach=s>0?lift:0
      const armSwing=-(.47*swing+.077+.034*breath+.796*reach)
      const elbow=-.259-.133*step+.12*swing-reach*(.79+.63*bite)-hungry*.065
      pivot(J.sleeve+j,J.body,s*w,1.203,0,armSwing,-s*reach*(.32+.095*bite),s*(.033+.107*step+.084*weight))
      pivot(J.cuff+j,J.sleeve+j,s*(w+.08),.949,.014,elbow)
      pivot(J.hand+j,J.cuff+j,s*(w+.065),.723,.046,-elbow*.27,.087*breath)
      if(j)pivot(J.ration,J.hand+j,w-.018,.535,.101,0,0,0,bite)
      if(!j)pivot(J.tool,J.hand+j,-w-.098,.61,.094,id===2?-(armSwing+elbow*.73)*.814+.16*roll:.122*breath)
      // One planted half-stride advances linearly under the moving pelvis.
      // The free foot clears by an arc, the shin and thigh solve the new
      // boot target analytically. A bent knee absorbs load and fatigue.
      const liftT=max(0,phase*2-1)
      const swingHeight=sin(PI*liftT)
      const z=step*stride*(phase<.5?.5-2*phase:-cos(PI*liftT)*.5)
      const ankle=.119+step*.118*swingHeight
      const drop=.637+rise-ankle
      const sy=hypot(drop,shift),bank=-atan2(shift,drop)
      const d=min(t1+t2-.00001,hypot(sy,z)),a=atan2(z,sy)
      const knee=a+acos((t1*t1+d*d-t2*t2)/(2*t1*d))
      const pitch=a-acos((t2*t2+d*d-t1*t1)/(2*t2*d))
      pivot(J.thigh+j,J.hips,hx,.637,0,upperBind-knee,0,bank,1,'ZXY')
      pivot(J.shin+j,J.thigh+j,hx,.366,.046,(lowerBind-pitch)-(upperBind-knee))
      pivot(J.boot+j,J.shin+j,hx,.119,0,pitch-lowerBind+.223*step*sin(2*PI*liftT),s*.081,-bank,1,'XZY')
    }
  }
  pose()
  return {root,pose,dispose(){mesh.geometry.dispose();mesh.material.dispose()}}
}
