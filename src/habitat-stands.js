import * as T from 'three'
import {Patch} from './habitat-shapes.js'
import {orchardFruit} from './habitat-landmarks.js'

// Roadside crates are in path space. Their price tags move with the camera.
// Each purchase is still settled by the native, replayable inventory.
export function stands(scene,field,uniforms,mode){
  const b=new Patch(381),points=[]
  function stall(id,x,z){
    const y=field.ground(x,z),ink=0x47352a
    const at=(X,Y,Z,w,h,d,c)=>b.box(x+X,y+Y,z+Z,w,h,d,c)
    field.blocks.push([x,z,.71])
    at(0,.03,0,.52,.05,.38,ink)
    for(let i=0;i<4;i++)at(0,.13+i*.145,0,.48,.068,.341,[0x694834,0x9c764c,0x6b523c,0x926342][i])
    for(const dx of [-.42,.42]){
      at(dx,.32,.34,.046,.35,.04,0xb99569)
      at(dx,.63,0,.049,.036,.38,0x7e5c43)
    }
    if(id===36)for(const d of [-.24,0,.24])orchardFruit(b,x+d,y+.7,z,.139)
    if(id===35)for(const d of [-.22,.22])b.lathe(x+d,y+.68,z,[[0,.14,ink],[.25,.155,0xc69c57],[.3,.064,0xe0b769],[.38,.09,0x7d5a37]],6)
    if(id===28)for(let i=0;i<10;i++){
      const h=i*.7,r=.335
      b.ball(x+r*Math.sin(h),y+.88+r*Math.cos(h),z,.147,.119,.091,i%2?0xbe6741:0xeac499,.08,5)
    }
    if(id===29||id===30){
      for(const dx of [-.38,.38])at(dx,1,0,.035,.45,.039,ink)
      at(0,1.44,0,.462,.059,.064,0xb99569)
      if(id===29)for(let i=-2;i<=2;i++)at(i*.14,1.2,0,.051,.201+.063*(2-Math.abs(i)),.051,i%2?0xc99c56:0xa3a693)
      else b.lathe(x,y+.692,z,[[0,.135,ink],[.12,.24,0xe5783b],[.37,.28,0xffd98e],[.6,.22,0xee9b44],[.7,.129,ink]],8)
    }
    points.push({id,p:new T.Vector3(x,y+.21,z+.36),x:0,y:0,visible:false})
  }
  stall(27+mode,mode===2?1.64:-1.58,2.71)
  if(mode!==3)stall(mode===1?36:35,mode===1?1.56:-1.64,2.71)
  scene.add(b.mesh(uniforms))
  const temp=new T.Vector3()
  return {points,project(camera,w,h,s,show){
    for(const a of points){
      temp.copy(a.p).project(camera)
      a.x=Math.round((1+temp.x)*.5*w)
      a.y=Math.round((1-temp.y)*.5*h)
      a.visible=show&&temp.z<1&&a.x>16&&a.x<w-16&&a.y>135&&a.y<h-(h<=520?80:140)&&
        (a.id>30||!(s[77]&(1<<(a.id-28))))
      a.y=Math.min(a.y,h-(h<=520?109:184))
    }
  }}
}
