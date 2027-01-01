// Check actual palette transforms, including the pivots between adjacent
// dual-quaternion bones and the grip anchor during the sweep.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Quaternion,Vector3} from 'three'
import {instantiate} from '../engine/host.mjs'
import {createResident} from '../src/residents.js'
import {J} from '../src/resident-geometry.js'
import {interpolatePose} from '../src/den/playfield.js'
import {trainingTrace} from './pose-trace.mjs'

const core=await instantiate(readFileSync('engine/build/garden.wasm'))
const flat=()=>0
const traces=[0,1].map(i=>trainingTrace(core,i))
for(const {i,base,recipe,frames,commands} of traces){
  const r=createResident(i,recipe),{size,face,tail}=r.measurements
  const {qr,qd}=r.mesh.material.uniforms
  const all=new Set()
  function point(j,v){
    const a=qr.value[j],b=qd.value[j]
    const q=new Quaternion(a.x,a.y,a.z,a.w)
    const d=new Quaternion(b.x,b.y,b.z,b.w).multiply(q.clone().conjugate())
    return new Vector3(...v).applyQuaternion(q).add(new Vector3(d.x,d.y,d.z).multiplyScalar(2))
  }
  let worst=0
  function attached(j,k,v){
    worst=Math.max(worst,point(j,v).distanceTo(point(k,v)))
  }
  core.garden_init(42,0)
  const restored=new Set()
  for(const {t,s,kind,stage} of frames){
    core.garden_step(commands[t])
    const pose=s.slice(base+32,base+56)
    const read=()=>pose.map((_,k)=>core.garden_get(base+32+k))
    assert.deepEqual(read(),pose)
    if(!stage){
      assert.ok(pose.every(v=>v===0))
      continue
    }
    pose.forEach((v,j)=>{if(v)all.add(j)})
    const sample=kind*10+stage
    if(!restored.has(sample)&&s[base+2]>=270){
      const size=core.garden_save()
      const data=new Uint8Array(core.memory.buffer,core.garden_buffer(),size).slice()
      core.garden_step(0)
      read()
      new Uint8Array(core.memory.buffer,core.garden_buffer(),size).set(data)
      assert.equal(core.garden_load(size),1)
      assert.deepEqual(read(),pose,'load must invalidate pose cache')
      restored.add(sample)
    }
    const h=266+11*i
    r.root.position.y=s[h]/1000
    r.animate({t:t/60,pose:s,ground:s[h]&&!s[h+2]?null:flat,flight:s[h+1]/1000})
    assert.ok(qr.value.every(q=>Math.abs(q.length()-1)<1e-6))
    assert.ok(qd.value.every(q=>Number.isFinite(q.length())))
    attached(J.head,J.jaw,[0,-.055*face,.034*face])
    attached(J.body,J.crest,[0,.779*size,-.083*size])
    attached(J.body,J.tail,[0,.662*size,-.437*size])
    attached(J.tail,J.tailMid,[0,.48*size,(-.437-.34*tail)*size])
    attached(J.tailMid,J.tailTip,[0,.224*size,(-.437-.66*tail)*size])
    for(const [index,j] of [...J.arm,...J.leg].entries()){
      attached(j+2,J.claws[index],[0,0,.042*size])
      const pad=point(j+2,[0,0,0])
      assert.ok(pad.distanceTo(r.occluders[[0,1,4,5][index]])<1e-6)
      if(index===i)assert.ok(pad.distanceTo(r.hand.position)<1e-6)
    }
    if(kind===3&&stage===2){
      assert.ok(Math.abs(pose[4]-s[base+2]*Math.PI*2)<1.5,'tail contact azimuth')
      assert.ok(pose[0]===1000)
    }
    if(kind===2&&stage===2&&s[base+2]<100){
      assert.ok(Math.abs(pose[5])>=400&&pose[21]>=200,'bank and flare on second impulse')
    }
  }
  assert.equal(all.size,24)
  assert.equal(restored.size,10)
  assert.ok(worst<1e-6,'detached hinge')
  const once=frames.find(f=>f.kind===2&&f.stage===2)
  r.setLowDetail(true)
  r.animate({pose:once.s,reduced:true})
  assert.ok(qd.value.every(q=>Number.isFinite(q.length())))
  r.animate({pose:Array(336).fill(0)})
  assert.deepEqual(qr.value[J.jaw],qr.value[J.head],'stale move leaked into legacy frame')
  console.log('PASS',r.root.name,frames.length,'motor steps,',restored.size,'pose restores, maximum hinge drift',worst)
  r.dispose()
}

// The worker can skip a committed sample on a slow phone. A cut, a legacy
// packet or a seek must not drag the last sweep into another location.
for(const {frames,base} of traces){
  const scratch=new Float32Array(448),turn=base+36
  const end=frames.findIndex(f=>f.kind===3&&f.stage===3)
  const before=frames[end-3].s,after=frames[end].s
  const half=interpolatePose(after,before,.5,scratch)
  assert.ok(half[turn]>before[turn]&&half[turn]<6400,'follow short arc through zero')
  const y=base+33
  assert.equal(half[y],(before[y]+after[y])*.5)
  assert.equal(interpolatePose(after,frames[end-6].s,.5,scratch),after,'skipped tick')
  assert.equal(interpolatePose(before,after,.5,scratch),before,'time reset')
  assert.equal(interpolatePose(after,null,.5,scratch),after,'camera cut')
  assert.equal(interpolatePose(after,before,1,scratch),after,'reduced motion')
  assert.equal(interpolatePose(after,before.slice(0,336),0,scratch),after,'legacy state')
}
console.log('PASS joint interpolation, full turn wrap, skipped ticks, resets and reduced motion')
