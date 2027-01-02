// Exercise the complete save buffer with real survey addresses. This is a
// stress test, independent of the renderer and browser persistence layer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {validSnapshotSize} from '../src/journal.js'

const core=await instantiate(readFileSync('engine/build/garden.wasm'))
const initial=core.memory.buffer.byteLength
const address=(i,j)=>0x40000000|((i+16384)<<15)|(j+16384)
const limit=4096,header=133120,stride=540,first=address(3,11)
const save=()=>{
  const size=core.garden_save()
  assert.ok(validSnapshotSize(size))
  return Buffer.from(core.memory.buffer,core.garden_buffer(),size)
}
const leave=()=>assert.ok(core.garden_step(55)&4)
core.garden_init(42,0)
assert.ok(core.garden_step(first)&4)
const original=Buffer.from(save().subarray(header))
assert.equal(original.length,stride)
leave()
let sites=1,scanned=0
for(let i=1;i<=1024&&sites<=limit;i++){
  for(let j=-1024;j<0&&sites<=limit;j++){
    scanned++
    const event=core.garden_step(address(i,j))
    if(!(event&4))continue
    assert.equal(event&64,sites===limit?64:0)
    sites++
    if(sites<=limit)leave()
  }
}
assert.equal(sites,limit+1)
assert.equal(core.garden_get(120),0,'full atlas should stop before replacing a visited site')
const full=Buffer.from(save())
assert.equal(full.length,header+stride*limit)
assert.equal(full.readUInt32LE(132620),limit)
assert.ok(full.subarray(header,header+stride).equals(original),'earliest farm changed while away')
core.garden_init(777,1)
const start=performance.now()
assert.equal(core.garden_load(full.length),1)
const restored=performance.now()
const bytes=save()
const saved=performance.now()
assert.ok(bytes.equals(full),'full atlas changed on restore')
assert.ok(core.garden_step(first)&4)
assert.ok(core.garden_get(120)>0,'a full atlas must still let residents return to existing sites')
assert.equal(save().length,full.length)
assert.equal(core.memory.buffer.byteLength,initial)
console.log('PASS full atlas, refused overflow, revisited first farm, unchanged Wasm memory',
  {sites:limit,scanned,bytes:full.length,memory:initial,loadMs:restored-start,saveMs:saved-restored})

// Grow the real maximum-size atlas in place. The insertion point is
// between the header and the first patch, never in the resident packets.
leave()
const baseline=Buffer.from(save())
assert.ok(core.garden_step(90)&4)
const world=Buffer.from(save())
assert.equal(world.readUInt32LE(4),6)
assert.equal(world.length,header+512+9216+stride*limit)
assert.ok(world.subarray(header+512+9216).equals(baseline.subarray(header)),
  'opening the economy changed physical farm records')
core.garden_init(42,0)
assert.equal(core.garden_load(world.length),1)
assert.ok(save().equals(world))
assert.equal(core.garden_get(718),1)
assert.equal(core.memory.buffer.byteLength,initial)
console.log('PASS the full 4,096-site atlas with merchants and 1,000 counties retained in',world.length,'bytes')

// Activate all addresses after a full legacy import. This catches a
// household slot keyed by visit order rather than the atlas patch index.
for(let slot=limit-1;slot>=0;slot--){
  const location=core.garden_address(slot)
  assert.ok(core.garden_step(location)&4)
  assert.equal(core.garden_get(849),location)
  assert.equal(core.garden_get(851),1)
  leave()
}
assert.ok(core.garden_step(91)&4)
assert.ok(core.garden_step(first)&4)
assert.equal(core.garden_get(851),2)
const families=Buffer.from(save())
assert.equal(families.readUInt32LE(4),9)
const startFamilies=header+512+9216+512+4092+9216+stride*limit
assert.equal(families.length,startFamilies+108*limit)
for(let n=0;n<limit;n++){
  const offset=startFamilies+108*n
  assert.equal(families.readUInt32LE(offset),n?1:2)
  assert.equal(families.readUInt32LE(offset+4),2)
}
core.garden_init(777,1)
assert.equal(core.garden_load(families.length),1)
assert.ok(save().equals(families))
assert.equal(core.garden_get(849),first)
assert.equal(core.memory.buffer.byteLength,initial)
assert.ok(initial<=16384000)
console.log('PASS 4,096 active household records, 8,192 farm residents, dawn and homecoming,',
  families.length,'bytes, unchanged Wasm memory',initial)
