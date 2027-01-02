// A journey spans miles in tens of seconds. The camera cuts between
// three *places* on that journey, never accelerates a puppet across the
// landscape. All distances in a shot are metres. The native phase clock
// alone selects position, heading, weather and the load at a stop.
import {compose,rail} from '../camera/director.js'
import {localToWorld,worldToLocal} from '../buildings/plan.js'
import {footprint} from '../homestead.js'
import {clamp,ramp,SIZE,site} from '../plains/landform.js'
import {lane} from '../plains/lines.js'
import {parcels,stairs,threshold} from '../plains/settlement.js'

export const X=-1.08,Y=4.43,Z=-45.25,position=i=>X+(i-1)*3.54
const {PI,atan2,sin,cos,min,max,abs}=Math
const action=['idle','idle','trade','idle','rest','eat','work','rest']
const pace=[1.66,1.49,1.87]

// The same path runs both ways through the swing gate. Leave a body
// width around the boxes, and spread the feet across the full staircase.
const walks=[0,1,2].map(i=>{
  const start=position(i),end=X+2.63+(i-1)*.59,turn=2.79+abs(end-start)
  const curve=rail([0,start,-.46],[1.75,start,1.29],[2.79,start,2.33],
    [turn,end,2.71],[turn+.71,end,3.42],[turn+3.69,end,6.4])
  // Reparameterise once by arc length. Otherwise the boots skate on
  // the straight run and the body stalls through each corner.
  const steps=192,scale=(turn+3.69)/steps,arc=new Float64Array(steps+1)
  let [x,z]=curve(0)
  for(let k=1;k<=steps;k++){
    const [a,b]=curve(k*scale)
    arc[k]=arc[k-1]+Math.hypot(a-x,b-z)
    x=a;z=b
  }
  const length=arc[steps]
  function path(distance){
    let lo=0,hi=steps
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(arc[mid]>distance)hi=mid
      else lo=mid
    }
    const t=clamp((distance-arc[lo])/(arc[hi]-arc[lo]))
    return curve((lo+t)*scale)
  }
  return {path,length}
})
function station(world,id,distance,returning,speed){
  const {path}=walks[id]
  const [x,h]=path(distance),z=Z+h
  const [a,b]=path(distance-.35),[c,d]=path(distance+.35)
  let y=Y
  if(h>3.16){
    for(let k=0;k<6;k++)y-=.215*ramp(3.16+.34*k,3.33+.34*k,h)
    y+=(world.surface(x,z)-y)*ramp(5.18,5.53,h)
  }
  const yaw=atan2(c-a,d-b)+(returning?PI*ramp(0,.88,distance):0)
  const gate=ramp(0,.52,distance)*(1-ramp(2.59,3.36,distance))
  return {place:'switch',x,y,z,yaw,gate,speed}
}

function countyRoad(world,farm,id,age,returning){
  // Sample a short stretch of the existing telephone road halfway to
  // the selected county. Its lane, wheel ruts and poles share this curve.
  const mid=farm.i*SIZE*.5,net=Math.round(mid/228),side=mid<net*228?-1:1
  const dir=farm.j<0?-1:1,speed=pace[id]
  const z=farm.j*SIZE*.5+dir*speed*age
  const trace=z=>lane(world,net,side,z)
  const x=trace(z)+.53*(id-1)
  const yaw=atan2(dir*(trace(z+.5)-trace(z-.5)),dir)+(returning?PI:0)
  return {place:'road',x,y:world.surface(x,z),z,yaw,speed}
}

// Rotated lots can put the wagon or mill across one approach. Sweep
// the last stretch in the house frame, allowing for pack, box and seller.
function arrangeYard(world,farm,id){
  const plots=parcels(world,farm.i,farm.j)
  const house=plots.find(p=>p[0]==='house')
  if(!house)return
  const frame=threshold(world,house)
  const end=site.porch+stairs(world,frame).steps*site.tread+.72
  const scale=frame.scale
  const occupied=[]
  for(const [type,x,z,,size] of plots){
    if(type==='house'||type==='fence')continue
    const [a,,b]=worldToLocal(frame,x,0,z)
    const {width,depth}=footprint(type)
    occupied.push({a:a*scale,b:b*scale,r:Math.hypot(width,depth)*size*.5+.48})
  }
  for(const alternate of [false,true]){
    const side=(id===1?-1:1)*(alternate?-1:1)
    const offset=side*(id===2?.19:1.52)
    const run=end+(id===2||alternate?1.42:0)
    const blocked=occupied.some(({a,b,r})=>{
      const dx=a-offset*scale,dz=b-run*scale
      return Math.hypot(dx,dz-clamp(dz,0,4.35))<r||Math.hypot(dx-side*.82,dz-.46)<r||
        Math.hypot(dx-side*1.52,dz+.14)<r
    })
    if(blocked&&!alternate)continue
    const [x,,z]=localToWorld(frame,offset+side*.82/scale,0,run+.46/scale)
    Object.assign(farm,{frame,side,offset,run,stand:{x,y:world.surface(x,z),z}})
    return
  }
}

function approach(world,farm,distance,returning,speed,forecast){
  const {frame,i,j,run,offset,side,stand}=farm
  const [x,,z]=localToWorld(frame,offset,0,run+distance/frame.scale)
  const turn=ramp(0,1.23,distance)
  const yaw=frame.rotation+(returning?0:PI)*turn-side*.53*(1-turn)
  return {place:'farm',i,j,x,y:world.surface(x,z),z,yaw,speed,forecast,rotation:frame.rotation,side,stand}
}

// Bound the survey cache to the current address of each of three traders.
// It is safe to seek backwards, import a checkpoint or reset the seed.
export function journeys(){
  const farms=[]
  function survey(world,id,address){
    const prior=farms[id]
    if(prior?.world===world&&prior.address===address)return prior
    const i=((address>>>15)&32767)-16384,j=(address&32767)-16384
    return farms[id]={world,address,i,j}
  }
  return (world,s,id,sub=0)=>{
    const base=720+32*id,phase=s[base]||0
    const returning=phase===3,walking=phase===1||returning
    const total=(s[base+2]||1)/20
    const age=clamp((s[base+1]||0)/20+sub,0,total)
    const outward=returning?total-age:age
    const length=walks[id].length
    const streetTime=min(.43*total,length/pace[id])
    const yardTime=min(.27*total,4.35/pace[id])
    let pose
    if(walking&&outward<=streetTime){
      const speed=length/streetTime
      pose=station(world,id,outward*speed,returning,speed)
    }else if(walking||phase===2||phase===7){
      const farm=survey(world,id,s[base+5])
      const remaining=walking?total-outward:0
      if(remaining<=yardTime&&!farm.surveyed){
        arrangeYard(world,farm,id)
        farm.surveyed=true
      }
      if(remaining<=yardTime&&farm.frame){
        const speed=walking?4.35/yardTime:0
        pose=approach(world,farm,remaining*speed,returning,speed,s[base+11])
        const h=928+8*id,index=s[h+6]
        // FTLC resolves the seller for this exact address. Only the
        // exchange staging (opposite the same box) belongs to the lens.
        if(!walking&&s[h+index]){
          const {rotation:r,side}=pose
          const dx=side*1.52,dz=-.14
          const x=pose.x+dx*cos(r)+dz*sin(r),z=pose.z+dz*cos(r)-dx*sin(r)
          pose.vendor={seed:s[h+index],role:s[h+2+index],index,x,z,
            y:world.surface(x,z),yaw:r-side*1.27,action:s[h+7]}
          pose.yaw=r+side*1.18
        }
      }else{
        // Also keep a damaged/unknown address off the sales floor.
        pose=countyRoad(world,farm,id,outward-(total+streetTime-yardTime)*.5,returning)
        if(!walking)pose.speed=0
      }
    }else pose=station(world,id,0,false,0)
    pose.walking=walking
    pose.action=action[phase]||'idle'
    pose.kind=s[base+6]||0
    const units=clamp(s[base+7]||0,0,6)
    pose.offered=phase===2?Math.round(units*ramp(.25,2.18,age)):0
    pose.load=(units-pose.offered)/6
    pose.hunger=clamp((s[base+8]||0)/1000)
    pose.fatigue=clamp((s[base+9]||0)/1000)
    return pose
  }
}

export function followShot(world,p){
  const {x,y,z,place,walking}=p
  const yard=place==='farm',road=place==='road'
  if(p.vendor){
    const q=p.vendor
    const aim=[(x+q.x)*.5,(y+q.y)*.5+1.08,(z+q.z)*.5]
    const a=aim[0]+4.57*sin(p.rotation),b=aim[2]+4.57*cos(p.rotation)
    const eye=[a,max(aim[1]+.73,world.surface(a,b)+1.06),b]
    return {shot:compose('trader',eye,aim,3.51,3.84),
      site:{x,z,i:p.i,j:p.j,outdoors:true,forecast:p.forecast}}
  }
  const angle=yard?p.rotation-p.side*.36:road?p.yaw+.51:.097
  const distance=yard?4.48:road?4.92:4.35
  const a=x+distance*sin(angle),b=z+distance*cos(angle)
  const eye=[a,max(y+(road?1.44:1.73),world.surface(a,b)+.98),b]
  const aim=[x,y+1.17,z]
  const shot=compose('trader',eye,aim,road?2.81:3.12,3.85,{moving:walking})
  return {shot,site:{x,z,i:p.i,j:p.j,outdoors:true,forecast:p.forecast}}
}
