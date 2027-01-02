// Native FTLC emits one uninterrupted route. Wasm must match live, then
// from recorded commands while restoring at every transfer and in the yard.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {instantiate} from './host.mjs'
import {validSnapshotSize} from '../src/journal.js'

const native=execFileSync('build/market-test',['--trace'],{maxBuffer:32*1024*1024})
const calls=[]
const core=await instantiate(readFileSync('build/garden.wasm'),name=>calls.push(name))
const memory=core.memory.buffer,get=core.garden_get
const view=n=>Buffer.from(memory,core.garden_buffer(),n)
const save=()=>view(core.garden_save())
const first=592,last=848,market=512+2*65536+3*512,fields=market+12
const road=market+512,home=road+9216,sites=home+512,yard=sites+4092,marks=yard+9216
const lengths=new Set()
for(const base of [market,road,home,sites,yard,marks]){
  const stride=base>=sites?648:540
  for(let count=0;count<=4096;count++){
    const size=base+count*stride
    assert.ok(validSnapshotSize(size)&&!lengths.has(size))
    lengths.add(size)
  }
  for(const size of [base-1,base+1,base+4097*stride])assert.equal(validSnapshotSize(size),false)
}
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
    assert.equal(expected.readUInt32LE(4),get(1365)?9:get(952)?7:6)
    assert.ok(validSnapshotSize(size))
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
// Pin the packet layout independently of C struct padding. Include the far
// ends of the merchant and county arrays to catch short validation loops.
const caravan=road+24,trader=caravan+4*10,stride=4*34,county=trader+3*stride
assert.deepEqual([8,12,16,20].map(off=>pickup.readUInt32LE(road+off)),[10,34,8,1000])
assert.equal(pickup.toString('ascii',home,home+4),'HOME')
assert.equal(pickup.readUInt32LE(4),9)
const family=home+20,farms=marks+2*540
assert.deepEqual([8,12,16].map(off=>pickup.readUInt32LE(home+off)),[67,27,2])
assert.equal(pickup.length,farms+2*108)
let rejected=0
for(const [off,value,width=4] of [[4,4],[4,5],[market,0],[market+4,69],[market+8,0],
    [fields,0],[fields+4,6000],[fields+4*8,6],[fields+4*12,2],
    [fields+4*14,4097],[fields+4*15,2],[fields+4*24,17],[market+508,1],
    [road,0],[road+4,2],[road+8,0],[road+12,0],[road+16,7],[road+20,999],
    [caravan,0],[caravan+4,0xffffffff],[caravan+4*7,1001],
    [trader,8],[trader+4*2,0],[trader+4*3,1001],[trader+4*4,4097],
    [trader+4*6,7],[trader+stride+4*7,1001],[trader+stride+4*28,1001],
    [trader+2*stride+4*33,25],[county,32,1],[county+4,221,1],
    [county+5,8,1],[county+999*8+6,13,1],[home-4,1],
    [home,0],[home+4,2],[home+8,0],[home+12,0],[home+16,4097],
    [family,0],[family+4,4097],[family+8,0xffffffff],[family+16*4,0],
    [family+17*4,0x7fffffff],[family+42*4,0x7fffffff],
    [sites-4,1],[sites,3],[yard,0],[yard+8,999],[marks-4,1],[marks,3],[farms+2*4,1000],[farms+10*4,1001],
    [farms+108+6*4,999],[farms+108+23*4,1000],
    [farms+108+24*4,0x80000000],[farms+108+25*4,0x80000000],[farms+108+26*4,0x80000000]]){
  const damaged=Buffer.from(pickup)
  damaged.writeUIntLE(value,off,width)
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
// Two real pre-household releases, 34463cd and b280cfc. Seed 42, flags
// 0, then [90,101,102,117,129,91,128,farm(11,2),55,get(610)] and 557 empty
// motors, stopping at Brin's first loaded frame. V6 also has Orris on
// the road. Preserve both physical patches and allow only one redemption.
for(const schema of [5,6]){
  const legacy=gunzipSync(readFileSync('fixtures/freight-v'+schema+'.ftlc.gz'))
  const patches=schema===5?road:home
  assert.equal(legacy.readUInt32LE(4),schema)
  assert.equal(legacy.length,patches+2*540)
  for(let trial=0;trial<2;trial++){
    legacy.copy(view(legacy.length))
    assert.equal(core.garden_load(legacy.length),1)
    assert.equal(get(718),schema===6?1:0)
    assert.equal(get(952),0)
    assert.ok(save().equals(legacy),'legacy export must not acquire new fields')
    assert.equal(get(job),3)
    assert.equal(get(loaded),1)
    assert.equal(get(601),5)
    if(schema===6)assert.deepEqual([get(752),get(755),get(759)],[1,462,5])
    for(let n=0;n<3;n++)core.garden_step(0)
    assert.equal(get(718),1)
    assert.equal(get(952),1)
    assert.equal(get(849),get(610))
    assert.equal(get(851),1)
    if(schema===6)assert.deepEqual([get(752),get(755),get(759)],[1,462,5])
    const upgraded=Buffer.from(save())
    assert.equal(upgraded.length,marks+2*648)
    assert.equal(upgraded.readUInt32LE(4),9)
    assert.equal(upgraded.toString('ascii',road,road+4),'ROAD')
    assert.equal(upgraded.toString('ascii',home,home+4),'HOME')
    assert.ok(upgraded.subarray(marks,marks+540).equals(legacy.subarray(patches,patches+540)))
    assert.equal(core.garden_load(upgraded.length),1)
    assert.ok(save().equals(upgraded),'upgraded reload is stable')
    const coin=get(74)
    assert.ok(core.garden_step(55)&4)
    assert.ok(core.garden_step(128)&4)
    assert.equal(get(74),coin+6)
    assert.equal(core.garden_step(128)&4,0,'cannot redeem restored cargo twice')
  }
}
console.log('PASS archived v5 and v6 freight, debt and two farm patches, exact export, v9 migration and one redemption')
assert.equal(core.memory.buffer,memory)
assert.deepEqual(calls,[])
console.log('PASS Mercy Switch parity',frames,'motors ×',last-first,'market fields, live and replayed Wasm,',
  checks,'byte-exact packets,',reloads,'restores,',rejected,'atomic rejections, no host calls or memory growth')
