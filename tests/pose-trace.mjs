// Exercise the published input and probe ABI. A single trace feeds both
// numerical rig assertions and the WebGL plate, including earned moves.
import assert from 'node:assert/strict'

export function trainingTrace(core,i){
  const base=336+56*i,frames=[],commands=[]
  const get=k=>core.garden_get(base+k)
  function step(intent=0){
    commands.push(intent)
    const result=core.garden_step(intent)
    if(intent)assert.ok(result&4,'rejected training intent '+intent)
    const s=Array.from({length:448},(_,k)=>core.garden_get(k))
    frames.push({s,t:frames.length,kind:get(0),stage:get(1),u:get(2)})
  }
  function waitFor(test){
    for(let t=0;t<1200;t++){
      if(test())return
      step()
    }
    assert.fail('move did not become available '+JSON.stringify(frames.at(-1).s.slice(base,base+16)))
  }
  core.garden_init(42,0)
  const recipe=Array.from({length:30},(_,k)=>core.garden_morph(i,k))
  step(67)
  function perform(move,again=0){
    waitFor(()=>get(3)&1)
    step(move+4*i)
    if(again){
      waitFor(()=>get(1)===2&&get(2)>=382)
      step(again+4*i)
    }
    waitFor(()=>get(1)===0)
  }
  perform(60)
  perform(61)
  perform(60,60)
  perform(60,60)
  perform(60,62)
  for(const move of [1,2,3,4]){
    assert.ok(frames.some(f=>f.kind===move&&f.stage===2),'missing active move '+move)
    assert.ok(frames.some(f=>f.kind===move&&f.stage===3),'missing recovery '+move)
  }
  return {i,base,recipe,frames,commands}
}
