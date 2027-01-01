// Compare an archived release with the current Wasm reactor. Supply the
// archived dist and engine/build directories from the same checkout.
import {instantiate} from '../engine/host.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
async function load(folder){
  const meta=JSON.parse(fs.readFileSync(folder+'/release.json'))
  const wasm=fs.readFileSync(folder+'/garden.wasm')
  assert.equal(meta.assets['garden.wasm'],createHash('sha256').update(wasm).digest('hex'))
  return {core:await instantiate(wasm),revision:meta.revision}
}
const [beforeDist,cases,afterDist='dist']=process.argv.slice(2)
assert.ok(beforeDist&&cases,'node tests/migration.mjs OLD_DIST OLD_ENGINE_BUILD [NEW_DIST]')
const {core:previous,revision:from}=await load(beforeDist)
const {core:next,revision:to}=await load(afterDist)
const buffer=(c,size)=>Buffer.from(c.memory.buffer,c.garden_buffer(),size)
const save=c=>buffer(c,c.garden_save())
const report={from,to,checks:[]}
for(const name of ['fixture.bin','journey.fixture','den.fixture','walk.fixture','trail.fixture']){
  const steps=fs.readFileSync(cases+'/'+name)
  previous.garden_init(42,0)
  next.garden_init(42,0)
  let matches=0,upgraded=0
  const schemas={}
  for(let i=0;i<steps.length;i+=8){
    const command=steps.readUInt32LE(i)
    if(command===6)assert.equal(previous.garden_visit(),1)
    previous.garden_step(command===6?0:command)
    assert.equal(previous.garden_record()>>>0,steps.readUInt32LE(i+4))
    if((i/8+1)%30!==0&&!command)continue
    const before=save(previous),size=before.length
    const schema=before.readUInt32LE(4)
    assert.ok(schema>=1&&schema<=4)
    schemas[schema]=(schemas[schema]??0)+1
    before.copy(buffer(next,size))
    assert.equal(next.garden_load(size),1,name+' at motor '+i/8)
    assert.equal(next.garden_get(115),previous.garden_get(115))
    assert.equal(next.garden_get(117),previous.garden_get(117))
    for(let j=136;j<144;j++)assert.equal(next.garden_get(j),previous.garden_get(j))
    assert.ok(save(next).equals(before))
    matches++
    // The first simulation step may add state. Check that the resulting
    // packet is valid and byte-exact through another restore.
    next.garden_step(0)
    const after=Buffer.from(save(next))
    if(after.readUInt32LE(4)>schema)upgraded++
    assert.equal(next.garden_load(after.length),1,name+' after first step '+i/8)
    assert.ok(save(next).equals(after))
  }
  report.checks.push({name,steps:steps.length/8,byteExact:matches,schemas,upgraded})
}
console.log(JSON.stringify(report,null,2))
