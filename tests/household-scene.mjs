// make -C engine build/garden.wasm && node --test tests/household-scene.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three'
import {instantiate} from '../engine/host.mjs'
import {gate} from '../src/camera/director.js'
import {localToWorld,worldToLocal} from '../src/buildings/plan.js'
import {daylight} from '../src/plains/sky-light.js'
import {landform} from '../src/plains/landform.js'
import {tracker} from '../src/roam/tracking.js'
import {parcels} from '../src/plains/settlement.js'
import {footprint} from '../src/homestead.js'
import {household,workerPose} from '../src/households/scene.js'
import {followShot,journeys} from '../src/traders/road.js'
import {marketStreet} from '../src/plains/market-street.js'

const c=await instantiate(readFileSync(new URL('../engine/build/garden.wasm',import.meta.url)))
const world=landform(42),material=new MeshBasicMaterial(),light=daylight(14)
const read=()=>Int32Array.from({length:960},(_,j)=>c.garden_get(j))
const fresh=()=>{
  c.garden_init(42,0)
  c.garden_step(90)
}
const inside=(shot,point)=>{
  const {eye,aim,height,span}=shot
  for(const aspect of [390/844,320/568,844/390]){
    const camera=new PerspectiveCamera(gate(eye,aim,span,height,aspect).fov,aspect)
    camera.position.fromArray(eye)
    camera.lookAt(...aim)
    camera.updateMatrixWorld()
    const v=new Vector3(...point).project(camera)
    assert.ok(v.z<1&&v.z>0&&Math.abs(v.x)<.98&&Math.abs(v.y)<.98,
      'Subject left the '+aspect+' gate at '+v.toArray())
  }
}
function rig(){
  const company=new Group(),track=tracker()
  const family=household(company,{propMaterial:material,light,backplate:{}})
  function prepare(s){
    const story=track.track(world,s,.05,true)
    family.prepare(s,story,.05,true)
    return story
  }
  function draw(s){
    const story=prepare(s),{frame}=story.site
    const lamps=[]
    company.position.set(frame.x,frame.y,frame.z)
    company.rotation.y=frame.rotation
    company.scale.setScalar(frame.scale)
    family.project(story,(p,x,y,z)=>{p.face=[x,y,z]},s[0]/20,.05,true,
      (u,pos)=>lamps.push(pos))
    return {...story,lamps}
  }
  return {company,family,draw}
}

test('Committed household positions, door visibility and mobile framing survive seeks',()=>{
  fresh()
  c.garden_step(54)
  const states=[read()]
  for(let n=0;n<7200;n++){
    c.garden_step(0)
    if(!(n%12))states.push(read())
  }
  const {family,draw}=rig()
  const opening=draw(states[0])
  assert.equal(family.focus,-1)
  for(const point of family.points){
    assert.ok(point.shown)
    inside(opening.shot,point.face)
  }
  const seen=new Set()
  for(let i=0;i<2;i++){
    family.watch(i)
    for(const s of [...states].reverse()){
      const k=864+32*i
      const {site,ground,shot,lamps}=draw(s)
      assert.equal(shot.name,'host')
      const [x,y,z]=family.positions()[i]
      assert.deepEqual([x,y,z],[s[k+3]*.001,ground(x,z),s[k+4]*.001])
      assert.ok(family.points[i].shown,[i,s[0],s[125],x,z,...worldToLocal(site.frame,...shot.eye)].join(','))
      inside(shot,family.points[i].face)
      if(z>4||z< -2){
        inside(shot,localToWorld(site.frame,x,y,z))
        inside(shot,localToWorld(site.frame,x,y+2.04,z))
      }
      if(z< -2&&!s[125]&&family.positions()[1-i][2]>0){
        assert.equal(family.points[1-i].shown,false)
        assert.equal(lamps.length,1)
      }
      if(s[k+2]===9&&s[k+11]===1-i)inside(shot,family.points[1-i].face)
      seen.add(s[k+2])
      const prev=workerPose(s,i,ground,null,.05,0)
      assert.equal(prev.pos[0],(s[k+3]-s[k+5])*.001)
      assert.equal(prev.pos[2],(s[k+4]-s[k+6])*.001)
    }
  }
  assert.ok(seen.has(1)&&seen.has(2)&&seen.has(9))
  family.hide()
  assert.equal(family.focus,-1)
  assert.ok(family.points.every(p=>!p.shown))
})

test('A nearby visit frames both participants and returns the speaker’s gaze',()=>{
  const {family,draw}=rig()
  for(const intent of [140,141,142]){
    fresh()
    c.garden_step(54)
    for(let n=0;n<116;n++)c.garden_step(0)
    assert.ok(c.garden_step(intent)&4)
    const s=read()
    assert.equal(s[875],2)
    family.watch(0)
    const {site,shot,cast}=draw(s)
    const [x,y,z]=family.positions()[0]
    assert.deepEqual(cast[0].look,[x,y+1.21,z])
    inside(shot,family.points[0].face)
    const [u,v,w]=cast[0].pos
    inside(shot,localToWorld(site.frame,u,v+.71,w))
  }
})

test('Farm changes replace two rigs and two benches, and real pantry counts set the loads',()=>{
  fresh()
  const {company,draw,family}=rig()
  let last,slots
  for(let county=25;county<=1000;county+=125){
    const address=c.garden_farm(county,11)
    c.garden_step(address)
    const s=read()
    assert.equal(s[849],address)
    draw(s)
    assert.equal(family.focus,-1)
    const count=company.children.length
    if(slots)assert.equal(count,slots)
    slots=count
    const tables=company.children.filter(obj=>obj.name==='Packing bench')
    assert.equal(tables.length,2)
    for(let i=0;i<2;i++){
      const k=864+i*32
      const n=s[852+s[k+1]],count=s[865]===s[897]?Math.floor((n+1-i)/2):n
      const table=tables[i]
      assert.equal(table.geometry.drawRange.count,table.userData.amount[Math.min(9,count)])
      assert.ok(company.getObjectByName('Household '+s[k])?.visible)
      if(last)assert.equal(company.getObjectByName('Household '+last[k]),undefined)
    }
    family.watch(1)
    draw(s)
    assert.equal(company.getObjectByName('Packing bench'),tables[0])
    last=s
    c.garden_step(55)
  }
})

test('A trader faces the same seller who lives at the surveyed farm',()=>{
  fresh()
  for(let n=0;n<5500&&c.garden_get(720)!==2;n++)c.garden_step(0)
  const s=read(),p=journeys()(world,s,0),q=p.vendor
  assert.equal(p.place,'farm')
  assert.ok(q)
  const {shot}=followShot(world,p)
  for(const {x,y,z} of [p,q]){
    inside(shot,[x,y,z])
    inside(shot,[x,y+2.25,z])
  }
  const stage=new Group(),street=marketStreet(stage,material,{})
  street.follow(0)
  street.prepare(world,s)
  street.display(s,p.x,p.z,0,0,42,light,.05,true,.05)
  const seller=stage.getObjectByName('Household '+q.seed)
  assert.ok(seller?.visible)
  street.exit()
  street.display(s,0,0,0,0,42,light,.05,true,.05)
  assert.equal(seller.visible,false)
  c.garden_step(s[725])
  const k=864+32*q.index
  assert.equal(c.garden_get(849),s[725])
  assert.equal(c.garden_get(k),q.seed)
  assert.equal(c.garden_get(k+1),q.role)
})

test('Survey leaves space for the seller beyond the crate on a rotated wagon lot',()=>{
  const s=new Int32Array(960)
  s[752]=2
  s[757]=c.garden_farm(104,1+(104*683)%4096)
  s[936]=25
  const p=journeys()(world,s,1)
  const [,x,z,,scale]=parcels(world,p.i,p.j).find(plot=>plot[0]==='wagon')
  const {width,depth}=footprint('wagon')
  for(const q of [p,p.stand,p.vendor]){
    assert.ok(Math.hypot(q.x-x,q.z-z)>Math.hypot(width,depth)*scale*.5+.48)
  }
})
