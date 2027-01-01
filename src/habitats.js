import {stands} from './habitat-stands.js'
import * as T from 'three'
import {createResident} from './residents.js'
import {shade} from './props.js'
import {createWorld} from './habitat-world.js'
import {createTreasure} from './habitat-treasure.js'
import {createActions} from './habitat-actions.js'
import {clamp,randomStream,TAU} from './habitat-shapes.js'
const {sin,cos,max,min,hypot,atan2,exp,abs,PI}=Math
const V=(...a)=>new T.Vector3(...a)
const ease=(rate,dt)=>1-exp(-rate*dt)

// Four connected neighbours keep routes from cutting through a diagonal
// channel. Collapse runs of collinear steps before driving the foot rig.
function navigation(field) {
  const n=55,step=.32,half=(n-1)/2,count=n*n
  const grid=Array.from({length:count},(_,i)=>{
    const x=(i%n-half)*step,z=(Math.floor(i/n)-half)*step
    return field.valid(x,z)?V(x,field.ground(x,z),z):null
  })
  const came=new Int32Array(count),queue=new Int32Array(count)
  function clear(a,b){
    const n=Math.ceil(a.distanceTo(b)/.12)
    for(let j=1;j<n;j++)if(!field.valid(a.x+(b.x-a.x)*j/n,a.z+(b.z-a.z)*j/n))return false
    return true
  }
  function nearest(x,z) {
    let best=-1,cost=Infinity
    for(let i=0;i<count;i++) {
      const v=grid[i]
      if(!v)continue
      const q=(v.x-x)**2+(v.z-z)**2
      if(q<cost){cost=q;best=i}
    }
    return best
  }
  return (p,x,z)=>{
    const start=nearest(p.x,p.z),end=nearest(x,z)
    if(start===end)return []
    let read=0,write=0
    came.fill(-1)
    came[start]=start
    queue[write++]=start
    let best=start,cost=Infinity
    while(read<write) {
      const i=queue[read++]
      const dx=grid[i].x-grid[end].x,dz=grid[i].z-grid[end].z
      const d=dx*dx+dz*dz
      if(d<cost){cost=d;best=i}
      if(i===end)break
      const sx=dx<0?1:-1,sz=dz<0?n:-n
      for(const j of (abs(dx)>abs(dz)?[i+sx,i+sz,i-sz,i-sx]:[i+sz,i+sx,i-sx,i-sz])){
        if(!grid[j]||came[j]!==-1)continue
        came[j]=i
        queue[write++]=j
      }
    }
    const route=[]
    let delta=0
    for(let i=best;i!==start;i=came[i]){
      if(i-came[i]!==delta)route.unshift(grid[i])
      delta=i-came[i]
    }
    // String pulling removes grid turns on open ground.
    let from=p
    for(let j=0;j<route.length;j++){
      let b=route.length-1
      while(b>j&&!clear(from,route[b]))b--
      route.splice(j,b-j)
      from=route[j]
    }
    return route
  }
}

export function createHabitat(renderer,recipe,mode,low=false) {
  const scene=new T.Scene(),canvas=renderer.domElement
  const camera=new T.PerspectiveCamera(52,1,.1,65)
  const uniforms={time:{value:0},px:{value:1}}
  const field=createWorld(scene,mode,uniforms)
  const shops=stands(scene,field,uniforms,mode)
  const route=navigation(field),animateProps=createActions(scene,uniforms,field.ground)
  const rnd=randomStream(31283*mode)
  const center=V(),panTo=V(),mean=V(),target=V(),tmp=V(),point=V()
  let rise=3.28,reach=9.45
  let width=0,height=0,pixels=0,span=0,follow=true,selected=-1,nativeSelected=0,zoom=1,t=0,traveling=false,lastTask=0
  const destination=new T.Mesh(new T.RingGeometry(.293,.341,28),
    new T.MeshBasicMaterial({color:0xfff7b4,side:T.DoubleSide,transparent:true,opacity:.88,depthWrite:false}))
  destination.rotation.x=-Math.PI/2
  destination.visible=false
  scene.add(destination)
  const actors=[0,1].map(i=>{
    const body=createResident(i,recipe[i],mode,low),shadow=shade(),x=i?1.025:-1.025,z=i?-.04:.235
    body.root.position.set(x,field.ground(x,z),z)
    scene.add(body.root,shadow)
    return {body,shadow,look:V(),wait:3.7+i*.87,path:[],speed:0,
      motion:{walk:0,pet:0,rest:0,grip:0,curious:0,shy:0,joy:0},mood:0}
  })
  const treasures=createTreasure(scene,uniforms,mode,route,actors[0].body.root.position)
  function setHabits(masks){
    actors.forEach(({body},i)=>body.setHabits(masks[i]))
  }
  function setForms(next){
    for(let i=0;i<2;i++){
      const r=actors[i],body=createResident(i,next[i],mode,low)
      body.root.position.copy(r.body.root.position)
      body.root.rotation.copy(r.body.root.rotation)
      scene.remove(r.body.root)
      r.body.dispose()
      r.body=body
      scene.add(body.root)
    }
  }
  function layout(){
    width=canvas.clientWidth;height=canvas.clientHeight
    const aspect=width/height
    const visible=max(6.25/aspect,10.41)
    span=visible*aspect
    uniforms.aspect.value=aspect
    // On wide screens bring the horizon down without shifting the point
    // of interest or changing the physical scale of the touch ray.
    rise=1.85+1.43*clamp((visible-10.41)/3.11)
    reach=Math.sqrt(100-rise*rise)
    uniforms.horizon.value=.5+(rise/reach)*10/visible
    camera.aspect=aspect
    camera.fov=2*Math.atan(visible/20)*180/Math.PI
    camera.updateProjectionMatrix()
    pixels=canvas.height
    uniforms.px.value=pixels/visible
  }
  function pan(dx,dy){
    if(follow)panTo.copy(center)
    follow=false
    panTo.x=clamp(panTo.x-dx*span/width,-8.32,8.32)
    panTo.z=clamp(panTo.z-dy*span/width*1.8,-7.12,7.48)
  }
  function focus(i){
    selected=i
    follow=true
  }
  function seek(){
    const spot=treasures.seek()
    if(!spot)return false
    follow=false
    panTo.set(spot.x,0,spot.z)
    return true
  }
  function tap(x,y){
    const pick=treasures.hit(x,y,camera,width,height,width/span)
    if(pick){
      travelTo(pick.p)
      return pick.id+37
    }
    for(let i=0;i<2;i++){
      const p=actors[i].body.root.position
      tmp.copy(p);tmp.y+=.78;tmp.project(camera)
      if(hypot(x-width*(1+tmp.x)/2,y-height*(1-tmp.y)/2)<max(27,width/span*.711)){
        focus(i)
        return i
      }
    }
    const dir=tmp.set(2*x/width-1,1-2*y/height,.2).unproject(camera).sub(camera.position).normalize()
    if(dir.y>-.015)return
    let h=.16
    for(let j=0;j<3;j++){
      point.copy(camera.position).addScaledVector(dir,(h-camera.position.y)/dir.y)
      h=field.ground(point.x,point.z)
    }
    travelTo(point)
  }
  function travelTo(point){
    const a=selected<0?nativeSelected:selected
    const who=actors[a],peer=actors[1-a]
    who.path=route(who.body.root.position,point.x,point.z)
    const goal=who.path.at(-1)||who.body.root.position
    // Prefer a position beside the leader in screen space. Test another
    // angle if an obstacle would push the pair onto the same grid cell.
    for(const angle of [0,.71,-.71,PI,2.46,-2.46,PI/2,-PI/2]){
      const x=goal.x+cos(angle)*(goal.x<0?1.86:-1.86),z=goal.z+sin(angle)*1.78+.21
      peer.path=route(peer.body.root.position,x,z)
      const place=peer.path.at(-1)||peer.body.root.position
      if(hypot(place.x-goal.x,(place.z-goal.z)*.62)>1.28)break
    }
    destination.position.copy(goal);destination.position.y+=.054
    destination.visible=true
    traveling=true
    who.wait=4.16;peer.wait=3.7
    follow=true
  }
  function idle(i,r,p,other){
    const ax=clamp(other.x,-7.43,7.43),az=clamp(other.z,-6.91,6.91)
    for(let k=0;k<14;k++) {
      const a=rnd(0,TAU),l=rnd(1.62,2.97),x=ax+l*cos(a),z=az+l*sin(a)
      if(!field.valid(x,z)||hypot(x-p.x,z-p.z)<1.26||hypot(x-ax,(z-az)*.62)<1.48)continue
      const steps=route(p,x,z)
      if(steps.length>7||!steps.length)continue
      r.path=steps
      break
    }
    r.wait=rnd(2.7,5.9)+i*.71
    r.mood=Math.floor(rnd(0,4))
  }
  function animate(i,s,dt,reduced) {
    const r=actors[i],other=actors[1-i].body.root.position,p=r.body.root.position
    const task=s[78],age=s[79]/20,act=s[69]===i?task:0
    const code=s[i?50:34]
    // Match spontaneous feeding and rest to the same native drives that
    // change the resident's energy and hunger in their journal.
    const resting=!task&&!traveling&&code===3
    const forage=!task&&!traveling&&code===2&&!s[i?59:43]
    const still=resting||forage
    if(!r.path.length&&!task&&!traveling&&!still){
      r.wait-=dt
      if(r.wait<=0)idle(i,r,p,other)
    }
    const moving=r.path.length&&!task&&!still
    r.speed+=((moving?(traveling?2.54:i?1.28:1.52):0)-r.speed)*ease(13,dt)
    let heading=(i?-.19:.19)+.093*cos(t*1.48+i)
    if(moving){
      const next=r.path[0],dx=next.x-p.x,dz=next.z-p.z,d=hypot(dx,dz)
      const f=min(1,r.speed*dt/max(.0001,d))
      p.x+=dx*f;p.z+=dz*f
      if(d<.056||f===1)r.path.shift()
      heading=atan2(dx,dz)
      r.look.copy(next)
      r.look.y+=.977
    } else {
      if(act===25||act===26)r.look.set(p.x+(i?-1.3:1.3),2.77,p.z+1.47)
      else if(forage||act===22||act===27)r.look.set(p.x+(i?-.33:.33),.16,p.z+.61)
      else if((task&&act!==24)||r.mood===2||r.mood===3){
        r.look.copy(other);r.look.y+=1.07
        heading=clamp((other.x-p.x)*.24,-.53,.53)
      } else r.look.set(p.x+.43*sin(t*1.32+3*i),1.77,p.z+2.4)
    }
    const root=r.body.root,d=heading-root.rotation.y
    root.rotation.y+=atan2(sin(d),cos(d))*ease(6.7,dt)
    p.y=field.ground(p.x,p.z)
    r.shadow.position.copy(p);r.shadow.position.y+=.046;r.shadow.position.x+=.045
    const nibble=.5-.5*cos((forage?t:age)*TAU)
    const targetMotion={
      walk:min(1,r.speed*.83),pet:!task&&code===5?.75:0,rest:+(act===24||resting),
      curious:act===22||forage?nibble:act===25||act===26?.77:!moving&&r.mood===2?.76:0,
      shy:act===22||forage?.87*nibble:!task&&code===6?.36:0,
      grip:act===22?.92:act===27?.67+.33*sin(age*9):act===25?.62+.37*cos(age*8):act===26?.62:0,
      joy:task===23?.69+.29*cos(age*TAU*1.2+i*PI):!task&&code===9?.86:act===26?.47:0
    }
    for(const k in r.motion)r.motion[k]+=(targetMotion[k]-r.motion[k])*ease(9,dt)
    r.body.animate({t,dt,look:r.look,reduced,ground:field.ground,...r.motion})
    r.shadow.userData.fit(r.body)
  }
  function render(s,dt,reduced){
    if(width!==canvas.clientWidth||height!==canvas.clientHeight||pixels!==canvas.height)layout()
    dt=min(.14,max(0,dt))
    t+=dt*(reduced?.22:1)
    uniforms.time.value=t
    nativeSelected=s[69]
    if(s[78]!==lastTask&&s[78])focus(s[69])
    lastTask=s[78]
    for(let i=0;i<2;i++)animate(i,s,dt,reduced)
    if(traveling&&actors.every(a=>!a.path.length)){
      traveling=false
      destination.visible=false
    }
    destination.scale.setScalar(.94+.16*cos(5*t))
    const a=actors[0].body.root.position,b=actors[1].body.root.position
    mean.lerpVectors(a,b,.5)
    if(follow) {
      target.copy(mean)
      if(selected>=0)target.lerp(selected?b:a,s[78]?.66:traveling?.33:.28)
      target.y=0
    } else target.copy(panTo)
    center.lerp(target,ease(follow?5:13,dt))
    const zoomGoal=follow&&!s[78]?clamp(1+max(0,a.distanceTo(b)-3.77)*.096,1,1.39):1
    zoom+=(zoomGoal-zoom)*ease(6,dt)
    camera.position.set(center.x,1.09+rise*zoom,center.z+reach*zoom)
    camera.lookAt(center.x,1.09,center.z)
    camera.updateMatrixWorld()
    shops.project(camera,width,height,s,follow&&!s[78])
    field.update(t,s,center,dt)
    treasures.update(t,s)
    animateProps(s,actors,t,dt)
    renderer.render(scene,camera)
  }
  function dispose(){
    for(const {body} of actors){
      scene.remove(body.root)
      body.dispose()
    }
    const materials=new Set(),geometry=new Set()
    scene.traverse(o=>{
      if(o.material)materials.add(o.material)
      if(o.geometry)geometry.add(o.geometry)
    })
    for(const m of materials)m.dispose()
    for(const g of geometry)g.dispose()
  }
  function lower(){low=true;actors.forEach(a=>a.body.setLowDetail(true))}
  return {stands:shops.points,render,pan,tap,focus,seek,setForms,setHabits,dispose,lower}
}
