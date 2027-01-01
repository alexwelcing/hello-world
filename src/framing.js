import {gate} from './camera/director.js'
import * as T from 'three'
import {clamp,ramp} from './plains/landform.js'
import {clearance} from './plains/settlement.js'

// Camera coordinates are doubles in survey space. Passing into another
// cell changes the rendering origin, never a resident's simulated location.
export function framing(camera,button){
  const wide=new T.PerspectiveCamera(50,1,.065,240)
  const point=new T.Vector3(),keys=new Set()
  let watching=false,favourite=0,elapsed=0,roam=false,drag=null,rise=null,swallow=false,settle=0
  let aspect=1,width=1,height=1,span=5,baseSpan=5,zoom=1,u=0,v=0
  let x=0,z=6.5,yaw=0,walk=0,turn=0,altitude=0,cut=true
  function watch(value){
    watching=value;elapsed=0
    keys.clear();drag=rise=null;walk=turn=settle=0;roam=false
    yaw=altitude=x=0;z=6.5;cut=true
  }
  function resize(w,h){
    width=w;height=h;aspect=w/h
    baseSpan=Math.max(5.27,5.91*aspect)
    cut=true
  }
  function survey(X,Z,heading=0,elevation=0){
    x=X;z=Z;yaw=heading;altitude=clamp(elevation,0,80)
    roam=true;cut=true;settle=.32
  }
  function axes(){
    const speed=walk+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))
    const bearing=turn+Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
    const sidestep=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
    const lift=(rise?.speed||0)+Number(keys.has('KeyE'))-Number(keys.has('KeyQ'))
    return {speed,bearing,sidestep,lift}
  }
  function move(dt){
    if(!watching)return
    const {speed,bearing,sidestep,lift}=axes()
    settle=Math.max(0,settle-dt)
    if(speed||bearing||sidestep||lift){
      roam=true;settle=.32
      yaw+=bearing*dt*1.45
      const stride=(keys.has('ShiftLeft')?28:7.3)*dt
      x+=(Math.sin(yaw)*speed+Math.cos(yaw)*sidestep)*stride
      z+=(-Math.cos(yaw)*speed+Math.sin(yaw)*sidestep)*stride
      altitude=clamp(altitude+stride*lift,0,80)
    }
    if(!roam)elapsed+=dt
  }
  // The two-shot and the crossing share a vanishing point and eye.
  // Only a change of plate size requires redrawing the landscape. The
  // push in for quiet exchanges is a crop, including during the leap.
  function twoShot(ox,oz,s,reduced){
    const phase=s[450],kind=s[453],p=s[451]/Math.max(1,s[452])
    const crossing=phase===1||phase===7
    const approach=crossing?ramp(.18,.97,phase===1?p:1-p):1
    const close=kind===1||kind===3||kind===4||kind===8
    const action=reduced||s[455]===2||s[455]===3?0:phase===3?ramp(0,1,p):phase===4?1:phase===6?1-ramp(0,1,p):0
    const linger=close?action:0
    const lift=kind===5||kind===7?(reduced?.42:action*.42):0
    const plate=crossing?Math.max(7.84,6.62*aspect):Math.max(4.83,5.96*aspect)
    const shift=crossing?1.14/plate:0
    const far=Math.max(5.41,5.97*aspect)
    const near=Math.max(4.06-linger*(kind===3?1.19:.79),(4.75-linger*1.26)*aspect)
    span=far*(1-approach)+near*approach
    wide.position.set(-2.12-ox,2.36,6.5-oz)
    wide.rotation.set(-.282,0,0,'YXZ')
    wide.aspect=aspect
    wide.fov=2*Math.atan(plate/(13.25*aspect))*180/Math.PI
    wide.updateProjectionMatrix()
    if(crossing)wide.setViewOffset(width,height,shift*width,0,width,height)
    wide.updateMatrixWorld()
    point.set(-2.12*approach-ox,.88-.06*linger+lift,.1-oz).project(wide)
    zoom=span/plate
    const margin=(1-zoom)*.5
    u=clamp(point.x*.5,-margin,margin)
    v=clamp(.08*zoom-point.y*.5,-margin,margin)
    camera.copy(wide)
    camera.setViewOffset(width,height,(shift+margin+u)*width,(margin+v)*height,width*zoom,height*zoom)
    camera.updateMatrixWorld()
    elapsed=0;cut=true
    return span
  }
  let tracking=false
  function orient(world,ox,oz,s,actors,dt,reduced,shot){
    tracking=!!shot?.moving
    if(wide.view?.enabled)wide.clearViewOffset()
    if(!shot&&!roam&&s[449]===1)return twoShot(ox,oz,s,reduced)
    if(shot){
      const {eye,aim}=shot
      const lens=gate(eye,aim,shot.span,shot.height,aspect)
      wide.position.set(eye[0]-ox,eye[1],eye[2]-oz)
      wide.lookAt(aim[0]-ox,aim[1],aim[2]-oz)
      wide.aspect=aspect;wide.fov=lens.fov
      wide.updateProjectionMatrix()
      wide.updateMatrixWorld()
      camera.copy(wide)
      camera.updateMatrixWorld()
      zoom=1;u=v=0;cut=true
      span=lens.span
      return span
    }
    const eye=roam?Math.max(.06,world.surface(x,z))+1.89+altitude+clearance(world,x,z):2.36
    const pitch=roam?.132+Math.min(.52,altitude*.018):Math.atan((eye-.99-.89*ramp(.66,1.24,aspect))/6.5)
    wide.position.set(x-ox,eye,z-oz)
    wide.rotation.set(-pitch,-yaw,0,'YXZ')
    wide.aspect=aspect
    wide.fov=roam?Math.min(84,Math.max(53,48/aspect)):2*Math.atan(baseSpan/(13.25*aspect))*180/Math.PI
    wide.updateProjectionMatrix()
    wide.updateMatrixWorld()
    const shared=s[4]!==0&&s[4]!==8||s[78]===23||s[78]>=46
    const single=watching&&!shared&&!reduced&&!roam
    let focus=0,dx=0,dy=0
    if(single){
      const hold=elapsed%12
      focus=ramp(0,1.86,Math.min(hold,12-hold))
      const i=s[78]?s[69]:(favourite+Math.floor(elapsed/12))%2
      point.copy(actors[i].root.position)
      point.y+=.72
      point.project(wide)
      dx=point.x*.5;dy=-point.y*.5
    }else elapsed=0
    const t=cut||roam||reduced?1:1-Math.exp(-dt*(shared?9:6))
    zoom+=(1+focus*(Math.max(2.46,2.95*aspect)/baseSpan-1)-zoom)*t
    const margin=(1-zoom)*.5
    u=clamp(u+(dx*focus-u)*t,-margin,margin)
    v=clamp(v+(dy*focus-v)*t,-margin,margin)
    camera.copy(wide)
    camera.setViewOffset(width,height,(margin+u)*width,(margin+v)*height,width*zoom,height*zoom)
    camera.updateMatrixWorld()
    span=baseSpan*zoom;cut=false
    return span
  }
  // Watch doubles as a camera rig. Steering never emits motor commands and
  // never changes the saved garden. Releasing the drag immediately stops it.
  button.addEventListener('pointerdown',e=>{
    if(!watching)return
    if(!e.isPrimary){
      if(drag&&!rise){
        rise={id:e.pointerId,y:e.clientY,speed:0}
        swallow=true
        button.setPointerCapture(e.pointerId)
      }
      return
    }
    swallow=false
    drag={x:e.clientX,y:e.clientY,id:e.pointerId}
    button.setPointerCapture(e.pointerId)
  })
  button.addEventListener('pointermove',e=>{
    if(e.pointerId===rise?.id){
      rise.speed=clamp((rise.y-e.clientY)/82,-2,2)
      return
    }
    if(e.pointerId!==drag?.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)<9&&!swallow)return
    swallow=true
    const axis=(d,size)=>Math.sign(d)*ramp(.07,1,Math.abs(d)/size)
    walk=axis(-dy,101);turn=axis(dx,132)
  })
  for(const ev of ['pointerup','pointercancel','lostpointercapture']){
    button.addEventListener(ev,e=>{
      if(e.pointerId===drag?.id){walk=turn=0;drag=rise=null}
      else if(e.pointerId===rise?.id)rise=null
    })
  }
  button.addEventListener('click',e=>{
    if(swallow&&e.detail){e.stopImmediatePropagation();e.preventDefault()}
    swallow=false
  },true)
  window.addEventListener('keydown',e=>{
    if(!watching||e.metaKey||e.ctrlKey||e.altKey)return
    if(/^(Key[WASDQE]|Arrow(Up|Down|Left|Right)|ShiftLeft)$/.test(e.code)){
      e.preventDefault()
      keys.add(e.code)
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{keys.clear();walk=turn=0;drag=rise=null})
  return {wide,watch,resize,move,orient,survey,axes,pick:i=>{favourite=i},
    get span(){return span},get x(){return x},get z(){return z},get yaw(){return yaw},
    get roaming(){return roam},get moving(){return tracking||settle>0},get altitude(){return altitude},crop:out=>out.set(.5+u,.5-v,zoom,ramp(.7,.43,zoom))}
}
