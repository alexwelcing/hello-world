import {riverbank} from './riverbank.js'
import {dayCoat} from './character-light.js'
import {ensemble} from './den/ensemble.js'
import {doorstep} from './plains/settlement.js'
import * as T from 'three'
import {framing as createFraming} from './framing.js'
import {createResident} from './residents.js'
import {pairMotion} from './pair-motion.js'
import {landscape} from './landscape.js'
import {createHabitat} from './habitats.js'
import {createRituals} from './rituals.js'
import {createCourses} from './courses.js'
import {twig,pod,shade,barrier,berries,improvements,playball} from './props.js'
const {min,max,exp,sin,abs}=Math
const clamp=x=>min(1,max(0,x))
const V=(...args)=>new T.Vector3(...args)
const up=V(0,1,0)
const damp=(now,target,rate,dt)=>now+(target-now)*(1-exp(-rate*dt))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

export function makeScene(canvas,recipe,notify){
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'low-power'})
  // Keep input and compositor work out of a long WebGL command queue. A
  // submitted frame has to clear the GPU before another one can be queued.
  const gl=renderer.getContext()
  let fence
  function available(){
    if(!fence)return true
    if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return false
    gl.deleteSync(fence)
    fence=null
    return true
  }
  const stage=new T.Scene(),scene=new T.Group(),camera=new T.PerspectiveCamera()
  stage.add(scene)
  const time={value:0}
  const framing=createFraming(camera,document.querySelector('#wake'))
  const plains=landscape(renderer,stage,framing,time)
  const {water,edge,ground,street}=plains
  const den=ensemble(stage,scene,plains)
  const decorate=improvements(scene,edge)
  const shore=riverbank(scene,ground,edge)
  const light=new T.DirectionalLight(0xffde9b,2.43)
  light.position.set(7.4,5.9,-2.9)
  scene.add(light,new T.HemisphereLight(0xd1c8b3,0xddaf8a,1.74))
  function homeResident(i,raw){
    const r=createResident(i,raw,0,low||far)
    plains.receiver(r.mesh.material)
    r.shadow=shade(plains.backplate)
    r.food=berries()
    scene.add(r.food)
    scene.add(r.root,r.shadow)
    r.look=V()
    r.motion={walk:0,rest:0,curious:0,grip:0,joy:0,shy:0,pet:0}
    return r
  }
  // Estimate the first projection before allocating geometry. Hysteresis
  // below keeps a camera tracking two restless residents from swapping
  // buffers each time the distance between them changes a little.
  let low=false,far=min(devicePixelRatio,2)*min(canvas.clientWidth/4.55,canvas.clientHeight/4.76)<105
  const residents=recipe.map((raw,i)=>homeResident(i,raw))
  let away,location=-1,appearance='',homeAppearance='0:0:0:0'
  // Growth is visualized from completed projects. Keep the born palette, eye
  // marks and ear sockets intact when a working mantle settles.
  function travel(s){
    const mode=s[64], total=i=>Math.min(12,s[80+i*8]+s[81+i*8])
    const key=total(0)+':'+s[85]+':'+total(1)+':'+s[93]
    if(location===mode && key===appearance)return
    const forms=recipe.map((raw,i)=>{
      const traits=raw.slice()
      traits[1]=Math.min(1000,traits[1]+55*total(i))
      if(s[85+i*8])traits[26]=[0,2,1,3][s[85+i*8]]
      return traits
    })
    // A destination owns only its live scene and GPU allocations.
    if(location!==mode){
      away?.dispose()
      away=mode>=4?createCourses(renderer,forms,low):mode?createHabitat(renderer,forms,mode,low):null
      first=true
    }else if(mode&&appearance!==key)away?.setForms?.(forms)
    if(low)away?.lower()
    if(!mode && homeAppearance!==key){
      homeAppearance=key
      residents.forEach((r,i)=>{
        r.root.removeFromParent();r.shadow.removeFromParent();scene.remove(r.food)
        r.dispose()
        for(const o of [r.food,r.shadow]){o.geometry.dispose();o.material.dispose()}
        residents[i]=homeResident(i,forms[i])
      })
    }
    location=mode;appearance=key
  }
  function setRecipe(next){
    if(next.every((form,i)=>form.every((v,j)=>j===30||v===recipe[i][j]))){
      // Decouple the optional habit mask from rig construction. Imports
      // of pre-bond residents clear the cuffs as well as the history.
      const masks=next.map(form=>form[30]??0)
      if(masks.every((mask,i)=>mask===(recipe[i][30]??0)))return
      recipe=next
      residents.forEach((r,i)=>r.setHabits(masks[i]))
      away?.setHabits(masks)
      return
    }
    recipe=next
    // Imports and condition changes may replace both rigs, even if their
    // maturity counters happen to match the previous garden.
    homeAppearance=''
    location=-1
  }
  const pair=pairMotion()
  let together=false
  const celebrate=createRituals(scene)
  const toy=playball()
  scene.add(toy)
  const reeds=[twig(false),twig(true)],seed=pod(),spare=seed.clone(),screen=barrier()
  scene.add(seed,spare,screen,...reeds)
  const points={pip:{},brin:{},bend:{},reed:{}},doorPoint={}
  const p=V(),grip=V(),end=V(),dir=V()
  let width,height,span,lost=false,first=true,visit=0,active=0,flow=0
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight
    const ratio=min(devicePixelRatio,low?1:2,Math.sqrt((low?580000:2300000)/(width*height)))
    const h=Math.max(2,Math.round(height*ratio)),w=Math.max(2,Math.round(width*ratio))
    renderer.setSize(w,h,false)
    plains.resize(w,h,low)
  }
  function lower(){
    if(low)return
    low=true
    away?.lower()
    residents.forEach(r=>r.setLowDetail(true))
    resize()
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;fence=null;notify(true)})
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;low=true;away?.lower()
    residents.forEach(r=>r.setLowDetail(true));resize();notify(false)
  })
  window.addEventListener('resize',resize)
  resize()
  function place(point,x,y,z,r=0){
    p.set(x,y,z).project(camera)
    point.x=(1+p.x)*width*.5
    point.y=(1-p.y)*height*.5
    point.r=max(24,width/span*r)
    return abs(p.x)<=1&&abs(p.y)<=1&&p.z>=-1&&p.z<=1
  }
  function floatSeed(obj,z,slow){
    obj.visible=z<4.9
    if(!obj.visible)return
    const c=edge(z)[0]
    const x=c+.045*sin(active*3)*smooth(abs(z)-.55)
    const y=.022+.019*sin(active*3.6)
    obj.position.set(x,y,z)
    obj.rotation.set(.13*sin(active*3.7),.37*sin(active*2.51)+.42*z,.18*sin(active*2.24)+(slow?.25:0))
    obj.scale.setScalar(smooth((z+2.26)*3.2)*smooth((4.92-z)*1.4))
  }
  function submit(){
    renderer.render(stage,camera)
    fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    gl.flush()
  }
  function render(s,dt,reduced){
    if(lost)return
    if(!s[115]&&!s[120]&&den.active){den.release(residents);first=true}
    travel(s)
    if(away||s[115]||s[120])shore.root.visible=false
    if(away){
      away.render(s,dt,reduced)
      fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      return
    }
    if(visit!==s[2]){visit=s[2];first=true}
    active+=dt*(reduced?.16:1)
    if((s[120]||street.active)&&plains.world.seed!==42)plains.tune({seed:42})
    const sill=doorstep(plains.world)
    if(s[115]||s[120]){
      time.value=active
      const story=den.stageActors(s,residents,active,dt,reduced)
      span=plains.draw(s,residents,dt,reduced,story)
      den.project(place,points,residents,active,dt,reduced)
      den.play.project(camera,width,height)
      den.yard.project(camera,width,height)
      place(doorPoint,sill.x,sill.y+1.03,sill.z,.79)
      submit()
      return
    }
    flow+=dt*(reduced?.18:1)*s[9]/1000
    time.value=active;water.flow.value=flow
    if(street.active){
      // FTLC keeps both residents running off camera. Skip their rig
      // work and CPU silhouette masks, and seek on the return to shore.
      scene.visible=shore.root.visible=false
      span=plains.draw(s,residents,dt,reduced)
      street.project(place,plains.ox,plains.oz)
      submit()
      first=true
      return
    }
    decorate(s,active)
    if(together!==(s[449]===1)){
      together=!together
      first=true
      for(const r of residents)r.support.reset()
    }
    if(together)pair.position(s,residents,ground,dt,first)
    else for(let i=0;i<2;i++){
      const off=32+16*i,x=s[off]/1000,z=s[off+1]/1000
      const r=residents[i],beat=s[79]*.28+i*Math.PI
      const dance=s[78]===46&&!reduced
      const y=ground(x,z)+(dance?.29*max(0,sin(beat)):0)
      r.root.rotation.z=dance?.16*sin(beat):0
      r.root.position.lerp(p.set(x,y,z),first?1:1-exp(-dt*20))
    }
    span=plains.draw(s,residents,dt,reduced)
    for(const r of residents){
      const u=r.mesh.material.uniforms
      dayCoat(u,plains.light)
      u.exteriorKey.value=plains.light.direct
    }
    plains.position(scene)
    street.project(place,plains.ox,plains.oz)
    shore.draw(s,place,active,!framing.roaming&&!s[449])
    place(doorPoint,sill.x,sill.y+4.66,sill.z,.7)
    const density=canvas.width/span
    const simplify=density<(far?114:94)
    if(far!==simplify){
      far=simplify
      residents.forEach(r=>r.setLowDetail(low||far))
    }
    celebrate(s,density,reduced)
    toy.visible=!together&&s[144]===3
    if(toy.visible){
      const t=.5+s[145]*.0005
      const x=(s[32]*(1-t)+s[48]*t)*.001,z=(s[33]*(1-t)+s[49]*t+s[147])*.001
      toy.position.set(x,Math.max(.025,ground(x,z))+s[146]*.001,z)
      toy.rotation.set(s[151]*.001,s[152]*.001,s[153]*.001,'XZY')
      place(den.play.hits[0],x,toy.position.y,z,.18)
      Object.assign(den.play.hits[0],{shown:true,dx:1,dz:0})
    }
    const phase=s[4],age=s[5]/20,actor=visit-1,side=actor?1:-1
    const z=s[8]/1000
    const sub=first?1:1-exp(-dt*27)
    const actualZ=Math.abs(z-seed.position.z)>.2?z:T.MathUtils.lerp(seed.position.z,z,sub)
    if(together){
      seed.visible=spare.visible=screen.visible=false
      points.bend.y=-300
      pair.pose(s,residents,ground,active,dt,reduced)
    }else{
      floatSeed(seed,actualZ,s[9]<510)
      floatSeed(spare,s[24]/1000,false)
      plains.ripple(seed.position.x,actualZ)
      screen.visible=!!s[15]
      place(points.bend,0,.12,.55,.39)
    }
    if(!together)for(let i=0;i<2;i++){
      const r=residents[i],off=i?48:32,a=s[off+2]
      const x=s[off]/1000,z=s[off+1]/1000,at=s[off+3]/20
      const busy=i===actor&&phase>=4&&phase<=6
      const eating=a===2&&!s[off+11]
      r.food.visible=a===2
      if(a===2){
        const fx=s[off+4]/1000,fz=s[off+5]/1000+.15
        r.food.position.set(fx,ground(fx,fz)+.028,fz)
        r.food.scale.setScalar(smooth(at*3)*(.6+.56*clamp(s[off+6]/500)))
      }
      const face=a===4||a===10||a===6||busy
      const gazeX=s[off+4]/1000,gazeZ=s[off+5]/1000
      const ritual=s[78]>=46
      const beat=s[79]*.28+i*Math.PI
      // Keep some of the face visible during a side glance. The wrist and
      // the free end of the reed are driven from the same joint chain.
      const yaw=busy?-side*1.06:face?Math.sign(gazeX-x)*.86:
        (i?-.55:.56)+.15*sin(active*.8+i)
      r.root.rotation.y=damp(r.root.rotation.y,yaw,8,first?1:dt)
      const m=r.motion
      const target={
        walk:s[off+11],rest:+(a===3),
        curious:a===2?.6+.4*sin(7*active):+(a===4||a===6||a===10),
        grip:+busy,joy:a===9?.76+.24*sin(active*3):a===4&&phase===7?.62:a===5?.04:0,
        pet:0,shy:a===3?.42:phase===10&&i===actor?.82:0
      }
      if(ritual){
        target.joy=s[78]===46?.92:.38+.17*sin(beat)
        target.curious=.8
        target.grip=s[78]===47?.5+.5*sin(beat):0
      }
      if(eating){
        const nibble=.5+.5*sin(active*7)
        target.shy=.24+.64*nibble
        target.joy=.37*(1-nibble)
      }
      if(a===5)target.pet=clamp((s[off+8]/1000+.37)*(1-clamp(at/1.8)))
      if(a===5 && phase!==7)target.joy=target.pet*.68
      for(const key in target)m[key]=damp(m[key],target[key],key==='pet'?14:7,first?1:dt)
      r.look.set(gazeX,a===4&&phase===7?1.07:face?.53:a===2?.15:1.95,gazeZ)
      if(toy.visible)r.look.copy(toy.position)
      if(ritual)r.look.set(.7*sin(beat*.42),s[78]===48?3:.9+.42*sin(beat),1.6)
      r.animate({t:active,dt,look:r.look,...m,reduced,ground:busy||ritual?null:ground})
    }
    for(let i=0;i<2;i++){
      const r=residents[i],rp=r.root.position,off=i?48:32
      const floor=together?ground(rp.x,rp.z):ground(s[off]/1000,s[off+1]/1000)
      r.shadow.position.set(rp.x-.02,floor+.018,rp.z)
      r.shadow.userData.fit(r,plains.light.direct)
      place(points[i?'brin':'pip'],rp.x,rp.y+.8,rp.z,.64)
    }
    const reed=reeds[actor]
    reeds[1-actor].visible=false
    reed.visible=!together&&phase!==0
    if(reed.visible){
      const held=phase>=4&&phase<=6
      const lifted=held?(phase===4?smooth(age/.72):1):0
      const set=!!(s[12]&visit)
      const released=set&&phase>=7
      const drop=phase===7?smooth(age/.48):+released
      const across=held?smooth((phase===4?age:1)/1.08):+released
      const rx=s[19]/1000,rz=s[20]/1000
      scene.worldToLocal(residents[actor].hand.getWorldPosition(grip))
      const base=reed.position.set(rx,.215,rz)
      if(held||phase===7)base.lerp(grip,phase===7?1-drop:lifted)
      if(released)base.lerp(p.set(side*.975,.20,.923),drop)
      end.set(rx+side*.66,.235,rz+.83)
      end.lerp(p.set(-side*.16,.079,.67),across)
      dir.subVectors(end,base)
      reed.scale.y=dir.length()
      reed.quaternion.setFromUnitVectors(up,dir.normalize())
      place(points.reed,(base.x+end.x)/2,(base.y+end.y)/2,(base.z+end.z)/2,.34)
    }else points.reed.y=-300
    submit()
    first=false
  }
  if(window.location.hostname==='127.0.0.1'||window.location.hostname==='localhost')window.gardenStreet=street
  return {render,points,street,shore,den,doorPoint,available,lower,setRecipe,renderer,framing,plains,get away(){return away},get low(){return low}}
}
