// The seed fixes the silhouette and all wear marks. FTLC owns the farm,
// animation state, stock, time, destination and social partner.
import {Group,Mesh,Matrix4,Vector3,Euler,Quaternion} from 'three'
import {J,tailor,sides} from '../traders/forge.js'
import {material} from '../traders/coat.js'
import {dayCoat} from '../character-light.js'
import {clothes,tools} from './tailor.js'
import {head} from './faces.js'
const {min,max,hypot,atan2,acos,sin,cos,exp,PI,abs}=Math
const clip=t=>min(1,max(0,t))
const tau=2*PI
const actions=['idle','walk','work','eat','rest','trade','greet','share','help','chat','receive']
const leg=hypot(.26,.04),bind=atan2(.04,.26)
const elbowLength=.257,wristLength=.282,shaft=.62
const pigment=[
  [0x54382b,0x392f2c,0x846349,0x322f31],
  [0x8c4e34,0x624335,0x473f37,0x814639],
  [0xb57342,0xa74b2f,0x726351,0x765140],
  [0x403f3b,0x82523a,0xaa7143,0x32504b]
]
const shirts=[0xb79b71,0x906145,0x65756b,0xc3a484,0x9a5437,0x866349,0xad813f,0x697078]
const smocks=[0x344b54,0x50413a,0x3b5047,0x334048,0x624331,0x684238,0x5e5b42]
const scarves=[0xb14228,0x994633,0x446966,0xce9340,0x465f74,0x88504a]

function traits(seed,role){
  let state=seed>>>0
  function draw(){
    state=(state+0x9e3779b9)>>>0
    let x=Math.imul(state^(state>>>16),0x21f0aaad)
    x=Math.imul(x^(x>>>15),0x735a2d97)
    return ((x^(x>>>15))>>>0)/4294967296
  }
  const choose=a=>a[Math.floor(draw()*a.length)],species=seed&3
  return {seed,species,role,w:[.333,.301,.267,.258][species]+draw()*.039,
    stature:.757+draw()*.106,pelt:choose(pigment[species]),shirt:choose(shirts),cloth:choose(smocks),
    kerchief:choose(scarves),hat:draw()<.49,patch:choose(sides),character:draw(),mark:draw(),strain:draw(),
    frequency:.82+.37*draw(),phase:draw()*tau}
}

export function createHost({seed,role}){
  if(!Number.isInteger(seed)||!Number.isInteger(role)||role<0||role>3)throw new RangeError('Invalid farmer identity')
  const d=traits(seed,role),g=tailor(seed)
  clothes(g,d)
  tools(g,d)
  head(g,d)
  const skin=g.finish(),root=new Group(),mesh=new Mesh(skin,material(d.species))
  skin.computeBoundingBox()
  const height=skin.boundingBox.max.y*d.stature,eyeHeight=1.602*d.stature
  mesh.scale.setScalar(d.stature)
  root.name='Household '+seed
  root.add(mesh)
  const u=mesh.material.uniforms,b=u.palette.value
  const turn=new Euler(),rot=new Quaternion(),mat=new Matrix4(),origin=new Matrix4()
  const target=new Vector3(),grip=new Vector3(),direction=new Vector3()
  const P=new Vector3(),Q=new Vector3(),down=new Vector3(0,-1,0),start=new Vector3(),tmp=new Vector3()
  function hinge(j,parent,x,y,z,a,yaw=0,roll=0,order='YXZ'){
    mat.makeRotationFromEuler(turn.set(a,yaw,roll,order))
    mat.setPosition(x,y,z).multiply(origin.makeTranslation(-x,-y,-z))
    b[j].multiplyMatrices(b[parent],mat)
  }
  function point(parent,x,y,z){return P.set(x,y,z).applyMatrix4(b[parent])}
  // Hands target the grip, mouth or open palm. Solve both links in
  // shoulder space so changing the slope of the back preserves contact.
  function arm(j,x,y,z){
    const sign=j?1:-1,w=sign*d.w
    const length=hypot(x,y,z)||.001
    const r=min(.538,max(.061,length))
    const edge=(elbowLength**2-wristLength**2+r*r)/(2*r)
    const depth=Math.sqrt(max(0,elbowLength**2-edge*edge))
    Q.set(x,y,z).multiplyScalar(1/length)
    P.set(.47*sign,-.69,-1)
    P.addScaledVector(Q,-P.dot(Q)).normalize().multiplyScalar(depth).addScaledVector(Q,edge)
    function link(k,at,dr){
      tmp.copy(dr).normalize()
      mat.makeRotationFromQuaternion(rot.setFromUnitVectors(down,tmp))
      mat.setPosition(at).multiply(origin.makeTranslation(-w,k===J.sleeve?-1.185:-.928,0))
      b[k+j].multiplyMatrices(b[J.body],mat)
    }
    link(J.sleeve,start.set(w,1.185,0),P)
    Q.multiplyScalar(r).sub(P)
    P.x+=w;P.y+=1.185
    link(J.cuff,P,Q)
    b[J.hand+j].copy(b[J.cuff+j])
  }
  let last=-1,stride=0,walkingBlend=0
  const blend=new Float32Array(actions.length)
  function pose({time=0,dt=0,speed=0,walking=false,action=0,reduced=false,light,
    fatigue=0,hunger=0,load=0,kind=role,gaze=0,seek=false}={}){
    if(light?.sun)dayCoat(u,light)
    const jump=seek||last<0||time<last||time-last>.62
    const skip=jump||reduced
    const elapsed=jump?0:clip(dt||time-last)
    last=time
    const k=typeof action==='string'?actions.indexOf(action):action
    const easing=skip?1:1-exp(-elapsed*14)
    const moving=walking||k===1
    for(let n=2;n<blend.length;n++)blend[n]+=((n===k&&!moving?1:0)-blend[n])*easing
    const [,,work,eat,rest,trade,greet,share,help,chat,receive]=blend
    const offer=trade+share+receive+help
    const labour=work
    const t=time*d.frequency+d.phase,f=reduced?0:1
    const wave=f*sin(t*6),motion=f*sin(t*1.91),stroke=.5+.5*f*cos(t*(role===2?6:4.32))
    const activity=labour*stroke,reach=clip(offer+eat+greet+chat)
    const tired=clip(fatigue),hungry=clip(hunger),weight=clip(load)
    walkingBlend+=(+moving-walkingBlend)*easing
    const step=walkingBlend*(reduced?.51:1)
    const travel=max(.03,speed/d.stature),strideLength=.446
    if(jump)stride=d.phase/tau
    stride=(stride+elapsed*walkingBlend*min(2.76,travel/(strideLength*2)))%1
    const phase=stride*tau,swing=sin(phase)*step,sway=cos(phase)*step
    const drop=.015*tired+.057*step+.022*step*cos(phase*2)+.162*rest+.104*activity+.031*labour
    const shift=.031*swing-.016*labour
    b[J.hips].makeTranslation(shift,-drop,0)
    const pitch=.087*step+.054*hungry+.071*tired+.16*rest+.114*labour+.34*activity+.009*motion
    hinge(J.body,J.hips,0,.639,0,pitch,.112*swing-.12*activity+.059*motion,-.076*swing+.068*activity+.06*rest)
    const aim=max(-1,min(1,gaze))
    const nod=.074*greet+.075*chat
    hinge(J.head,J.body,0,1.31,.026,-.82*pitch+.055*motion+.223*rest+.216*labour+wave*nod-.04*greet,
      aim*.56*(1-eat)+.125*f*sin(t*.739)-.14*swing+.227*eat,.041*swing-.136*rest+greet*.11)
    hinge(J.jaw,J.head,0,1.411,.163,.011+.081*(eat+chat+share+greet)*(.95+f*cos(t*13.65)))
    hinge(J.tail,J.hips,0,.63,-.168,.077*motion,.221*swing+.261*motion+.21*wave*greet)
    hinge(J.muffler,J.body,-.189,1.204,-.128,.081*wave,.145*swing,.176*motion)
    const blink=f*max(0,1-abs((t%4.27)-.21)*9.23)
    u.eyes.value.set(clip(.98*rest+.17*tired+blink),max(-1,min(1,aim+f*(.31*sin(t*2.28)+.17*sin(t*.61)))))
    for(const sign of sides){
      const j=+(sign>0),x=sign*.13,q=(stride+.5*j)%1,a=max(0,q*2-1)
      const twitch=f*max(0,cos(t*1.16+sign*1.48))**12
      hinge(J.ear+j,J.head,sign*.274,1.756,-.012,.139*twitch-.095*step*sway,0,sign*(.25*twitch+.056*motion-.29*rest))
      const z=step*strideLength*(q<.5?.5-2*q:-.5*cos(a*PI))
      const lift=step*.123*sin(a*PI),offset=.52-drop-lift
      const v=hypot(offset,shift),distance=hypot(v,z)
      const slope=atan2(z,v),arc=acos(min(1,distance/(2*leg))),bank=-atan2(shift,offset)
      hinge(J.thigh+j,J.hips,x,.637,0,bind-slope-arc,0,bank,'ZXY')
      hinge(J.shin+j,J.thigh+j,x,.377,.04,2*(arc-bind))
      hinge(J.boot+j,J.shin+j,x,.117,0,slope-arc+bind+.19*step*sin(a*tau),sign*.079,-bank,'XZY')
    }
    // Work is solved from the tool end back to the shoulder. Intersect
    // a fixed handle-length sphere with the arm's reach in chest space,
    // choosing the upper solution to drive a downstroke into the table.
    const workNow=labour>.01
    let ax=-.068-.041*weight+.129*help
    let ay=-.497+.049*sway*sway+.164*rest+.371*help
    let az=.122-.192*sway+.181*rest+.336*help
    if(workNow){
      target.set(.031/d.stature,(.713+.337*(1-stroke))/d.stature,.77/d.stature)
      direction.copy(target).applyMatrix4(mat.copy(b[J.body]).invert())
      direction.x+=d.w;direction.y-=1.185
      const dist=direction.length(),r=min(dist,1.153)
      direction.normalize()
      const length=min(.536,max(.465,r-shaft+.027))
      const dot=(r*r+length*length-shaft*shaft)/(2*r)
      const depth=Math.sqrt(max(0,length*length-dot*dot))
      grip.set(-.73,.43,.18)
      grip.addScaledVector(direction,-grip.dot(direction)).normalize().multiplyScalar(depth).addScaledVector(direction,dot)
      ax+=labour*(grip.x-ax);ay+=labour*(grip.y-ay);az+=labour*(grip.z-az)
    }
    arm(0,ax,ay,az)
    const chewing=.5+.5*wave
    const cargo=weight>0&&!(k===3||k===6||k===4)
    const carry=cargo?(1-reach)*.42:0
    ax=.068+.037*weight+.14*greet+.091*wave*greet-.144*(offer+carry)-.134*chat
    ay=-.497+.049*sway*sway+.445*(offer+carry)+.736*greet+.096*wave*greet+.228*chat+.172*rest+.164*labour
    az=.122+.192*sway+.366*(offer+carry)+.278*chat+.133*labour+.184*rest+.187*greet
    if(eat>.001){
      // Aim the fruit at the moving jaw, including during a head tilt.
      target.set(0,1.413,.491).applyMatrix4(b[J.jaw]).applyMatrix4(mat.copy(b[J.body]).invert())
      ax+=(target.x-d.w-ax)*eat
      ay+=(target.y-1.185-.068-.197*(1-chewing)-ay)*eat
      az+=(target.z-.052-az)*eat
    }
    arm(1,ax,ay,az)
    // The hand is the binding point for all four goods. Payload changes
    // are made by FTLC, never by the swing of a tool.
    point(J.hand+1,d.w,.646,0)
    const px=P.x,py=P.y,pz=P.z
    for(let i=0;i<4;i++){
      const show=i===kind&&cargo||i===0&&k===3
      b[J.cargo+i].makeScale(+show,+show,+show).setPosition(px,py+.068,pz+.048)
    }
    point(J.hand,-d.w,.646,0)
    if(workNow){
      Q.copy(target).sub(P).normalize()
      rot.setFromUnitVectors(down,Q)
      b[J.tool].makeRotationFromQuaternion(rot).setPosition(P)
    }else{
      mat.makeRotationZ(-.335).setPosition(-.174,.997,-.29)
      b[J.tool].multiplyMatrices(b[J.body],mat)
    }
  }
  pose()
  return {root,pose,mesh,uniforms:u,height,eyeHeight,dispose(){mesh.geometry.dispose();mesh.material.dispose()}}
}
