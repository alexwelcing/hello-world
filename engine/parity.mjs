import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {instantiate} from './host.mjs';

const read = name => readFileSync('build/' + name);
const hash = data => createHash('sha256').update(data).digest('hex');
const wasm = read('garden.wasm');
const module = await WebAssembly.compile(wasm);
const fixture = read('fixture.bin');
const native = read('native.bin');
const bytes = 512 + 2*65536;
assert.equal(native.length, bytes*10);
assert.equal(fixture.length, 3000*8);
const calls = [];
const core = await instantiate(module,name=>calls.push(name));
const initialPages = core.memory.buffer.byteLength/65536;
const startup = calls.splice(0);

function save() {
  assert.equal(core.garden_save(),bytes);
  return Buffer.from(core.memory.buffer,core.garden_buffer(),bytes);
}
function difference(actual, expected) {
  let checksum = -1;
  for (let n=0;n<bytes;n++) if (actual[n] !== expected[n]) {
    const local=n<512 ? n : (n-512)%65536;
    if (local<12 || local>=16) return n;
    checksum = n;
  }
  return checksum;
}
const checkpoints = [];
for (const hz of [30,60,120]) {
  core.garden_init(42,0);
  let n=0;
  for (let frame=1;frame<=hz*50;frame++) {
    // Consume ordered, timestamped intents up to this presentation frame.
    while (n < Math.floor(60*frame/hz)) {
      const command=fixture.readUInt32LE(n*8), record=fixture.readUInt32LE(n*8+4);
      if (command===6) assert.equal(core.garden_visit(),1);
      const event=core.garden_replay(command===6 ? 0 : command,record);
      assert.ok(event>=0,'v1 motor '+n+' diverged at recorded event '+record);
      if (++n%300) continue;
      const expected=native.subarray((n/300-1)*bytes,n/300*bytes);
      const actual=save();
      const bad=difference(actual,expected);
      if (bad>=0) {
        const field=execFileSync('build/garden',['field',String(bad)]).toString();
        throw Error('v1 motor '+n+' event '+record+' diverged at '+field+' byte '+bad);
      }
      if (hz===60) checkpoints.push({tick:n/3,sha256:hash(actual)});
      assert.equal(core.garden_load(bytes),1);
    }
  }
  assert.equal(n,3000);
}
// A wrong schema must leave the last loaded snapshot intact.
const last=Buffer.from(save());
save()[4]=2;
assert.equal(core.garden_load(bytes),0);
assert.deepEqual(save(),last);
const altered=Buffer.from(last);
altered[12]^=1;
altered[40]^=1;
assert.equal(difference(last,altered),40);
assert.equal(execFileSync('build/garden',['field','40']).toString(),'world.tick');
assert.deepEqual(calls,[]);
assert.equal(core.memory.buffer.byteLength/65536,initialPages);
console.log('WEB-13/15/16/17 GCP-01 Node Wasm 30/60/120 Hz PASS 10 checkpoints each, no host calls or memory growth during replay');

// A complete evaluation requires 8 disjoint shards of 25 seed groups. A
// retry may repeat an identical measurement, never silently overwrite it.
const arms=['visible','screened','no_demo','no_memory','screened_no_memory'];
const [header,...rows]=read('trials.csv').toString().trim().split('\n');
const columns=header.split(',');
function groups(lines) {
  const groups=Array.from({length:200},()=>({}));
  const index=new Map();
  for (const line of lines) {
    const fields=line.split(',');
    assert.equal(fields.length,columns.length);
    const trial=Object.fromEntries(columns.map((name,i)=>[name,fields[i]]));
    assert.equal(trial.release,'1');
    assert.equal(trial.policy,'1');
    assert.equal(trial.fixture,'1');
    assert.ok(arms.includes(trial.arm));
    assert.ok(Object.hasOwn(groups,trial.seed));
    const key=fields.slice(0,5).join(',');
    if (index.has(key)) {
      assert.equal(index.get(key),line,'conflicting duplicate trial');
      continue;
    }
    index.set(key,line);
    groups[trial.seed][trial.arm]=trial;
  }
  for (let shard=0;shard<8;shard++) {
    for (const group of groups.slice(25*shard,25*(shard+1))) {
      assert.ok(arms.every(arm=>group[arm]),'incomplete study');
      assert.ok(arms.every(arm=>group[arm].hunger==='640' && group[arm].reed==='2'));
    }
  }
  return groups;
}
const trials=groups(rows);
assert.deepEqual(groups(rows.concat(rows.slice(0,125))),trials);
assert.throws(()=>groups(rows.filter((_,i)=>i!==2)),/incomplete study/);
const conflict=rows[0].split(',');
conflict[columns.indexOf('score')]='-100';
assert.throws(()=>groups([...rows,conflict.join(',')]),/conflicting duplicate trial/);
console.log('GCP-08 local PASS duplicate shard ignored, missing no-demo arm blocked');

const pct = n=>Number(n.toFixed(2));
const control = {};
for(const arm of arms) {
  const armSum=key=>trials.reduce((n,g)=>n+Number(g[arm][key]),0);
  control[arm]={attempts:armSum('attempt'),successes:armSum('success')};
}
function paired(a,b) {
  const delta=trials.map(g=>g[a].attempt-g[b].attempt);
  const pp=delta.reduce((a,b)=>a+b,0)/2;
  // Percentile interval, resampling complete pairs, 10,000 replicates.
  let rng=84391;
  const distribution=[];
  for (let i=0;i<10000;i++) {
    let sum=0;
    for(let j=0;j<200;j++) {
      rng=(Math.imul(1664525,rng)+1013904223)>>>0;
      sum+=delta[Math.floor(rng*200/4294967296)];
    }
    distribution.push(sum/2);
  }
  distribution.sort((a,b)=>a-b);
  return {percentagePoints:pct(pp),paired95:[distribution[249],distribution[9749]]};
}
const comparison=paired('visible','screened');
const ablation=paired('no_memory','screened_no_memory');
assert.equal(ablation.percentagePoints,0);
console.log('Authored baseline, not learned. Visible minus screened',comparison,'memory off',ablation);

const evidence={
  engine:'Garden C23 v1', compiler:'FTLC 0.5.10',source:'7233e2ee3a1d51f7301efe9fee13c26480c48b9e',
  nativeTarget:'x64-linux -O3',wasmTarget:'wasm32-wasi -Os reactor',runtime:process.version,
  policy:'Deterministic utility v1. Authored motor skills. No learned policy or inference.',
  schema:1,model:1,basis:1,material:1,
  assets:Object.fromEntries(['garden.wasm','fixture.bin','native.bin','trials.csv'].map(name=>[name,hash(read(name))])),
  wasmBytes:wasm.length,imports:WebAssembly.Module.imports(module).map(({module,name})=>module+'.'+name),
  exports:WebAssembly.Module.exports(module).map(({name})=>name),
  startup,hostCallsDuringReplay:calls,initialPages,finalPages:core.memory.buffer.byteLength/65536,
  schedulesHz:[30,60,120],seed:42,motorSteps:3000,worldTicks:1000,decisionSlots:200,checkpoints,
  evaluation:{seeds:[0,199],secondsBeforeVisit:15,secondsAfterVisit:60,control,comparison,ablation,
    bootstrap:{seed:84391,iterations:10000,unit:'paired seed'},example:trials[42]},
};
// Keep the original ten reference images byte-for-byte compatible. This check
// fails if new features advance mutable state on an untouched v1 timeline.
assert.equal(hash(native),'97d96dda73cca5256fd8050522738097d440cd93a92d31faeab649fe4d192c97');
const journey=read('journey.fixture');
const stages=read('journey.bin');
assert.equal(journey.length,5400*8);
assert.equal(stages.length,18*bytes);
assert.equal(hash(stages),'3fdd02bed573da73441e3d76a0b5c7867549c5b9da607a194c331327a35fe4eb');
const journeyProof={fixture:hash(journey),snapshots:hash(stages),motors:5400,checkpoints:18};
for (const replay of [false,true]) {
  core.garden_init(42,0);
  let resets=0;
  for(let n=0;n<5400;n++) {
    const command=journey.readUInt32LE(n*8),record=journey.readUInt32LE(n*8+4);
    if(command===6)assert.equal(core.garden_visit(),1);
    const intent=command===6?0:command;
    const event=replay ? core.garden_replay(intent,record) : core.garden_step(intent);
    assert.ok(event>=0,'journey event divergence at '+n);
    assert.equal(core.garden_record()>>>0,record,'decision mismatch at '+n);
    if ((n+1)%300===0) {
      const base=Math.floor(n/300)*bytes;
      const bad=difference(save(),stages.subarray(base,base+bytes));
      if (bad>=0) {
        const field=execFileSync('build/garden',['field',String(bad)]).toString();
        throw Error('journey motor '+n+' event '+record+' diverged at '+field+' byte '+bad);
      }
    }
    if ((event&60) || n%173===0) {
      save();
      core.garden_init(777,1);
      assert.equal(core.garden_load(bytes),1);
      resets++;
    }
  }
  assert.equal(core.garden_get(104),1);
  assert.equal(core.garden_get(13),3);
  journeyProof.restoresPerRun=resets;
}
assert.deepEqual(calls,[]);
console.log('Extended native/Wasm journey matched 18 checkpoints live and replay',journeyProof);

evidence.journey=journeyProof;
const result=JSON.stringify(evidence,null,2)+'\n';
writeFileSync('build/evidence.json',result);
if (process.argv.includes('--record')) writeFileSync('evidence.json',result);
