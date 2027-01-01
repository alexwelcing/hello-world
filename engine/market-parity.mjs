// Native FTLC emits one uninterrupted route. Wasm must match live, then
// from recorded commands while restoring at every transfer and in the yard.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {instantiate} from './host.mjs'

const native=execFileSync('build/market-test',['--trace'],{maxBuffer:32*1024*1024})
const calls=[]
const core=await instantiate(readFileSync('build/garden.wasm'),name=>calls.push(name))
const memory=core.memory.buffer,get=core.garden_get
const view=n=>Buffer.from(memory,core.garden_buffer(),n)
const save=()=>view(core.garden_save())
const first=592,last=718,market=512+2*65536+3*512,fields=market+12
const job=604,loaded=608,defaulted=603,walk=120
let frames=0,checks=0,reloads=0,pickup
calls.length=0
for(const replay of [false,true]){
  let offset=0,accepted=false,collected=false,settled=false,late=false
  core.garden_init(42,0)
  for(;;){
    const input=native.readUInt32LE(offset)
    offset+=4
    if(input===0xffffffff)break
    const events=native.readUInt32LE(offset),record=native.readUInt32LE(offset+4)
    offset+=8
    const actual=replay?core.garden_replay(input,record):core.garden_step(input)
    assert.equal(actual,events,'events at motor '+frames)
    assert.equal(core.garden_record()>>>0,record,'record at motor '+frames)
    for(let k=first;k<last;k++,offset+=4){
      const expected=native.readInt32LE(offset)
      assert.equal(get(k),expected,'motor '+frames+' field '+k)
    }
    frames++
    const size=native.readUInt32LE(offset)
    offset+=4
    if(!size)continue
    const expected=native.subarray(offset,offset+size)
    offset+=size
    assert.equal(expected.readUInt32LE(4),5)
    assert.ok(save().equals(expected),'native snapshot at motor '+frames)
    checks++
    if(get(job)===3&&!get(loaded))accepted=true
    if(get(loaded)&&get(walk)){
      assert.ok(accepted)
      collected=true
      pickup=expected
    }
    if(input===128&&(events&4)&&!get(job)){
      assert.ok(collected)
      settled=true
    }
    if(get(defaulted))late=true
    if(replay){
      core.garden_init(741,1)
      assert.equal(get(first),0)
      expected.copy(view(size))
      assert.equal(core.garden_load(size),1,'reload at motor '+frames)
      assert.ok(save().equals(expected),'reload changed a byte at motor '+frames)
      reloads++
    }
  }
  assert.equal(offset,native.length)
  assert.ok(accepted&&collected&&settled&&late)
}

// Corrupt a live, loaded freight visit, including the inserted ledger
// header and atlas offset. Every failure must preserve the later home save.
const prior=Buffer.from(save())
let rejected=0
for(const [off,value] of [[4,4],[market,0],[market+4,69],[market+8,0],
    [fields,0],[fields+4,6000],[fields+4*8,6],[fields+4*12,2],
    [fields+4*14,4097],[fields+4*15,2],[fields+4*24,17],[market+508,1]]){
  const damaged=Buffer.from(pickup)
  damaged.writeUInt32LE(value,off)
  let h=2166136261
  for(const x of damaged.subarray(16))h=Math.imul(h^x,16777619)
  damaged.writeUInt32LE(h>>>0,12)
  damaged.copy(view(damaged.length))
  assert.equal(core.garden_load(damaged.length),0,'invalid field at '+off)
  assert.ok(save().equals(prior))
  rejected++
}
core.garden_init(42,0)
assert.equal(core.garden_replay(90,native.readUInt32LE(8)^(1<<10)),-1)
assert.equal(core.memory.buffer,memory)
assert.deepEqual(calls,[])
console.log('PASS Mercy Switch parity',frames,'motors ×',last-first,'market fields, live and replayed Wasm,',
  checks,'byte-exact packets,',reloads,'restores,',rejected,'atomic rejections, no host calls or memory growth')
