// Exercise the production touch encoder, native reactor and portable save together.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {validSnapshotSize} from '../src/journal.js'
import {impulse} from '../src/den/playfield.js'
import {joinery} from '../src/den/room-mesh.js'
import {furnish} from '../src/den/room-furniture.js'

const table=readFileSync('engine/physics.c','utf8').match(/household\[\]\[5\]\s*=\s*\{([^;]+)\};/)[1]
const colliders=Array.from(table.matchAll(/\{([^}]+)\}/g),m=>m[1].split(',').map(Number))
const furniture=furnish(joinery(42,60000))
assert.deepEqual(colliders,furniture.map(({x,z,width,depth,height})=>
  [x,z,width,depth,height].map(v=>Math.round(v*1000))), 'den furniture colliders in mm')

const module=await WebAssembly.compile(readFileSync('engine/build/garden.wasm'))
const source=await instantiate(module)
const legacy=512+2*65536,physical=legacy+512,handling=physical+512,ACCEPT=4
const atlas=handling+512,stride=4*135,maxSize=atlas+4096*stride
for(const size of [legacy,physical,handling,atlas,atlas+stride,maxSize])assert.ok(validSnapshotSize(size))
for(const size of [0,legacy-1,atlas-1,atlas+1,maxSize-1,maxSize+stride])assert.ok(!validSnapshotSize(size))
const save=core=>{
  const n=core.garden_save()
  return Buffer.from(new Uint8Array(core.memory.buffer,core.garden_buffer(),n))
}
const load=(core,data)=>{
  new Uint8Array(core.memory.buffer,core.garden_buffer(),data.length).set(data)
  return core.garden_load(data.length)
}
async function fork(data){
  const core=await instantiate(module)
  assert.equal(load(core,data),1)
  assert.ok(save(core).equals(data))
  return core
}
function action(core,cmd,steps=1){
  assert.ok(core.garden_step(cmd)&ACCEPT,'command '+cmd)
  for(let n=1;n<steps;n++)core.garden_step(0)
}
const fields=(core,first,n)=>Array.from({length:n},(_,i)=>core.garden_get(first+i))
const objects=core=>fields(core,145,30)
const flick=(dx,item=0,scene=1)=>impulse(scene,item,{dx:1,dz:0},dx,0,102)

source.garden_init(42,0)
const parked=save(source)
assert.equal(parked.length,legacy)
action(source,49,180*3)  // approach
action(source,50,46*3)   // open
assert.equal(source.garden_step(flick(100))&ACCEPT,0,'no moving toys from the threshold')
action(source,51,138*3-1)
assert.equal(source.garden_get(115),6)
const entry=save(source)
assert.equal(entry.length,atlas)
assert.equal(entry.readUInt32LE(4),4)
assert.equal(entry.toString('ascii',handling,handling+4),'ATLS')
assert.equal(entry.readUInt32LE(handling+12),0)
assert.equal(entry.toString('ascii',physical,physical+4),'HAND')
assert.equal(entry.readUInt32LE(physical+12),1)
assert.equal(source.garden_get(208),1)
assert.equal(entry.toString('ascii',legacy,legacy+4),'PHYS')

// Change just one input. Test directions, material response and resulting
// resident choices independently of rendering and wall-clock timing.
const control=await fork(entry),left=await fork(entry),replay=await fork(entry)
action(source,flick(100))
const record=source.garden_record()
assert.equal(replay.garden_replay(flick(-100),record),-1)
assert.equal(load(replay,entry),1)
assert.ok(replay.garden_replay(flick(100),record)&ACCEPT)
assert.ok(save(replay).equals(save(source)))
action(left,flick(-100))
const stale=await fork(entry)
assert.equal(stale.garden_step(flick(100,0,2))&ACCEPT,0,'stale scene')
control.garden_step(0)
assert.ok(save(stale).equals(save(control)))
const speeds=[]
for(let i=0;i<3;i++){
  const core=await fork(entry)
  action(core,flick(100,i))
  speeds.push(core.garden_get(148+10*i))
}
assert.ok(speeds[1]>speeds[0]&&speeds[0]>speeds[2]&&speeds[2]>0)
for(const c of [source,control,left])for(let n=1;n<12;n++)c.garden_step(0)
const xs=[left,control,source].map(c=>c.garden_get(145))
assert.ok(xs[0]<xs[1]&&xs[1]<xs[2])
assert.ok(source.garden_get(146)>source.garden_get(193))
const airborne=save(source),resumed=await fork(airborne)
for(let n=1;n<=1200;n++){
  const events=source.garden_step(0)
  assert.equal(resumed.garden_replay(0,source.garden_record()),events)
  // Inspect every autonomous strike against the positions just before
  // the contact step, while the two residents are still in their old poses.
  const prior=fields(control,145,48)
  control.garden_step(0)
  for(const k of [175,184]){
    const a=k-145
    if(control.garden_get(k+8)===prior[a+8])continue
    const id=control.garden_get(k+4)-1
    assert.ok(id>=0&&id<3)
    const d=Math.hypot(prior[id*10]-prior[a],prior[id*10+2]-prior[a+1])
    assert.ok(d<641+control.garden_get(193+id)&&prior[id*10+1]<=842,'contact out of reach')
  }
  left.garden_step(0)
  if(n%60===0)assert.ok(save(source).equals(save(resumed)),'replay second '+n/60)
}
const positions=[left,control,source].map(c=>[...fields(c,175,2),...fields(c,184,2)])
assert.equal(new Set(positions.map(p=>p.join(','))).size,3)
for(const c of [left,control,source])assert.ok(c.garden_get(183)>0&&c.garden_get(192)>0)
console.log('PASS changed only first impulse, left / none / right, rag x at 200 ms (mm)',xs,
  'resident positions after 20 more seconds (mm)',positions,'launch speeds by material (mm/s)',speeds)

// Correctly checksummed malformed trailers must fail atomically.
function reject(core,before,bad){
  bad.writeUInt32LE(bad.subarray(16).reduce((h,b)=>Math.imul(h^b,16777619),2166136261)>>>0,12)
  assert.equal(load(core,bad),0)
  assert.ok(save(core).equals(before))
}
const before=save(source)
for(const [offset,value] of [
  [legacy,0],[legacy+12+4*4,6001],             // PHYS tag and rag vx
  [physical,0],[physical+12,2],                // HAND tag and ready flag
  [physical+28,0x7fffffff],[handling-4,1],     // unknown compound kind and nonzero padding
  [handling,0],[handling+12,4097],            // ATLS tag and count
  [handling+188,0x7fffffff],[handling+508,1] // impossible quaternion and nonzero padding
]){
  const bad=Buffer.from(airborne)
  bad.writeInt32LE(value,offset)
  reject(source,before,bad)
}
const away=await fork(airborne),frozen=objects(away)
action(away,52,90*3)
assert.equal(away.garden_get(144),0)
action(away,49,180*3)
action(away,50)
assert.deepEqual(objects(away),frozen,'room time suspended while away')

// Visit a second farm while a ball is in flight at the first. A direct
// return to the same parcel must match a continuous one-step integration.
const tour=await fork(parked)
action(tour,54)
assert.equal(tour.garden_get(144),2)
action(tour,flick(100,2,2))
const continuous=await fork(save(tour))
continuous.garden_step(0)
action(tour,55)
action(tour,54)
assert.notDeepEqual(objects(tour),objects(continuous))
action(tour,55)
const twoSites=save(tour)
assert.equal(twoSites.length,atlas+2*stride)
assert.equal(twoSites.readUInt32LE(handling+8),135)
assert.equal(twoSites.readUInt32LE(handling+12),2)
for(const [offset,value] of [
  [handling+12,1], [handling+16,3],  // wrong count or out-of-bounds active index
  [atlas+stride+20,1<<9],            // nonexistent live slot
  [atlas+stride+4*54,0x7fffffff]     // corrupt qx on first compound of inactive farm
]){
  const bad=Buffer.from(twoSites)
  bad.writeInt32LE(value,offset)
  reject(tour,twoSites,bad)
}
const duplicate=Buffer.from(twoSites)
duplicate.copy(duplicate,atlas+stride,atlas,atlas+stride)
reject(tour,twoSites,duplicate)
const returnTrip=await fork(twoSites)
action(returnTrip,0x40000000|((16384+3)<<15)|(16384+11))
assert.deepEqual(objects(returnTrip),objects(continuous))
assert.equal(save(returnTrip).length,twoSites.length,'a revisit must reuse its original record')

assert.equal(load(source,parked),1)
assert.ok(save(source).equals(parked),'legacy import cleared prior objects')
action(source,23)
assert.equal(source.garden_get(144),3)
const creek=await fork(save(source))
source.garden_step(0)
action(creek,flick(-100,0,3))
assert.ok(creek.garden_get(148)<source.garden_get(148))
console.log('PASS',colliders.length,'colliders, mid-flight restore and replay, malformed saves, den and farm persistence, creek impulses')
