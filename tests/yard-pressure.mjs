// A paired pressure study. Keep approaches, arrival times and gesture
// delay identical. One attempt stops at a drop, delivery or seizure.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'

const c=await instantiate(readFileSync('engine/build/garden.wasm'))
const get=c.garden_get,step=c.garden_step
c.garden_init(42,0)
step(152)
step(c.garden_farm(921,4))
step(56)
for(let k=0;k<9000&&!get(978);k++)step(0)
assert.equal(get(978),1)
const length=c.garden_save()
const buffer=new Uint8Array(c.memory.buffer,c.garden_buffer(),length)
const start=buffer.slice()
const batches=[]
function attempt(delay,quiet,detour,lure,brace){
  buffer.set(start)
  assert.ok(c.garden_load(length))
  for(let k=0;k<delay;k++)step(0)
  if(lure)step(164)
  step(quiet?161:162)
  let heading=!quiet,exit=0,blocked=false
  let t=0
  for(let motor=1;motor<2500&&get(978)===2;motor++){
    let intent=0
    if(!heading&&!get(983)){heading=true;intent=162}
    if(get(986)===1){
      if(!exit)exit=motor+6
      if(motor===exit)intent=detour?168:163
      else if(brace&&!get(997)){
        for(let i=1024;i<1290;i+=10)if(get(i)===3 && get(i+1)>=8)intent=165
      }
    }
    if(motor%60===1)t=performance.now()
    step(intent)
    if(motor%60===0)batches.push(performance.now()-t)
    if(get(991)===17)blocked=true
    if(get(986)>=3||exit&&!get(986))break
  }
  return {success:get(986)===3,blocked}
}
let blocks=0
for(const [label,...args] of [
  ['quiet gate',true,false,false,false],['quiet south',true,true,false,false],
  ['loud south',false,true,false,false],['loud south with lure',false,true,true,false],
  ['loud gate with brace',false,false,false,true]]){
  const runs=Array.from({length:7},(_,i)=>attempt(90*i,...args))
  const rescued=runs.filter(r=>r.success).length
  blocks+=runs.filter(r=>r.blocked).length
  console.log(label,rescued+'/7 delivered')
  if(label==='quiet south')assert.equal(rescued,7)
}
assert.ok(blocks>0)
batches.sort((a,b)=>a-b)
console.log('Brace intercepted attacks on',blocks,'traces. Node Wasm',process.version,process.arch,
  batches.length,'batches of 60 motors with observer reads, p95',batches[Math.ceil(.95*batches.length)-1].toFixed(3),'ms per batch. No rendering or persistence.')
