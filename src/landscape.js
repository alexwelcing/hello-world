import {strips,growing,farmAir} from './plains/cropland.js'
import {daylight} from './plains/sky-light.js'
import {marketStreet,streetMesh} from './plains/market-street.js'
import {weather,countyFront} from './plains/ecology.js'
import {precipitate} from './plains/rain.js'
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
import {coatPaper} from './resident-shader.js'
import {creek} from './water.js'

// A 32 m cell can surround the entire phone view. Keep a single draw per
// cell, but only transform and light the clumps that can reach the lens.
// Bin whole triangles and reserve the full wind and seasonal displacement.
// No vertex buffer copies. Only a change of visible bins uploads indices.
function grassWindow(mesh){
  const g=mesh.geometry,p=g.attributes.position.array,index=g.index
  const regions=new Map(),v=new T.Vector3(),padding=new T.Vector3(1,1.6,.26)
  const bin=x=>Math.floor(x/4)
  for(let i=0;i<index.count;i+=3){
    const k=3*index.array[i],id=bin(p[k])+32*bin(p[k+2])
    if(!regions.has(id))regions.set(id,{bounds:new T.Box3(),list:[],visible:false})
    const {bounds,list}=regions.get(id)
    for(let j=i;j<i+3;j++){
      const a=index.array[j]
      bounds.expandByPoint(v.fromArray(p,3*a))
      list.push(a)
    }
  }
  const cells=Array.from(regions.values())
  for(const cell of cells){
    cell.bounds.expandByVector(padding)
    cell.list=new index.array.constructor(cell.list)
  }
  g.setDrawRange(0,0)
  index.setUsage(T.DynamicDrawUsage)
  return (lens,box)=>{
    let changed=false
    for(const cell of cells){
      const visible=lens.intersectsBox(box.copy(cell.bounds).translate(mesh.position))
      if(visible!==cell.visible){cell.visible=visible;changed=true}
    }
    if(changed){
      let count=0
      for(const cell of cells)if(cell.visible){
        index.array.set(cell.list,count)
        count+=cell.list.length
      }
      g.setDrawRange(0,count)
      index.needsUpdate=true
    }
    return g.drawRange.count>0
  }
}

export function landscape(renderer,parent,view,time){
  const stage=new T.Group()
  parent.add(stage)
  // A cold driver may still specialise shaders on first draw, long
  // after linking. Submit one tiny offscreen pass at furnishing time
  // while the pair are in the yard. Leave no extra framebuffer resident.
  const houses=buildings(parent,({root})=>{
    const target=new T.WebGLRenderTarget(4,4)
    const lens=new T.PerspectiveCamera(94,1,.025,16)
    lens.position.set(0,1.35,-.3)
    const previous=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(target)
      renderer.render(root,lens)
    }finally{
      renderer.setRenderTarget(previous)
      target.dispose()
    }
  })
  let world=landform(),wind=1,dirtyLight=true
  const staticScene=new T.Scene()
  let ecology,weatherStep,marketFront,light=daylight(0),shadowBakes=0,shadowStep
  const uniforms={ecology:{value:new T.Vector4()},front:{value:new T.Vector2()},breezeTime:{value:0},grain:{value:pigment(world.seed)},base:{value:new T.Vector2()},time,
    sunlight:{value:new T.Vector4()},beamPaint:{value:new T.Vector3()},
    skyPaint:{value:new T.Vector3()},soilPaint:{value:new T.Vector3()},
    sun:{value:new T.Vector3()},climate:{value:new T.Vector2(1,1)},
    solar:{value:new T.Matrix4()},tapScale:{value:1},occluder:{value:null}}
  const cache=plate(renderer,parent,uniforms)
  const mat=earthPaint(uniforms),living=breezeMaterial(uniforms)
  const street=marketStreet(stage,mat,cache.receiver)
  const sky=storm(uniforms)
  staticScene.add(sky)
  const depth=shadowField(renderer,staticScene,uniforms)
  const paperTile={value:coatPaper()}
  function receiver(material){
    material.defines.HOME_LIGHT=1
    const u=material.uniforms
    u.paperTile=paperTile
    u.solar=uniforms.solar
    u.occluder=uniforms.occluder
    u.exteriorKey={value:0}
  }
  const water=creek(uniforms,cache.receiver)
  const air=windLayer(stage,view,uniforms)
  const rain=precipitate(stage,uniforms)
  stage.add(water.surface)
  const turbines=new Set(),beds=new Set()
  let residentBytes=0
  const cut=new T.Matrix4(),frustum=new T.Frustum(),box=new T.Box3(),hidden=[]
  let culled=0
  function cull(gate){
    const camera=view.wide
    cut.identity()
    if(gate?.inside&&gate.visible){
      // The same gate used for the scissor also limits vertex work on
      // the far side. Pad by more than two travelling plate texels.
      const {x,y,z,w}=gate.rect,s=1/(z-x+.06),t=1/(w-y+.06)
      cut.set(s,0,0,(1-x-z)*s, 0,t,0,(1-y-w)*t, 0,0,1,0, 0,0,0,1)
    }
    frustum.setFromProjectionMatrix(cut.multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse))
    for(const {value:{node}} of grid.live.values()){
      for(const mesh of node.isGroup?node.children:[node]){
        const g=mesh.geometry
        if(!g.boundingBox)g.computeBoundingBox()
        box.copy(g.boundingBox).translate(node.position)
        if(!frustum.intersectsBox(box)||houses.obscures(box)){
          mesh.visible=false
          hidden.push(mesh)
        }
      }
    }
    culled=hidden.length
  }
  function build(i,j,lod){
    const x=i*SIZE,z=j*SIZE
    const m=batch(x,z)
    land(m,world,i,j,lod)
    const ground=m.indices.length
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
    if(world.seed===42&&i===0&&j===-1)streetMesh(m,lod)
    const grass=lod<2?new T.Mesh(seedHeads(world,i,j),living):null
    if(grass){
      grass.frustumCulled=false
      stage.add(grass)
    }
    const tile=m.finish()
    // Near a farmhouse, etching the clay under every plank and bush
    // wastes the most expensive fragment work. Submit the structures
    // before the ground so hidden soil fails the early depth test.
    if(lod<2&&ground<tile.index.count){
      const idx=tile.index.array
      const props=idx.slice(ground)
      idx.copyWithin(props.length,0,ground)
      idx.set(props)
    }
    const node=partitions(tile,mat,!lod)
    staticScene.add(node)
    const crops=lod<2?strips(world,i,j,uniforms):[]
    for(const bed of crops){stage.add(bed.mesh);beds.add(bed)}
    const bytes=vertexBytes([node,...rotors,grass,...crops.map(b=>b.mesh)].filter(Boolean))
    residentBytes+=bytes
    if(lod<=1)dirtyLight=true
    return {node,rotors,bytes,grass,crops,handles:houses.register(world,i,j,lod)}
  }
  const grid=streamGrid({build,retire({node,rotors,bytes,grass,crops,handles}){
    for(const bed of crops){beds.delete(bed);bed.dispose()}
    houses.retire(handles)
    for(const m of [node,...rotors,grass].filter(Boolean)){
      m.removeFromParent()
      m.traverse(obj=>obj.geometry?.dispose())
      turbines.delete(m)
    }
    residentBytes-=bytes
  },relocate({node,rotors,grass,crops},dx,dz){
    for(const bed of crops)bed.mesh.position.set(dx+bed.offsetX,0,dz+bed.offsetZ)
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
  let travelling=false
  function draw(s,actors,dt,reduced,story=null){
    street.prepare(world,s,!!s[120]||view.roaming)
    story??=street.track(dt,reduced,s[0])
    const shot=houses.explore(view.axes(),dt,reduced,story?.cast)||story?.shot
    if(!shot)view.move(dt)
    // Broad, continuous weather fronts. Zero the field at the original
    // camera so that changing the terrain seed preserves home framing.
    const {x,z}=story?.site||view,far=ramp(12,83,Math.hypot(x,z))
    uniforms.front.value.set(far*noise(x/226,z/318,world.seed+998),
      far*noise(x/290,z/243,world.seed+503))
    if(grid.focus(x,z)){
      uniforms.base.value.set(grid.x%1024,grid.z%1024)
      water.center(world,grid.x,grid.z)
      dirtyLight=true
    }
    // Keep the travel budget on a cut back to the counter. Only restore
    // full still detail after the outer fields have streamed in.
    const streaming=street.following||travelling&&street.active
    if(grid.pump(view.moving||streaming?5:Infinity))cache.invalidate()
    const filling=streaming&&grid.stats().pending>0
    if(filling&&shot)shot.moving=true
    travelling=street.following||filling
    const seconds=(s[0]>>>0)/20,step=Math.floor(seconds/4)
    ecology=weather(world.seed,x,z,seconds)
    const forecast=s[120]&&s[816]?s[832]:story?.site?.forecast
    const county=forecast!=null?-1-forecast:s[592]?1+s[593]+4*s[595]:0
    if(forecast!=null)ecology=countyFront(ecology,forecast,0,0)
    else if(county)ecology=countyFront(ecology,s[593],s[595],Math.hypot(x,z))
    ecology=farmAir(ecology,s)
    uniforms.ecology.value.set(ecology.rain,ecology.moisture,ecology.cover,ecology.dust)
    light=daylight(seconds,ecology.rain,ecology.dust)
    uniforms.sunlight.value.set(light.direct,light.warm,light.evening,(seconds%4096)*.25)
    uniforms.beamPaint.value.fromArray(light.beam)
    uniforms.skyPaint.value.fromArray(light.sky)
    uniforms.soilPaint.value.fromArray(light.ground)
    const span=view.orient(world,grid.x,grid.z,s,actors,dt,reduced,shot)
    const room=houses.draw(view,grid.x,grid.z,time.value,reduced,story,shot?.enclosed,light)
    const indoors=room?.inside&&!room.visible
    street.display(s,x,z,grid.x,grid.z,world.seed,light,time.value,reduced,dt)
    if(step!==weatherStep||county!==marketFront){
      marketFront=county
      weatherStep=step
      cache.invalidate()
    }
    // A stationary plate already repaints on the four-second weather tick.
    // Reuse its cadence. Snap only the shadow frustum, at the midpoint
    // shared by every entry into this interval, never to a frame counter.
    // On constrained devices, prepare the map a little ahead of the
    // weather repaint so both expensive passes needn't land on one frame.
    const compact=cache.limited()
    water.compact.value=compact||view.moving
    const solarStep=compact?Math.floor((seconds+.3)/4):step
    // A save can start behind a closed door. Initialise comparison state
    // for the coat sampler without rendering or advancing the outdoor clock.
    if(indoors&&shadowStep===undefined)depth.prepare()
    if(!indoors&&(dirtyLight||shadowStep!==solarStep)){
      uniforms.sun.value.fromArray(daylight(4*solarStep+2).sun)
      sky.visible=false;depth(compact);sky.visible=true
      shadowStep=solarStep;shadowBakes++
      dirtyLight=false
    }
    uniforms.sun.value.fromArray(light.sun)
    // Dynamic field layers are behind the opaque facade for a close
    // inward shot. Do not transform water and grass through solid timber.
    stage.visible=!indoors&&!room?.covered
    if(!indoors&&(view.moving||room))cull(room)
    if(room?.covered)sky.visible=false
    cache.bake(staticScene,view,dt,room,shot?.name==='sill'||shot?.name==='latch')
    sky.visible=true
    // The sun has a different frustum. Restore all casters immediately.
    for(const mesh of hidden)mesh.visible=true
    hidden.length=0
    if(indoors)return span
    rain(seconds,reduced||room?.inside)
    const breeze=wind*(.6+ecology.wind)*(reduced?.12:1)
    air(dt,breeze)
    uniforms.breezeTime.value+=dt*breeze
    const lens=view.wide
    frustum.setFromProjectionMatrix(cut.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse))
    for(const {value:{grass}} of grid.live.values())if(grass){
      // Reject entire cells before issuing a draw on the mobile GPU.
      const p=view.wide.position
      grass.visible=Math.abs(grass.position.x-p.x)<32&&Math.abs(grass.position.z-p.z)<32&&p.y<36&&
        (grass.userData.window??=grassWindow(grass))(frustum,box)
    }
    for(const bed of beds){
      const p=bed.mesh.position
      if(lens.position.y>36||Math.hypot(p.x-lens.position.x,p.z-lens.position.z)>41)bed.mesh.visible=false
      else bed.update(growing(s,ecology,bed))
    }
    for(const r of turbines)r.rotation.z+=wind*dt*(reduced?.06:.81+.22*Math.sin(.8*time.value))
    return span
  }
  function resize(w,h,low){
    view.resize(w,h)
    cache.resize(w,h,low)
    shadowStep=undefined
    dirtyLight=true
  }
  return {street,propMaterial:mat,backplate:cache.receiver,draw,resize,tune,receiver,water,houses,get light(){return light},get world(){return world},get ox(){return grid.x},get oz(){return grid.z},
    ground:(x,z)=>world.surface(x,z),edge:z=>world.channel(z),
    position(obj){obj.position.set(-grid.x,0,-grid.z);obj.visible=Math.hypot(view.x,view.z)<48},
    ripple(x,z){water.pod.value.set(x-grid.x,z-grid.z)},
    stats:()=>({...grid.stats(),...cache.stats(),culled,ecology,fields:beds.size,shadowBakes,light,moving:view.moving,roaming:view.roaming,altitude:view.altitude,yaw:view.yaw,residentBytes,seed:world.seed,x:view.x,z:view.z,breeze:wind,
      dust:uniforms.climate.value.x,exposure:uniforms.climate.value.y})}
}
