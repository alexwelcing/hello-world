// New page, no server. At every 100th commit, hand the verified bytes to a
// fresh reactor and require its re-encoded state to match before continuing.
import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync,writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const bundle=await build({absWorkingDir:process.cwd(),stdin:{
  resolveDir:process.cwd(),contents:"export {instantiate} from './host.mjs'; export {validSnapshotSize} from '../src/journal.js'"
},bundle:true,write:false,format:'iife',globalName:'reactor'});
const files=['garden.wasm','journey.fixture','journey.bin','den.fixture','den.bin','walk.fixture','walk.bin',
  'trail.fixture','trail.bin'].map(file=>readFileSync('build/'+file));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
try {
  const page=await browser.newPage();
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const report=await page.evaluate(async array=>{
    const [moduleBytes,journey,stages,den,rooms,walk,plots,trail,legs]=array.map(str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0)));
    const module=await WebAssembly.compile(moduleBytes);
    const size=512+65536*2;
    async function verify(fixture,expected,steps){
      const records=new DataView(fixture.buffer);
      if (fixture.length!==steps*8) throw Error('Truncated journey fixtures');
      const packets=new DataView(expected.buffer);
      const runs=[];
      for(const replay of [false,true]) {
        let core=await reactor.instantiate(module),base=0;
        core.garden_init(42,0);
        const run={mode:replay?'recorded':'live',restoredAtTicks:[]};
        runs.push(run);
        for(let n=0;n<steps;n++){
          const command=records.getUint32(n*8,true);
          const word=records.getUint32(n*8+4,true);
          if(command===6 && !core.garden_visit())throw Error('Rejected visit at motor '+n);
          const intent=command===6 ? 0 : command;
          const event=replay ? core.garden_replay(intent,word) : core.garden_step(intent);
          if(event<0 || core.garden_record()>>>0!==word)throw Error('Decision divergence at motor '+n);
          if((n+1)%300!==0)continue;
          const length=packets.getUint32(base+8,true);
          if (!reactor.validSnapshotSize(length) || base+length>expected.length)
            throw Error('Invalid journey checkpoint at motor '+n);
          for (let generation=0;generation<2;generation++) {
            if (core.garden_save()!==length)throw Error('Invalid snapshot size at motor '+n);
            const state=new Uint8Array(core.memory.buffer,core.garden_buffer(),length);
            let checksum=-1;
            for(let i=0;i<length;i++) {
              if (state[i]===expected[base+i]) continue;
              const local=i<512 || i>=size ? i : (i-512)%65536;
              if(local>=12 && local<16) {checksum=i; continue;}
              return {offset:i,replay,motor:n,generation};
            }
            if(checksum>=0)return {offset:checksum,replay,motor:n,generation};
            if(generation===0){
              core=await reactor.instantiate(module);
              new Uint8Array(core.memory.buffer,core.garden_buffer(),length).set(state);
              if (!core.garden_load(length))throw Error('Fresh reactor rejected checkpoint at motor '+n);
              run.restoredAtTicks.push(core.garden_get(0));
            }
          }
          base+=length;
        }
        if (base!==expected.length) throw Error('Trailing journey checkpoint data');
      }
      return {runs};
    }
    const main=await verify(journey,stages,5400);
    if('offset' in main)return main;
    const house=await verify(den,rooms,2700);
    if('offset' in house)return {...house,fixture:'den'};
    const farm=await verify(walk,plots,9300);
    if('offset' in farm)return {...farm,fixture:'walk'};
    const openTrail=await verify(trail,legs,7200);
    if('offset' in openTrail)return {...openTrail,fixture:'trail'};
    // Independently interrupt each unlocked ritual in a fresh browser reactor.
    let current=await reactor.instantiate(module);
    current.garden_init(42,0);
    const fire=(command,ticks=1)=>{
      const result=current.garden_step(command);
      for (let n=1;n<ticks*3;n++)current.garden_step(0);
      return result;
    };
    const check=(field,expected)=>{
      if(current.garden_get(field)!==expected)throw Error('Stamp test divergence at field '+field);
    };
    const sharedActions=[9,4,10],rituals=[];
    for(let i=0;i<3;i++) {
      fire(11+i);
      for(let n=0;n<3;n++){
        const command=37+3*i+n;
        if(!(fire(command)&16) || fire(command)&4)throw Error('Duplicate stamp accepted');
      }
      fire(10);
      fire(46+i,60);
      if(current.garden_save()!==size)throw Error('Incomplete ritual snapshot');
      const snapshot=new Uint8Array(current.memory.buffer,current.garden_buffer(),size);
      current=await reactor.instantiate(module);
      new Uint8Array(current.memory.buffer,current.garden_buffer(),size).set(snapshot);
      if(!current.garden_load(size))throw Error('Ritual restore failed');
      check(78,46+i);
      check(79,60);
      check(34,sharedActions[i]);
      check(50,sharedActions[i]);
      fire(0,60);
      check(78,0);
      check(74,4+3*(i+1));
      check(106,3*(i+1));
      rituals.push(46+i);
    }
    check(114,511);
    return {runs:main.runs,den:house,walk:farm,trail:openTrail,exploration:{stamps:9,ritualsRestoredAtHalfway:rituals}};
  },files.map(bytes=>bytes.toString('base64')));
  if ('offset' in report) {
    const field=execFileSync('build/garden',['field',String(report.offset)]).toString();
    throw Error('First divergent field '+field+' '+JSON.stringify(report));
  }
  [report.wasm,report.fixture,report.snapshots,report.den.fixture,report.den.snapshots,report.walk.fixture,
   report.walk.snapshots,report.trail.fixture,report.trail.snapshots]=files.map(bytes=>createHash('sha256').update(bytes).digest('hex'));
  report.chromium=browser.version();
  const json=JSON.stringify(report,null,2)+'\n';
  writeFileSync('build/journey-browser.json',json);
  if (process.argv.includes('--record'))writeFileSync('journey-browser.json',json);
  console.log('FTLC native and Chromium '+report.chromium+' matched 18 journey, 9 den, 31 walk and 24 trail checkpoints live and recorded, 164 fresh Wasm restores, all 9 stamps and 3 additional ritual restores');
} finally {
  await browser.close();
}
