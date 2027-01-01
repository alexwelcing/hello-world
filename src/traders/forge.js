// Build one indexed skin per traveller. Bind coordinates are metres in
// the upright pose. Cloth is broken at seams, armour plates and boot tops,
// so a single rigid link per vertex suffices even for the tiny accessories.
import * as T from 'three'
export const J={hips:0,body:1,head:2,jaw:3,ear:4,thigh:6,shin:8,boot:10,
  sleeve:12,cuff:14,hand:16,tool:18,tail:19,bundle:20,muffler:21,cargo:22,ration:26,count:27}
export const sides=[-1,1]
export const bone=(link,side)=>link+(side>0?1:0)
export const ink=0x241c1a,oxblood=0x883826,ochre=0xba7840,brass=0xe9ae64,
  glint=0xffedb5,leather=0x58362a,linen=0xf5d89e,sole=0x2c2120,steel=0x949286
const {sin,cos,PI}=Math
const tau=2*PI
const unit=(x,y,z)=>new T.Vector3(x,y,z).normalize()
const up=new T.Vector3(0,1,0),forward=new T.Vector3(0,0,1)
export function tailor(seed){
  // Write directly into the buffers that travel to the GPU. This bounds
  // first-visit allocations when all three traders enter the same shot.
  const limit=6144
  const pos=new Float32Array(3*limit),detail=new Float32Array(3*limit)
  const tint=new Uint8Array(3*limit),joint=new Uint8Array(limit),indices=new Uint16Array(30000)
  let link=J.hips,rng=seed+107,vertices=0,count=0
  function set(k){link=k}
  function v(p,c,surface=0,u=0,w=0){
    const index=vertices++,k=3*index
    pos[k]=p[0];pos[k+1]=p[1];pos[k+2]=p[2]
    rng=(Math.imul(rng,1664525)+1013904223)>>>0
    const m=.954+.092*rng/4294967296
    tint[k]=Math.min(255,(c>>16)*m+.5)
    tint[k+1]=Math.min(255,((c>>8)&255)*m+.5)
    tint[k+2]=Math.min(255,(c&255)*m+.5)
    joint[index]=link
    detail[k]=u;detail[k+1]=w;detail[k+2]=surface
    return index
  }
  function triangle(a,b,c){
    indices[count++]=a;indices[count++]=b;indices[count++]=c
  }
  function ribbon(prev,next,n){
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      triangle(prev+i,prev+j,next+i)
      triangle(next+i,prev+j,next+j)
    }
  }
  function fan(mid,at,n,dir=1){
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      triangle(mid,at+(dir<0?j:i),at+(dir<0?i:j))
    }
  }
  function poly(c,...points){
    const k=vertices
    for(const p of points)v(p,c)
    for(let i=2;i<points.length;i++)triangle(k,k+i-1,k+i)
  }
  function box(c,x,y,z,w,h,d,rz=0){
    const p=(a,b,t)=>[x+.5*(w*a*cos(rz)-h*b*sin(rz)),y+.5*(w*a*sin(rz)+h*b*cos(rz)),z+.5*t*d]
    for(const s of sides){
      poly(c,p(-s,-1,s),p(s,-1,s),p(s,1,s),p(-s,1,s))
      poly(c,p(s,-1,s),p(s,-1,-s),p(s,1,-s),p(s,1,s))
      poly(c,p(-s,s,1),p(s,s,1),p(s,s,-1),p(-s,s,-1))
    }
  }
  // A row is [height, half-width, depth, forward shift, lateral shift].
  function loft(c,rows,n=10,warp){
    const start=vertices
    for(let j=0;j<rows.length;j++){
      const [y,width,depth=width,z=0,x=0]=rows[j]
      for(let i=0;i<n;i++){
        const a=tau*i/n,p=[x+width*sin(a),y,z+depth*cos(a)]
        v(warp?warp(p,a,j,i):p,typeof c==='number'?c:c(p,a,j,i))
      }
      if(j)ribbon(start+n*(j-1),start+n*j,n)
    }
    for(const j of [0,rows.length-1]){
      const [y,,,z=0,x=0]=rows[j]
      const mid=v(warp?warp([x,y,z],0,j,0):[x,y,z],typeof c==='number'?c:c([x,y,z],0,j,0))
      fan(mid,start+n*j,n,j===0?1:-1)
    }
  }
  function oval(c,x,y,z,rx,ry,rz,n=8,l=5,roll=0){
    const rows=[]
    for(let j=0;j<l;j++){
      const a=((j+.22)/(l-.56)-.5)*PI
      rows.push([y+ry*sin(a),rx*cos(a),rz*cos(a),z,x])
    }
    loft(c,rows,n,roll?p=>[x+(p[0]-x)*cos(roll)-(p[1]-y)*sin(roll),y+(p[0]-x)*sin(roll)+(p[1]-y)*cos(roll),p[2]]:null)
  }
  // Elliptical medallion with concentric raised bands. Used for the
  // curved cornea, brass cap badge, lenses, buckles and head lamps.
  function medallion(x,y,z,w,h,yaw,roll,rings,n=12,surface=0){
    function point(a,b,d){
      const X=a*w*cos(roll)-b*h*sin(roll),Y=b*h*cos(roll)+a*w*sin(roll)
      return [x+X*cos(yaw)+d*sin(yaw),y+Y,z-X*sin(yaw)+d*cos(yaw)]
    }
    const start=vertices
    for(let j=0;j<rings.length;j++){
      const [r,d,c]=rings[j]
      if(!r){
        const mid=v(point(0,0,d),c,surface)
        fan(mid,mid-n,n)
        continue
      }
      for(let i=0;i<n;i++){
        const a=tau*i/n,u=cos(a)*r,w=sin(a)*r
        v(point(u,w,d),c,surface,u,w)
      }
      if(j)ribbon(start+n*(j-1),start+n*j,n)
    }
  }
  function rod(c,a,b,ra,rb=ra,n=6){
    const [x,y,z]=a,[X,Y,Z]=b
    const axis=unit(X-x,Y-y,Z-z)
    const U=new T.Vector3().crossVectors(Math.abs(axis.y)>.94?forward:up,axis).normalize()
    const W=new T.Vector3().crossVectors(axis,U)
    const k=vertices
    for(let j=0;j<2;j++){
      for(let i=0;i<n;i++){
        const t=tau*i/n,r=j?rb:ra,u=r*cos(t),w=r*sin(t)
        v([(j?X:x)+U.x*u+W.x*w,(j?Y:y)+U.y*u+W.y*w,(j?Z:z)+U.z*u+W.z*w],c)
      }
    }
    ribbon(k,k+n,n)
    fan(v(a,c),k,n,-1)
    fan(v(b,c),k+n,n)
  }
  function finish(){
    if(vertices>limit||count>indices.length)throw new RangeError('Trader skin exceeds buffer capacity')
    const geometry=new T.BufferGeometry()
    for(const [name,list,size] of [['position',pos,3],['pigment',tint,3],['detail',detail,3],['link',joint,1]])
      geometry.setAttribute(name,new T.BufferAttribute(list.subarray(0,size*vertices),size,list===tint))
    geometry.setIndex(new T.BufferAttribute(indices.subarray(0,count),1))
    geometry.computeVertexNormals()
    // Include swinging hands, cargo and the end of a stride in culling.
    geometry.boundingSphere=new T.Sphere(new T.Vector3(0,1.16,0),1.86)
    return geometry
  }
  return {v,set,box,poly,loft,oval,rod,medallion,finish}
}
