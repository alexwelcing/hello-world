// Run from engine/ with build/{practice-parity,garden.wasm}. Compare all
// raw, signed pose channels, including after a reload with a queued input.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {instantiate} from './host.mjs'

const data=execFileSync('build/practice-parity',{maxBuffer:4*1024*1024})
const calls=[]
const c=await instantiate(readFileSync('build/garden.wasm'),name=>calls.push(name))
const mem=c.memory.buffer
const get=c.garden_get
const bytes=n=>Buffer.from(mem,c.garden_buffer(),n)
const save=()=>Buffer.from(bytes(c.garden_save()))
const frames=data.readUInt32LE()
let restores=0
calls.length=0
for(const replay of [false,true]){
  let offset=4
  c.garden_init(42,0)
  const seen=[new Set(),new Set()],auto=[false,false]
  for(let t=0;t<frames;t++){
    const intent=data.readUInt32LE(offset),record=data.readUInt32LE(offset+4)
    offset+=8
    const result=replay?c.garden_replay(intent,record):c.garden_step(intent)
    assert.ok(result>=0&&c.garden_record()>>>0===record,'record mismatch at '+t)
    for(const [i,b] of [336,392].entries()){
      if(get(b+1)===2)seen[i].add(get(b))
      if(t>2300&&get(b+6))auto[i]=true
    }
    if(replay&&(t%29===0||get(343)||get(399))){
      const snapshot=save()
      c.garden_init(123,1)
      assert.equal(get(368),0)
      snapshot.copy(bytes(snapshot.length))
      assert.equal(c.garden_load(snapshot.length),1,'restore at '+t)
      restores++
    }
    for(let k=336;k<448;k++,offset+=4){
      const expected=data.readInt32LE(offset)
      if(get(k)!==expected)assert.equal(get(k),expected,'motor '+t+' field '+k)
    }
  }
  for(const moves of seen)assert.deepEqual([...moves].sort(),[1,2,3,4])
  assert.deepEqual(auto,[true,true])
  assert.ok(save().equals(data.subarray(offset)),'snapshot differs from FTLC')
}
assert.equal(c.memory.buffer,mem)
assert.deepEqual(calls,[])

// Repair both checksums. A plausible-looking save with an invalid credit,
// impossible timestamp or bogus completion must fail without mutation.
const valid=save()
function checksum(b){
  let h=2166136261
  for(const x of b.subarray(16))h=Math.imul(h^x,16777619)
  b.writeUInt32LE(h>>>0,12)
}
let rejected=0
for(const base of [512,512+65536]){
  for(const [word,v] of [[0,-1],[1,10000001],[4,30000000],[5,7],[6,0],[7,get(0)+1],[8,3]]){
    const bad=Buffer.from(valid)
    bad.writeInt32LE(v,base+208+4*word)
    checksum(bad.subarray(base,base+65536))
    checksum(bad)
    bad.copy(bytes(bad.length))
    assert.equal(c.garden_load(bad.length),0)
    assert.ok(save().equals(valid))
    rejected++
  }
}
c.garden_init(42,0)
assert.equal(c.garden_replay(67,data.readUInt32LE(8)^1),-1)
c.garden_init(42,0)
assert.ok(c.garden_step(67)&4)
c.garden_step(0)
function rejectEdits(change){
  const original=save(),bad=Buffer.from(original)
  change(bad)
  checksum(bad)
  bad.copy(bytes(bad.length))
  assert.equal(c.garden_load(bad.length),0)
  assert.ok(save().equals(original))
  rejected++
}
rejectEdits(bad=>{
  // The bonus on a first double cannot pay for its own unlock.
  const r=bad.subarray(512,512+65536)
  ;[0,1,0,0,2,4,2,0,2].forEach((v,j)=>r.writeInt32LE(v,208+4*j))
  checksum(r)
})
assert.ok(c.garden_step(60)&4)
for(let t=0;t<10;t++)c.garden_step(0)
assert.equal(get(337),2)
rejectEdits(bad=>bad.writeInt32LE(179,132944+8))
rejectEdits(bad=>bad.writeInt32LE(5,132944+12))
console.log('PASS',frames,'motor frames × 112 move and pose words, FTLC vs live and replayed Wasm,',
  restores,'restores,',rejected,'invalid saves rejected atomically, no memory growth or host calls')
