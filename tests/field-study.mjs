// Run in a built checkout with one argument, the control build of garden.wasm.
// Both reactors use the same FTLC compiler and source. Only catalog.h differs.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const {instantiate}=await import(resolve('engine/host.mjs'))
const {district,districts}=await import(resolve('src/plains/district.js'))
const meta=JSON.parse(readFileSync('dist/release.json'))
assert.equal(meta.dirty,false)
const inputs=[readFileSync(process.argv[2]),readFileSync('dist/garden.wasm')]
const hashes=inputs.map(bytes=>createHash('sha256').update(bytes).digest('hex'))
assert.equal(hashes[1],meta.assets['garden.wasm'])
assert.notEqual(hashes[0],hashes[1])
const {objects}=JSON.parse(readFileSync('world/objects/editions/county-01.json'))
assert.equal(objects.length,1000)
const engines=await Promise.all(inputs.map(bytes=>instantiate(bytes)))
const mobile=engines[1]
const duration=3600
const blank=()=>({sites:0,lifted:0,stoodOn:0,launchedFrom:0,pushed:0,movedOver25cm:0,anyLeap:0})
const results=hashes.map((wasm,index)=>({
  wasm,trace:0,sitesWithExistingSlot:0,memory:engines[index].memory.buffer.byteLength,
  actors:['Pip','Brin'].map(name=>({name,grips:0,releases:0,pushes:0,launches:0}))
}))
const featured=blank(),regions=Object.fromEntries(districts.map(x=>[x,blank()]))
const comparison={grips:[0,0,0],releases:[0,0,0],pushes:[0,0,0],launches:[0,0,0]}
const unique=new Set()
function run(address,obj,which){
  const c=engines[which],summary=results[which],get=c.garden_get
  const [i,j]=obj.site,{slot}=obj
  c.garden_init(42,0)
  assert.ok(c.garden_step(address)&4)
  assert.equal(get(137),i);assert.equal(get(138),j);assert.equal(get(120),4)
  const id=get(326+slot),base=212+9*(slot-4)
  if(id)summary.sitesWithExistingSlot++
  if(which){
    assert.ok(id>=1000000&&!unique.has(id));unique.add(id)
    assert.equal(get(base+1),obj.x);assert.equal(get(base+3),obj.z)
  }else assert.ok(id<1000000)
  let lifted=false,pushed=false,stoodOn=false,moved=false,launchedFrom=false
  const y=get(base+2),target=slot-3 // support counts compound bodies, excluding the 3 balls
  let p0=0,p1=0,s0=0,s1=0,l0=0,l1=0
  for(let tick=1;tick<=duration;tick++){
    c.garden_step(0)
    if(which){
      if(get(269)===slot||get(280)===slot)lifted=true
      if((get(275)>p0&&get(288)===slot)||(get(286)>p1&&get(289)===slot))pushed=true
      if((get(276)>l0&&s0===target)||(get(287)>l1&&s1===target))launchedFrom=true
      p0=get(275);p1=get(286);s0=get(268);s1=get(279);l0=get(276);l1=get(287)
      if(s0===target||s1===target)stoodOn=true
      if(tick%6===0&&Math.hypot(get(base+1)-obj.x,get(base+2)-y,get(base+3)-obj.z)>250)moved=true
    }
    if(tick===duration/2||tick===duration){
      assert.equal(get(326+slot),id)
      const n=c.garden_save(),bytes=Buffer.from(new Uint8Array(c.memory.buffer,c.garden_buffer(),n))
      assert.equal(c.garden_load(n),1)
      assert.equal(c.garden_save(),n)
      assert.ok(bytes.equals(Buffer.from(c.memory.buffer,c.garden_buffer(),n)))
    }
  }
  if(which){
    for(const row of [featured,regions[districts[district(i,j)]]]){
      row.sites++
      row.lifted+=Number(lifted);row.stoodOn+=Number(stoodOn)
      row.launchedFrom+=Number(launchedFrom);row.pushed+=Number(pushed)
      row.movedOver25cm+=Number(moved);row.anyLeap+=Number(get(276)+get(287)>0)
    }
  }
  const pair={}
  for(const [k,key] of Object.keys(comparison).entries()){
    pair[key]=get(273+k)+get(284+k)
    for(let actor=0;actor<2;actor++)summary.actors[actor][key]+=get(273+k+11*actor)
  }
  summary.trace=(Math.imul(summary.trace,16777619)^c.garden_record())>>>0
  assert.equal(c.memory.buffer.byteLength,summary.memory)
  return pair
}
for(const [k,obj] of objects.entries()){
  const a=mobile.garden_farm(k+1,1)
  assert.equal(engines[0].garden_farm(k+1,1),a)
  assert.equal(engines[0].garden_card(a),0)
  assert.equal(mobile.garden_card(a),obj.slot)
  const baseline=run(a,obj,0),treatment=run(a,obj,1)
  for(const key of Object.keys(comparison))comparison[key][1+Math.sign(treatment[key]-baseline[key])]++
  if(k%100===99)console.error('Verified',k+1,'pairs')
}
for(const row of results)row.trace=row.trace.toString(16)
console.log(JSON.stringify({schema:1,revision:meta.revision,edition:'county-01',
  seed:42,secondsPerStart:duration/60,inputs:'one address then idle',pairs:unique.size,
  restores:4000,motorSteps:duration*2000,control:results[0],editionRun:results[1],featured,regions,comparison,
  method:'First farm per county. Same seed, same executable source, different catalogue. Lift, support, launch from, push and displacement refer to the new item, counted once per site. Displacement sampled at 10 Hz. Any leap and actor totals cover all objects. Comparisons give counts of sites with fewer, equal and more events for the pair of residents combined.'},null,2))
