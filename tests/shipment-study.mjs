// Counterfactual study: fork from real player inputs and restore a separate
// post-delivery state per intervention. Count actual contacts before looking
// at the causal link. A different farm in every county, no staged memories.
import {instantiate} from '../engine/host.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const c=await instantiate(readFileSync('engine/build/garden.wasm'))
const {garden_step:step,garden_get:g,garden_farm:farm}=c
const save=()=>{const n=c.garden_save();return new Uint8Array(c.memory.buffer,c.garden_buffer(),n).slice()}
const load=data=>{
  new Uint8Array(c.memory.buffer,c.garden_buffer(),data.length).set(data)
  assert.equal(c.garden_load(data.length),1)
}
const act=i=>assert.ok(step(i)&4,'input '+i)
function wait(field,value,limit=9000){
  let n=0
  while(g(field)!==value&&n<limit){step(0);n++}
  return n
}
function at(field,value,limit){
  const n=wait(field,value,limit)
  assert.equal(g(field),value,'field '+field)
  return n
}
const conditions=[0,8,16],names=['seen','unseen','recall disabled']
const n=process.argv.includes('--all')?1000:24
const starts=[],freight=[]
for(const flag of conditions){
  c.garden_init(42,flag)
  act(90);act(farm(921,4));act(56);at(978,1)
  act(161);at(983,0);act(162);at(986,1);act(168);at(986,3);at(978,4)
  assert.equal(g(1349),1)
  assert.equal(g(1353),Number(flag!==8))
  assert.equal(g(1359),Number(flag!==8))
  assert.ok(g(1376)>0&&g(1371)===2)
  assert.equal(g(1366),farm(921,4))
  // Before a second task both bodies, clocks, budgets and endpoints agree.
  starts.push([0,38,39,54,55,70,71,72,73,74,121,122,123,124,982,986,1370,1371,1374,1376,1379]
    .map(k=>g(k)))
  assert.deepEqual(starts.at(-1),starts[0])
  const first=g(1348),crate=g(1351),data=save()
  c.garden_init(117,0)
  load(data);assert.deepEqual(save(),data)
  act(55);act(farm(921,4))
  assert.equal(g(1378),1)
  assert.equal(g(1371),2)
  const contact=wait(1348,first+1,240)
  assert.equal(g(1348)>first,flag===0)
  if(!flag){
    assert.equal(g(1361),first)
    assert.equal(g(1349),2)
    assert.notEqual(g(1351),crate)
    const reply=save();load(reply);assert.deepEqual(save(),reply)
  }
  let caught=0,linked=0,initiated=0
  const objects=new Set()
  for(let k=1;k<=n;k++){
    const county=n===1000?k:1+(k*113)%1000
    load(data);act(55);act(farm(county,1+(k*271)%4096))
    let approached=false
    for(let t=0;t<240&&g(1348)===first;t++){
      step(0)
      const dx=g(121)-g(123),dz=g(122)-g(124)
      if(g(269)&&!g(280)&&dx*dx+dz*dz<=1200*1200)approached=true
    }
    initiated+=Number(approached)
    if(g(1348)===first)continue
    if(g(1349)===2&&g(1351)!==crate&&g(1352)===2){
      caught++
      if(g(1361)===first)linked++
      const held=g(269)||g(288)
      if(held>3)objects.add(g(212+9*(held-4)))
    }
  }
  console.log(JSON.stringify({condition:names[flag>>3],visitMotor:contact===240?'none within 240':contact,
    farms:n,approaches:initiated,brinContacts:caught,linkedToFirst:linked,compoundKinds:[...objects].sort((a,b)=>a-b)}))
  if(flag)assert.equal(caught,0)
  else {
    assert.equal(linked,caught)
    assert.ok(linked>n/2)
    assert.ok(objects.size>=2)
  }
  // Repeat outside the Yard. Ada's and Moth's actual waybills, opposite couriers.
  c.garden_init(42,flag)
  act(90);act(103);act(g(610))
  at(1348,1,2500)
  assert.equal(g(1352),5);assert.equal(g(1349),2)
  const id=g(1351)
  load(save());act(55);act(103)
  act(128);act(g(610))
  const motors=at(1348,2,3150)
  assert.equal(g(1349),1);assert.notEqual(g(1351),id)
  assert.equal(g(1352),5);assert.equal(g(1361),Number(!flag))
  assert.ok(Math.hypot(g(121)-g(123),g(122)-g(124))<=1200)
  assert.ok(!g(269)&&!g(280))
  freight.push(motors)
}
assert.ok(freight[0]<freight[1]&&freight[1]===freight[2])
console.log('PASS matched visits, changed loads, and second freight assist at motors',freight.join(' / '))
