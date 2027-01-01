import {illuminate} from './window-light.js'
import {daylight} from '../plains/sky-light.js'
import * as T from 'three'
import {joinery} from './room-mesh.js'
import {shell} from './room-walls.js'
import {finishRoom,motes,scattering} from './room-light.js'
import {furnish} from './room-furniture.js'

// The caller places this threshold in the exterior frame. The swinging
// door belongs to the facade. Open fraction controls the light it admits.
export function room(seed=42,empty=false,extra=null){
  const g=joinery(seed,empty?39760:60000),root=new T.Group()
  shell(g,empty,extra?.userData.trade)
  const casters=g.indexCount
  const furniture=empty?[]:furnish(g)
  const lights=extra?.userData.lights
  if(extra){g.append(extra);extra.dispose()}
  const geometry=g.geometry()
  const {uniforms,wall}=finishRoom(geometry,casters,seed,empty,lights)
  // Construction order runs from bare plaster to boards, then trim,
  // furnishings and ornaments. Submit in the opposite order so the GPU
  // can discard hidden fragments before the lighting pass. Keep every
  // triangle's winding and the original caster order for the field bake.
  const triangles=geometry.index.array
  for(let i=0,j=triangles.length-3;i<j;i+=3,j-=3){
    for(let k=0;k<3;k++){
      const a=triangles[i+k];triangles[i+k]=triangles[j+k];triangles[j+k]=a
    }
  }
  const opaque=new T.Mesh(geometry,wall)
  root.add(opaque,motes(seed,uniforms))
  if(!empty||lights)root.add(scattering(uniforms,lights))
  function update(seconds,openFraction,reduced,day=daylight(seconds),rotation=0){
    illuminate(uniforms,day,rotation)
    uniforms.clock.value=reduced?0:seconds
    uniforms.opened.value=Math.max(0,Math.min(1,openFraction))
  }
  function dispose(){
    root.removeFromParent()
    for(const child of root.children){
      child.geometry.dispose()
      child.material.dispose()
    }
    root.clear()
  }
  return {root,opaque,furniture,update,dispose}
}
