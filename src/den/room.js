import * as T from 'three'
import {joinery} from './room-mesh.js'
import {shell} from './room-walls.js'
import {finishRoom,motes,scattering} from './room-light.js'
import {furnish} from './room-furniture.js'

// The caller places this threshold in the exterior frame. The swinging
// door belongs to the facade. Open fraction controls the light it admits.
export function room(seed=42,empty=false,extra=null){
  const g=joinery(seed,empty?39760:60000),root=new T.Group()
  shell(g,empty)
  const casters=g.indexCount
  const furniture=empty?[]:furnish(g)
  if(extra){g.append(extra);extra.dispose()}
  const geometry=g.geometry()
  const {uniforms,wall}=finishRoom(geometry,casters,seed,empty)
  const opaque=new T.Mesh(geometry,wall)
  root.add(opaque,motes(seed,uniforms))
  if(!empty)root.add(scattering(uniforms))
  function update(seconds,openFraction,reduced){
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
