import {stream,clamp,site} from '../plains/landform.js'

// Right-handed house coordinates, in metres. Z=0 is the front threshold.
// Each partition is a continuous wall with one framed opening. All widths
// are clear widths. The same blocks are used for drawing and navigation.
export const shell=Object.freeze({half:4.24,depth:6.08,height:3.01,entry:site.width,lintel:site.height})
export const outside='outside'
export function floorPlan(seed=42,home=false){
  const {half,depth,entry,lintel,height}=shell
  const random=stream(seed),rooms=[],portals=[],walls=[],furniture=[]
  const add=(kind,x,z,width,depth,height)=>furniture.push({kind,x,z,width,depth,height})
  function portal(a,b,x,z,width,high,axis){
    portals.push({a,b,x,z,width,height:high,axis})
  }
  // Outside wall extents refer to the inside face, never to a roof eave.
  const flank=(2*half-entry)*.5
  for(const side of [-1,1]){
    walls.push({x:side*(half+.06),z:-depth/2,width:.12,depth,height})
    walls.push({x:side*(half-flank/2),z:.06,width:flank,depth:.12,height})
  }
  walls.push({x:0,z:-depth-.06,width:2*half,depth:.12,height})
  portal(outside,'main',0,0,entry,lintel,'z')
  let left=-half,right=half
  const count=home?0:1+Number(random()>.57)
  const first=random()<.5?-1:1
  for(let i=0;i<count;i++){
    const side=i?-first:first,x=side*(1.65+.48*random())
    const z=-2.3-1.33*random(),width=1.18+.18*random()
    const id=side===-1?'west':'east'
    const end=side*half
    rooms.push({id,minX:Math.min(x,end),maxX:Math.max(x,end),minZ:-depth,maxZ:0})
    if(side<0)left=x
    else right=x
    portal('main',id,x,z,width,2.12,'x')
    for(const [a,b] of [[-depth,z-width*.5],[z+width*.5,0]])
      walls.push({partition:true,x,z:(a+b)/2,width:.125,depth:b-a,height})
    const center=(x+end)*.5,bed=random()<.55
    add(bed?'cot':'workbench',center,-5.34,Math.abs(x-end)-.39,1.02,bed?.58:.93)
    add('shelves',center,-.39,Math.abs(x-end)-.48,.55,1.91)
    if(random()<.62)add('crate',side*3.81,-1.22,.6,.58,.63)
  }
  rooms.unshift({id:'main',minX:left,maxX:right,minZ:-depth,maxZ:0})
  if(!home){
    const oven=random()<.5
    const back=oven?right-.69:left+.69
    add('stove',back,-5.41,.86,.84,1.21)
    add('table',(left+right)*.5,-4.97,Math.min(1.82,right-left-2.42),.92,.89)
    for(const side of [-1,1]){
      if((side<0?left:right)===side*half){
        add('shelves',side*3.84,-3.11,.62,1.55,2.36)
        add('crate',side*3.4,-4.39,.78,.64,.66)
      }
    }
    add('runner',0,-2.51,2.22,3.58,.014)
  }
  return {seed,home,rooms,walls,portals,furniture}
}
export function roomAt(plan,x,z){
  return plan.rooms.find(r=>x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ)?.id||outside
}
export function route(plan,start,end){
  const queue=[{id:start,path:[]}],visited=new Set([start])
  for(const {id,path} of queue){
    if(id===end)return path
    for(const p of plan.portals){
      const next=p.a===id?p.b:p.b===id?p.a:null
      if(next&&!visited.has(next)){
        visited.add(next)
        queue.push({id:next,path:[...path,p]})
      }
    }
  }
  return null
}
export function localToWorld(frame,x,y,z){
  const a=Math.cos(frame.rotation)*frame.scale,b=Math.sin(frame.rotation)*frame.scale
  return [frame.x+a*x+b*z,frame.y+y*frame.scale,frame.z+a*z-b*x]
}
export function worldToLocal(frame,x,y,z){
  const a=Math.cos(frame.rotation)/frame.scale,b=Math.sin(frame.rotation)/frame.scale
  return [(x-frame.x)*a-(z-frame.z)*b,(y-frame.y)/frame.scale,(z-frame.z)*a+(x-frame.x)*b]
}
// A walking lens slides along furniture and door frames. Split displacements
// into substeps smaller than the radius, even during a slow or resumed frame.
export function walk(plan,pos,dx,dz,obstacles=[],radius=.19){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/(radius*.6)))
  function blocked(x,z){
    for(const group of [plan.walls,plan.furniture,obstacles])for(const b of group){
      if(b.height<.12)continue
      const u=Math.max(0,Math.abs(x-b.x)-b.width/2)
      const v=Math.max(0,Math.abs(z-b.z)-b.depth/2)
      if(u*u+v*v<radius*radius)return true
    }
    return false
  }
  for(let k=0;k<n;k++){
    const x=clamp(pos.x+dx/n,-shell.half+radius,shell.half-radius)
    const z=clamp(pos.z+dz/n,-shell.depth+radius,-radius)
    if(!blocked(x,pos.z))pos.x=x
    if(!blocked(pos.x,z))pos.z=z
  }
  return pos
}
