// All transforms belong to the leg's signed survey frame. Yard coordinates
// describe the same square even when the pair comes back from the far end.
import {clamp,ramp} from '../plains/landform.js'
import {lerp} from '../camera/director.js'
const {atan2,cos,sin,hypot,exp,max,min}=Math

export const inYard=s=>s?.[978]===2||s?.[978]===3
export const atYard=s=>s?.[978]===1||inYard(s)

// Supply the existing rig's 24 pose channels. All contact, timing, reach,
// position and airborne height come from FTLC. The display has no cooldown.
function gesture(p,s,i,t){
  const b=1000+10*i,k=368+56*i,action=s[b+4],age=s[b+5]+t
  if(action===1){
    const wind=ramp(0,3,age),swing=ramp(2,10,age),force=wind*ramp(12,7,age)
    p[k]=1000*force
    p[k+1]=-175*force
    p[k+4]=6283*swing-470*wind*(1-swing)
    p[k+5]=(i?240:340)*force
    p[k+6]=-200*force
    p[k+9]=410*force
    p[k+12]=185*force
    p[k+15]=330*force
    p[k+17]=175*force
    p[k+20]=100*force
    p[k+23]=330*force
  }else if(action===2||action===3){
    const dive=action===3,up=clamp(s[b+7]*.003),side=i?-1:1
    p[k]=1000*up
    p[k+3]=(dive?490:170*(age/10-1))*up
    p[k+4]=(s[b+6]?490:0)*side*up
    p[k+5]=210*side*up
    p[k+10]=-660*up
    p[k+12]=320*up
    p[k+17]=(dive?-85:280)*up
    p[k+19]=220*up
    p[k+21]=70*up
    p[k+23]=530*up
  }else if(action===4){
    const flinch=ramp(12,1,age)
    p[k]=1000*flinch
    p[k+1]=-218*flinch
    p[k+5]=(i?1:-1)*340*flinch
    p[k+7]=-245*flinch
    p[k+10]=-720*flinch
    p[k+11]=330*flinch
    p[k+16]=610*flinch
  }else if(s[996]){
    // Lower the haunches and widen the rear stance. Forepaws stay on the handles.
    const tight=ramp(0,3,23-s[996]+t)*ramp(0,4,s[996]-t)
    p[k]=490*tight
    p[k+1]=-100*tight
    p[k+2]=-96*tight
    p[k+5]=(i?1:-1)*170*tight
    p[k+6]=-180*tight
    p[k+10]=-680*tight
    p[k+12]=260*tight
    p[k+21]=87*tight
  }
  if(s[986]===1){
    // The freight box is taller than a loose garden prop. Rock back
    // around the hip to keep the muzzle clear of its upper rail.
    p[k+2]-=116
    p[k+3]-=148
    p[k+6]-=173
    p[k+7]-=67
  }
}

export function yardShot(){
  let last,prev,sub=0
  const pose=new Float32Array(448)
  // Follow both shoulders. The same compass side is maintained on a
  // retreat. A phone sees the hauling lane in depth, along its long axis.
  function track(s,cast,ground,site,dt,reduced){
    const active=inYard(s),x0=s[979]*.001,z0=s[980]*.001
    const reset=!last||!inYard(last)||last[979]!==s[979]||s[0]<last[0]||s[0]>last[0]+1
    if(reset||s[0]!==last[0]){
      prev=reset?s:last
      sub=reset?1:0
    }else sub=reduced?1:min(1,sub+dt*20)
    last=s
    if(active||s[998]){
      pose.fill(0)
      for(let i=0;i<2;i++){
        const k=1000+10*i,a=cast[i]
        const x=x0+.001*lerp(prev[k],s[k],sub),z=z0+.001*lerp(prev[k+1],s[k+1],sub)
        const h=.001*lerp(prev[k+7],s[k+7],sub),y=ground(x,z)+h
        const speed=hypot(s[k+2],s[k+3]),carrying=s[986]===1,iron=s[989]===1||s[998]
        const tx=x0+(iron?10.25:s[987]*.001),tz=z0+(iron?18.55:s[988]*.001)
        const walking=speed>2&&!carrying
        const yaw=walking?atan2(s[k+2],s[k+3]):atan2(tx-x,tz-z)
        const ease=reset?1:1-exp(-dt*(carrying?16:10))
        a.yaw+=atan2(sin(yaw-a.yaw),cos(yaw-a.yaw))*ease
        a.walk=clamp(speed*.012)
        a.pos=[x,y,z];a.altitude=h;a.rest=false;a.interest=.77
        a.look=walking?[x+1.5*sin(a.yaw),y+.63,z+1.5*cos(a.yaw)]:[tx,ground(tx,tz)+(iron?1.13:.55),tz]
        a.hauling=carrying
        if(carrying){
          a.reach=1
          a.look=[tx-.39,ground(tx,tz)+1.37,tz]
          a.grasp=[tx,ground(tx,tz)+.51+s[993]*.001,tz+Math.sign(z-tz)*.48]
        }
        gesture(pose,s,i,sub)
      }
    }
    const [a,b]=cast.map(actor=>actor.pos)
    const x=(a[0]+b[0])*.5,z=(a[2]+b[2])*.5
    site.x=site.frame.x+x;site.z=site.frame.z+z;site.scale=1
    const length=hypot(a[0]-b[0],a[2]-b[2])
    const retreat=s[989]===3||s[989]===5||s[978]===3||s[986]===1
    const close=active?ramp(4,10,x-x0):0
    const turn=retreat?-.17:.39
    // Stay behind both residents when approaching from either end of
    // the road. Short screens have less space below the horizon.
    const azimuth=lerp(atan2(x0+17-x,z-z0-12),.695,close)
    const portrait=ramp(1.1,2.1,(globalThis.innerHeight||1)/(globalThis.innerWidth||1))
    const ahead=lerp(.18,.36,portrait)
    const ax=lerp(lerp(x,x0+17,ahead),x+turn,close)
    const az=lerp(lerp(z,z0+12,ahead),z-turn,close)
    const aim=[ax,ground(ax,az)+.84,az]
    const high=lerp(4.8,7.4,close),back=lerp(13.7,7.35,close)
    const width=max(lerp(8.45,8.12,close),length+3.8)
    return {eye:[ax-back*sin(azimuth),aim[1]+high,az+back*cos(azimuth)],aim,width,height:max(7,5.6+length)}
  }
  return {track,pose,reset(){last=prev=null}}
}
