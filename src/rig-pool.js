import {buildResidentGeometry} from './resident-geometry.js'

// The same born body can be on the shore and in the active habitat. Share
// immutable GPU buffers across those scenes. Bones, eyes and contact data
// always live on the actor. Keep only the last two unused shapes for return
// travel, even if a single session sees many new project milestones.
const active=new Map(),idle=new Map()
export function acquireRig(m,low){
  const key=[+m.pip,+low,...m.z,...m.sockets].join(',')
  let entry=active.get(key)
  if(!entry){
    entry=idle.get(key)??{geometry:buildResidentGeometry(m,low),refs:0}
    idle.delete(key)
    active.set(key,entry)
  }
  entry.refs++
  let held=true
  return {
    geometry:entry.geometry,
    low,
    release(){
      if(!held)return
      held=false
      if(--entry.refs)return
      active.delete(key)
      idle.set(key,entry)
      if(idle.size>2){
        const oldest=idle.keys().next().value
        idle.get(oldest).geometry.dispose()
        idle.delete(oldest)
      }
    }
  }
}
