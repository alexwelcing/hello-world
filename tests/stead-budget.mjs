// Optional full survey of the 1,000 Farm 2 rooms in work-01. Measure
// the single merged opaque mesh. Excludes light baking, motes, the door,
// residents and movable objects. Run with node tests/stead-budget.mjs.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {hash} from '../src/plains/landform.js'
import {stead,steads} from '../src/plains/stead.js'
import {floorPlan} from '../src/buildings/plan.js'
import {fittings} from '../src/buildings/fittings.js'
import {joinery} from '../src/den/room-mesh.js'
import {shell} from '../src/den/room-walls.js'

const file=new URL('../world/objects/editions/work-01.json',import.meta.url)
const seen=new Set(),rows=[],counts=steads.map(()=>0)
for(const {site:[i,j]} of JSON.parse(readFileSync(file)).objects){
  const address=i+','+j
  if(seen.has(address))continue
  seen.add(address)
  const work=stead(i,j),seed=hash(i,j,42+4131)
  counts[work]++
  const start=performance.now()
  const extra=fittings(floorPlan(seed),work)
  const g=joinery(seed,39760)
  shell(g,true,extra.userData.trade)
  g.append(extra)
  extra.dispose()
  const mesh=g.geometry()
  const buildMs=performance.now()-start
  const bytes=mesh.index.array.byteLength+Object.values(mesh.attributes).reduce((n,b)=>n+b.array.byteLength,0)
  const triangles=mesh.index.count/3,vertices=mesh.attributes.position.count
  assert.ok(mesh.index.array instanceof Uint16Array)
  assert.ok(mesh.attributes.position.array.every(Number.isFinite))
  assert.ok(triangles<25000&&bytes<1000000,'Room budget exceeded at '+address)
  rows.push({bytes,vertices,triangles,buildMs})
  mesh.dispose()
}
assert.equal(rows.length,1000)
assert.ok(counts.every(n=>n>0))
const sites=Object.fromEntries(steads.map((name,i)=>[name,counts[i]]))
const report={}
for(const key of Object.keys(rows[0])){
  const values=rows.map(x=>x[key]).sort((a,b)=>a-b)
  const percentile=p=>values[Math.ceil(values.length*p)-1]
  report[key]={median:percentile(.5),p95:percentile(.95),max:percentile(1)}
}
console.log(JSON.stringify({sites,report},null,2))
