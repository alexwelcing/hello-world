import {ramp} from '../plains/landform.js'
import {lerp,mix} from '../camera/director.js'

// Keep a stable two-shot from the moment a threat commits until both
// silhouettes have recovered. The simulation never sees the camera clock.
const {abs,exp,min,max,hypot}=Math
const key=i=>i===6?1540:1400+20*i
export function contactShot(){
  const premiere=typeof location!=='undefined'&&new URLSearchParams(location.search).get('contact')==='1'
  let slot=-1,who=0,until=0,weight=0,x=0,z=0,span=0,side=1
  return function frame(wide,story,animals,s,dt,reset,reduced,kerchief,watching){
    if(reset){slot=-1;weight=0;until=0}
    if(reduced||(!premiere&&!watching)){weight=0;return false}
    const tick=s[1383],count=s[1382]
    let next=-1,actor=0
    for(let i=0;i<count;i++){
      const k=key(i)
      if(s[k+5]===2||s[k+5]===3){
        next=i;actor=s[k+7]
        if(i===slot)break
      }
    }
    if(s[1387]){next=s[1390];actor=s[1388]}
    for(let i=0;i<2;i++){
      const k=1602+16*i
      if(s[k+3]>1&&s[k+4]<6&&s[k+12]>=2&&s[k+12]<count+2){
        next=s[k+12]-2;actor=i
      }
    }
    if(next>=0&&next<count&&(next===slot||tick>=until-10||slot<0||s[1387])){
      slot=next;who=actor;until=tick+23
    }
    const victim=story.cast[who].pos
    const peer=animals[slot]?.mesh.position
    const focus=!kerchief&&slot>=0&&slot<count&&peer&&tick<=until&&victim[2]>3.8
    const blend=(a,b,speed)=>abs(a-b)<.003?b:lerp(a,b,1-exp(-speed*dt))
    const w=blend(weight,focus?1:0,focus?6:3.65)
    if(!w){weight=0;slot=-1;return false}
    let changing=weight!==w
    if(focus){
      const u=victim[0]-peer.x,v=victim[2]-peer.z
      if(!weight)side=u*v>0?-1:1
      const tx=peer.x+u*.5,tz=peer.z+v*.5
      const gate=max(3.34,min(7.5,hypot(u,v)+2.29))
      const follow=(a,b,margin)=>weight?abs(a-b)>margin?blend(a,b,6.3):a:b
      const nx=follow(x,tx,.09),nz=follow(z,tz,.13),ns=follow(span,gate,.21)
      changing||=x!==nx||z!==nz||span!==ns
      x=nx;z=nz;span=ns
    }
    weight=w
    const y=story.ground(x,z),ease=ramp(0,1,w)
    // Oblique and raised enough to see the line between both paws.
    wide.eye=mix(wide.eye,[x+side*2.86,y+3.14,z+5.46],ease)
    wide.aim=mix(wide.aim,[x,y+.72,z],ease)
    wide.span=lerp(wide.span,span,ease)
    wide.height=lerp(wide.height,3.82,ease)
    return changing
  }
}
