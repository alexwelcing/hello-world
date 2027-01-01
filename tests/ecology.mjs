// Run independently using node --test tests/ecology.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {landform,site} from '../src/plains/landform.js'
import {catchment} from '../src/plains/drainage.js'
import {soil} from '../src/plains/earth.js'
import {weather,countyFront,waterBalance,retention,response} from '../src/plains/ecology.js'
import {parcels,threshold,stairs} from '../src/plains/settlement.js'
import {precipitate} from '../src/plains/rain.js'

test('Drainage crosses closed depressions, conserving contributing area and sediment at all outlets',()=>{
  // A shallow plane cut by a trough and a closed low pocket on one side.
  const channel=z=>[3*Math.sin(z/19),1]
  const terrain=(x,z)=>Math.abs(x)*.17+Math.sin(z/6)-7*Math.exp(-((x-36)**2+(z-42)**2)/96)
  const {flow,change,downstream,area,head,exported}=catchment(channel,terrain,0,0)
  let outlets=0,total=0,fill=0,cut=0,spill=0
  const incoming=new Uint32Array(area.length).fill(1)
  for(let k=0;k<area.length;k++){
    const p=downstream[k]
    assert.ok(flow[k]>=0&&flow[k]<=1)
    if(p<0){
      outlets++;total+=area[k]
    }else{
      assert.ok(head[p]<head[k],'downstream must be acyclic')
      assert.ok(Math.abs(k%57-p%57)<=1&&Math.abs(Math.floor(k/57)-Math.floor(p/57))<=1)
      incoming[p]+=area[k]
    }
    cut+=Math.max(0,-change[k])
    fill+=Math.max(0,change[k])
    spill=Math.max(spill,head[k]-terrain((k%57-28)*4,Math.floor(k/57)*4))
  }
  assert.equal(outlets,32)
  assert.equal(total,area.length)
  assert.ok(area.every((n,k)=>n===incoming[k]))
  assert.ok(spill>1&&cut>0&&fill>0&&exported>0)
  assert.ok(Math.abs(cut-fill-exported)<.0001)
})

test('Drainage is continuous at coarse station edges and identical after eviction and reverse travel',()=>{
  const world=landform(42)
  const stations=[[226,114],[-120,-128],[33554432.125,-67000256.25],[-7829357.125,772015.625]]
  const sample=([x,z])=>[world.drainageAt(x,z),world.surface(x,z)]
  const first=stations.map(sample)
  for(let n=0;n<44;n++)world.surface(2056+n*256,1900+n*160)
  assert.ok(world.catchments<=24)
  assert.deepEqual(stations.slice().reverse().map(sample).reverse(),first)
  const other=landform(8233)
  assert.notDeepEqual(first,stations.map(([x,z])=>[other.drainageAt(x,z),other.surface(x,z)]))
  for(const [x,z] of [[116,128],[-112,-128],[4556,8192],[-667812,1048832]]){
    const a=world.drainageAt(x-.0001,z-.0001),b=world.drainageAt(x+.0001,z+.0001)
    assert.ok(Math.abs(a.flow-b.flow)<.0005)
    assert.ok(Math.abs(a.change-b.change)<.0005)
  }
})

test('The shallows, graded home, and saved farmhouse landings retain their surveyed heights',()=>{
  const w=landform(42)
  for(const [x,z,y] of [[0,.01,-.074],[.93,0,.11290787850127373],
    [1.63,-1.13,.12512952712385103],[site.x,site.z,1.6876850765507865]]){
    assert.ok(Math.abs(w.surface(x,z)-y)<1e-8)
    assert.equal(w.drainageAt(x,z).change,0)
  }
  for(const [i,j,y,lower] of [[3,11,3.604495488,-.324850437],[-3,-5,5.983479401,-.373001336],
    [-9,-1,3.86830377,-.208220908]]){
    const lot=parcels(w,i,j).find(([type])=>type==='house')
    assert.ok(lot)
    const f=threshold(w,lot),stair=stairs(w,f)
    assert.ok(Math.abs(f.y-y)<1e-7)
    assert.equal(stair.steps,4)
    assert.ok(Math.abs(stair.lower-lower)<1e-7)
    const run=site.porch+site.tread*stair.steps
    const h=w.surface(f.x+run*f.scale*Math.sin(f.rotation),f.z+run*f.scale*Math.cos(f.rotation))
    assert.ok(Math.abs(f.y+f.scale*(stair.lower-site.floor)-h)<1e-7)
  }
})

test('Every water balance step accounts for storage, evaporation, drainage and runoff',()=>{
  const s={moisture:.08,shoots:0,roots:.11}
  let overflow=0
  for(let k=0;k<600;k++){
    const initial=s.moisture,rain=k%80<18?.91:0
    waterBalance(s,rain,.63,4)
    const remaining=initial+s.input-s.evaporation-s.drainage-s.runoff
    assert.ok(Math.abs(s.moisture-remaining)<1e-12)
    assert.ok(s.moisture>=0&&s.moisture<=1)
    assert.ok(s.roots>=0&&s.shoots>=0&&s.roots+s.shoots<=1)
    overflow+=s.runoff
  }
  assert.ok(overflow>1)
})

test('Rain fronts precede green-up, shoots mature, and drought leaves roots after seedlings die back',()=>{
  const at=t=>weather(42,0,0,t)
  const storm=at(65),drought=at(40),wet=at(80),green=at(116),dry=at(192)
  assert.ok(drought.dust>.83&&drought.moisture<.04)
  assert.ok(storm.rain>.6&&storm.runoff>0)
  assert.ok(wet.moisture>storm.moisture&&wet.shoots>wet.roots)
  assert.ok(green.cover>wet.cover&&green.roots>green.shoots)
  assert.ok(dry.roots>dry.shoots&&dry.cover<green.cover)
  assert.notDeepEqual(storm,weather(42,412,-138,65))
  assert.notDeepEqual(storm,weather(314,0,0,65))
  for(const t of [0,65,10.95,483,650007,0xffffffff/20]){
    const state=at(t)
    assert.ok(Object.values(state).every(v=>v>=0&&v<=1))
    assert.deepEqual(state,at(t))
    for(const key of ['rain','moisture','cover','dust']){
      assert.ok(Math.abs(state[key]-at(t+.05)[key])<.025)
    }
  }
  assert.deepEqual(storm,at(65))
})

test('The terrain pigment carries the same water capacity used for greening and wet clay',()=>{
  const world=landform(42)
  for(const [x,z] of [[.93,0],[22,12],[95.7,355],[12590.5,-22011.25]]){
    const r=world.row(x,z),h=world.surface(x,z,r)
    const q=world.drainageAt(x,z,r)
    const bits=retention(q,world.exposure(x,z))
    assert.equal(soil(world,x,z,r,h)&7,bits)
  }
  const green=weather(42,0,0,116)
  const bank=response(green,1),ridge=response(green,0)
  assert.ok(bank.live>ridge.live&&bank.wet>ridge.wet)
})

test('Rain is one bounded camera-relative draw that disappears when dry or reduced',()=>{
  const stage=new T.Group(),ecology={value:new T.Vector4()}
  const update=precipitate(stage,{ecology,base:{value:new T.Vector2()}})
  assert.equal(stage.children.length,1)
  const field=stage.children[0]
  update(0,false)
  assert.ok(!field.visible)
  ecology.value.x=.84
  update(65,false)
  assert.ok(field.visible)
  const g=field.geometry
  assert.ok(g.instanceCount>0&&g.instanceCount<=g.attributes.drop.count)
  const phase=field.material.uniforms.phase.value
  update(65+32,false)
  assert.equal(field.material.uniforms.phase.value,phase)
  update(65,true)
  assert.ok(!field.visible)
  g.dispose()
  field.material.dispose()
})

test('Local prices, rainfall and soil wetness share one market front, leaving distant farms alone',()=>{
  const field=weather(42,0,-45,57)
  const [clear,gale,blizzard,rain]=[0,1,2,3].map(code=>countyFront(field,code,3,45))
  assert.ok(clear.dust<gale.dust&&gale.dust<blizzard.dust&&blizzard.dust<=1)
  assert.ok(clear.wind<gale.wind&&gale.wind<blizzard.wind)
  assert.equal(clear.rain+gale.rain+blizzard.rain,0)
  assert.ok(rain.rain>=.68&&rain.dust<.05&&rain.moisture>clear.moisture)
  assert.ok(countyFront(field,0,6,0).moisture>countyFront(field,0,0,0).moisture)
  assert.equal(countyFront(field,1,3,200),field)
})
