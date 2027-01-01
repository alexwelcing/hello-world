import {hasSwitch,switchClearing,switchClearance,switchYard} from './switch-yard.js'
import {homestead,footprint} from '../homestead.js'
import {hash,SIZE,site,ramp} from './landform.js'
import {batch} from './mesh.js'
import {road} from './lines.js'
import {stead} from './stead.js'
import {district} from './district.js'

// One survey anchors the view at the simulation origin. All the other
// parcels are assembled from district moisture and independent cell keys.
const home=['house',site.x,site.z,site.rotation,site.scale]
const bend=[
  home,['mill',-3.22,-12.6,.39,.741],
  ['barn',-28,-32,.29,.92],['tree',-5.68,-5.6,2.37,.83],
  ['tree',8.25,-10.5,1,1.13],['tree',-9.3,-12,2,.83],
  ['tree',11.54,-21,.88,.84],['wagon',8.24,-17.12,-.47,.84],
  ['fence',-5.75,-6.89,-.21,.77],['fence',5.84,-5.73,.38,.78],
  ['fence',9.16,-12.22,1.2,.96],['fence',-9.34,-3.36,1.1,.96],
  ['tree',-3.84,1.34,2.71,.57],['tree',4.51,-1.2,.79,.79],
  ['tree',-10,10,.2,.92],['fence',1.7,12.75,.26,1]
]

// Lift the foundation, not the hillside. This decision is independent of
// render tier so a streamed interior and its exterior share the same plane.
function pad(world,plot){
  const [,x,z,angle,scale]=plot
  const base=world.surface(x,z)
  if(x===site.x&&z===site.z)return base
  const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale
  let high=base
  for(let j=0;j<=12;j++)for(let i=0;i<=14;i++){
    const u=8.8*(i/14-.5),v=-4.04+j*.68
    high=Math.max(high,world.surface(x+u*c+v*s,z-u*s+v*c))
  }
  return high+.11*scale
}

export function threshold(world,plot){
  const [,x,z,rotation,scale]=plot
  const distance=site.front*scale
  return {x:x+Math.sin(rotation)*distance,y:pad(world,plot)+site.floor*scale,
    z:z+Math.cos(rotation)*distance,rotation,scale}
}

export function doorstep(world){return threshold(world,home)}

// Remote stringers land where the last riser meets the grade. Return
// the landing relative to the foundation datum (the sill is site.floor
// above it). Keep this probe in the same order as the porch builder.
export function stairs(world,frame){
  const {x,y,z,rotation,scale}=frame
  const dx=Math.sin(rotation)*scale,dz=Math.cos(rotation)*scale
  if(Math.hypot(x-dx*site.front-site.x,z-dz*site.front-site.z)<1e-8){
    return {steps:site.steps,lower:0}
  }
  let lower
  for(let steps=2;steps<=12;steps++){
    const run=site.porch+steps*site.tread
    lower=Math.min(.12,(world.surface(x+dx*run,z+dz*run)-y)/scale+site.floor)
    if(site.floor-lower<=.17*(steps+1)||steps===12)return {steps,lower}
  }
}

// Reject an escarpment before committing a plot. This sparse check
// includes the end of the stair run. Only built plots need the fine pad.
function buildable(world,x,z,angle,scale){
  const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale
  const elevation=(u,v)=>world.surface(x+c*u+s*v,z-s*u+c*v)
  let high=-Infinity,low=Infinity
  for(const u of [-4.26,0,4.26])for(const v of [-3.86,.48,4.05]){
    const h=elevation(u,v)
    high=Math.max(high,h)
    low=Math.min(low,h)
  }
  return high-low<1.89*scale&&high-elevation(0,7.54)<1.28*scale
}

// Height relative to the sill in local metres. Round just the edges of
// the treads for a walker. The visible nosings stay square.
export function footing(world,x,z){
  if(Math.abs(x)<=site.stairWidth*.5&&z>=site.porch-.055&&z<=site.porch+site.steps*site.tread+.055){
    let steps=0
    for(let i=0;i<=site.steps;i++){
      const edge=site.porch+i*site.tread
      steps+=ramp(edge-.055,edge+.055,z)
    }
    return -site.floor*steps/(site.steps+1)
  }
  if(z>=-6.14&&z<=site.porch&&Math.abs(x)<=(z<=0?4.3:3.93))return 0
  const d=doorstep(world)
  if(z>=site.begin&&z<=site.end&&Math.abs(x)<=site.span*.5)return (site.deck-d.y)/d.scale
  const c=Math.cos(d.rotation)*d.scale,s=Math.sin(d.rotation)*d.scale
  return (world.surface(d.x+x*c+z*s,d.z-x*s+z*c)-d.y)/d.scale
}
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
    const kind=rnd()<.46?'barn':'house',scale=.76+.36*rnd()
    plots.push([kind,x,z,yaw,scale])
    if(rnd()<.58)plots.push(['mill',x+8,z-4,yaw,.71+.4*rnd()])
    // Keep the approach clear, including south-facing verandas.
    plots.push(['fence',x,z+(kind==='house'&&Math.cos(yaw)>0?-7:7),yaw*.07,1.03])
    if(rnd()<.75)plots.push(['wagon',x-6,z+5,yaw+.48,.88])
    if(kind==='house'&&!buildable(world,x,z,yaw,scale))plots.length=0
  }else if(lane>12&&rnd()<.19)plots.push(['fence',x,z,yaw,1.35])
  const trees=dry<9?Math.floor(rnd()*6):rnd()<.65-exposure*.47?1:0
  for(let n=0;n<trees;n++){
    const a=X+rnd()*25-12.5,b=Z+rnd()*25-12.5,[c,w]=world.row(a,b)
    if(Math.abs(road(world,a,b))>5&&Math.abs(a-c)>w+1&&(!plots.length||Math.hypot(a-x,b-z)>(plots[0][0]==='house'?14:7)))
      plots.push(['tree',a,b,rnd()*6.28,.49+rnd()*.73])
  }
  return plots
}

// Compute occupied rectangles once per planting pass, including runs
// crossing the edge. No terrain sampling or plot lookups per blade.
export function clearings(world,i,j){
  const sites=[]
  // Two worn toe paths to the bushel and ball. Keep the moving seed
  // heads and the baked rushes out of their projected silhouettes.
  if(!i&&!j)sites.push((x,z)=>z>2.07&&z<3.51&&Math.abs(Math.abs(x)-.31*(6.5-z))<.42)
  if(hasSwitch(world)&&i===0&&(j===-2||j===-1))sites.push(switchClearing)
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
    for(const plot of parcels(world,a,b)){
      const [type,x,z,angle,scale]=plot
      if(type!=='house'&&type!=='barn')continue
      if(Math.max(Math.abs(i*SIZE-x),Math.abs(j*SIZE-z))>SIZE*.5+16)continue
      const c=Math.cos(angle),s=Math.sin(angle)
      const barn=type==='barn',w=(barn?4.1:4.3)*scale+.92
      const depth=(barn?5.01:4.08)*scale+.92
      const approach=(plot===home?10.9:9)*scale+site.front*scale
      sites.push((u,v)=>{
        const right=Math.abs((u-x)*c-(v-z)*s),front=(u-x)*s+(v-z)*c
        return (right<w&&Math.abs(front)<depth)||
          (!barn&&front>=0&&front<approach&&right<site.span*.5*scale+.92)
      })
    }
  }
  if(!sites.length)return ()=>false
  if(sites.length===1)return sites[0]
  return (x,z)=>{
    for(const inYard of sites)if(inYard(x,z))return true
    return false
  }
}

export function farm(mesh,world,i,j,lod){
  const fans=[],region=district(i,j)
  mesh.kind=1
  let index=0
  for(const plot of parcels(world,i,j)){
    const [type,x,z,rotation,scale]=plot
    const seed=hash(i,j,world.seed+200+index++)
    const near=lod<=1
    const fanMesh=near&&type==='mill'?batch(0,0):null
    if(fanMesh)fanMesh.kind=1
    const base=type==='house'?pad(world,plot):undefined
    const hub=homestead({mesh,fanMesh,ground:world.surface,x,z,type,rotation,scale,far:!near,seed,
      base,home:plot===home,work:type==='house'&&plot!==home?stead(i,j):-1,region:bend.includes(plot)?-1:region})
    if(fanMesh&&hub&&fanMesh.count)fans.push({...hub,g:fanMesh.finish()})
  }
  if(hasSwitch(world)&&i===0&&j===-2)switchYard(mesh,lod)
  return fans
}
export function clearance(world,x,z){
  // A roaming survey camera can pass over roofs, but not through them.
  const i=Math.floor(x/SIZE+.5),j=Math.floor(z/SIZE+.5)
  let rise=hasSwitch(world)?switchClearance(x,z):0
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
