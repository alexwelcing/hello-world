import * as T from 'three'
import {shell} from './plan.js'

// Clip in homogeneous coordinates before dividing by W. At a close angle
// a corner behind the eye does not imply a full-screen portal. There can
// be at most eight vertices after clipping the four sides of the screen.
const corners=()=>Array.from({length:10},()=>new T.Vector4())
const front=corners(),back=corners(),matrix=new T.Matrix4()
const half=shell.entry*.5+.028,head=shell.lintel+.021
function side(p,k){
  return p.w+(k===0?p.x:k===1?-p.x:k===2?p.y:-p.y)
}
export function aperture(camera,frame,eye,rect){
  // The wall itself passes through the eye at the threshold. Allow both
  // sides inside a thin band where round-off can flip the projected face.
  if(Math.abs(eye.z+.049)<.006){
    rect.set(0,0,1,1)
    return true
  }
  matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(frame)
  let a=front,b=back,n=4
  for(let i=0;i<4;i++)
    a[i].set(i===0||i===3?-half:half,i<2?-.024:head,-.049,1).applyMatrix4(matrix)
  for(let k=0;k<4;k++){
    let m=0,prev=a[n-1],d=side(prev,k)
    for(let j=0;j<n;j++){
      const v=a[j],q=side(v,k)
      if((q<0)!==(d<0))b[m++].lerpVectors(prev,v,d/(d-q))
      if(q>=0)b[m++].copy(v)
      prev=v;d=q
    }
    if(m<3)return false
    n=m
    const tmp=a;a=b;b=tmp
  }
  let l=1,r=-1,t=-1,u=1
  for(let i=0;i<n;i++){
    const p=a[i]
    if(p.w<=1e-7)continue
    const x=p.x/p.w,y=p.y/p.w
    l=Math.min(l,x);r=Math.max(r,x);u=Math.min(u,y);t=Math.max(t,y)
  }
  if(r<=l||t<=u)return false
  rect.set(Math.max(0,l*.5+.5),Math.max(0,u*.5+.5),Math.min(1,r*.5+.5),Math.min(1,t*.5+.5))
  return true
}

// If the whole screen terminates on the front wall, geometry past
// the rear plane cannot contribute. Include the lintel, eaves and porch.
const ray=new T.Vector3(),toLocal=new T.Matrix4()
export function facadeFills(camera,inverse,eye){
  if(eye.z<=0)return false
  toLocal.multiplyMatrices(inverse,camera.matrixWorld).multiply(camera.projectionMatrixInverse)
  for(let i=0;i<4;i++){
    ray.set(i<2?-1:1,i%2?-1:1,0).applyMatrix4(toLocal).sub(eye)
    if(ray.z>=0)return false
    const d=-eye.z/ray.z,x=eye.x+d*ray.x,y=eye.y+d*ray.y
    if(Math.abs(x)>shell.half-.12||y>shell.height-.15||y<-.36)return false
  }
  return true
}
