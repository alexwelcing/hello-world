// Reproduce a visit using only public Wasm exports. No camera or wall clock.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {impulse} from '../src/den/playfield.js'

const module=await WebAssembly.compile(readFileSync('engine/build/garden.wasm'))
const world=await instantiate(module)
const OUT=0x30000001,IN=0x30000002,ACCEPT=4
const PHYS=132096,HAND=PHYS+512
const hand=i=>266+11*i,pet=i=>175+9*i,piece=i=>212+9*i
const fields=(c,start,n)=>Array.from({length:n},(_,j)=>c.garden_get(start+j))
const loadField=id=>id<=3?145+10*(id-1):piece(id-4)+1
const kinds=c=>Array.from({length:6},(_,i)=>c.garden_get(piece(i)))
const snapshot=c=>{
  const size=c.garden_save()
  return Buffer.from(new Uint8Array(c.memory.buffer,c.garden_buffer(),size))
}
function load(c,bytes){
  new Uint8Array(c.memory.buffer,c.garden_buffer(),bytes.length).set(bytes)
  return c.garden_load(bytes.length)
}
async function fork(bytes){
  const c=await instantiate(module)
  assert.equal(load(c,bytes),1)
  assert.ok(snapshot(c).equals(bytes),'fresh reactor changed a snapshot')
  return c
}
function command(c,cmd){
  assert.ok(c.garden_step(cmd)&ACCEPT,'command rejected '+cmd.toString(16))
}
function checksum(bytes){
  const digest=bytes.subarray(16).reduce((h,b)=>Math.imul(h^b,16777619),2166136261)
  bytes.writeUInt32LE(digest>>>0,12)
  return bytes
}

function visit(c,seed){
  c.garden_init(seed,0)
  for(const [cmd,n] of [[49,540],[50,138],[51,414]]){
    command(c,cmd)
    for(let i=1;i<n;i++)c.garden_step(0)
  }
}

// Den without HAND is a valid previous-release state. Loading it over a
// current visit must preserve the original spheres and clear all handles.
visit(world,42)
const base=snapshot(world)
assert.equal(base.length,HAND+512)
const upright=Buffer.from(base.subarray(0,HAND))
upright.writeUInt32LE(3,4)
upright.writeUInt32LE(HAND,8)
assert.equal(load(world,checksum(upright)),1)
assert.ok(snapshot(world).equals(upright))
assert.deepEqual(fields(world,290,36),Array(36).fill(0))
world.garden_step(0)
assert.equal(snapshot(world).readUInt32LE(4),4)
assert.deepEqual(kinds(world),[1,2,3,1,2,3])
const old=Buffer.from(base.subarray(0,PHYS))
old.writeUInt32LE(2,4)
old.writeUInt32LE(PHYS,8)
assert.equal(load(world,checksum(old)),1)
assert.equal(world.garden_get(208),0)
assert.ok(snapshot(world).equals(old))
world.garden_step(0)
assert.equal(world.garden_get(208),1)
assert.deepEqual(kinds(world),[1,2,3,1,2,3])
assert.ok(snapshot(world).subarray(131596,131720).equals(old.subarray(131596,131720)))

// A matched impulse should impart opposite angular momentum. Replaying
// the same inputs from a fresh mid-motion checkpoint must agree exactly.
const flick=(slot,dx)=>impulse(0,slot,{dx:1,dz:0},dx,0,105)
async function replay(bytes,steps){
  const a=await fork(bytes),b=await fork(bytes)
  for(let i=1;i<=steps;i++){
    const events=a.garden_step(0)
    assert.equal(b.garden_replay(0,a.garden_record()),events)
    if(!(i%60)||i===steps)assert.ok(snapshot(a).equals(snapshot(b)),'diverged after '+i)
  }
}
// Even a rapid stream of upward flicks cannot escape the outdoor
// contact volume or make a legitimate save impossible to load.
const loft=await fork(base)
for(let k=0;k<240;k++){
  if(k%10)loft.garden_step(0)
  else command(loft,0x36000000|(60<<18)|(256<<9)|256)
  assert.ok(loft.garden_get(piece(5)+2)<6800)
}
await replay(snapshot(loft),180)
const spin=[]
for(const dir of [-1,0,1]){
  const c=await fork(base)
  if(dir)command(c,flick(2,dir*126))
  else c.garden_step(0)
  spin.push(c.garden_get(piece(2)+8))
  if(dir===1)await replay(snapshot(c),360)
}
assert.ok(spin[0]<spin[1]&&spin[1]<spin[2])
for(let slot=0;slot<3;slot++){
  const c=await fork(base)
  const input=impulse(5,slot,{dx:1,dz:0},126,0,105)
  assert.equal(input>>>24,0x34+slot)
  command(c,input)
  assert.ok(c.garden_get(piece(3+slot)+8)>0,'deck compound missed input')
  assert.equal(c.garden_get(piece(slot)+8),0,'deck impulse hit the indoor counterpart')
}
console.log('PASS schema 2/3 upgrades, forked stick spin (mrad/s)',spin,'and replay after impulse')

// Track activity over an unassisted visit and keep checkpoints of actual
// grips and takeoffs, so a test never assumes a scheduled pickup.
function observe(c,seconds,outside){
  const get=c.garden_get
  const furniture=outside?[3,4]:[0,1]
  const start=furniture.map(i=>fields(c,piece(i)+1,3))
  const totals=()=>[7,8,9,10].map(k=>get(hand(0)+k)+get(hand(1)+k))
  const before=totals()
  const carry=[null,null],launched=[get(hand(0)+10),get(hand(1)+10)]
  const support=[0,1].map(i=>get(hand(i)+2))
  const height=[0,1].map(i=>get(hand(i)))
  let farthest=0,moved=0,grasp,aloft
  for(let t=0;t<seconds*60;t++){
    c.garden_step(0)
    const a=get(hand(0)+3),b=get(hand(1)+3)
    assert.ok(!a||a!==b,'two owners for one object')
    for(let i=0;i<2;i++){
      const k=hand(i),id=get(k+3),x=get(pet(i)),z=get(pet(i)+1)
      if(id){
        assert.ok([1,2,3,6,9].includes(id),'nonportable load')
        assert.equal(get(288+i),id,'grip owner has another target')
        const f=loadField(id),u=get(f),v=get(f+2)
        assert.ok(Math.hypot(x-u,z-v)<1600,'remote grip')
        if(carry[i]?.id!==id)carry[i]={id,x,z,u,v}
        const d=Math.min(Math.hypot(x-carry[i].x,z-carry[i].z),
                         Math.hypot(u-carry[i].u,v-carry[i].v))
        farthest=Math.max(farthest,d)
        if(!grasp&&d>250&&get(f+1)>200)grasp={bytes:snapshot(c),id,i}
      }else carry[i]=null
      if(get(k+10)>launched[i]){
        assert.ok(support[i]>0&&get(k+1)>0&&!get(k+2),'takeoff without a support')
        // A tipped stool can support a paw below the upright seat's height.
        // Check that the launch begins on the prior contact plane and moves
        // up by exactly one 60 Hz integration step, including gravity.
        assert.ok(height[i]>0&&support[i]%3!==0,'takeoff needs an elevated stool or bench')
        assert.equal(get(k),height[i]+Math.trunc(get(k+1)/60),'takeoff displaced the contact plane')
        launched[i]=get(k+10)
        aloft??=snapshot(c)
      }
      support[i]=get(k+2)
      height[i]=get(k)
    }
    for(let j=0;j<2;j++){
      const [x,,z]=start[j],k=piece(furniture[j])
      moved=Math.max(moved,Math.hypot(get(k+1)-x,get(k+3)-z))
    }
  }
  const [grips,placed,pushes,launches]=totals().map((n,i)=>n-before[i])
  console.log(outside?'Deck':'Den',{seconds,grips,placed,pushes,launches,
    longestCarryMm:Math.round(farthest),furnitureTravelMm:Math.round(moved)})
  assert.ok(grips>0&&placed>0&&grasp,'no independent carry and release')
  assert.ok(pushes&&moved>100,'no independent furniture movement')
  assert.ok(launches&&aloft,'no running launch')
  return {grasp,aloft}
}

// Verify passage across the actual sill rather than accepting a change
// in the selected destination as evidence that both residents arrived.
async function cross(c,outside,expected){
  const get=c.garden_get
  const count=get(211)
  command(c,outside?OUT:IN)
  assert.equal(get(209),Number(outside))
  const sill=[false,false]
  let partway,transferred=false
  let continuous=expected&&get(hand(expected.i)+3)===expected.id
  for(let n=0;n<2400;n++){
    c.garden_step(0)
    if(!partway&&get(210)>0&&get(210)<60)partway=snapshot(c)
    let arrived=true
    for(let i=0;i<2;i++){
      const x=get(pet(i)),z=get(pet(i)+1)
      if(z>0&&Math.abs(x)<760)sill[i]=true
      if(expected?.i===i&&get(hand(i)+3)!==expected.id)continuous=false
      if(continuous&&expected.i===i){
        const f=loadField(expected.id)
        if(outside?get(f)< -4600:get(f)> -4240&&get(f+2)< -210)transferred=true
      }
      if(!(outside?x< -4600:x> -4240&&z< -210)||get(hand(i)+4)===6)arrived=false
    }
    if(!arrived)continue
    assert.deepEqual(sill,[true,true])
    assert.ok(get(211)>=count+2,'arrival was not counted for each resident')
    if(!expected&&partway)await replay(partway,600)
    return transferred
  }
  assert.fail('doorway approach stalled '+[outside,...fields(c,175,18)])
}

const den=await fork(base)
const {grasp,aloft}=observe(den,180,false)
await replay(grasp.bytes,600)
await replay(aloft,180)
// A valid checksum cannot turn a piece of furniture into a held load.
const invalid=Buffer.from(grasp.bytes)
const actor=132340+grasp.i*21*4
invalid.writeInt32LE(4,actor+3*4) // held
invalid.writeInt32LE(4,actor+15*4) // matching target
const pristine=await fork(grasp.bytes)
assert.equal(load(pristine,checksum(invalid)),0)
assert.ok(snapshot(pristine).equals(grasp.bytes))
// Perturb the very same grip and confirm release. An untouched copy
// retains ownership. All subsequent motion remains native.
const dropped=await fork(grasp.bytes),kept=await fork(grasp.bytes)
const id=grasp.id
command(dropped,id<=3?impulse(1,id-1,{dx:1,dz:0},120,0,102):flick(2,120))
assert.equal(dropped.garden_get(hand(grasp.i)+3),0)
kept.garden_step(0)
assert.equal(kept.garden_get(hand(grasp.i)+3),id)
assert.ok(!snapshot(dropped).equals(snapshot(kept)))
const trip=await fork(grasp.bytes)
await cross(trip,true)
const yard=observe(trip,180,true)
await replay(yard.grasp.bytes,300)
await cross(trip,false)
// Immediate departure also works before the first independent pickup.
const early=await fork(base)
await cross(early,true)
await cross(early,false)
assert.deepEqual(kinds(trip),kinds(world))
// Grip can fail at a jamb. Verify that a real transfer also occurs over
// a small seed sweep, without scheduling what or when a resident picks up.
let transfers=0
for(let seed=42;seed<50;seed++){
  visit(world,seed)
  for(let n=0;n<3600&&!world.garden_get(269)&&!world.garden_get(280);n++)world.garden_step(0)
  const i=world.garden_get(269)?0:1,id=world.garden_get(hand(i)+3)
  assert.ok(id,'no first grip at seed '+seed)
  if(await cross(world,true,{i,id}))transfers++
}
assert.ok(transfers>0,'no held load made it across the porch')
console.log('Transferred first grip across the porch',transfers,'of 8 visits')
console.log('PASS held-object interruption, fresh restores, doorway round trip and autonomous outdoor play')
