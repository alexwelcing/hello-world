import {hash} from '../plains/landform.js'
import {parcels,threshold} from '../plains/settlement.js'
import {floorPlan} from '../buildings/plan.js'

// Stable survey addresses for walk records. Do not reorder saved IDs.
export const surveys=[[3,11],[-3,-5],[-9,-1]]
export function surveyPlan(id){
  const [i,j]=surveys[id-1]
  const seed=hash(i,j,42+4131)
  return {i,j,seed,plan:floorPlan(seed)}
}
export function farmstead(world,id,i,j){
  if(id!==4)[i,j]=surveys[id-1]
  const seed=hash(i,j,world.seed+4131),plan=floorPlan(seed)
  const plot=parcels(world,i,j).find(p=>p[0]==='house')
  const frame=threshold(world,plot)
  return {id,i,j,seed,frame,plan,x:frame.x,z:frame.z}
}
