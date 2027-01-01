// Prairie structures in metres. Builders emit bare triangles and quads so
// a whole section can share a draw and participate in the same light field.
// Y is up. Local +Z is the front, including the pump's fan.
import {pigments} from './plains/district.js'
import {cistern} from './farm-local.js'
import {frameHouse,gambrel} from './farm-buildings.js'
import {cottonwood,fenceLine,pump,cart} from './farm-yard.js'

const plots={
  house:[8.6,8,frameHouse], barn:[8.2,10,gambrel], mill:[2.5,2.5,pump],
  tree:[.8,.8,cottonwood], fence:[12,.22,fenceLine], wagon:[2,3.4,cart]
}

export function footprint(type){
  const [width,depth]=plots[type]
  return {width,depth}
}

// Consume a single plot seed, irrespective of detail. A change in the number
// of nail heads must not move the next house or change the shape of its roof.
function stream(key){
  return (lo=0,hi=1)=>{
    key=(Math.imul(key,1664525)+1013904223)>>>0
    return lo+key*(hi-lo)/4294967296
  }
}

const {sin,cos,min,hypot,PI}=Math
function fade(c,f){
  return (min(255,(c>>16)*f)<<16)|(min(255,((c>>8)&255)*f)<<8)|min(255,(c&255)*f)
}

function drafting(mesh,point){
  function tri(a,b,c,hue){mesh.tri(point(a),point(b),point(c),hue)}
  function quad(a,b,c,d,hue){mesh.quad(point(a),point(b),point(c),point(d),hue)}
  function box(x,y,z,w,h,d,hue){
    const lo=y-h/2,hi=y+h/2,l=x-w/2,r=x+w/2,f=z+d/2,b=z-d/2
    const a=[l,lo,f],c=[r,lo,f],e=[r,lo,b],g=[l,lo,b]
    const A=[l,hi,f],C=[r,hi,f],E=[r,hi,b],G=[l,hi,b]
    quad(a,c,C,A,hue);quad(e,g,G,E,fade(hue,.93))
    quad(c,e,E,C,fade(hue,.85));quad(g,a,A,G,fade(hue,.91))
    quad(A,C,E,G,fade(hue,1.1));quad(g,e,c,a,fade(hue,.68))
  }
  // Round timber, rods, and square-cut rails share the same tapered prism.
  // Leave caps off on continuous joints and closely tied bundles.
  function rod(a,b,r,s,hue,n=4,caps=false){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
    const length=hypot(x,y,z)
    if(length<.0001)return
    const len=hypot(x,z),u=len?-z/len:1,w=len?x/len:0
    const i=w*y/length,j=(z*u-x*w)/length,k=-u*y/length
    const step=2*PI/n,off=n===4?PI/4:0
    let A,B,first,last
    for(let l=0;l<=n;l++){
      let C,D
      if(l===n){C=first;D=last}
      else{
        const p=cos(l*step+off),q=sin(l*step+off)
        const dx=u*p+i*q,dy=j*q,dz=w*p+k*q
        C=[a[0]+dx*r,a[1]+dy*r,a[2]+dz*r]
        D=[b[0]+dx*s,b[1]+dy*s,b[2]+dz*s]
        if(!l){first=C;last=D}
      }
      if(l){
        quad(A,C,D,B,fade(hue,.91+.12*sin(l*step)))
        if(caps&&l>1&&l<n){
          tri(first,C,A,fade(hue,.72));tri(last,B,D,fade(hue,1.22))
        }
      }
      A=C;B=D
    }
  }
  const transform=fn=>drafting(mesh,v=>point(fn(v)))
  return {point,tri,quad,rod,box,transform}
}

export function homestead({mesh,random,ground,x,z,type,rotation=0,scale=1,far=false,seed,fanMesh,base,home=false,region=-1,work=-1}){
  const key=seed??(random?random()*4294967296:0)
  const rand=stream(key>>>0),wear=stream((key^0x315731fd)>>>0)
  const y=base??ground(x,z),sa=sin(rotation)*scale,ca=cos(rotation)*scale
  const point=([u,v,w])=>[x+ca*u+sa*w,y+scale*v,z+ca*w-sa*u]
  const soil=(u,w)=>(ground(x+ca*u+sa*w,z+ca*w-sa*u)-y)/scale
  const pen={...drafting(mesh,point),kind:k=>{mesh.kind=k},key:key>>>0,far,soil,rand,wear,fade,rotation,scale,home,base:y,region,work,palette:pigments[region]}
  if(type==='mill'&&(region===2||region===4||region===7&&key%3))return cistern(pen)
  if(type==='mill'&&fanMesh)pen.fan=drafting(fanMesh,p=>p)
  return plots[type][2](pen)
}
