// Check all authored IDs against the shipping Wasm. Run with --observe for
// one minute of unattended play per county, sampling contacts at 60 Hz.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {instantiate} from '../engine/host.mjs'
import {kits} from '../src/roam/county.js'
import {icon} from '../src/roam/implements.js'
import {steads,stead} from '../src/plains/stead.js'
const source=readFileSync('engine/build/garden.wasm')
const c=await instantiate(source),get=c.garden_get
const {objects}=JSON.parse(readFileSync('world/objects/editions/work-01.json'))
const kinds=Object.keys(icon)
const memory=c.memory.buffer.byteLength,ids=new Set()
const duration=process.argv.includes('--observe')?3600:0
const save=()=>Buffer.from(new Uint8Array(c.memory.buffer,c.garden_buffer(),c.garden_save()))
const totals={},sites=steads.map(()=>0)
let restores=0
function restore(){
  const bytes=save()
  assert.equal(c.garden_load(bytes.length),1)
  assert.ok(bytes.equals(save()))
  restores++
  return bytes.length
}
function observe(group){
  const y=group.map(o=>get(214+9*(o.slot-4)))
  const hits=group.map(()=>new Set())
  const register=(slot,event)=>hits[slot-7]?.add(event)
  for(let tick=1;tick<=duration;tick++){
    const s0=get(268),s1=get(279),l0=get(276),l1=get(287),p0=get(275),p1=get(286)
    c.garden_step(0)
    register(get(269),'grasp');register(get(280),'grasp')
    register(3+get(268),'support');register(3+get(279),'support')
    if(get(275)>p0)register(get(288),'push')
    if(get(286)>p1)register(get(289),'push')
    if(get(276)>l0)register(3+s0,'launch')
    if(get(287)>l1)register(3+s1,'launch')
    if(tick%6===0)for(const [j,o] of group.entries()){
      const at=212+9*(o.slot-4)
      if(Math.hypot(get(at+1)-o.x,get(at+2)-y[j],get(at+3)-o.z)>250)register(o.slot,'displaced')
    }
    if(tick%1800===0)restore()
  }
  for(const [j,o] of group.entries()){
    const t=totals[o.kind]??={objects:0,grasp:0,support:0,push:0,launch:0,displaced:0}
    t.objects++
    for(const event of hits[j])t[event]++
  }
}
c.garden_init(42,0)
for(let n=1;n<=1000;n++){
  if(duration)c.garden_init(42,0)
  const address=c.garden_farm(n,2)
  assert.ok(c.garden_step(address)&4)
  const i=get(137),j=get(138),work=stead(i,j),group=objects.slice(n*3-3,n*3)
  assert.equal(c.garden_stead(i,j),work)
  assert.deepEqual(group.map(o=>o.kind),kits[work])
  sites[work]++
  for(const o of group){
    const at=212+9*(o.slot-4),id=get(326+o.slot)
    const string='objects/v1/'+i+'/'+j+'/'+o.slot+'.json:'+o.id
    const expected=1000000+Number(createHash('sha256').update(string).digest().readBigUInt64BE()%(2n**31n-1000000n))
    assert.deepEqual(o.site,[i,j])
    assert.equal(id,expected)
    assert.deepEqual([get(at),get(at+1),get(at+3)],[kinds.indexOf(o.kind)+1,o.x,o.z])
    ids.add(id)
  }
  if(duration){
    observe(group)
    if(n%100===0)console.error(n,'yards')
  }
  assert.ok(c.garden_step(55)&4)
}
assert.equal(ids.size,3000)
assert.equal(c.memory.buffer.byteLength,memory)
assert.ok(sites.every(n=>n>100))
if(!duration)assert.equal(restore(),673120)
console.log(JSON.stringify({wasm:createHash('sha256').update(source).digest('hex'),seed:42,
  sites:Object.fromEntries(steads.map((s,i)=>[s,sites[i]])),placements:ids.size,memory,restores,
  secondsPerYard:duration/60,motorSteps:duration*1000,totals,
  method:'Farm 2 of every county. With --observe each yard starts fresh with one address command then idle. Count each item once per event type. Displacement above 25 cm sampled at 10 Hz. Launch uses previous support. Two byte-exact round trips per start.'},null,2))
