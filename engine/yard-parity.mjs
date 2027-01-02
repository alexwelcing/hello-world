// A full native trace, including road discovery, interrupted engagements
// and the opposite approach. Exercise both fresh motors and policy replay.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {instantiate} from './host.mjs'
import {validSnapshotSize} from '../src/journal.js'

const support=process.argv.includes('--support')
const trace=execFileSync(support?'./build/support-test':'./build/yard-test',['--trace'],{cwd:import.meta.dirname,maxBuffer:4<<20,encoding:'utf8'})
const api=await instantiate(readFileSync(new URL('build/garden.wasm',import.meta.url)))
const memory=api.memory.buffer.byteLength
let steps=0,checks=0
for(const run of ['garden_step','garden_replay']){
  steps=checks=0
  for(const line of trace.trim().split('\n')){
    if(line==='I'||line.startsWith('I ')){
      const [,seed=42,control=0]=line.split(' ')
      api.garden_init(Number(seed),Number(control))
      continue
    }
    const [op,word,events]=line.split(' ')
    if(op==='C'){
      const n=api.garden_save()
      assert.equal(n,Number(word))
      assert.ok(validSnapshotSize(n))
      const data=new Uint8Array(api.memory.buffer,api.garden_buffer(),n)
      if(!support)assert.equal(data[4],9)
      let hash=2166136261
      for(const byte of data)hash=Math.imul(hash^byte,16777619)
      assert.equal(hash>>>0,Number(events),'snapshot after motor '+steps)
      const expected=data.slice()
      assert.equal(api.garden_load(n),1)
      assert.equal(api.garden_save(),n)
      assert.deepEqual(data,expected)
      checks++
      continue
    }
    assert.equal(api[run](Number(op),Number(word)),Number(events),run+' motor '+steps)
    assert.equal(api.garden_record()>>>0,Number(word),'record at motor '+steps)
    steps++
  }
  assert.equal(api.memory.buffer.byteLength,memory)
}
console.log(support?'PASS witnessed aid live and replayed Wasm,':'PASS Clatter Yard live and replayed Wasm,',steps,'motors,',checks,'native-matching checkpoints, linear memory',memory)
