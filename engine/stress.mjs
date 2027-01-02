import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {instantiate} from './host.mjs';

const module=await WebAssembly.compile(readFileSync('build/garden.wasm'));
const reference=await instantiate(module);
const interrupted=await instantiate(module);
function save(core) {
  const size=core.garden_save();
  return new Uint8Array(core.memory.buffer,core.garden_buffer(),size);
}

// Compare a continuously running instance with one reconstructed repeatedly
// at option boundaries, touch responses and arbitrary motor substeps.
let restores=0;
for (let flags=0;flags<8;flags++) {
  for (let seed=0;seed<32;seed++) {
    reference.garden_init(seed,flags);
    interrupted.garden_init(seed,flags);
    for (let k=0;k<2500;k++) {
      if (k>=640 && reference.garden_get(14)) {
        assert.equal(reference.garden_visit(),1);
        assert.equal(interrupted.garden_visit(),1);
      }
      const intent=k===seed*10 ? 1 : k%191===0 ? 3+seed%3 : 0;
      const event=reference.garden_step(intent);
      assert.equal(interrupted.garden_step(intent),event);
      if ((event & 0x3c) || k%173===0) {
        const snapshot=save(interrupted);
        interrupted.garden_init(999,0);
        assert.equal(interrupted.garden_load(snapshot.length),1);
        restores++;
      }
    }
    assert.deepEqual(save(interrupted),save(reference),'flags '+flags+', seed '+seed);
  }
}
console.log('WEB-07/08 core only, 256 interrupted runs matched, '+restores+' restores');

// Combine the reed policy with an operating market. Follow the same inputs
// on a continuously live core and a replay core that is repeatedly torn
// down mid-trip. A route signature must not overwrite the recorded choices.
let roadRestores=0, farms=0, purchases=0, sales=0;
for (let seed=0;seed<16;seed++) {
  let state=seed+1;
  function draw(n) {
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return (state>>>6)%n;
  }
  function command(k) {
    if (!k) return 90;
    if (k===1) return 1;
    if (k%401===0) return 91;
    if (k%203===0) return reference.garden_farm(1+draw(1000),1+draw(4096));
    if (k%37===0) return 130+draw(8);
    if (k%79===0) return 100+draw(30);
    if (k%345===0) return 55;
    return k%161===0 ? 1+draw(5) : 0;
  }
  reference.garden_init(seed,0);
  interrupted.garden_init(seed,0);
  for (let k=0;k<6400;k++) {
    const intent=command(k);
    const events=reference.garden_step(intent);
    const actual=interrupted.garden_replay(intent,reference.garden_record());
    assert.equal(actual,events,'replay seed '+seed+' motor '+k);
    if (events&4) {
      if (intent>=0x40000000) farms++;
      else if (intent>=134) sales++;
      else if (intent>=130) purchases++;
    }
    if (k%137===0 || k===6399) {
      const snapshot=save(interrupted);
      assert.deepEqual(snapshot,save(reference),'route seed '+seed+' motor '+k);
      interrupted.garden_init(999,0);
      assert.equal(interrupted.garden_load(snapshot.length),1);
      roadRestores++;
    }
  }
}
assert.ok(farms && purchases && sales);
console.log('ROAD 16 interrupted replays matched', {roadRestores,farms,purchases,sales});

// Revisit the same two households in alternating order. Include both
// visitors' attempts during work, mid-approach saves, rejection cooldowns,
// departures and days when neither family is in the camera's view.
// Only the same-county pairs can remember each other as suppliers.
let homeRestores=0, interactions=0, refusals=0, meetings=0, remoteDays=0, partners=0;
for(let seed=1;seed<=8;seed++){
  const neighbours=seed%2===0;
  const residents=[];
  const lots=[reference.garden_farm(seed,1),reference.garden_farm(neighbours?seed:1001-seed,4096)];
  reference.garden_init(seed,0);
  interrupted.garden_init(seed,0);
  let steps=0;
  function take(intent,snapshot=false){
    const events=reference.garden_step(intent), record=reference.garden_record();
    assert.equal(interrupted.garden_replay(intent,record),events,'household replay at '+steps);
    assert.equal(interrupted.garden_record(),record);
    if(intent>=140&&intent<=151){
      if(events&4)interactions++;
      else refusals++;
    }else if(intent)assert.ok(events&4,'expected acceptance for '+intent);
    steps++;
    if(snapshot||steps%179===0){
      const bytes=save(interrupted);
      assert.deepEqual(bytes,save(reference));
      interrupted.garden_init(234,1);
      assert.equal(interrupted.garden_load(bytes.length),1,'household restore at '+steps);
      assert.deepEqual(save(interrupted),save(reference));
      homeRestores++;
    }
  }
  take(90);
  for(let pass=0;pass<6;pass++){
    const slot=pass%2;
    take(lots[slot],true);
    assert.equal(reference.garden_get(849),lots[slot]);
    assert.equal(reference.garden_get(851),1+Math.floor(pass/2));
    const id=reference.garden_get(864), partner=reference.garden_get(958);
    if(pass<2)residents.push(id);
    assert.equal(id,residents[slot]);
    if(partner){
      assert.ok(neighbours);
      assert.equal(partner,residents[1-slot]);
      partners++;
    }else assert.equal(reference.garden_get(959),0);
    meetings++;
    for(let k=0;k<1200;k++){
      const action=140+(seed+pass+Math.floor(k/107))%12;
      take(k%107<2?action:0);
    }
    take(55,true);
    for(let day=0;day<pass+1;day++){take(91,day===pass);remoteDays++;}
  }
}
assert.ok(interactions&&refusals&&partners);
console.log('HOME 8 interrupted replays matched', {homeRestores,meetings,remoteDays,interactions,refusals,partners});
