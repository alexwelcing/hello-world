import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const node=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'})
const benchmark=process.argv.includes('--measure')
const explore=process.argv.includes('--world')
if(!benchmark&&!explore){
  execFileSync('make',['-C','engine','versions','test','gcc','stress'],{stdio:'inherit'})
  node('tools/roads.mjs','--check')
  node('tests/letters-run.mjs','--rounds')
  node('tests/letters-run.mjs','--reverse')
  node('tools/footprints.mjs','--check')
  node('--test','tests/survey-match.mjs','tests/locomotion.mjs','tests/ecology.mjs','tests/intent.mjs','tests/plains.mjs','tests/lines.mjs','tests/porch.mjs','tests/buildings.mjs','tests/director.mjs','tests/tumble-render.mjs','tests/district.mjs','tests/skylight.mjs','tests/field-art.mjs','tests/grounding.mjs','tests/room-contact.mjs','tests/coat.mjs','tests/pair-motion.mjs','tests/switch-art.mjs','tests/switch-landmark.mjs','tests/caravan-scene.mjs','tests/trader-art.mjs','tests/household-art.mjs','tests/household-scene.mjs','tests/fields.mjs','tests/crop.mjs')
  execFileSync('python3',['-B','tools/catalog.py','check'],{stdio:'inherit'})
  execFileSync('python3',['-B','tests/catalog_test.py'],{stdio:'inherit'})
  execFileSync('python3',['-B','tests/study_test.py'],{stdio:'inherit'})
  node('tests/switch-board.mjs','--wasm')
  node('tests/census.mjs')
  node('tests/stead.mjs')
  node('tests/work-objects.mjs')
  node('tests/roadside.mjs')
  node('tests/atlas-capacity.mjs')
  node('tests/physics.mjs')
  node('tests/handling.mjs')
  node('tests/growth.mjs')
  node('tests/pose.mjs')
  node('tests/motion-study.mjs')
  node('tests/fidelity.mjs')
  node('tests/fittings.mjs','64')
  node('tests/room.mjs')
  node('tests/lamplight.mjs')
  node('tests/heirlooms.mjs')
  node('tests/skylight-render.mjs')
  node('tests/lighting-study.mjs')
  node('tests/browser-parity.mjs')
  node('engine/browser-journey.mjs')
}
node('tools/build.mjs')
const port=process.env.TEST_PORT||'4198'
process.env.BASE_URL='http://127.0.0.1:'+port
const server=spawn(process.execPath,['tools/serve.mjs'],{env:{...process.env,PORT:port},stdio:['ignore','pipe','inherit']})
try{
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Test server unavailable')})])
  const served=await (await fetch(process.env.BASE_URL+'/garden.wasm')).arrayBuffer()
  assert.deepEqual(Buffer.from(served),readFileSync('engine/build/garden.wasm'))
  if(benchmark)node('tests/measure.mjs')
  else if(explore){
    node('tests/upgrade.mjs')
    node('tests/estuary.mjs')
    node('tests/discoveries.mjs')
  } else {
    node('tests/worker.mjs')
    node('tests/switch-touch.mjs')
    node('tests/caravan-touch.mjs')
    node('tests/household-touch.mjs')
    node('tests/letters-touch.mjs')
    node('tests/bond-touch.mjs')
    node('tests/power-touch.mjs')
    node('tests/play.mjs')
    node('tests/survey.mjs')
    node('tests/den.mjs')
    node('tests/physics-touch.mjs')
    node('tests/field-touch.mjs')
    node('tests/counties.mjs')
    node('tests/working-farms.mjs')
    node('tests/workshop.mjs')
    node('tests/interiors.mjs')
    node('tests/walk.mjs')
    node('tests/trails.mjs')
  }
}finally{server.kill()}
