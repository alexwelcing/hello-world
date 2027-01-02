import {Vector3} from 'three'
import {yardArt} from './yard-art.js'
import {atYard} from './yard-shot.js'

// Rebase once with the company. Neither art nor touch picking adds a
// second world origin, including on a reverse approach.
export function yardStage(company,plains){
  let art,frame,ground,state,camera,width,height
  const temp=new Vector3(),ray=new Vector3()
  const points={iron:{},load:{},south:{},trail:{},warning:{}}
  const floor=(x,z)=>ground(x+art.root.position.x,z+art.root.position.z)
  function hide(){
    state=null
    if(art)art.root.visible=false
  }
  function pose(s,story,time,dt,reduced){
    if(!s[978]||!story.site?.outdoors)return hide()
    const current=story.site.frame
    if(!art){
      art=yardArt(floor,plains)
      company.add(art.root)
    }
    state=s;frame=current;ground=story.ground
    art.root.position.set(s[979]*.001,0,s[980]*.001)
    art.root.visible=true
    art.draw(s,time,dt,reduced)
  }
  function project(lens,w,h){
    if(!atYard(state))return
    camera=lens;width=w;height=h
    const s=state
    function spot(name,x,z,above){
      temp.set(frame.x-plains.ox+art.root.position.x+x,floor(x,z)+above,
        frame.z-plains.oz+art.root.position.z+z).project(camera)
      const at=points[name]
      at.visible=temp.z>=-1&&temp.z<=1&&Math.abs(temp.x)<=1&&Math.abs(temp.y)<=1
      // Perspective divides by signed depth. Preserve a point's correct
      // compass side even if it crosses behind the camera on the way out.
      const side=temp.z>1?-1:1
      at.x=(1+temp.x*side)*.5*w
      at.y=(1-temp.y*side)*.5*h
    }
    spot('iron',10.25,18.55,1.33)
    spot('load',s[987]*.001,s[988]*.001,.54+s[993]*.001)
    spot('south',16,27.3,.26)
    spot('trail',4.4,25.7,.26)
    points.warning.visible=false
    for(let k=1020;k<1290;k+=10){
      if(s[k+4]!==3&&s[k+4]!==4)continue
      spot('warning',s[k]*.001,s[k+1]*.001,k<1050?1.65:.89)
      if(points.warning.visible)break
    }
  }
  // Hold the exact terrain sample from pointer-down. The lens can still
  // follow a moving guard before release. Reject sky and off-site presses.
  function pick(px,py){
    if(!camera||!atYard(state))return
    const eye=camera.position
    ray.set(2*px/width-1,1-2*py/height,.5).unproject(camera).sub(eye).normalize()
    if(ray.y>=-.015)return
    const x0=eye.x+plains.ox-frame.x-art.root.position.x
    const z0=eye.z+plains.oz-frame.z-art.root.position.z
    let a=0,b=60
    for(let i=0;i<16;i++){
      const t=(a+b)*.5
      if(eye.y+t*ray.y>floor(x0+t*ray.x,z0+t*ray.z))a=t
      else b=t
    }
    const x=Math.round(100*(x0+b*ray.x)),z=Math.round(100*(z0+b*ray.z))
    if(x>=50&&x<=2950&&z>=50&&z<=2950)return 0x38000000|(x<<12)|z
  }
  return {pose,hide,project,points,pick}
}
