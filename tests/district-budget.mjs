// Optional full-edition geometry audit. Run with node tests/district-budget.mjs.
// Measures the opaque plot and rotor buffers only. Terrain, residents,
// interiors, textures and the renderer's other allocations are excluded.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {batch} from '../src/plains/mesh.js'
import {landform,SIZE} from '../src/plains/landform.js'
import {farm} from '../src/plains/settlement.js'
import {district,districts} from '../src/plains/district.js'

const world=landform(42)
const count=Array(districts.length).fill(0),near=[],far=[]
const url=new URL('../world/objects/editions/county-01.json',import.meta.url)
const {objects}=JSON.parse(readFileSync(url))
const seen=new Set()
for(const {site:[i,j]} of objects){
  if(seen.has(i+','+j))continue
  seen.add(i+','+j)
  count[district(i,j)]++
  for(const lod of [1,2]){
    const mesh=batch(i*SIZE,j*SIZE)
    const start=performance.now()
    const fans=farm(mesh,world,i,j,lod)
    const groups=[mesh.finish(),...fans.map(f=>f.g)]
    const buildMs=performance.now()-start
    let triangles=0,bytes=0,vertices=0
    for(const g of groups){
      const p=g.attributes.position.array,I=g.index.array
      assert.ok(p.length>0&&Number.isFinite(g.boundingSphere.radius))
      triangles+=I.length/3
      vertices+=p.length/3
      bytes+=I.byteLength+p.byteLength+g.attributes.pigment.array.byteLength
      for(let k=0;k<I.length;k+=3){
        const a=3*I[k],b=3*I[k+1],d=3*I[k+2]
        const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
        const u=p[d]-p[a],v=p[d+1]-p[a+1],w=p[d+2]-p[a+2]
        const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
        if(!(nx*nx+ny*ny+nz*nz>0))assert.fail('Collapsed triangle '+k/3+' at '+i+','+j+' tier '+lod)
      }
      g.dispose()
    }
    const samples=lod===1?near:far
    samples.push({buildMs,triangles,bytes,vertices})
  }
}
assert.equal(seen.size,1000)
assert.ok(count.every(n=>n>0))
function stats(rows){
  const result={}
  for(const key of Object.keys(rows[0])){
    const sorted=rows.map(d=>d[key]).sort((a,b)=>a-b)
    const percentile=p=>sorted[Math.ceil(p*sorted.length)-1]
    result[key]={median:percentile(.5),p95:percentile(.95),max:percentile(1)}
  }
  return result
}
const sites=Object.fromEntries(districts.map((d,i)=>[d,count[i]]))
console.log(JSON.stringify({sites,near:stats(near),far:stats(far)},null,2))
