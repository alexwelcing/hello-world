import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {createHabitat} from '../src/habitats.js'

// Exercise the production camera and road geometry without a GPU. Only the
// final raster call is omitted. The goods originate in the native rules.
test('Roadside crates have reachable price tags and retire bought decorations',async()=>{
  const sim=await instantiate(readFileSync('engine/build/garden.wasm'))
  sim.garden_init(42,0)
  const rec=[0,1].map(i=>Array.from({length:30},(_,j)=>sim.garden_morph(i,j)))
  const state=()=>Array.from({length:144},(_,j)=>sim.garden_get(j))
  for(const m of [1,2,3]){
    sim.garden_step(10+m)
    const s=state(),canvas={}
    assert.equal(s[64],m)
    const world=createHabitat({domElement:canvas,render(){}},rec,m)
    assert.deepEqual(world.stands.map(q=>q.id),[[28,36],[29,35],[30]][m-1])
    for(const [clientWidth,clientHeight] of [[390,844],[320,568],[844,390],[568,320],[1280,720]]){
      Object.assign(canvas,{clientWidth,clientHeight,height:clientHeight})
      world.render(s,0,true)
      for(const tag of world.stands){
        assert.ok(tag.visible)
        assert.ok(tag.y>130&&tag.y+48<=clientHeight-55)
      }
      const [a,b]=world.stands
      if(b)assert.ok(Math.abs(a.x-b.x)>=119)
    }
    world.pan(21,8)
    world.render(s,0,true)
    assert.ok(world.stands.every(tag=>!tag.visible))
    if(m===1){
      world.focus(0)
      sim.garden_step(28)
      const bought=state()
      assert.equal(bought[77],1)
      assert.equal(bought[74],s[74]-3)
      world.render(bought,0,true)
      assert.deepEqual(world.stands.map(q=>q.visible),[false,true])
    }
    world.dispose()
  }
})
