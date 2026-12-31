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
