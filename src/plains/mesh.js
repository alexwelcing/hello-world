import * as T from 'three'

// Batches have a single material and local coordinates. The four channels
// encode sRGB pigment and either a prop type or the terrain road field.
export function batch(x,z){
  const p=[],c=[],indices=[]
  let kind=0
  function point(a,color,code=kind){
    const index=c.length/4
    p.push(a[0]-x,a[1],a[2]-z)
    c.push((color>>16)&255,(color>>8)&255,color&255,code)
    return index
  }
  function tri(a,b,d,color){
    const u=point(a,color)
    point(b,color);point(d,color)
    indices.push(u,u+1,u+2)
  }
  function quad(a,b,d,e,color){
    const u=point(a,color)
    point(b,color);point(d,color);point(e,color)
    indices.push(u,u+1,u+2,u,u+2,u+3)
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('pigment',new T.Uint8BufferAttribute(c,4,false))
    g.setIndex(indices)
    g.computeBoundingSphere()
    return g
  }
  return {point,tri,quad,indices,finish,set kind(k){kind=k},get count(){return c.length/4}}
}
export function blend(a,b,t){
  function chan(shift){
    const x=(a>>shift)&255
    return (x+(((b>>shift)&255)-x)*t+.5)|0
  }
  return (chan(16)<<16)|(chan(8)<<8)|chan(0)
}

// The camera usually sits *inside* the largest ground batch. Partition only
// its indices so WebGL can reject work behind and beside the viewer without
// duplicating a single vertex. Objects crossing a bin extend its bounds.
export function partitions(g,mat,split){
  if(!split)return new T.Mesh(g,mat)
  const group=new T.Group()
  const p=g.attributes.position.array,idx=g.index.array
  const bins=Array.from({length:16},()=>[])
  const bin=x=>Math.max(0,Math.min(3,Math.floor(x/8+2)))
  for(let k=0;k<idx.length;k+=3){
    const a=3*idx[k],b=3*idx[k+1],c=3*idx[k+2]
    const i=bin((p[a]+p[b]+p[c])/3)
    const j=bin((p[a+2]+p[b+2]+p[c+2])/3)
    bins[j*4+i].push(idx[k],idx[k+1],idx[k+2])
  }
  const point=new T.Vector3()
  for(const list of bins){
    if(!list.length)continue
    const part=new T.BufferGeometry(),bounds=new T.Box3()
    for(const [name,a] of Object.entries(g.attributes))part.setAttribute(name,a)
    part.setIndex(list)
    for(const k of list)bounds.expandByPoint(point.fromArray(p,3*k))
    part.boundingBox=bounds
    part.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
    group.add(new T.Mesh(part,mat))
  }
  return group
}

// Count shared GPU buffer data once. Render targets, driver-side metadata,
// living subjects and simulation storage are outside this measurement.
export function vertexBytes(objects){
  const seen=new Set()
  let bytes=0
  for(const obj of objects)obj.traverse(({geometry:g})=>{
    if(!g)return
    for(const a of [g.index,...Object.values(g.attributes)]){
      if(!seen.has(a)){bytes+=a.array.byteLength;seen.add(a)}
    }
  })
  return bytes
}
