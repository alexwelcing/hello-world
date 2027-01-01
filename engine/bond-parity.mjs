// Run from engine/. A single uninterrupted native trace is the reference
// for both live Wasm and interrupted, recorded-input Wasm.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {instantiate} from './host.mjs'

const data=execFileSync('build/bond-parity',{maxBuffer:32*1024*1024})
const calls=[]
const c=await instantiate(readFileSync('build/garden.wasm'),name=>calls.push(name))
const memory=c.memory.buffer,get=c.garden_get
const bytes=n=>Buffer.from(memory,c.garden_buffer(),n)
const save=()=>bytes(c.garden_save())
const frames=data.readUInt32LE()
const active=449,hasBonds=456,pip=464,brin=528,episodes=9,latest=24,end=592
let checkpoints=0,reloads=0,history
calls.length=0
for(const replay of [false,true]){
  let offset=4
  for(const flags of [0,2]){ // ordinary and NO_MEMORY control, same inputs
    c.garden_init(42,flags)
    const phases=new Set(),replies=new Set(),visits=new Set()
    let queued=false,transfer=false,different=false
    for(let t=0;t<frames;t++){
      const input=data.readUInt32LE(offset),events=data.readUInt32LE(offset+4)
      const record=data.readUInt32LE(offset+8)
      offset+=12
      if(input===6)assert.equal(c.garden_visit(),1)
      const intent=input===6?0:input
      const actual=replay?c.garden_replay(intent,record):c.garden_step(intent)
      assert.equal(actual,events,'events at motor '+t)
      assert.equal(c.garden_record()>>>0,record,'record at motor '+t)
      for(let k=active;k<end;k++,offset+=4){
        const expected=data.readInt32LE(offset),value=get(k)
        if(value!==expected)assert.equal(value,expected,'motor '+t+' field '+k)
      }
      if(get(active))phases.add(get(450))
      if(get(455))replies.add(get(455))
      if(get(458))queued=true
      const size=data.readUInt32LE(offset)
      offset+=4
      if(!size)continue
      const expected=data.subarray(offset,offset+size)
      offset+=size
      assert.ok(save().equals(expected),'native snapshot mismatch at motor '+t)
      checkpoints++
      if(get(pip+episodes)>0){
        visits.add(get(2))
        // Perception is directional, even for a shared encounter.
        if(get(pip+latest+3)!==get(brin+latest+3))different=true
        if(get(pip+latest+2)===2 && (get(pip+latest)&15)===15)transfer=true
        if(get(pip+episodes)>8)history=expected
      }
      if(replay){
        c.garden_init(947,1)
        assert.equal(get(hasBonds),0)
        expected.copy(bytes(size))
        assert.equal(c.garden_load(size),1,'restore at motor '+t)
        assert.ok(save().equals(expected),'re-export at motor '+t)
        reloads++
      }
    }
    assert.equal(get(2),2)
    if(flags){
      assert.equal(get(hasBonds),0)
      assert.equal(get(11),0)
      assert.equal(phases.size,0)
      assert.equal(visits.size,0)
    }else{
      assert.equal(phases.size,8)
      assert.ok(queued && replies.has(3) && replies.has(4),'queued gift, quarrel and repair')
      assert.deepEqual([...visits],[1,2])
      assert.ok(different && transfer && get(pip+episodes)>8 && get(brin+episodes)===get(pip+episodes))
    }
  }
  assert.equal(offset,data.length)
}

// Keep the committed control world intact if an imported relationship
// is internally inconsistent, even after both checksums were repaired.
function seal(packet){
  let h=2166136261
  for(const x of packet.subarray(16))h=Math.imul(h^x,16777619)
  packet.writeUInt32LE(h>>>0,12)
}
const before=Buffer.from(save())
let rejected=0
for(const start of [512,512+65536]){
  for(const [off,value] of [[248,2],[252,67],[256,101],[372,0],[524,0x80000000]]){
    const bad=Buffer.from(history),resident=bad.subarray(start,start+65536)
    resident.writeUInt32LE(value,off)
    seal(resident)
    seal(bad)
    bad.copy(bytes(bad.length))
    assert.equal(c.garden_load(bad.length),0)
    assert.ok(save().equals(before))
    rejected++
  }
}
// Changing only the queued-bid bit must cause recorded replay to diverge.
function arrive(){
  c.garden_init(42,0)
  assert.ok(c.garden_step(68)&4)
}
arrive()
assert.ok(c.garden_step(80)&4)
const queuedRecord=c.garden_record()
arrive()
assert.equal(c.garden_replay(80,queuedRecord^(1<<18)),-1)
assert.equal(c.memory.buffer,memory)
assert.deepEqual(calls,[])
console.log('PASS bond parity',frames*2,'native motor steps × 143 fields, live and replayed Wasm,',
  checkpoints,'exact snapshots,',reloads,'restores,',rejected,'atomic rejections, no host calls or growth')
