// Deterministic, paired physical practice trials. Wall timings include
// readback of both motor/pose blocks and exclude rendering and disk writes.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {instantiate} from '../engine/host.mjs'
const c=await instantiate(readFileSync('engine/build/garden.wasm'))
const get=c.garden_get,step=c.garden_step
const save=()=>Buffer.from(new Uint8Array(c.memory.buffer,c.garden_buffer(),c.garden_save()))
const restore=bytes=>{
  new Uint8Array(c.memory.buffer,c.garden_buffer(),bytes.length).set(bytes)
  assert.equal(c.garden_load(bytes.length),1)
}
const resident=i=>336+i*56

// Ordinary care builds the same skill unlocked on the field. No credit
// on the initial tap, on a disallowed action or for the other resident.
c.garden_init(42,0)
assert.equal(get(448),0)
for(const cmd of [58,59,60,61,62,63,64,65,66])assert.equal(step(cmd)&4,0)
for(const [intent,pip,brin] of [[23,2,0],[21,2,0],[24,2,2],[23,2,4],[11,2,4],[25,2,5],[25,2,6],[10,2,6]]){
  const before=get(346)+get(402)
  assert.ok(step(intent)&4)
  assert.equal(get(346)+get(402),before)
  for(let n=0;n<380;n++)step(0)
  assert.deepEqual([get(346),get(402)],[pip,brin])
  assert.deepEqual([get(354),get(410)],[0,0])
}
const home=save()
c.garden_init(3,0)
restore(home)
assert.deepEqual([get(349),get(405)],[7,15])
assert.ok(step(67)&4)
assert.ok(step(60)&4)
assert.equal(step(62)&4,0)
assert.ok(step(64)&4)
assert.ok(step(66)&4)
assert.equal(step(66)&4,0)
assert.deepEqual([get(346),get(402)],[2,6])
for(let n=0;n<150;n++)step(0)
assert.equal(get(350),1)
assert.equal(get(409),1)
assert.ok(step(59)&4)
assert.ok(step(55)&4)
const trained=save()
restore(home)
assert.equal(get(409),0)
restore(trained)
assert.equal(get(409),1)
assert.equal(get(344),0)
console.log('PASS independent credit for care, work and moves, level gates, retained progress and restored histories')

const seeds=[42,43,44,45],steps=6000
const timings=[],sample=new Int32Array(112)
for(const mode of ['off','automatic','assisted']){
  const result=[0,1].map(()=>({leaps:0,doubles:0,sweeps:0,dives:0,bonus:0,experience:0,maxLevel:0}))
  const density=[]
  for(const seed of seeds){
    c.garden_init(seed,0)
    assert.ok(step(mode==='off'?54:67)&4)
    const xp=[0,0]
    for(let n=0;n<steps;n+=60){
      const begin=performance.now()
      for(let t=n;t<n+60;t++){
        const i=t%2,b=resident(i)
        let cmd=0
        if(mode==='assisted'){
          const mask=get(b+3),round=Math.floor(t/270)
          if(mask&1)cmd=round%3===1?61:60
          else if(mask&2)cmd=60
          else if((mask&8)&&round%3===2)cmd=62
          if(cmd)cmd+=4*i
        }
        step(cmd)
        if(get(448))for(let k=0;k<112;k++)sample[k]=get(k+336)
        for(let j=0;j<2;j++){
          const f=resident(j),earned=get(f+10)
          if(earned!==xp[j]){
            assert.equal(get(f+1),3)
            assert.equal(get(f+21),0)
            assert.equal(earned-xp[j],get(f+20))
            xp[j]=earned
          }
        }
      }
      density.push((performance.now()-begin)/60)
    }
    for(let i=0;i<2;i++){
      const b=resident(i),r=result[i]
      r.leaps+=get(b+14);r.doubles+=get(b+15);r.sweeps+=get(b+16);r.dives+=get(b+17)
      r.bonus+=get(b+24);r.experience+=get(b+10)
      r.maxLevel=Math.max(r.maxLevel,get(b+9))
      assert.equal(xp[i],get(b+14)+2*get(b+15)+get(b+16)+3*get(b+17)+get(b+24))
      assert.equal(get(b+10)>0,mode!=='off')
    }
    restore(save())
  }
  if(mode==='assisted')for(const r of result)assert.ok(r.doubles&&r.sweeps&&r.dives)
  density.sort((a,b)=>a-b)
  const us=p=>+(density[Math.floor(density.length*p)]*1000).toFixed(1)
  timings.push({mode,usMedian:us(.5),usP95:us(.95),Pip:result[0],Brin:result[1]})
}
assert.ok(timings[2].Pip.experience>timings[1].Pip.experience)
assert.ok(timings[2].Brin.experience>timings[1].Brin.experience)
console.log(JSON.stringify({runtime:process.version,seeds,steps,unit:'µs/step, batches of 60',timings},null,2))
