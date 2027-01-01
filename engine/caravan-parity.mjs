// Consume the native FTLC motor stream as it arrives, without keeping a
// full county and three trader frames per motor for an entire journey.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {instantiate} from './host.mjs'

const module=await WebAssembly.compile(readFileSync('build/garden.wasm'))
const calls=[]
const live=await instantiate(module,name=>calls.push(name))
const replay=await instantiate(module,name=>calls.push(name))
const liveMemory=live.memory.buffer,replayMemory=replay.memory.buffer
calls.length=0
live.garden_init(42,0)
replay.garden_init(42,0)

const first=592,end=848,stride=4*(2+end-first)
const phases=new Set()
let frames=0,restores=0
function save(core) {
  return Buffer.from(core.memory.buffer,core.garden_buffer(),core.garden_save())
}
function checkpoint() {
  const expected=save(live)
  assert.equal(expected.readUInt32LE(4),6)
  assert.ok(save(replay).equals(expected),'snapshot mismatch at motor '+frames)
  replay.garden_init(123,1)
  expected.copy(Buffer.from(replay.memory.buffer,replay.garden_buffer(),expected.length))
  assert.equal(replay.garden_load(expected.length),1,'restore at motor '+frames)
  assert.ok(save(replay).equals(expected),'restore changed a byte at motor '+frames)
  restores++
}
function motor(data,offset) {
  const intent=data.readInt32LE(offset),record=data.readUInt32LE(offset+4)
  if(!frames)assert.equal(intent,90)
  const events=live.garden_step(intent)
  assert.equal(live.garden_record()>>>0,record,'native record at motor '+frames)
  assert.equal(replay.garden_replay(intent,record),events,'replay events at motor '+frames)
  assert.equal(replay.garden_record()>>>0,record,'replay record at motor '+frames)
  const prior=phases.size
  offset+=8
  for(let k=first;k<end;k++,offset+=4){
    const expected=data.readInt32LE(offset)
    const actual=live.garden_get(k),resumed=replay.garden_get(k)
    if(actual!==expected)assert.equal(actual,expected,'live motor '+frames+' field '+k)
    if(resumed!==expected)assert.equal(resumed,expected,'replay motor '+frames+' field '+k)
    if(k===720||k===752||k===784)phases.add(k*256+expected)
  }
  // First encounter with each trader phase, then periodically at uneven
  // substeps, including trips where no one changes phase for many motors.
  if(++frames%997===0 || prior!==phases.size)checkpoint()
}

const child=spawn('build/caravan-test',['--trace'],{stdio:['ignore','pipe','inherit']})
const closed=once(child,'close')
let tail=Buffer.alloc(0)
for await(const chunk of child.stdout){
  const rows=tail.length ? Buffer.concat([tail,chunk]) : chunk
  let offset=0
  for(;offset+stride<=rows.length;offset+=stride)motor(rows,offset)
  tail=rows.subarray(offset)
}
const [code]=await closed
assert.equal(code,0,'native caravan test failed')
assert.equal(tail.length,0,'partial native frame')
// One whole day at motor speed, followed by twenty forced dawns.
assert.equal(frames,19020,'incomplete native route')
assert.equal(live.garden_get(first),22)
checkpoint()
assert.equal(live.memory.buffer,liveMemory)
assert.equal(replay.memory.buffer,replayMemory)
assert.deepEqual(calls,[])
console.log('PASS ROAD',frames,'native motors ×',end-first,'fields, live and replayed Wasm,',
  restores,'byte-exact restores, no host calls or memory growth')
