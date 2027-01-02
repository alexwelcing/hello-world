import {contactUniforms,deform} from './wild/reaction.js'
// Decode FTLC's pose channels into the same rig as the idle and walking
// layers. Physical root position, move timing and force stay in the motor.
// Angles below are radians, lengths are garden units.
import {
  Group, Matrix4, Mesh, Object3D, ShaderMaterial, Euler, Quaternion, Vector2, Vector3, Vector4
} from 'three'
import {gait} from './locomotion.js'
import {acquireRig} from './rig-pool.js'
import {measurements, J, SCALE} from './resident-geometry.js'
import {receivers} from './den/window-light.js'
import {lenses} from './character-light.js'
import {vertexShader,fragmentShader} from './resident-shader.js'

const {sin,cos,abs,min,max,atan2,hypot,exp,sqrt,PI}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const down=new Vector3(0,-1,0),vec=()=>new Vector3()
const palette=()=>Array.from({length:J.count},()=>new Vector4())

export function gripTarget(m,out=vec()){
  return out.set((m.pip?-.135:.135)*m.size,.181*m.size,.653*m.size)
}
function setDual(d,t,q){
  d.set(
    t.x*q.w+t.y*q.z-t.z*q.y,t.y*q.w+t.z*q.x-t.x*q.z,
    t.z*q.w+t.x*q.y-t.y*q.x,-t.x*q.x-t.y*q.y-t.z*q.z
  ).multiplyScalar(.5)
}

export function createResident(index,recipe,room=0,low=false){
  const m=measurements(index,recipe),{pip,size,face}=m
  const root=new Group(),hand=new Object3D()
  root.name=pip?'Pip':'Brin'
  hand.name=root.name+' grip'
  const qr=palette(),qd=palette()
  const gaze=new Vector2(),expression=new Vector4(),skull=vec(),chest=vec()
  const occluders=[vec(),vec(),skull,chest,vec(),vec()]
  // The portable morphology remains unchanged. A renderer-only trailing
  // mask holds the eight earned habits. Each pair seats a copper cuff,
  // then adds a brass wire. Keep that wear on the individual material,
  // since residents with different histories can share the same mesh.
  const cuffs=new Vector4()
  function setHabits(mask=0){
    let n=0
    for(let bits=mask&255;bits;bits&=bits-1)n++
    cuffs.set(min(n,2),clamp(n-2,0,2),clamp(n-4,0,2),max(0,n-6))
  }
  setHabits(recipe?.[30])
  const material=new ShaderMaterial({
    vertexShader,fragmentShader,
    uniforms:{...contactUniforms(),...receivers(),roomFromWorld:{value:new Matrix4()},...lenses[room],qr:{value:qr},qd:{value:qd},gaze:{value:gaze},
      expression:{value:expression},species:{value:index},cuffs:{value:cuffs},skull:{value:skull},chest:{value:chest}}
  })
  let lease=acquireRig(m,low)
  const mesh=new Mesh(lease.geometry,material)
  mesh.frustumCulled=false
  mesh.scale.setScalar(SCALE)
  root.add(mesh,hand)
  const axis=vec(),bend=vec(),elbow=vec(),foot=vec(),jointBase=vec()
  const aim=vec(),pos=vec(),body=vec(),head=vec(),neck=vec(),tmp=vec(),target=vec()
  const q=new Quaternion(),headQ=new Quaternion(),neckQ=new Quaternion(),euler=new Euler(0,0,0,'YXZ')
  const lead=pip?0:1
  const support=gait(m),torso=new Quaternion(),translation=vec(),pivot=vec().set(0,.59*size,0)
  const onSpine=v=>v.applyQuaternion(torso).add(translation)
  const base=368+index*56,channels=new Float32Array(24)
  const turn=new Quaternion(),inverseTurn=new Quaternion(),turnedQ=new Quaternion(),turnedP=vec()
  const linkQ=new Quaternion(),linkT=vec(),socket=vec()
  function joint(j,p,r=q){
    // Do the turn last so that IK, sockets and bend planes are all solved in
    // the same frame. This also rotates the vertices' dual translations.
    if(turn.y){
      p=turnedP.copy(p).applyQuaternion(turn)
      r=turnedQ.multiplyQuaternions(turn,r)
    }
    qr[j].set(r.x,r.y,r.z,r.w)
    setDual(qd[j],p,r)
  }
  function rotate(x=0,y=0,z=0){
    return q.setFromEuler(euler.set(x,y,z))
  }
  // Conjugate a local rotation around a bind-space socket. The socket is
  // invariant under the child's motion, even when used again down a chain.
  function hinge(j,parent,offset,x,y,z,rx,ry=0,rz=0){
    socket.set(x,y,z)
    linkT.copy(offset).add(tmp.copy(socket).applyQuaternion(parent))
    linkQ.multiplyQuaternions(parent,rotate(rx,ry,rz))
    linkT.sub(socket.applyQuaternion(linkQ))
    joint(j,linkT,linkQ)
  }
  // Both chains solve from the planted pad. The carpus and hock give the
  // two pairs of legs opposite flexion. Clamp unreachable pads to the
  // nearest real position, never detach them from the lower limb.
  function leg(i,s,rear,roll,curl){
    const upper=rear?.317*size:m.upper,lower=rear?.351*size:m.lower
    axis.subVectors(foot,jointBase)
    const d=clamp(axis.length(),abs(upper-lower)+.001,upper+lower-.0001)
    axis.normalize()
    bend.set(s*.11,-.14,rear?1:-1)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    const along=(upper*upper-lower*lower+d*d)/(2*d)
    elbow.copy(jointBase).addScaledVector(axis,along)
      .addScaledVector(bend,sqrt(max(0,upper*upper-along*along)))
    const j=(rear?J.leg:J.arm)[i]
    joint(j,jointBase,q.setFromUnitVectors(down,tmp.subVectors(elbow,jointBase).normalize()))
    foot.copy(jointBase).addScaledVector(axis,d)
    joint(j+1,elbow,q.setFromUnitVectors(down,tmp.subVectors(foot,elbow).normalize()))
    pos.copy(down).multiplyScalar(lower).applyQuaternion(q).add(elbow)
    joint(j+2,pos,rotate(roll,s*.09))
    hinge(J.claws[i+(rear?2:0)],linkQ.copy(q),pos,0,0,.042*size,curl)
    occluders[rear?4+i:i].copy(pos)
    if(!rear&&i===lead)hand.position.copy(pos).multiplyScalar(SCALE)
  }
  let yaw=0,pitch=0,forage=0,first=true,trail=0,velocity=0,stride=pip?0:1.86
  function spring(goal,dt){
    const k=pip?11:8,d=trail-goal,v=velocity+k*d,h=exp(-k*dt)
    trail=goal+(d+v*dt)*h
    velocity=(velocity-k*v*dt)*h
  }
  let compression=0,brace=0
  function animate({
    t=0,dt=1/60,walk=0,look,grip=0,joy=0,shy=0,blink=0,
    rest=0,curious=0,pet=0,reduced=false,grasp=null,ground=null,carrying=false,flight=0,pose=null,pair=null,response=null
  }={}){
    const hit=response?.kind?response:null
    deform(material.uniforms,hit)
    const f=reduced?.10:1,phase=pip?0:2.19
    // PoseChannel order in engine/pose.h. On a legacy frame or scene change
    // all channels clear immediately. Never advance a move on the render clock.
    if(pose&&pose.length>=base+channels.length){
      for(let j=0;j<channels.length;j++)channels[j]=pose[base+j]*.001*(reduced&&j!==4&&j!==0?.38:1)
    }else if(pair)channels.set(pair.channels)
    else channels.fill(0)
    const [weight,heave,surge,tip,spin,bank,flex,nose,scan,gape,ears,crest,
      rootX,rootY,midX,midY,tipY,frontUp,frontOut,hindUp,hindOut,spread,offset,curl]=channels
    const idle=1-weight
    turn.copy(rotate(0,spin))
    inverseTurn.copy(turn).invert()
    if(!carrying)grip*=idle
    const stance=ground?support.solve(root.position,root.rotation.y+spin,ground,dt,walk,reduced):null
    if(!stance)support.reset()
    const effort=stance?.effort||0
    const sniff=curious*(.5+.5*sin(t*8.3+phase))*f
    const breath=(sin(t*(pip?2.48:2.2)+phase)+.19*sin(t*4.61+phase))*f*(1+.68*effort)
    const twitch=f*max(0,sin(t*1.57+phase))**8
    const pace=clamp(walk,0,1)*f*idle
    if(stance)stride=stance.phase*2*PI
    else stride+=dt*(pip?11.1:12.4)*pace
    const hop=pair?0:joy*.034*abs(sin(8.8*t))*f
    const rise=hop+.009*breath+(.022*abs(sin(stride))-.051)*pace
    const ease=first?1:1-exp(-dt*(pip?8.4:6.3))
    if(look)root.worldToLocal(aim.copy(look)).multiplyScalar(1/SCALE)
    else aim.set(0,1.,2.)
    // A target at our own feet means feeding, not a request to swivel
    // the head backwards. Fold the neck and lower the shoulders together.
    const distance=hypot(aim.x,aim.z)
    const low=clamp((.37-aim.y)*5,0,1)*clamp(1.82-distance,0,1)
    forage+=(low*(1-grip)*(1-rest)*(1-pace)-forage)*ease
    // Keep the muzzle clear of an object between the forepaws. Pick up
    // low, then rock back on the hind legs and look over the load.
    brace+=(Number(carrying)-brace)*(first||reduced?1:1-exp(-dt*14))
    const tuck=min(.315,.265*rest+.043*shy+.085*grip+.034*pet+.156*forage)-.108*brace
    body.set(.016*sin(stride)*pace+.006*breath,rise-tuck*idle+heave,
      (.045*grip+.017*curious-.052*rest)*idle+surge).multiplyScalar(size)
    if(stance){
      body.x+=stance.load
      body.y+=stance.heave+.036*pace*size
    }
    if(hit){
      body.x+=hit.sway*size
      body.y+=hit.heave*size
      body.z+=hit.surge*size
    }
    const handWeight=!carrying&&response?.hand||0
    const pitchAir=clamp(-flight*.056,-.2,.21)*f
    torso.copy(rotate((stance?.slope||0)+pitchAir*idle-.18*brace+tip+(hit?hit.pitch:0),
      (handWeight?response.chest:0)+(hit?hit.yawKick:0),(stance?.bank||0)+bank+(hit?hit.bank:0)))
    translation.copy(body).add(pivot).sub(tmp.copy(pivot).applyQuaternion(torso))
    // Make room for the lowest support before the analytic two-bone
    // solve. Never stretch a limb to compensate for a porch step. Take
    // weight immediately, release it more slowly as the hind legs land.
    if(stance){
      let drop=0
      for(const [i,f] of stance.pads.entries()){
        if(!f.planted||carrying&&i<2||i<2&&handWeight===1&&(response.both||i===lead))continue
        const rear=i>=2
        onSpine(jointBase.set((i&1?1:-1)*m.shoulder,m.trunk,(rear?-.337:.267)*size))
        const reach=(rear?.668*size:m.reach)-.0002
        const dx=f.x-jointBase.x,dz=f.z-jointBase.z
        drop=max(drop,jointBase.y-f.y-sqrt(max(0,reach*reach-dx*dx-dz*dz)))
      }
      compression=min(.27*size,max(drop,compression*exp(-dt*14)))
      translation.y-=compression
    }else compression=0
    joint(J.body,translation,torso)
    hinge(J.crest,torso,translation,0,.779*size,-.083*size,crest)
    onSpine(chest.set(0,.582,.112).multiplyScalar(size))
    onSpine(neck.set(0,.615,.295).multiplyScalar(size))
    const bearing=atan2(aim.x,max(.29,aim.z-neck.z))*(1-.72*rest)
    const elevation=atan2(aim.y-neck.y-.335*size,max(1.-forage*.8,distance-.29))
    const dart=first?1:1-exp(-dt*24)
    const lastYaw=yaw
    yaw+=(clamp(bearing+(pip?.18:-.14)*twitch,-.94,.94)-yaw)*ease
    pitch+=(clamp(elevation,-.82,.31)-pitch)*ease
    spring(f*((yaw-lastYaw)*2.1-.28*grip-.12*rest+.29*joy+.047*breath),min(.1,dt))
    first=false
    gaze.x+=(clamp((bearing-yaw*.71)*.34,-.39,.39)-gaze.x)*dart
    gaze.y+=(clamp(elevation*.24,-.18,.17)-gaze.y)*dart
    const nod=.078*sniff+.074*shy+.19*rest+.19*grip-.17*pet+.018*breath-.043*joy+.27*forage-.435*brace
    const neckBend=.48+(-.44*pitch+nod+.27*rest+.198*forage)*idle+.113*pace+flex+(hit?hit.neck:0)
    neckQ.copy(rotate(neckBend-(stance?.slope||0)*.36,yaw*.74*idle+scan*.54+(hit?.37*hit.scan:0),-.063*sin(stride)*pace+bank*.68))
    headQ.copy(rotate(.052+(-.62*pitch+nod)*idle+nose+(hit?hit.nose:0),(yaw+.019*breath)*idle+scan+(hit?hit.scan:0),
      ((pip?-.106:.14)*curious+.032*breath+pet*.184)*idle+bank*.37+(hit?hit.tilt:0)))
    head.set(0,.351*size,.03*size).applyQuaternion(neckQ).add(neck)
    if(pair){
      // Two rigid links from withers to nose. Guide the end effector to
      // the shared contact point and keep each muzzle on its own side of
      // the dividing plane during approach, even if only one has grown.
      const muzzle=pair.muzzle.set(0,-.042*face,.341*face).applyQuaternion(headQ).add(head)
      target.lerpVectors(muzzle,pair.target,pair.contact)
      const overlap=target.dot(pair.normal)-pair.limit
      if(overlap>0)target.addScaledVector(pair.normal,-overlap)
      if(pair.contact||overlap>0){
        const a=head.distanceTo(neck),b=head.distanceTo(muzzle)
        axis.subVectors(target,neck)
        const d=clamp(axis.length(),abs(a-b)+.001,a+b-.0001)
        axis.normalize()
        const along=(a*a-b*b+d*d)/(2*d)
        bend.subVectors(head,neck)
        bend.addScaledVector(axis,-bend.dot(axis)).normalize()
        elbow.copy(axis).multiplyScalar(along).addScaledVector(bend,sqrt(max(0,a*a-along*along)))
        // Preserve yaw and roll through the solve. Each rotation is the
        // shortest correction from that link's animated direction.
        neckQ.premultiply(q.setFromUnitVectors(tmp.subVectors(head,neck).normalize(),bend.copy(elbow).normalize()))
        headQ.premultiply(q.setFromUnitVectors(tmp.subVectors(muzzle,head).normalize(),axis.multiplyScalar(d).sub(elbow).normalize()))
        head.copy(elbow).add(neck)
        muzzle.set(0,-.042*face,.341*face).applyQuaternion(headQ).add(head)
      }
      muzzle.multiplyScalar(SCALE).applyQuaternion(root.quaternion).add(root.position)
    }
    joint(J.neck,neck,neckQ)
    joint(J.head,head,headQ)
    hinge(J.jaw,headQ,head,0,-.055*face,.034*face,gape+(hit?hit.jaw:0))
    skull.copy(head)
    // The different blink cadence, ear asymmetry and head cant survive
    // mesh tier changes. Lower eyelids rise on the side of a nuzzle.
    const cycle=(t+phase)%(pip?5.07:6.21)
    const close=max(0,1-abs(cycle-2.18)*(pip?9:6),pip?1-10*abs(cycle-2.49):0)
    expression.set(clamp(max(rest,blink,close*1.73,pet*1.18,hit?hit.blink:0),0,1),joy,shy,curious)
    for(let i=0;i<2;i++){
      const s=i?1:-1
      const listen=f*.38*max(0,cos(t*(pip?3.59:2.81)+phase+s*.63))**15
      pos.set(s*.148*face,.032*face,-.081*face).applyQuaternion(headQ).add(head)
      joint(J.ear[i],pos,rotate(-.13-.44*shy+ears+(hit?hit.ears*(1+.42*s*hit.side):0),s*(.062+.28*rest+.36*shy+listen),
        s*(.075*curious-.41*shy-.47*rest+.206*listen+ears*.29)).premultiply(headQ))
      for(const rear of [false,true]){
        // A trotting foot swings for 44% of a step. On the ground it
        // travels backwards at constant speed until the next toe-off.
        const cycle=((stride+(rear?PI+.26:0)+i*PI)/(2*PI))%1
        const swing=min(1,cycle/.44)
        const lift=pace*sin(PI*swing)
        const step=(swing<1?2*swing*swing*(3-2*swing)-1:1-2*(cycle-.44)/.56)*pace
        const hip=rear?-.337:.267
        onSpine(jointBase.set(s*m.shoulder,m.trunk,hip*size))
        foot.set(s*m.shoulder+(rear?s*.013:s*.006)*size,m.pad,0)
        foot.y+=(hop+.113*lift)*size
        foot.z=((rear?-.392:.317)+.214*step+.139*rest+(i===lead?.021:-.032)*(1-pace))*size
        if(stance){
          const pad=stance.pads[i+(rear?2:0)]
          foot.set(pad.x,pad.y+hop*size,pad.z+.139*rest*size)
        }
        if(weight){
          foot.x+=size*s*spread
          foot.y+=size*(rear?hindUp:frontUp)
          foot.z+=size*(rear?hindOut-s*offset:frontOut+s*offset)
        }else if(flight&&!reduced){
          const gather=clamp(1-Math.abs(flight)*.19,.12,1)
          foot.y+=.17*gather*size
          foot.z+=(rear?-.08:.11)*size
        }
        if(hit){
          const catchStep=hit.step*clamp(.29-.55*s*hit.side+(rear?.31:-.31)*hit.front,0,1)
          foot.x+=size*(s*hit.stance+catchStep*hit.nx)
          foot.y+=size*.48*catchStep
          foot.z+=size*catchStep*hit.nz
        }
        if(!rear&&handWeight&&(response.both||i===lead)){
          // The assigned palm is the IK end effector. Lock only its
          // active arc, and let the opposite paw carry the body weight.
          target.set(response.pawX*(response.both?s:1),response.pawY,response.pawZ)
          foot.lerp(target.multiplyScalar(size),handWeight)
        }else if(!rear&&(i===lead||carrying)){
          if(grasp)root.worldToLocal(target.copy(grasp)).applyQuaternion(inverseTurn).multiplyScalar(1/SCALE)
          else gripTarget(m,target)
          if(carrying){
            target.x+=s*.102*size
            target.y-=.044*size
          }
          foot.lerp(target,grip)
        }
        // Pads roll in flight. Limit claw flexion against an actual floor.
        const air=stance?clamp((foot.y-m.pad)/(.15*size),0,1):1
        leg(i,s,rear,.31*lift-.052*grip+air*curl*.41,air*(curl+(hit?hit.curl:0)))
      }
    }
    const wag=.133*f*sin(t*(pip?3:2.2)+phase)+.18*joy*sin(7*t)+.072*pace*cos(stride)
    const a=(pip?1:-1)*(.43+wag+1.02*rest)+trail
    pos.set(0,.662*size,-.437*size)
    const tail=rotate((.19*joy-.024+.046*pace+.086*breath+1.50*tuck)*idle+rootX+(hit?hit.bend:0),a*idle+rootY+(hit?hit.tail:0),bank*.19)
    onSpine(tmp.copy(pos)).sub(target.copy(pos).applyQuaternion(tail))
    joint(J.tail,tmp,tail)
    hinge(J.tailMid,linkQ.copy(tail),tmp,0,.48*size,(-.437-.34*m.tail)*size,midX,midY)
    hinge(J.tailTip,linkQ,linkT,0,.224*size,(-.437-.66*m.tail)*size,0,tipY+(hit?hit.tip:0))
    if(turn.y){
      for(const point of occluders)point.applyQuaternion(turn)
      hand.position.applyQuaternion(turn)
    }
  }
  function setLowDetail(low){
    if(low===lease.low)return
    const next=acquireRig(m,low)
    mesh.geometry=next.geometry
    lease.release()
    lease=next
  }
  function dispose(){lease.release();material.dispose()}
  animate()
  first=true
  return {root,hand,mesh,support,occluders,animate,setHabits,setLowDetail,dispose,measurements:m}
}
