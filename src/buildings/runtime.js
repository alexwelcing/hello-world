import * as T from 'three'
import {site,hash,clamp,ramp} from '../plains/landform.js'
import {parcels,threshold} from '../plains/settlement.js'
import {door} from '../den/door.js'
import {room} from '../den/room.js'
import {floorPlan,roomAt,walk,localToWorld,shell} from './plan.js'
import {stead} from '../plains/stead.js'
import {fittings} from './fittings.js'
import {aperture,facadeFills} from './aperture.js'
import {compose} from '../camera/director.js'

function release(group){
  group.removeFromParent()
  group.traverse(o=>{
    if(!o.isMesh&&!o.isPoints)return
    o.geometry.dispose()
    for(const u of Object.values(o.material.uniforms||{}))if(u.value?.isTexture)u.value.dispose()
    o.material.dispose()
  })
}

// Both sides share one depth surface. Looking away from an open door
// must still light the floor, but need not submit the field beyond it.
function portal(entry,camera,eye,open,enclosed){
  const {group,backdrop,gate}=entry
  backdrop.matrix.copy(group.matrix)
  backdrop.matrixWorldNeedsUpdate=true
  gate.inside=enclosed||eye.z<-.055
  gate.open=open
  gate.visible=(!gate.inside||!!open)&&aperture(camera,group.matrix,eye,gate.rect)
  return gate
}

// A streamed plot owns a single leaf. Interior geometry is needed for
// only one threshold at a time, even in a field of adjoining farmsteads.
export function buildings(stage,prepare){
  const entries=new Set()
  const inverse=new T.Matrix4(),lens=new T.Vector3(),box=new T.Box3()
  let facade=false,covered=false
  // Only reject whole batches behind the rear wall. In local space,
  // project their box onto the facade. A box is fully hidden only if
  // both its near and far faces project strictly inside the house.
  function obscures(bounds){
    if(!facade)return false
    const {min,max}=box.copy(bounds).applyMatrix4(inverse)
    if(covered&&max.z<-.24)return true
    if(max.z>=-shell.depth)return false
    for(const z of [max.z,min.z]){
      const t=lens.z/(lens.z-z)
      if(lens.x+(min.x-lens.x)*t<=.11-shell.half||lens.x+(max.x-lens.x)*t>=shell.half-.11||
        lens.y+(min.y-lens.y)*t<=.09||lens.y+(max.y-lens.y)*t>=shell.height-.13)return false
    }
    return true
  }
  let occupied=null,nearest=null,walker=null,home=null
  function register(world,i,j,lod){
    const registered=[]
    if(lod>1)return registered
    for(const plot of parcels(world,i,j))if(plot[0]==='house'){
      const primary=plot[1]===site.x&&plot[2]===site.z
      const seed=primary?world.seed:hash(i,j,world.seed+4131)
      const frame=threshold(world,plot)
      const group=new T.Group(),leaf=door(seed)
      group.rotation.y=frame.rotation
      group.scale.setScalar(frame.scale)
      group.add(leaf.root)
      stage.add(group)
      const entry={group,frame,seed,leaf,primary,i,j}
      if(primary)home=entry
      entries.add(entry);registered.push(entry)
    }
    return registered
  }
  function vacant(){
    if(!occupied)return
    const {interior}=occupied
    if(interior.dispose){interior.root.removeFromParent();interior.dispose()}
    else release(interior.root)
    occupied.group.add(occupied.leaf.root)
    occupied.backdrop.clear()
    occupied.interior=occupied.plan=occupied.backdrop=occupied.gate=null
    occupied=null
  }
  function retire(handles){
    for(const h of handles){
      if(occupied===h)vacant()
      if(walker?.entry===h)walker=null
      if(nearest===h)nearest=null
      if(home===h)home=null
      entries.delete(h)
      release(h.group)
    }
  }
  function furnish(entry){
    if(entry===occupied)return
    vacant()
    if(!entry)return
    const {seed,primary}=entry
    const plan=floorPlan(seed,primary)
    const extra=primary?null:fittings(plan,stead(entry.i,entry.j))
    const interior=room(seed,!primary,extra)
    plan.furniture.push(...interior.furniture)
    // An indoor stop can reuse the landscape colour/depth target. Only
    // the opaque shell participates. Both passes borrow the same buffers.
    const {opaque}=interior
    const backdrop=entry.backdrop=new T.Scene()
    entry.gate={backdrop,rect:new T.Vector4()}
    backdrop.matrixAutoUpdate=false
    // Let the panel write depth before shading the room behind it.
    const shellMesh=new T.Mesh(opaque.geometry,opaque.material)
    shellMesh.renderOrder=2
    backdrop.add(shellMesh)
    prepare?.(interior)
    entry.group.add(interior.root)
    entry.interior=interior
    entry.plan=plan
    occupied=entry
  }
  function inspect(native){
    const entry=native?home:nearest
    if(!entry)return false
    furnish(entry)
    walker={entry,native,elapsed:0,x:0,z:native?-.48:-1.8,yaw:0,eye:1.27}
    return true
  }
  function explore(axes,dt,reduced,cast){
    if(!walker)return null
    const p=walker,{entry,native}=p,{frame,plan}=entry
    p.elapsed+=dt
    // Survey mode opens a house only in the renderer. It never writes to
    // the simulation, unlike the residents' first independently saved den.
    const f=native||reduced?1:ramp(.83,2.91,p.elapsed)
    let moving=f<1
    if(f===1&&(native||reduced||p.elapsed>3.45)){
      const {bearing,speed,sidestep,lift}=axes
      moving=!!(bearing||speed||sidestep||lift)
      p.yaw+=dt*bearing*1.59
      p.eye=clamp(p.eye+dt*lift,.63,1.93)
      const a=Math.sin(p.yaw),b=Math.cos(p.yaw)
      const obstacles=cast?.map(({pos:[x,,z]})=>({x,z,width:.85,depth:1.1,height:1.4}))
      walk(plan,p,(a*speed+b*sidestep)*dt*2.01,(-b*speed+a*sidestep)*dt*2.01,obstacles)
    }
    const z=1.66+(p.z-1.66)*f
    const eye=localToWorld(frame,p.x,p.eye,z)
    const aim=localToWorld(frame,p.x+3*Math.sin(p.yaw),p.eye-.24,z-3*Math.cos(p.yaw))
    return compose('walk',eye,aim,3.23*frame.scale,3.04*frame.scale,{moving,enclosed:native||reduced||p.elapsed>=3.45})
  }
  function draw(view,ox,oz,time,reduced,story,enclosed=false,day){
    nearest=null
    let distance=15
    let active=walker?.entry||(story?home:null),gate=null
    if(story?.site){
      active=null
      for(const entry of entries)if(entry.i===story.site.i&&entry.j===story.site.j&&!story.site.outdoors){active=entry;break}
    }
    furnish(active)
    facade=false
    for(const entry of entries){
      const {frame,group}=entry
      group.position.set(frame.x-ox,frame.y,frame.z-oz)
      if(!story&&!walker&&view.roaming){
        const d=Math.hypot(frame.x-view.x,frame.z-view.z)
        if(d<distance){distance=d;nearest=entry}
      }
      let open=0
      if(active===entry){
        group.updateMatrix()
        inverse.copy(group.matrix).invert()
        lens.copy(view.wide.position).applyMatrix4(inverse)
        facade=lens.z>.33
        covered=facade&&facadeFills(view.wide,inverse,lens)
        open=story?story.open:reduced?0:ramp(.14,.92,walker.elapsed)*(1-ramp(2.66,3.45,walker.elapsed))
        // Skip even the stove and motes when a closed door hides them.
        const room=entry.interior.root
        room.visible=!!(enclosed||walker||open||story?.shot.name==='through'||story?.shot.name==='return')
        // Keep dust and glow live. Solid surfaces are rendered only once
        // into the same colour/depth pair as the exterior.
        entry.interior.opaque.visible=false
        if(room.visible)gate=portal(entry,view.wide,lens,open,enclosed)
        // When the jamb enters frame the door and room share a depth
        // buffer. The leaf stays in its original threshold coordinates.
        const parent=gate?entry.backdrop:group
        if(entry.leaf.root.parent!==parent)parent.add(entry.leaf.root)
        entry.interior.update(time,open,reduced,day,frame.rotation)
      }
      entry.leaf.pose(open)
    }
    if(gate)gate.covered=covered
    return gate
  }
  // Test only on a touch. A projected apple behind the stove must not
  // become a target through the iron, a partition or a closed door.
  function obstructed(body){
    if(!occupied||!body||!occupied.interior.root.visible)return true
    const end=new T.Vector3(body.x,body.y+.04,body.z)
    const ray=new T.Raycaster(lens.clone(),end.clone().sub(lens).normalize(),0,lens.distanceTo(end)-body.radius)
    ray.ray.applyMatrix4(occupied.group.matrix)
    ray.far*=occupied.frame.scale
    const {opaque}=occupied.interior
    opaque.updateWorldMatrix(true,false)
    return !!ray.intersectObject(opaque,false).length||!!ray.intersectObject(occupied.leaf.root,true).length
  }
  function stats(){
    return {doors:entries.size,tour:!!walker,near:!!nearest,loaded:occupied?1:0,
      room:walker?roomAt(walker.entry.plan,walker.x,walker.z):occupied?'main':'outside',
      rooms:occupied?.plan.rooms.length||0,interiorSeed:occupied?.seed,
      x:walker?.x,z:walker?.z,yaw:walker?.yaw,
      nearby:nearest?.frame}
  }
  function stop(){
    // A tour can end between frames, including just before suspension.
    // Drop its borrowed interior now. During a den inspection the native
    // scene still owns the room after the lens returns to the pair.
    if(walker&&!walker.native)vacant()
    walker=null
  }
  return {obstructed,register,retire,draw,inspect,explore,stats,stop,obscures,
    get lights(){return occupied?.interior.opaque.material.uniforms},
    get address(){
      if(!nearest||nearest.primary||[nearest.i,nearest.j].some(v=>v< -16384||v>=16384))return 0
      return 0x40000000|((nearest.i+16384)<<15)|(nearest.j+16384)
    },
    get touring(){return !!walker},get near(){return !!nearest}}
}
