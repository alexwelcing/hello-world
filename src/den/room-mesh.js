// Geometry stays in threshold coordinates throughout the lighting bake.
// Each surface carries metre-scale grain coordinates and a material code.
// All the joinery, textiles, pottery and ironwork share one index buffer.
import * as T from 'three'
import {stream} from '../plains/landform.js'
export {blend} from '../plains/mesh.js'
export const WOOD=0, PAINT=1, LIME=2, IRON=3, GLAZE=4, CLOTH=5, GLASS=6,
  COALS=7, FLAME=8, BRAID=9, QUILT=10, STONE=11, ENDGRAIN=12
export const TAU=2*Math.PI
const {cos,sin,hypot}=Math
function grow(a){
  const out=new a.constructor(a.length*2)
  out.set(a)
  return out
}
export function joinery(seed=42,capacity=4096){
  // Reserve room for the expected shell or door before adding hundreds
  // of slats. Unknown supplementary floor plans can grow independently.
  let values=new Float32Array(capacity*3),pigments=new Uint8Array(capacity*4)
  let grain=new Float32Array(capacity*2),indices=new Uint32Array(capacity*4)
  let count=0,used=0
  function write(x,y,z,color,kind,u,v){
    const n=count++,a=n*3,b=n*4
    if(a===values.length){values=grow(values);pigments=grow(pigments);grain=grow(grain)}
    values[a]=x;values[a+1]=y;values[a+2]=z
    pigments[b]=color>>16;pigments[b+1]=color>>8&255;pigments[b+2]=color&255;pigments[b+3]=kind
    grain[n*2]=u;grain[n*2+1]=v
    return n
  }
  function connect(a,b,c){
    if(used+3>indices.length)indices=grow(indices)
    indices[used++]=a;indices[used++]=b;indices[used++]=c
  }
  const raw=stream(seed^31728),rnd=(a=0,b=1)=>a+(b-a)*raw()
  // Rotating the local x axis around Y gives a consistent inward normal
  // for all four walls. Frame origins and material grain rotate together.
  function frame(x0=0,z0=0,angle=0){
    const c=cos(angle),s=sin(angle)
    const transform=(x,y,z)=>[x0+x*c+z*s,y,z0+z*c-x*s]
    function vertex([x,y,z],color,kind=WOOD,u=0,v=0){
      return write(x0+x*c+z*s,y,z0+z*c-x*s,color,kind,u,v)
    }
    function face(i,j,k,l){connect(i,j,k);connect(i,k,l)}
    function quad(a,b,d,e,color,kind=WOOD,w=1,h=1,u=0,v=0){
      const i=vertex(a,color,kind,u,v)
      vertex(b,color,kind,u+w,v)
      vertex(d,color,kind,u+w,v+h)
      vertex(e,color,kind,u,v+h)
      face(i,i+1,i+2,i+3)
    }
    function tri(a,b,d,color,kind=WOOD){
      const n=vertex(a,color,kind)
      vertex(b,color,kind,.12,0)
      vertex(d,color,kind,.13,.13)
      connect(n,n+1,n+2)
    }
    // Full dimensions, roll about the local Z axis. The long axis of
    // every board determines the direction of its own wood fibres.
    function box(x,y,z,w,h,d,color,kind=WOOD,roll=0){
      const cs=cos(roll),sn=sin(roll),u=rnd(0,7),v=rnd(0,5)
      const corner=(i,j,k)=>[x+(i*w*cs-j*h*sn)*.5,y+(i*w*sn+j*h*cs)*.5,z+k*d*.5]
      function panel(a,b,c,e,A,B){
        if(A>=B)quad(a,b,c,e,color,kind,A,B,u,v)
        else quad(a,e,c,b,color,kind,B,A,u,v)
      }
      for(const r of [-1,1]){
        panel(corner(-1,-1,r),corner(1,-1,r),corner(1,1,r),corner(-1,1,r),w,h)
        panel(corner(-1,r,-1),corner(1,r,-1),corner(1,r,1),corner(-1,r,1),w,d)
        panel(corner(r,-1,-1),corner(r,-1,1),corner(r,1,1),corner(r,1,-1),d,h)
      }
    }
    // Tubes, sheet-metal collars and chair spindles share the same
    // orthogonal ring construction for any pair of endpoints.
    function rod(a,b,r,color,kind=WOOD,R=r,n=9){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
      const len=hypot(dx,dy,dz)||1,d=hypot(dx,dz)
      const ux=d?dz/d:1,uz=d?-dx/d:0
      const vx=dy*uz/len,vy=(dz*ux-dx*uz)/len,vz=-dy*ux/len
      const start=count
      for(let j=0;j<2;j++)for(let i=0;i<n;i++){
        const v=i*TAU/n,k=j?R:r,x=cos(v)*k,y=sin(v)*k,o=j?b:a
        vertex([o[0]+x*ux+y*vx,o[1]+y*vy,o[2]+x*uz+y*vz],color,kind,j*len,v*k)
      }
      for(let i=0;i<n;i++){
        const a=start+i,b=start+(i+1)%n
        face(a,b,b+n,a+n)
        if(i&&i<n-1){connect(start,a,b);connect(start+n,b+n,a+n)}
      }
    }
    function lathe(x,y,z,rows,color,kind=GLAZE,n=18){
      for(let j=0;j<rows.length;j++){
        const [h,r,c=color,k=kind]=rows[j],start=count
        for(let i=0;i<=n;i++){
          const a=i*TAU/n
          vertex([x+r*sin(a),y+h,z+r*cos(a)],c,k,a*r,h)
          if(i&&j){const t=start+i;face(t-n-2,t-n-1,t,t-1)}
        }
      }
    }
    function arc(x,y,z,rx,ry,a,b,gauge,color,kind=IRON,n=12){
      let last
      for(let i=0;i<=n;i++){
        const t=a+(b-a)*i/n,p=[x+rx*cos(t),y+ry*sin(t),z]
        if(i)rod(last,p,gauge,color,kind,gauge,5)
        last=p
      }
    }
    // Cloth folds, worn seat surfaces and woven bands. u,v include
    // endpoints so adjoining panels meet without a hairline crack.
    // Optional nonuniform rows concentrate faces at a join or turned edge
    // without stretching the material coordinates along the flat centre.
    function cloth(m,rows,point,color,kind=CLOTH,w=1,h=1){
      const n=Array.isArray(rows)?rows.length-1:rows
      for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
        const u=i/m,v=Array.isArray(rows)?rows[j]:j/n
        const a=vertex(point(u,v),typeof color==='function'?color(u,v):color,kind,u*w,v*h)
        if(i&&j)face(a-m-2,a-m-1,a,a-1)
      }
    }
    return {box,quad,tri,rod,arc,lathe,cloth,rnd,at:(x,z,a=0)=>{
      const [X,,Z]=transform(x,0,z)
      return frame(X,Z,angle+a)
    }}
  }
  // Remote residences can supply an existing static builder. Keep its
  // metre coordinates for the same contact and cast-light bake. Ordinary
  // landscape batches have no UVs so use continuous timber coordinates.
  function append(g){
    const offset=count
    const {position:p,pigment:c,grainUV:uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const color=c.getX(i)<<16|c.getY(i)<<8|c.getZ(i)
      write(x,y,z,color,uv?c.getW(i):WOOD,uv?uv.getX(i):x+z,uv?uv.getY(i):y+.17*x-.28*z)
    }
    const ix=g.index.array
    for(let j=0;j<ix.length;j+=3)connect(offset+ix[j],offset+ix[j+1],offset+ix[j+2])
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(values.slice(0,count*3),3))
    g.setAttribute('pigment',new T.BufferAttribute(pigments.slice(0,count*4),4))
    g.setAttribute('grainUV',new T.BufferAttribute(grain.slice(0,count*2),2))
    g.setIndex(new T.BufferAttribute(count<65535?new Uint16Array(indices.subarray(0,used)):indices.slice(0,used),1))
    return g
  }
  return {...frame(),geometry,append,get indexCount(){return used}}
}
