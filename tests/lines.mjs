import test from 'node:test'
import assert from 'node:assert/strict'
import {landform,SIZE} from '../src/plains/landform.js'
import {batch} from '../src/plains/mesh.js'
import {lane,road,lines} from '../src/plains/lines.js'

test('Lanes remain dry, gently curved, and outside the original homestead',()=>{
  for(const seed of [0,42,631,0xffffffff]){
    const world=landform(seed)
    for(const net of [-71245,-3,0,2,81239])for(const side of [-1,1]){
      for(const z of [-3299981.5,-100,-16,-.32,0,16,890.75,55433917]){
        const x=lane(world,net,side,z),[bank,width]=world.row(x,z)
        assert.ok((x-bank)*side-width>7)
        assert.ok(world.surface(x,z)>0)
        assert.ok(Math.abs(lane(world,net,side,z+.01)-x)<.0036)
        for(const d of [-4,-.8,0,.8,4])assert.ok(Math.abs(road(world,x+d,z)-d)<1e-7)
      }
    }
    for(let z=-24;z<=24;z++){
      for(let x=-24;x<=24;x++)assert.ok(Math.abs(road(world,x,z))>30)
    }
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const m=batch(i*SIZE,j*SIZE)
      lines(m,world,i,j,0)
      assert.equal(m.count,0)
    }
  }
})

test('Nearest signed lane agrees with a full search across watershed and tile boundaries',()=>{
  const world=landform(52)
  for(const id of [-55929,-1,0,1,19854]){
    for(const z of [-6041952.5,-16,16,611]){
      const candidates=[]
      for(let k=id-1;k<=id+1;k++)for(const s of [-1,1])candidates.push(lane(world,k,s,z))
      for(let u=-115;u<=115;u+=.25){
        const x=id*228+u
        const distance=Math.min(...candidates.map(v=>Math.abs(x-v)))
        assert.equal(Math.abs(road(world,x,z)),distance)
        assert.ok(Math.abs(Math.abs(road(world,x+.01,z+.01))-distance)<.014)
      }
    }
  }
})

function section(world,i,j,lod){
  const X=i*SIZE,Z=j*SIZE,m=batch(X,Z)
  lines(m,world,i,j,lod)
  if(!m.count)return []
  const g=m.finish()
  const p=g.attributes.position.array,c=g.attributes.pigment.array,I=g.index.array
  assert.ok(p.every(Number.isFinite))
  assert.ok(I.length/3<=(lod<2?1100:550))
  const cables=[],tops=[]
  // Both crossed strips must arrive at the same station in tile-local
  // Float32, including where a boundary splits a single sag segment.
  for(let k=0;k<I.length;k+=3){
    const a=3*I[k],b=3*I[k+1],d=3*I[k+2]
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const u=p[d]-p[a],v=p[d+1]-p[a+1],w=p[d+2]-p[a+2]
    assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>0)
    const t=I[k]*4
    assert.equal(c[t+3],1)
    const colour=c[t]*65536+c[t+1]*256+c[t+2]
    if(colour!==0x302924&&colour!==0x473c34)continue
    const mid=(a,b)=>[X+(p[a]+p[b])/2,(p[a+1]+p[b+1])/2,Z+(p[a+2]+p[b+2])/2]
    const start=mid(a,b),end=mid(d,I[k+5]*3)
    assert.ok(start[2]<end[2])
    for(const [x,y,z] of [start,end]){
      assert.ok(Math.max(Math.abs(x-X),Math.abs(z-Z))<=SIZE/2)
      assert.ok(y>world.surface(x,z))
    }
    ;(colour===0x302924?cables:tops).push([start,end])
    k+=3
  }
  assert.deepEqual(cables,tops)
  g.dispose()
  return cables
}

test('Four complete suspended wires per lane remain welded across mixed LOD tile edges',()=>{
  const world=landform(42)
  let eastWest=0,dips=0
  for(const [net,side,j0] of [[0,-1,-4],[1,1,-4],[-2,-1,-6],[82364,1,-1325219],[-66570,-1,1125465]]){
    const i0=Math.round((net*228+side*67)/SIZE)
    const start=(j0-.5)*SIZE,end=start+8*SIZE
    const nodes=new Map()
    function joint(p){
      const id=p.join(',')
      if(!nodes.has(id))nodes.set(id,{p})
      return nodes.get(id)
    }
    for(let i=i0-1;i<=i0+1;i++)for(let j=j0;j<j0+8;j++){
      const wires=section(world,i,j,0)
      // Equality of the complete paths covers every adjacent tier pairing.
      for(const lod of [1,2,3])assert.deepEqual(section(world,i,j,lod),wires)
      for(const [a,b] of wires){
        const left=joint(a),right=joint(b)
        assert.equal(left.next,undefined)
        assert.equal(right.prev,undefined)
        left.next=b;right.prev=a
      }
    }
    let entries=0,exits=0
    for(const {p:[x,y,z],next,prev} of nodes.values()){
      if(z===start){entries++;continue}
      if(z===end){exits++;continue}
      assert.ok(next&&prev,'a wire may end only on the outside of the sampled region')
      if(Number.isInteger(x/SIZE+.5))eastWest++
      if(y<prev[1]+(next[1]-prev[1])*(z-prev[2])/(next[2]-prev[2])-.005)dips++
    }
    assert.equal(entries,4)
    assert.equal(exits,4)
  }
  assert.ok(eastWest>0)
  assert.ok(dips>200)
})

test('Pole, rail, glass, and wire geometry reproduces on return',()=>{
  const world=landform(42)
  function build(i,j,lod){
    const m=batch(i*SIZE,j*SIZE)
    lines(m,world,i,j,lod)
    return m.finish()
  }
  const first=build(2,0,0),distant=build(-139,317,3),later=build(2,0,0),far=build(2,0,3)
  assert.ok(first.index.count>far.index.count)
  for(const name of ['position','pigment']){
    assert.deepEqual(first.attributes[name].array,later.attributes[name].array)
  }
  assert.deepEqual(first.index.array,later.index.array)
  for(const g of [first,distant,later,far])g.dispose()
})
