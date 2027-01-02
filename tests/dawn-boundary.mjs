// Run from the FTLC Garden checkout containing dist/garden.wasm
// node tests/dawn-boundary.mjs
// No writes, private memory reads, clock skips, injected state or reward edits.
// One fresh world per row and treatment. Entry, exit and re-entry are
// ordinary engine inputs. Pip and Brin can still spontaneously help or talk.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {instantiate} from '../engine/host.mjs'
const binary=readFileSync('dist/garden.wasm')
const mod=await WebAssembly.compile(binary)
const seed=42,DAWN=6000*3, REENTER=DAWN+2
const addresses=[[921,4],...Array.from({length:12},(_,i)=>[379,3965+i])]
const arms={away:3,before:DAWN-1,after:DAWN+1}
const MERCY_OPEN=90, END_WALK=55, ACCEPT=4
async function trace(county,farm,depart) {
  const {garden_init:init,garden_get:get,garden_step:step,garden_farm:address}=await instantiate(mod)
  init(seed,0)
  const target=address(county,farm)
  assert.ok(target)
  for(let motor=1;motor<=REENTER;motor++){
    const intent=motor===1?MERCY_OPEN:motor===2||motor===REENTER?target:motor===depart?END_WALK:0
    const ev=step(intent)
    if(intent)assert.ok(ev&ACCEPT,'Rejected input at '+motor)
    if(motor===2||motor===REENTER)assert.equal(get(849),target)
    if(motor===depart)assert.equal(get(848),0)
    if(motor===DAWN-1)assert.equal(get(592),1)
    if(motor===DAWN){assert.equal(get(592),2);assert.equal(get(848),Number(depart>DAWN))}
  }
  assert.equal(get(851),2)
  const hunger=[get(878),get(910)]
  return {fruit:get(852),cash:get(856),transactions:get(857),hunger,
    maxHungerResidents:hunger.filter(n=>n===1000).length,encounters:get(956),offsiteTransactions:get(954)}
}
const rows=[]
for(const [county,farm] of addresses){
  const row={county,farm}
  for(const [label,depart] of Object.entries(arms))row[label]=await trace(county,farm,depart)
  rows.push(row)
}
const totals={}
for(const label of Object.keys(arms)){
  const total={}
  for(const row of rows)for(const [metric,value] of Object.entries(row[label])){
    if(typeof value==='number')total[metric]=(total[metric]||0)+value
  }
  totals[label]=total
}
const diffs=rows.filter(({before:a,after:b})=>a.transactions!==b.transactions)
const report={
 revision:JSON.parse(readFileSync('dist/release.json')).revision,
 wasmSHA256:createHash('sha256').update(binary).digest('hex'),
 seed,armsByExitMotor:arms,dawnMotor:DAWN,reenterMotor:REENTER,
 note:'Each run opens Mercy Switch on motor 1 and visits the farm on motor 2. Only the departure motor varies. All arms re-enter on motor 18002. Transactions include both buying and selling. Totals combine independent fresh worlds, not adjacent farms in one save. The two close exits straddle exactly one simulation tick. The early exit changes visitor presence and the opportunity for autonomous social contact.',
 matchedFarms:rows.length, beforeAfterDifferentTransactions:diffs.length,
 beforeAfterDifferentEncounters:rows.filter(({before:a,after:b})=>a.encounters!==b.encounters).length,
 totals,rows
}
console.log(JSON.stringify(report,null,2))
assert.equal(report.beforeAfterDifferentTransactions,0)
assert.equal(report.beforeAfterDifferentEncounters,0)
