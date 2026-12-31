import {homestead,footprint} from '../homestead.js'
import {hash,SIZE} from './landform.js'
import {batch} from './mesh.js'
import {road} from './lines.js'

// One survey anchors the view at the simulation origin. All the other
// parcels are assembled from district moisture and independent cell keys.
const bend=[
  ['house',4.61,-22.3,-.36,.96],['mill',-3.22,-12.6,.39,.741],
  ['barn',-28,-32,.29,.92],['tree',-5.68,-5.6,2.37,.83],
  ['tree',8.25,-10.5,1,1.13],['tree',-9.3,-12,2,.83],
  ['tree',11.54,-21,.88,.84],['wagon',2.16,-15.68,-.82,.84],
  ['fence',-5.75,-6.89,-.21,.77],['fence',5.84,-5.73,.38,.78],
  ['fence',9.16,-12.22,1.2,.96],['fence',-9.34,-3.36,1.1,.96],
  ['tree',-3.84,1.34,2.71,.57],['tree',4.51,-1.2,.79,.79],
  ['tree',-10,10,.2,.92],['fence',1.7,12.75,.26,1]
]
export function parcels(world,i,j){
  const X=i*SIZE,Z=j*SIZE
  if(Math.abs(i)<=1&&j>=-1&&j<=0){
    return bend.filter(([,x,z])=>Math.floor(.5+x/SIZE)===i&&Math.floor(.5+z/SIZE)===j)
  }
  const rnd=world.random(i,j,92)
  const x=X+14*rnd()-7,z=Z+14*rnd()-7
  const [c,w]=world.row(x,z)
  const dry=Math.abs(x-c)-w
  const plots=[]
  const yaw=(rnd()-.5)*1.17+(rnd()<.5?Math.PI:0)
  const exposure=world.exposure(x,z),lane=Math.abs(road(world,x,z))
  if(dry>12&&lane>14&&rnd()<.19-.16*exposure){
    plots.push([rnd()<.46?'barn':'house',x,z,yaw,.76+.36*rnd()])
    if(rnd()<.58)plots.push(['mill',x+8,z-4,yaw,.71+.4*rnd()])
    plots.push(['fence',x,z+7,yaw*.07,1.03])
    if(rnd()<.75)plots.push(['wagon',x-6,z+5,yaw+.48,.88])
  }else if(lane>12&&rnd()<.19)plots.push(['fence',x,z,yaw,1.35])
  const trees=dry<9?Math.floor(rnd()*6):rnd()<.65-exposure*.47?1:0
  for(let n=0;n<trees;n++){
    const a=X+rnd()*25-12.5,b=Z+rnd()*25-12.5,[c,w]=world.row(a,b)
    if(Math.abs(road(world,a,b))>5&&Math.abs(a-c)>w+1&&(!plots.length||Math.hypot(a-x,b-z)>7))
      plots.push(['tree',a,b,rnd()*6.28,.49+rnd()*.73])
  }
  return plots
}

export function farm(mesh,world,i,j,lod){
  const fans=[]
  mesh.kind=1
  let index=0
  for(const [type,x,z,rotation,scale] of parcels(world,i,j)){
    const seed=hash(i,j,world.seed+200+index++)
    const near=lod<=1
    const fanMesh=near&&type==='mill'?batch(0,0):null
    if(fanMesh)fanMesh.kind=1
    const hub=homestead({mesh,fanMesh,ground:world.surface,x,z,type,rotation,scale,far:!near,seed})
    if(fanMesh&&hub&&fanMesh.count)fans.push({...hub,g:fanMesh.finish()})
  }
  return fans
}
export function clearance(world,x,z){
  // A roaming survey camera can pass over roofs, but not through them.
  const i=Math.floor(x/SIZE+.5),j=Math.floor(z/SIZE+.5)
  let rise=0
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    for(const [type,u,v,angle,scale] of parcels(world,a,b)){
      if(type!=='house'&&type!=='barn')continue
      const {width,depth}=footprint(type)
      const radius=.5*Math.hypot(width,depth)*scale
      const q=Math.max(0,Math.min(1,(radius+5-Math.hypot(x-u,z-v))/5))
      rise=Math.max(rise,q*q*(3-2*q)*6.9*scale)
    }
  }
  return rise
}
