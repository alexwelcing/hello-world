// Save files created with b3100abc, before the shipment ledger. Exercise an
// old day at home and a crate in both paws. No copy of the old engine needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {instantiate} from '../engine/host.mjs'
const c=await instantiate(readFileSync('engine/build/garden.wasm'))
const {garden_step:step,garden_get:g,garden_farm:farm}=c
const save=()=>{
  const n=c.garden_save()
  return Buffer.from(new Uint8Array(c.memory.buffer,c.garden_buffer(),n))
}
function load(data,valid=true){
  new Uint8Array(c.memory.buffer,c.garden_buffer(),data.length).set(data)
  assert.equal(c.garden_load(data.length),Number(valid))
  if(valid)assert.deepEqual(save(),data)
}
const act=i=>assert.ok(step(i)&4,'input '+i)
function wait(field,value){
  for(let i=0;i<2400&&g(field)!==value;i++)step(0)
  assert.equal(g(field),value,'field '+field)
}
function legacy(name,schema){
  const data=gunzipSync(readFileSync('engine/fixtures/'+name+'.ftlc.gz'))
  assert.equal(data.readUInt32LE(4),schema)
  c.garden_init(913,0)
  load(data)
  assert.equal(g(1348),0)
  assert.equal(g(1370),0)
}
legacy('house-v7',7)
const fruit=g(852)
for(let j=0;j<3;j++)step(0)
assert.equal(save().readUInt32LE(4),9)
load(save())
legacy('yard-v8',8)
assert.equal(g(986),1)
act(168);wait(986,3);wait(978,4)
assert.equal(g(1370),1)
assert.equal(g(1371),2)
load(save())
act(55);act(farm(921,4))
assert.equal(g(852),fruit+1)
assert.equal(g(1378),1)
wait(1354,1)
const canonical=save()
load(canonical)
function checksum(data,start,end){
  let hash=2166136261
  for(let k=start;k<end;k++)hash=Math.imul(hash^data[k],16777619)
  data.writeUInt32LE(hash>>>0,start-4)
}
// Recompute all three checksums so these fail on meaning, not on the digest.
function reject(edit){
  const b=Buffer.from(canonical)
  for(let i=0;i<2;i++){
    const resident=512+i*65536,book=resident+54800
    assert.equal(b.toString('ascii',book,book+4),'HLP1')
    assert.equal(b.readUInt32LE(book+8),2)
    edit(b,book+12,i)
    checksum(b,resident+16,resident+65536)
  }
  checksum(b,16,b.length)
  load(b,false)
  assert.deepEqual(save(),canonical)
}
reject((b,k)=>b.writeUInt32LE(2,k+32)) // reply to self
reject((b,k)=>b.writeUInt32LE(1,k+36+20)) // same helper for both episodes
reject((b,k,i)=>{if(i)b.writeUInt32LE(444,k+16)}) // incompatible witness
reject((b,k)=>b.writeUInt32LE(5000,k+8)) // nonexistent atlas slot
act(55);act(farm(921,4))
assert.equal(g(852),fruit+1)
assert.equal(g(1370),1)
console.log('PASS original v7 and in-flight v8, one settlement, four invalid memory edits rejected atomically')
