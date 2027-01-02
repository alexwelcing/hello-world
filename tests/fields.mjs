import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {landform} from '../src/plains/landform.js'
import {parcels} from '../src/plains/settlement.js'
import {strips,growing,farmAir} from '../src/plains/cropland.js'

const world=landform(42)
test('revisit the same planted strips across the survey and at the bend',()=>{
  let farms=0,beds=0,outfields=0
  function visit(i,j){
    const lots=strips(world,i,j)
    const anchors=lots.map(p=>[p.side,p.offsetX,p.offsetZ,p.seed,p.retention])
    for(const p of lots)p.dispose()
    return anchors
  }
  assert.equal(visit(0,0).length,2)
  for(const [x,y] of [[0,0],[-13041,8134],[14288,-8011]]){
    for(let i=x-9;i<=x+9;i++)for(let j=y-9;j<=y+9;j++){
      if(!parcels(world,i,j).some(([type])=>type==='house')){
        if(visit(i,j).length)outfields++
        continue
      }
      const plots=visit(i,j)
      farms++
      assert.deepEqual(visit(i,j),plots)
      for(const [,a,b,,water] of plots){
        assert.ok(Number.isFinite(a+b)&&water>=0&&water<=1)
        beds++
      }
    }
  }
  console.log({farms,beds,outfields})
  assert.ok(outfields>10)
  assert.ok(farms>=5&&beds>=farms&&beds<=farms*2)
})

test('two staggered crops follow active simulation ticks, including skipped dawns',async()=>{
  const c=await instantiate(readFileSync(new URL('../engine/build/garden.wasm',import.meta.url)))
  const read=()=>Int32Array.from({length:960},(_,k)=>c.garden_get(k))
  c.garden_init(42,0)
  c.garden_step(90)
  const first=read(),bed={side:-1,retention:.26}
  const start=growing(first,{},bed)
  assert.equal(start.cut,false)
  assert.equal(growing(first,{},{...bed,side:1}).cut,true)
  for(let i=0;i<3*5400;i++)c.garden_step(0)
  const ripe=read()
  assert.ok(growing(ripe,{},bed).growth>start.growth+.24)
  assert.deepEqual(growing(first,{},bed),start)
  assert.ok(c.garden_step(91)&4)
  const next=read()
  assert.ok([6000,6001].includes(next[844]))
  assert.ok(growing(next,{},bed).cut)
  assert.ok(!growing(next,{},{...bed,side:1}).cut)
  assert.ok(c.garden_step(91)&4)
  assert.ok(read()[844]<=1)
})

test('dry soil opens the canopy and supplies local dust, old snapshots stay finite',()=>{
  const s=new Int32Array(960),bed={side:-1,retention:.16}
  const air={moisture:.32,cover:.47,dust:.15}
  s[718]=s[816]=1
  s[845]=900
  const wet=growing(s,air,bed),wetAir=farmAir(air,s)
  s[845]=0;s[846]=s[847]=980
  const dry=growing(s,air,bed),dryAir=farmAir(air,s)
  assert.ok(dry.stress>wet.stress&&dry.growth<wet.growth)
  assert.ok(wetAir.cover>dryAir.cover&&wetAir.dust<dryAir.dust&&wetAir.moisture>dryAir.moisture)
  assert.ok(Number.isFinite(growing(s.slice(0,820),air,bed).growth))
  assert.equal(farmAir(air,s.slice(0,820)),air)
})
