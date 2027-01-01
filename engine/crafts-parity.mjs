// Compare the native FTLC reference with both live and replayed Wasm.
// Run in engine/ after building garden.wasm and crafts-test.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {instantiate} from './host.mjs'
import {validSnapshotSize} from '../src/journal.js'
import {stead} from '../src/plains/stead.js'

const input=execFileSync('build/crafts-test',['--fixtures'],{maxBuffer:4*1024*1024})
const calls=[]
const core=await instantiate(readFileSync('build/garden.wasm'),name=>calls.push(name))
const size=core.memory.buffer.byteLength
calls.length=0
for(const replay of [false,true]){
  let offset=0
  for(const steps of [2000,300,300,300,300,300,300]){
    core.garden_init(42,0)
    for(let t=0;t<steps;t++){
      const cmd=input.readUInt32LE(offset),record=input.readUInt32LE(offset+4)
      offset+=8
      const events=replay?core.garden_replay(cmd,record):core.garden_step(cmd)
      assert.ok(events>=0,'record diverged at byte '+offset)
      assert.equal(core.garden_record()>>>0,record)
      if(cmd>=0x40000000){
        const i=((cmd>>15)&32767)-16384,j=(cmd&32767)-16384
        assert.equal(core.garden_stead(i,j),stead(i,j))
      }
    }
    const n=input.readUInt32LE(offset+8)
    assert.ok(validSnapshotSize(n))
    assert.equal(core.garden_save(),n)
    const expected=input.subarray(offset,offset+n)
    const bytes=Buffer.from(core.memory.buffer,core.garden_buffer(),n)
    assert.ok(bytes.equals(expected),'native and Wasm snapshots diverged at byte '+offset)
    core.garden_init(999,1)
    assert.equal(core.garden_load(n),1)
    assert.equal(core.garden_save(),n)
    assert.ok(bytes.equals(expected),'restored work site changed')
    offset+=n
  }
  assert.equal(offset,input.length)
}
assert.deepEqual(calls,[])
assert.equal(core.memory.buffer.byteLength,size)
console.log('PASS native/Wasm live and replay, 1,000 work sites, six 300-step throw trials, no host calls or memory growth')
