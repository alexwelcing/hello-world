import {buildings} from './buildings/runtime.js'
import * as T from 'three'
import {seedHeads,breezeMaterial} from './plains/brome.js'
import {windLayer} from './plains/wind.js'
import {SIZE,landform,clamp,noise,ramp} from './plains/landform.js'
import {streamGrid} from './plains/stream.js'
import {earthPaint,storm,shadowField,pigment} from './plains/paint.js'
import {batch,partitions,vertexBytes} from './plains/mesh.js'
import {land,flora} from './plains/earth.js'
import {farm} from './plains/settlement.js'
import {lines} from './plains/lines.js'
import {plate} from './plains/plate.js'
import {creek} from './water.js'

export function landscape(renderer,parent,view,time){
  const stage=new T.Group()
  parent.add(stage)
  const houses=buildings(parent)
  let world=landform(),wind=1,dirtyLight=true
  const staticScene=new T.Scene()
  const uniforms={front:{value:new T.Vector2()},breezeTime:{value:0},grain:{value:pigment(world.seed)},base:{value:new T.Vector2()},time,
    sun:{value:new T.Vector3(.74,.59,-.29).normalize()},climate:{value:new T.Vector2(1,1)},
    solar:{value:new T.Matrix4()},occluder:{value:null}}
  const cache=plate(renderer,parent,uniforms)
  const mat=earthPaint(uniforms),living=breezeMaterial(uniforms)
  const sky=storm(uniforms)
  staticScene.add(sky)
  const depth=shadowField(renderer,staticScene,uniforms)
  const water=creek(uniforms)
  const air=windLayer(stage,view,uniforms)
  stage.add(water.surface)
  const turbines=new Set()
  let residentBytes=0
  function build(i,j,lod){
    const x=i*SIZE,z=j*SIZE
    const m=batch(x,z)
    land(m,world,i,j,lod)
    flora(m,world,i,j,lod)
    lines(m,world,i,j,lod)
    const rotors=farm(m,world,i,j,lod).map(({hub,g,scale,rotation})=>{
      const rotor=new T.Mesh(g,mat)
      rotor.rotation.order='YXZ'
      rotor.rotation.y=rotation
      rotor.scale.setScalar(scale)
      rotor.userData.offset=new T.Vector3(hub[0]-x,hub[1],hub[2]-z)
      stage.add(rotor)
      turbines.add(rotor)
      return rotor
    })
    const grass=lod<2?new T.Mesh(seedHeads(world,i,j),living):null
    if(grass)stage.add(grass)
    const node=partitions(m.finish(),mat,!lod)
    staticScene.add(node)
    const bytes=vertexBytes([node,...rotors,grass].filter(Boolean))
    residentBytes+=bytes
    if(lod<=1)dirtyLight=true
    return {node,rotors,bytes,grass,handles:houses.register(world,i,j,lod)}
  }
  const grid=streamGrid({build,retire({node,rotors,bytes,grass,handles}){
    houses.retire(handles)
    for(const m of [node,...rotors,grass].filter(Boolean)){
      m.removeFromParent()
      m.traverse(obj=>obj.geometry?.dispose())
      turbines.delete(m)
    }
    residentBytes-=bytes
  },relocate({node,rotors,grass},dx,dz){
    node.position.set(dx,0,dz)
    grass?.position.copy(node.position)
    for(const r of rotors)r.position.copy(r.userData.offset).add(node.position)
  }})
  function tune(options){
    const {seed,dust,exposure,breeze}=options
    if(seed!==undefined&&Number.isInteger(seed)&&seed!==world.seed){
      grid.dispose()
      world=landform(seed|0)
      uniforms.grain.value.dispose()
      uniforms.grain.value=pigment(world.seed)
    }
    if(Number.isFinite(dust))uniforms.climate.value.x=clamp(dust,.65,2.4)
    if(Number.isFinite(exposure))uniforms.climate.value.y=clamp(exposure,.54,1.18)
    if(Number.isFinite(breeze))wind=clamp(breeze,0,3)
    cache.invalidate()
  }
  function draw(s,actors,dt,reduced,story=null){
    const shot=houses.explore(view.axes(),dt,reduced,story?.cast)||story?.shot
    if(!shot)view.move(dt)
    // Broad, continuous weather fronts. Zero the field at the original
    // camera so that changing the terrain seed preserves home framing.
    const {x,z}=view,far=ramp(12,83,Math.hypot(x,z))
    uniforms.front.value.set(far*noise(x/226,z/318,world.seed+998),
      far*noise(x/290,z/243,world.seed+503))
    if(grid.focus(view.x,view.z)){
      uniforms.base.value.set(grid.x%1024,grid.z%1024)
      water.center(world,grid.x,grid.z)
      dirtyLight=true
    }
    if(grid.pump(view.moving?5:Infinity))cache.invalidate()
    if(dirtyLight){
      sky.visible=false;depth();sky.visible=true
      dirtyLight=false
    }
    const span=view.orient(world,grid.x,grid.z,s,actors,dt,reduced,shot)
    const room=houses.draw(view,grid.x,grid.z,time.value,reduced,story,shot?.enclosed)
    stage.visible=!room
    cache.bake(room||staticScene,view,dt,!!room)
    if(room)return span
    const breeze=wind*(reduced?.12:1)
    air(dt,breeze)
    uniforms.breezeTime.value+=dt*breeze
    for(const {value:{grass}} of grid.live.values())if(grass){
      // Reject entire cells before issuing a draw on the mobile GPU.
      const p=view.wide.position
      grass.visible=Math.abs(grass.position.x-p.x)<32&&Math.abs(grass.position.z-p.z)<32&&p.y<36
    }
    for(const r of turbines)r.rotation.z+=wind*dt*(reduced?.06:.81+.22*Math.sin(.8*time.value))
    return span
  }
  function resize(w,h,low){
    view.resize(w,h)
    cache.resize(w,h,low)
    dirtyLight=true
  }
  return {draw,resize,tune,water,houses,get world(){return world},
    ground:(x,z)=>world.surface(x,z),edge:z=>world.channel(z),
    position(obj){obj.position.set(-grid.x,0,-grid.z);obj.visible=Math.hypot(view.x,view.z)<48},
    ripple(x,z){water.pod.value.set(x-grid.x,z-grid.z)},
    stats:()=>({...grid.stats(),...cache.stats(),moving:view.moving,roaming:view.roaming,altitude:view.altitude,yaw:view.yaw,residentBytes,seed:world.seed,x:view.x,z:view.z,breeze:wind,
      dust:uniforms.climate.value.x,exposure:uniforms.climate.value.y})}
}
