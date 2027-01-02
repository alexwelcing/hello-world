// Native help records are directional. A recent event may outlive its
// location, a dropped object, even the next visit. Reconstruct the stance
// from today's contact only. A look back requires having seen the help.
import {clamp,ramp} from '../plains/landform.js'

const names=['Pip','Brin']
export function helping(s){
  if(!s[1348]||!s[1355]||s[1350]>=43)return ''
  const i=s[1349]-1
  return s[1354]?names[i]+' returns '+names[1-i]+'’s favor':names[i]+' steadies '+names[1-i]
}

// Use a scratch pose, as the input may be an actual worker frame. The
// gesture can never change a contact, route, grip, or recorded outcome.
export function supportPose(s,story,pose,bodies,out){
  if(!pose||!s[1348]||!s[1355]||s[1350]>=26)return pose
  const yard=!!story.yardPose,freight=s[1352]===5
  if(yard?s[1352]!==4||s[986]!==1:s[1352]===4)return pose
  const who=s[1349]-1,other=1-who,helper=story.cast[who],carrier=story.cast[other]
  const [x,y,z]=helper.pos,[u,v,w]=carrier.pos,d=Math.hypot(x-u,z-w)
  if(d>2.35||Math.abs(y-v)>.74||helper.rest||carrier.rest)return pose
  const age=s[1350],push=ramp(-1,3,age)*ramp(14,7,age),glance=ramp(3,10,age)*ramp(26,16,age)
  const slot=s[269+11*other]||s[288+other],body=bodies[slot-1]
  if(!yard){
    if(s[269+11*who]||s[336]||s[392])return pose
    if(freight?!s[608]||s[605]!==other:!body||body.hidden||(body.id||slot)!==s[1351])return pose
    // A held object gets help through the nearer shoulder. For a shove,
    // reach for the visible edge of the actual piece of furniture.
    const touch=!freight&&!s[269+11*other]
    const a=touch?body.center.x:u,b=touch?body.center.y:v+.52,c=touch?body.center.z:w
    const dx=a-x,dz=c-z
    const range=Math.hypot(dx,dz)
    const span=Math.max(.01,touch?range:d)
    const gap=span-(touch?body.radius:.215)
    const reach=clamp(gap,.17,.72)/span
    const turn=Math.atan2(dx,dz)-helper.yaw
    helper.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*push
    helper.look=[a,touch?b:v+.67,c]
    if(gap<.97&&push){
      helper.grasp=[x+dx*reach,clamp(b,y+.23,y+.7),z+dz*reach]
      helper.reach=push*ramp(.97,.72,gap)
    }
  }else{
    // Keep both pairs of paws on the actual sockets of the heavy crate.
    // A hit has priority over the small secondary effort in the shoulders.
    if(s[1004]||s[1014])return pose
    helper.look=[u,v+.92,w]
  }
  if(s[1353]&&glance){
    const point=carrier.look
    carrier.look=[point[0]+(x-point[0])*glance,point[1]+(y+.9-point[1])*glance,
      point[2]+(z-point[2])*glance]
    carrier.interest=1
  }
  out.set(pose.subarray(0,448))
  const k=368+56*who,j=368+56*other,side=who?1:-1
  out[k+1]-=116*push
  out[k+2]+=91*push
  out[k+3]+=149*push
  out[k+5]+=side*143*push
  out[k+10]-=523*push
  out[k+12]+=210*push
  out[k+15]+=side*171*push
  if(s[1353]){
    out[j+6]+=137*glance
    out[j+7]-=108*glance
    out[j+10]+=270*glance
  }
  return out
}
