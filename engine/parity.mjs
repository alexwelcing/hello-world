import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {instantiate} from './host.mjs';
import {validSnapshotSize} from '../src/journal.js';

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

function save(expectedSize=bytes) {
  const size=core.garden_save();
  assert.ok(validSnapshotSize(size),'unexpected snapshot size');
  if (expectedSize!==null) assert.equal(size,expectedSize);
  return Buffer.from(core.memory.buffer,core.garden_buffer(),size);
}
function difference(actual, expected) {
  let checksum = -1;
  assert.equal(actual.length,expected.length);
  for (let n=0;n<actual.length;n++) if (actual[n] !== expected[n]) {
    const local=n<512 || n>=bytes ? n : (n-512)%65536;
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
function verify(name,motors,snapshots,check) {
  const fixture=read(name+'.fixture');
  const stages=read(name+'.bin');
  assert.equal(fixture.length,motors*8);
  assert.equal(hash(stages),snapshots,name+' byte reference changed');
  const proof={fixture:hash(fixture),snapshots,motors,checkpoints:motors/300};
  for (const replay of [false,true]) {
    core.garden_init(42,0);
    let resets=0,base=0;
    for(let n=0;n<motors;n++) {
      const command=fixture.readUInt32LE(n*8),record=fixture.readUInt32LE(n*8+4);
      if(command===6)assert.equal(core.garden_visit(),1);
      const intent=command===6?0:command;
      const event=replay ? core.garden_replay(intent,record) : core.garden_step(intent);
      assert.ok(event>=0,name+' event divergence at '+n);
      assert.equal(core.garden_record()>>>0,record,name+' decision mismatch at '+n);
      if ((n+1)%300===0) {
        // Checkpoint size can change on the first acquisition of a body.
        // The native packet carries its exact length as a little-endian u32.
        const size=stages.readUInt32LE(base+8);
        const bad=difference(save(size),stages.subarray(base,base+size));
        base+=size;
        if (bad>=0) {
          const field=execFileSync('build/garden',['field',String(bad)]).toString();
          throw Error(name+' motor '+n+' event '+record+' diverged at '+field+' byte '+bad);
        }
        check(Math.floor(n/300));
      }
      if ((event&60) || n%173===0) {
        const size=save(null).length;
        core.garden_init(777,1);
        assert.equal(core.garden_load(size),1);
        resets++;
      }
    }
    assert.equal(base,stages.length,'trailing '+name+' checkpoint data');
    if (replay) assert.equal(proof.restoresPerRun,resets);
    proof.restoresPerRun=resets;
  }
  assert.deepEqual(calls,[]);
  console.log('Native/Wasm '+name+' matched '+proof.checkpoints+' checkpoints live and replay',proof);
  return proof;
}

evidence.journey=verify('journey',5400,'3fdd02bed573da73441e3d76a0b5c7867549c5b9da607a194c331327a35fe4eb',index=>{
  if(index===17) {
    assert.equal(core.garden_get(104),1);
    assert.equal(core.garden_get(13),3);
  }
});
evidence.den=verify('den',2700,'c6adcc55e529a0326c9d18807935d0435487529f3abd4089621465b5ec2c112f',index=>{
  assert.equal(core.garden_get(115),[1,2,3,4,5,6,6,7,0][index]);
  assert.equal(core.garden_get(117),Number(index>=5));
  if(index===6)assert.equal(core.garden_get(50),5);
  if(index===8)assert.equal(core.garden_get(18),61);
});
evidence.walk=verify('walk',9300,'98d30e438c58c5a264edc65caf0e7ede5bf8efbb76f37c7ed74c540bbbf42029',index=>{
  const site=1+Math.floor(index/10)%3;
  assert.equal(core.garden_get(120),index%10===9 ? 0 : site);
  assert.equal(core.garden_get(134),1+Math.floor(index/10));
  if(index%10===8 || index===30) {
    for(const field of [132,133])assert.equal(core.garden_get(field),[7,5,3][site-1]);
  }
});
evidence.trail=verify('trail',7200,'0f4e4301b456dbe00dbc0eb0b5bf254fdc8b79903908abf3498ec127da8e1f3d',index=>{
  const get=core.garden_get;
  assert.equal(get(120),4);
  assert.equal(get(141),Number(index>=5));
  assert.equal(get(143),Number(index>=5));
  if(get(136)===3){
    assert.deepEqual([get(139),get(140)],index<5?[3,10]:[4,6]);
    assert.ok(get(142)>0);
  }else assert.equal(get(142),0);
  if(index>=12){
    assert.equal(get(136),3);
    assert.deepEqual([get(132),get(133)],[5,5]);
  }
});
const result=JSON.stringify(evidence,null,2)+'\n';
writeFileSync('build/evidence.json',result);
if (process.argv.includes('--record')) writeFileSync('evidence.json',result);
