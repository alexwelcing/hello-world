// Draw every active shot, thrown line and ankle loop together with the
// landscape's prop material. No new meshes or temporary vectors per shot.
import * as T from 'three'
import {ramp} from '../plains/landform.js'
const {sin,cos,PI,atan2,abs}=Math
const tau=2*PI

export function flight(material){
  // 21 shots × 21 triangles, 7 lines × 12 segments, 2 loops × 30
  // segments, 4 triangles per segment. Counts are bounded by FTLC.
  const limit=21*63+(7*12+2*30)*12
  const geometry=new T.BufferGeometry(),pos=new Float32Array(limit*3),color=new Uint8Array(limit*4)
  const position=new T.BufferAttribute(pos,3),pigment=new T.BufferAttribute(color,4)
  for(const a of [position,pigment])a.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('pigment',pigment)
  const mesh=new T.Mesh(geometry,material)
  mesh.name='Seeds and prairie snares'
  mesh.frustumCulled=false
  let count=0
  function point(x,y,z,tint){
    const i=count++
    pos[3*i]=x;pos[3*i+1]=y;pos[3*i+2]=z
    color[4*i]=tint>>16;color[4*i+1]=tint>>8;color[4*i+2]=tint
  }
  function seed(x,y,z,yaw,spin,tilt){
    const c=cos(yaw),d=sin(yaw),a=cos(tilt),b=sin(tilt)
    function polar(j,r,f,tint){
      const w=spin+j*tau/7,u=r*cos(w),v=r*sin(w),forward=a*f+b*v
      point(x+c*u+d*forward,y+a*v-b*f,z+c*forward-d*u,tint)
    }
    for(let i=0;i<7;i++){
      const tip=i%2?0xffcb5e:0xf5882d
      polar(i,.106,0,tip);polar(i+1,.106,0,tip);polar(0,0,.168,tip)
      polar(i+1,.106,0,0x722e1c);polar(i,.106,0,0x722e1c);polar(0,0,-.163,0x722e1c)
      polar(i,.082,-.061,0xfbdd89);polar(i+1,.082,-.061,0xfbdd89)
      polar(i+.5,.162,-.311-.075*(i%2),0xfbdd89)
    }
  }
  function thread(x,y,z,u,v,w,tint){
    const r=.017
    point(x,y+r,z,tint);point(x,y-r,z,tint);point(u,v-r,w,tint)
    point(u,v-r,w,tint);point(u,v+r,w,tint);point(x,y+r,z,tint)
    point(x-r,y,z,tint);point(x+r,y,z,tint);point(u+r,v,w,tint)
    point(u+r,v,w,tint);point(u-r,v,w,tint);point(x-r,y,z,tint)
  }
  function cast(a,s,k,age){
    const p=a.mesh.position,t=ramp(0,5,age)*ramp(8,5,age)
    const x=p.x,y=p.y+(a.m.eye-.071)*a.scale,z=p.z
    const dx=(s[k+8]*.001-x)*t,dz=(s[k+9]*.001-z)*t
    const dy=(.226+a.floor-y)*t
    let u=x,v=y,w=z
    for(let j=1;j<=12;j++){
      const f=j/12,px=x+f*dx,py=y+f*dy+.36*sin(f*PI)*t,pz=z+f*dz
      thread(u,v,w,px,py,pz,j%2?0xffca69:0xb06931)
      u=px;v=py;w=pz
    }
  }
  function shot(s,previous,k,sub,a,ground,time,reduced,snap,owner){
    // A consumed projectile no longer has a life counter. Carry its centre
    // from the previous sample to the measured surface until the skin reacts.
    if(!s[k+2]){
      if(snap||!previous[k+2]||sub>=1)return
      for(let slot=0;slot<2;slot++){
        const h=1602+16*slot
        if(s[h+12]!==owner+2||s[h+4]||!(s[h+3]===10||s[h+3]===4))continue
        const x0=previous[k],z0=previous[k+1]
        const dx=s[h+13]+.106*s[h+6]-x0,dz=s[h+15]+.106*s[h+7]-z0
        if(dx*dx+dz*dz>465*465)continue
        const x=(x0+dx*sub)*.001,z=(z0+dz*sub)*.001
        const y=a.m.attack===9?.133+.541*abs(sin(previous[k+2]*PI/6)):.5
        seed(x,ground(x,z)+y+sub*(s[h+14]*.001-y),z,atan2(dx,dz),reduced?0:time*19,0)
        break
      }
      return
    }
    const flying=!snap&&previous[k+2]>s[k+2]
    const dx=s[k]-previous[k],dz=s[k+1]-previous[k+1]
    const lag=flying?1-sub:0
    const x=(s[k]-lag*dx)*.001,z=(s[k+1]-lag*dz)*.001
    const skip=a.m.attack===9
    const hop=skip?.133+.541*abs(sin((s[k+2]+lag)*PI/6)):.5
    seed(x,ground(x,z)+hop,z,flying?atan2(dx,dz):a.yaw,reduced?0:time*19,skip?time*14:0)
  }
  function end(s,cast){
    for(let i=0;i<2;i++){
      const left=s[1534+i]
      if(!left)continue
      const [x,y,z]=cast[i].pos
      const r=.357+.117*ramp(6,0,left)
      let u=x+r,v=y+.138,w=z
      for(let j=1;j<=30;j++){
        const f=j/30,a=2*tau*f,px=x+r*cos(a),py=y+.138+.156*f,pz=z+r*1.29*sin(a)
        thread(u,v,w,px,py,pz,j%3===0?0xde4e2d:0xfbd16c)
        u=px;v=py;w=pz
      }
    }
    mesh.visible=count>0
    geometry.setDrawRange(0,count)
    if(count)for(const a of [position,pigment]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,count*a.itemSize)
      a.needsUpdate=true
    }
    count=0
  }
  return {mesh,shot,cast,end}
}
