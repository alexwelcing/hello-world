// A trail is a live view into the same rebased world. Its origin is the
// departing survey cell. The camera works in that small local frame.
import {parcels} from '../plains/settlement.js'
import {SIZE,ramp,clamp} from '../plains/landform.js'
import {footprint} from '../homestead.js'
import {lerp} from '../camera/director.js'

const {abs,cos,sin,atan2,exp,hypot,max,min,round}=Math
export function range(world,i,j,ni,nj){
  const frame={x:i*SIZE,z:j*SIZE,y:0,scale:1,rotation:0}
  const ground=(x,z)=>world.surface(frame.x+x,frame.z+z)
  const site={id:4,frame,outdoors:true,i,j,ni,nj}
  const lot=(a,b)=>parcels(world,a,b).find(([type])=>type==='house')
  const src=lot(i,j),dest=lot(ni,nj)
  const scale=src?.[4]||1,endSize=dest?.[4]||1
  let bearing,lastX,lastZ,obstacles=[]
  function gather(x,z){
    const a=round((frame.x+x)/SIZE),b=round((frame.z+z)/SIZE)
    if(a===lastX&&b===lastZ)return
    lastX=a;lastZ=b;obstacles=[]
    for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++){
      for(const [type,wx,wz,angle,size] of parcels(world,u,v)){
        const {width,depth}=footprint(type)
        const h={house:6.1,barn:9.2,mill:9,tree:6.4,fence:1.52,wagon:2.45}[type]
        obstacles.push({x:wx-frame.x,z:wz-frame.z,s:sin(angle),c:cos(angle),
          w:width*size/2+.35,d:depth*size/2+.4,height:ground(wx-frame.x,wz-frame.z)+size*h})
      }
    }
  }
  // Keep a clear boom. Shorten it in a confined yard and crane above
  // a rise. Oblique and rear alternatives avoid a wall against the lens.
  function boom(aim,angle,arm){
    const [x,y,z]=aim,dx=sin(angle),dz=cos(angle)
    let radius=arm,altitude=ground(x+dx*arm,z+dz*arm)+1.64
    for(const o of obstacles){
      const u=x-o.x,v=z-o.z
      if(abs(u)>arm+10||abs(v)>arm+10||o.height<y)continue
      const a=u*o.c-v*o.s,b=v*o.c+u*o.s
      const du=dx*o.c-dz*o.s||1e-8,dv=dx*o.s+dz*o.c||1e-8
      const l=(-o.w-a)/du,r=(o.w-a)/du,f=(-o.d-b)/dv,t=(o.d-b)/dv
      const enter=max(min(l,r),min(f,t)),leave=min(max(l,r),max(f,t))
      if(enter<=leave&&leave>0&&enter>0)radius=min(radius,enter-.26)
    }
    for(let k=1;k<=8;k++){
      const d=k/8
      altitude=max(altitude,y+(ground(x+dx*radius*d,z+dz*radius*d)+.43-y)/d)
    }
    return {radius,eye:[x+dx*radius,max(y+.5,altitude),z+dz*radius]}
  }
  function track(cast,focus,dt,reduced){
    const [a,b]=cast.map(c=>c.pos),own=cast[focus].pos
    const dx=a[0]-b[0],dz=a[2]-b[2],angle=atan2(dx,dz)
    if(bearing===undefined)bearing=angle
    bearing+=atan2(sin(angle-bearing),cos(angle-bearing))*(1-exp(-dt*(reduced?1.5:2.8)))
    site.x=frame.x+own[0];site.z=frame.z+own[2]
    gather(own[0],own[2])
    const reach=hypot(dx,dz),offset=focus?.34:-.43
    const aim=[own[0]+dx*offset,own[1]+.81,own[2]+dz*offset]
    const arm=5.1+.41*reach
    const yaw=bearing+(focus?-1:1)*(reduced?2.52:2.06+.43*cos(.027*site.z+.036*site.x))
    let shot=boom(aim,yaw,arm)
    if(shot.radius<arm*.54){
      for(const shift of [1.25,-1.25,2.56]){
        const option=boom(aim,yaw+shift,arm)
        if(option.radius>shot.radius)shot=option
        if(shot.radius>arm*.76)break
      }
    }
    const proximity=dest?hypot(site.x-dest[1],site.z-dest[2]):Infinity
    site.scale=lerp(lerp(scale,1,ramp(0,7,hypot(a[0]-(src?.[1]-frame.x||0),a[2]-(src?.[2]-frame.z||0))-9)),
      endSize,ramp(18,11,proximity))
    return {eye:shot.eye,aim,width:clamp(shot.radius*.89,3.18,6.08),height:3.95}
  }
  return {site,ground,track}
}
