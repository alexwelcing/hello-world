// Authored motor fallback. Inputs describe the committed intention, never
// write simulation state. Time here is active scene time, in seconds.
import {
  Group, Mesh, Object3D, ShaderMaterial, Euler, Quaternion, Vector2, Vector3, Vector4
} from 'three'
import {acquireRig} from './rig-pool.js'
import {measurements, J, SCALE} from './resident-geometry.js'
import {lenses} from './character-light.js'
import {vertexShader, fragmentShader} from './resident-shader.js'

const {sin,cos,abs,min,max,atan2,hypot,exp,sqrt}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const down=new Vector3(0,-1,0)
const vec=()=>new Vector3()
const palette=()=>Array.from({length:J.count},()=>new Vector4())

// Keep the physical anchor in front of the bent wrist. When a resident is
// small the off hand can support the tool while the leading paw takes load.
export function gripTarget(m, out=new Vector3()) {
  return out.set(m.pip ? -.216 : .216, m.trunk-.017, .043+.91*m.reach)
}

// Real rotation and dual part (0.5 t q). Vertices on the neck interpolate
// this pair using antipodality correction in the vertex shader.
function setDual(d,t,q) {
  d.set(
    t.x*q.w + t.y*q.z - t.z*q.y,
    t.y*q.w + t.z*q.x - t.x*q.z,
    t.z*q.w + t.x*q.y - t.y*q.x,
    -t.x*q.x - t.y*q.y - t.z*q.z
  ).multiplyScalar(.5)
}

export function createResident(index, recipe, room=0, low=false) {
  const m=measurements(index,recipe), {pip,neck}=m
  const root=new Group(), hand=new Object3D()
  root.name=pip?'Pip':'Brin'
  hand.name=root.name+' grip'
  const qr=palette(),qd=palette()
  const gaze=new Vector2(),expression=new Vector4(),muzzle=new Vector2(),skull=vec(),chest=vec()
  const occluders=[vec(),vec(),skull,chest]
  const material=new ShaderMaterial({
    vertexShader,fragmentShader,
    uniforms:{
      ...lenses[room],
      qr:{value:qr}, qd:{value:qd}, gaze:{value:gaze},
      expression:{value:expression},species:{value:index},tension:{value:0},
      muzzle:{value:muzzle},skull:{value:skull},chest:{value:chest}
    }
  })
  let lease=acquireRig(m,low)
  const mesh=new Mesh(lease.geometry,material)
  mesh.frustumCulled=false
  mesh.scale.setScalar(SCALE)
  root.add(mesh,hand)
  const shoulder=vec(),wrist=vec(),bend=vec(),axis=vec(),elbow=vec()
  const aim=vec(),pos=vec(),body=vec(),head=vec(),tmp=vec(),target=vec()
  const q=new Quaternion(), headQ=new Quaternion(),euler=new Euler(0,0,0,'YXZ')
  const lead=pip?0:1
  function joint(j,p,r=q) {
    qr[j].set(r.x,r.y,r.z,r.w)
    setDual(qd[j],p,r)
  }
  function rotate(x=0,y=0,z=0) {
    return q.setFromEuler(euler.set(x,y,z))
  }
  // The actual pad is derived from the solved elbow, not a detached marker.
  function armIK(i,s) {
    axis.subVectors(wrist,shoulder)
    const d=clamp(axis.length(),.06,m.reach-.0001)
    axis.normalize()
    bend.set(s*.88,-.88,-.23)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    const along=(m.upper*m.upper-m.lower*m.lower+d*d)/(2*d)
    elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(bend,
      sqrt(max(0,m.upper*m.upper-along*along)))
    const j=J.arm[i]
    joint(j,shoulder,q.setFromUnitVectors(down,tmp.subVectors(elbow,shoulder).normalize()))
    wrist.copy(shoulder).addScaledVector(axis,d)
    joint(j+1,elbow,q.setFromUnitVectors(down,tmp.subVectors(wrist,elbow).normalize()))
    pos.copy(down).multiplyScalar(m.lower).applyQuaternion(q).add(elbow)
    joint(j+2,pos,rotate(0,s*.16,-s*.13))
    if(i===lead) hand.position.copy(pos).multiplyScalar(SCALE)
  }
  const pivot=new Vector3(0,neck+.085,0)
  let yaw=0,pitch=0,first=true
  // Secondary motion is integrated in seconds, separately from native
  // animation events. The closed form stays bounded through frame drops.
  let trail=0,velocity=0,stepPhase=pip?0:2.13
  function spring(goal,dt){
    const k=pip?15:10
    const d=trail-goal,v=velocity+k*d,h=exp(-k*dt)
    trail=goal+(d+v*dt)*h
    velocity=(velocity-k*v*dt)*h
  }
  function animate({
    t=0, dt=1/60, walk=0, look, grip=0, joy=0, shy=0, blink=0,
    rest=0, curious=0, pet=0, reduced=false, grasp=null
  }={}) {
    const f=reduced ? .10 : 1
    const phase=pip?0:2.13
    const nuzzle=pet*(1-grip)
    const sniff=curious*max(0,sin(t*3.4+phase))*(.5+.5*sin(t*18+phase))*f
    const relish=nuzzle*f*sin(5.7*t+phase)
    muzzle.set(sniff,nuzzle)
    material.uniforms.tension.value=clamp(grip*.97+walk*.3+curious*.16-joy*.31,0,1)
    stepPhase+=dt*(pip?10.7:8.9)*walk
    const stride=stepPhase
    const pace=walk*f
    const breath=sin(t*(pip?3.25:2.68)+phase)+.26*sin(t*4.61+phase)
    const twitch=sin(t*(pip?3.1:2.7)+phase)*max(0,sin(t*1.37-phase))**4
    const lift=abs(sin(stride))*.056*pace + joy*(1-nuzzle)*.106*abs(sin(9*t))*f
    const rock=sin(stride)*.038*pace+.011*breath*f
    const tuck=rest*.085+shy*.043+grip*.039+.041*nuzzle
    const lean=grip*.046+curious*.024+walk*.019+.018*sniff
    body.set(rock,lift+.012*f*breath-tuck,lean)
    joint(J.body,body,rotate())
    if(look) root.worldToLocal(aim.copy(look)).multiplyScalar(1/SCALE)
    else aim.set(0,1.25,2)
    const bearing=atan2(aim.x,aim.z)
    const attention=Math.max(grip,curious,rest,pet)
    const flick=f*(1-attention)*max(0,sin(t*1.2+phase))**8
    const glance=(pip?.19:-.14)*flick
    const elevation=atan2(aim.y-neck-.22,hypot(aim.x,aim.z))
    const ease=first?1:1-exp(-dt*(pip?9.3:6.3))
    const dart=first?1:1-exp(-dt*24)
    const lastYaw=yaw
    yaw+=(clamp(bearing+glance,-.64,.64)-yaw)*ease
    spring(f*((yaw-lastYaw)*2.1-.21*grip-.24*rest+.14*joy+.055*breath),min(.1,dt))
    pitch+=(clamp(elevation,-.74,.72)-pitch)*ease
    first=false
    gaze.x+=(clamp((bearing+glance*2.5-yaw*.64)*.12,-.058,.058)-gaze.x)*dart
    gaze.y+=(clamp(elevation*.075,-.058,.064)-gaze.y)*dart
    const tilt=(pip ? -.184 : .23)*curious + f*(.042*sin(t*1.63+phase)+.096*twitch)
    const nod=.026*f*breath-.045*joy+.089*shy+rest*.29+grip*.048-.23*nuzzle+.073*sniff
    headQ.copy(rotate(-.27-.39*pitch+nod, yaw*(1-.85*nuzzle) + .035*twitch*f,
      tilt-rock*1.25+rest*(pip ? .15 : -.18)+relish*.28))
    head.copy(pivot).sub(tmp.copy(pivot).applyQuaternion(headQ)).add(body)
    joint(J.head,head,headQ)
    skull.set(0,neck+.211,.039).applyQuaternion(headQ).add(head)
    chest.set(0,m.trunk-.047,0).add(body)
    // Paired closure on Pip, a slower single blink on Brin.
    const cycle=(t+phase)%(pip?4.81:5.69)
    const close=max(0,1-abs(cycle-2.18)*(pip?9:6),pip?1-10*abs(cycle-2.49):0)
    expression.set(max(rest,blink,min(1,max(close*1.8,nuzzle*1.95)),joy*joy),
      max(nuzzle,joy),shy,curious*(1-nuzzle))
    const flap=f*(.049*breath+.19*twitch+.22*nuzzle*sin(t*14)+.31*trail)+joy*.30
    pos.set(0,m.crown-.033,-.022).applyQuaternion(headQ).add(head)
    joint(J.crest,pos,rotate(-.19+flap,0,flap*.52).premultiply(headQ))
    pos.set(0,m.trunk-.082,-.129).add(body)
    joint(J.tail,pos,rotate(.23+flap*.5+.095*f*sin(t*3.85+phase),
      (pip?1:-1)*(.74+(.31+.27*joy)*f*sin(t*(pip?4.1:2.35)+phase)+pace*.13*cos(stride)),0))
    for(let i=0;i<2;i++) {
      const s=i?1:-1
      pos.set(s*m.cheek*.568,neck+.407,-.035).applyQuaternion(headQ).add(head)
      const listen=f*.176*max(0,cos(t*(pip?3.6:2.4)+phase+s*.48))**12
      joint(J.ear[i],pos,rotate(-.12+.48*flap+listen,.22*trail,
        s*(.17*curious-.39*shy-.44*rest+.51*flap+listen+.24*trail)).premultiply(headQ))
      pos.set(s*(m.fan ? .22 : .231),neck+(m.fan ? .228 : .132),-.091).applyQuaternion(headQ).add(head)
      const spread=joy*.31+curious*.19-rest*.42
      joint(J.mantle[i],pos,rotate(m.fan ? -.19 : .25,s*.15,
        s*(spread+.23*flap+.33*trail)).premultiply(headQ))
      const step=s*sin(stride)*pace
      pos.set(s*.107,.135+lift*.65-tuck*.39,.024+step*.057)
      joint(J.leg[i],pos,rotate(-.34*step))
      pos.set(s*(.114+.039*grip),.071+.084*max(0,step)+lift*(1-walk),.044+step*.093+rest*.08)
      occluders[i].copy(pos);occluders[i].z+=.036
      joint(J.leg[i]+1,pos,rotate(-.35*step-rest*.34,s*.27))
      shoulder.set(s*m.shoulder,m.trunk+.056,.045).add(body)
      wrist.set(s*(.247+.023*breath*f+.12*joy-.084*shy),
        .181+.052*step+.266*joy+.069*shy-.046*rest+.016*breath*f,
        .211-.099*step+.085*shy+.047*curious).add(body)
      wrist.lerp(target.set(s*.098,.25+.038*relish,.29),nuzzle)
      if(i===lead) {
        // A fixed world-space grasp lets a planted tool keep its
        // location as the body changes. Otherwise the reed rides in hand.
        if(grasp) root.worldToLocal(target.copy(grasp)).multiplyScalar(1/SCALE)
        else gripTarget(m,target)
        wrist.lerp(target,grip)
      } else wrist.lerp(target.set(s*.115,m.trunk-.058,.335),grip*(1-.39*m.age))
      armIK(i,s)
    }
  }
  function setLowDetail(low) {
    if(low===lease.low)return
    const next=acquireRig(m,low)
    mesh.geometry=next.geometry
    lease.release()
    lease=next
  }
  function dispose() {
    lease.release()
    material.dispose()
  }
  animate()
  first=true
  return {root,hand,mesh,occluders,animate,setLowDetail,dispose,measurements:m}
}
