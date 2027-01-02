// Replay the native farm trace on a second Wasm instance. Restore that
// instance on new behaviours and at uneven intervals within ongoing work.
import {strict as assert} from 'node:assert'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {instantiate} from './host.mjs'

const module=await WebAssembly.compile(readFileSync('build/garden.wasm'))
const calls=[]
const live=await instantiate(module,name=>calls.push(name))
const resumed=await instantiate(module,name=>calls.push(name))
const memory=[live.memory.buffer,resumed.memory.buffer]
calls.length=0
for(const core of [live,resumed])core.garden_init(42,0)
const first=592,end=960,width=4*(2+end-first)
const actions=new Set(),addresses=new Set()
let frames=0,restores=0
function save(core){
  return Buffer.from(core.memory.buffer,core.garden_buffer(),core.garden_save())
}
function restore(){
  const bytes=save(live)
  assert.equal(bytes.readUInt32LE(4),live.garden_get(1365)?9:7)
  assert.ok(bytes.equals(save(resumed)),'save mismatch at motor '+frames)
  resumed.garden_init(263,1)
  bytes.copy(Buffer.from(resumed.memory.buffer,resumed.garden_buffer(),bytes.length))
  assert.equal(resumed.garden_load(bytes.length),1,'restore at motor '+frames)
  assert.ok(bytes.equals(save(resumed)),'restore changed a byte at motor '+frames)
  ++restores
}
function step(data,offset){
  const intent=data.readInt32LE(offset),word=data.readUInt32LE(offset+4)
  const events=live.garden_step(intent)
  assert.equal(live.garden_record()>>>0,word,'native decision at motor '+frames)
  assert.equal(resumed.garden_replay(intent,word),events,'replayed decision at motor '+frames)
  assert.equal(resumed.garden_record()>>>0,word)
  for(let k=first;k<end;k++){
    const expected=data.readInt32LE(offset+8+4*(k-first))
    const a=live.garden_get(k),b=resumed.garden_get(k)
    if(a!==expected)assert.equal(a,expected,'live motor '+frames+' field '+k)
    if(b!==expected)assert.equal(b,expected,'replayed motor '+frames+' field '+k)
  }
  frames++
  const prior=actions.size+addresses.size
  if(live.garden_get(848)){
    addresses.add(live.garden_get(849))
    for(const base of [864,896])actions.add(base*32+live.garden_get(base+2))
  }
  if(live.garden_get(952)&&(intent||frames%727===0||prior!==actions.size+addresses.size))restore()
}

const child=spawn('build/household-test',['--trace'],{stdio:['ignore','pipe','inherit']})
const closed=once(child,'close')
let tail=Buffer.alloc(0)
for await(const data of child.stdout){
  const chunk=tail.length?Buffer.concat([tail,data]):data
  let offset=0
  for(;offset+width<=chunk.length;offset+=width)step(chunk,offset)
  tail=chunk.subarray(offset)
}
assert.equal((await closed)[0],0,'native household test failed')
assert.equal(tail.length,0,'partial native frame')
assert.ok(addresses.size&&actions.size>2&&restores>1,'missing household observations')
restore()
assert.equal(live.memory.buffer,memory[0])
assert.equal(resumed.memory.buffer,memory[1])
assert.deepEqual(calls,[])
console.log('PASS HOME',frames,'native motors ×',end-first,'fields, live and replayed Wasm,',
  restores,'byte-exact restores, no host calls or memory growth')
