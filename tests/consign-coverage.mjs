// Run from the checked out project root after make -C engine all
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
const c=await instantiate(readFileSync('engine/build/garden.wasm'))
const {garden_step:step,garden_get:get,garden_farm:farm}=c
function act(n){assert.ok(step(n)&4)}
function restore(){
 const size=c.garden_save()
 assert.equal(c.garden_load(size),1)
}
let meals=0,stored=0,revisits=0
for(let county=1;county<=1000;county++){
 const num=(101*county+76)%4096+1
 const who=county%2,worker=county>>1&1
 const addr=farm(county,num)
 c.garden_init(42,0);act(90);act(addr)
 const old=get(70),stock=get(852),hunger=get(878+32*worker)
 act(141+who*3+worker*6)
 assert.equal(get(70),old-1)
 assert.equal(get(1377),county)
 assert.equal(get(1373),worker);assert.equal(get(1374),who)
 const id=get(1370),status=get(1371)
 assert.ok(id&&[2,4].includes(status))
 if(status===4){assert.ok(get(878+32*worker)<hunger);assert.equal(get(852),stock);meals++}
 else{assert.equal(get(852),stock+1);stored++}
 act(55)
 act(farm(county,num%4096+1));assert.equal(get(1370),0);act(55)
 restore();act(addr);restore()
 assert.equal(get(1370),id);assert.equal(get(1371),status);assert.equal(get(1378),1)
 assert.equal(get(1373),worker);assert.equal(get(1374),who)
 assert.equal(get(1377),county)
 revisits++
}
console.log(JSON.stringify({description:'One seed-42 household transfer per county. Alternating worker and guest, another farm, restore, return, restore.',revisits,meals,stored}))
