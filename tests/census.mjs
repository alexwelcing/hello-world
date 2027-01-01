// Verify every county's featured property in the exact Wasm build.
// Read-only queries may never consume time or alter a save.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {landform} from '../src/plains/landform.js'
import {parcels} from '../src/plains/settlement.js'
import {district,districts} from '../src/plains/district.js'
const {objects}=JSON.parse(readFileSync('world/objects/editions/county-01.json'))
const c=await instantiate(readFileSync('engine/build/garden.wasm'))
const save=()=>Buffer.from(new Uint8Array(c.memory.buffer,c.garden_buffer(),c.garden_save()))
const farm=c.garden_farm,get=c.garden_get
const cell=a=>[((a>>15)&32767)-16384,(a&32767)-16384]
const world=landform(42)
const memory=c.memory.buffer.byteLength
c.garden_init(42,0)
const initial=save()
for(const [county,n] of [[0,1],[1001,1],[1,0],[1,4097],[7,-1]])assert.equal(farm(county,n),0)
const sample=new Set(),all=new Set(),styles=new Set(),times=[]
let sum=2166136261
for(let county=1;county<=1000;county++){
  const t=performance.now()
  for(let j=1;j<=64;j++){
    const a=farm(county,j)
    assert.ok(a>=0x40000000&&!all.has(a))
    all.add(a)
  }
  times.push(performance.now()-t)
  const n=1+(county*683)%4096
  const a=farm(county,n)
  sum=Math.imul(sum^a,16777619)>>>0
  sample.add(a)
}
assert.equal(sum,0x845423f6)
assert.equal(sample.size,1000)
assert.equal(all.size,64000)
assert.ok(save().equals(initial))
const claimed=new Set()
for(const [k,obj] of objects.entries()){
  const a=farm(k+1,1),[i,j]=cell(a)
  assert.deepEqual([i,j],obj.site)
  assert.ok(parcels(world,i,j).some(r=>r[0]==='house'))
  styles.add(district(i,j))
  assert.equal(c.garden_card(a),obj.slot)
  assert.ok(c.garden_step(a)&4)
  assert.equal(c.garden_address(k),a)
  const id=get(326+obj.slot)
  assert.ok(id>=1000000&&!claimed.has(id))
  claimed.add(id)
  const pose=212+9*(obj.slot-4)
  assert.equal(get(pose+1),obj.x)
  assert.equal(get(pose+3),obj.z)
  assert.ok(c.garden_step(55)&4)
}
assert.equal(c.garden_address(-1),1000)
assert.equal(c.garden_address(1000),0)
assert.equal(styles.size,districts.length)
const bytes=save()
c.garden_init(42,0)
assert.equal(c.garden_load(bytes.length),1)
assert.ok(bytes.equals(save()))
assert.equal(c.memory.buffer.byteLength,memory)
times.sort((a,b)=>a-b)
console.log('PASS Wasm census, 64000 unique mapped starts, 1000 placements and IDs, all districts, saved world restored',
 {trace:sum.toString(16),memory,bytes:bytes.length,pageP50ms:times[500],pageP95ms:times[950]})
