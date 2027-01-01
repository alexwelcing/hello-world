import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Vector4,Object3D} from 'three'
import {framing} from '../src/framing.js'
import {pairMotion} from '../src/pair-motion.js'
import {createResident} from '../src/residents.js'
import {measurements,J} from '../src/resident-geometry.js'
import {jointPoint} from '../src/grounding.js'
import {landform} from '../src/plains/landform.js'

function fixture(ages=[.3,.3]){
  const actors=ages.map((age,i)=>{
    const m=measurements(i)
    m.z[1]=age
    const r=createResident(i,[...m.z.map(x=>x*1000),...m.sockets],0,true)
    r.food=new Object3D()
    return r
  })
  const s=new Int32Array(592),motion=pairMotion(),ground=landform(42).surface
  s.set([1,4,30,60,4,0,1],449)
  s.set([-2930,100,0,1530,0,74,60,40,9],464)
  s.set([-1310,100,0,-1530,0,64,52,55,22],528)
  return {actors,s,step(cut=false,reduced=false){
    motion.position(s,actors,ground,.05,cut)
    motion.pose(s,actors,ground,s[451]*.05,.05,reduced)
  }}
}

function nose(r){
  const {qr,qd}=r.mesh.material.uniforms,f=r.measurements.face
  return r.root.localToWorld(jointPoint(new Vector3(),qr.value[J.head],qd.value[J.head],0,-.042*f,.341*f))
}

test('Both muzzles meet on uneven ground through growth, with a physical gap around a shared fruit',()=>{
  for(const ages of [[.3,.3],[1,.3],[.3,1],[1,1]]){
    const {actors,s,step}=fixture(ages)
    for(const kind of [1,4,8])for(const lead of [0,1]){
      s[453]=kind;s[454]=lead
      for(let n=21;n<=39;n++){
        s[451]=n
        step(n===21,lead===1)
        const [a,b]=actors.map(nose)
        assert.ok(Math.abs(a.distanceTo(b)-(kind===1?.19:.004))<.00001)
        assert.equal(actors[lead].food.visible,kind===1)
        assert.equal(actors[1-lead].food.visible,false)
        if(kind===1)assert.ok(Math.abs(actors[lead].food.position.x-(a.x+b.x)*.5)<.01)
      }
    }
    for(const r of actors)r.dispose()
  }
})

test('A declined offering stays with the giver. Flight tucks the paws, then both residents regain the ground.',()=>{
  const {actors,s,step}=fixture()
  s.set([5,4,30,1,1,2],450)
  step(true)
  assert.ok(actors[1].food.visible)
  assert.ok(actors[1].food.position.distanceTo(nose(actors[1]))<.19)
  s[451]=29
  step()
  assert.ok(actors.every(r=>!r.food.visible))
  s.set([4,32,60,7,0,1],450)
  s[466]=s[530]=605
  step(true)
  for(const r of actors){
    for(const index of [0,1,4,5])assert.ok(r.occluders[index].y>r.measurements.pad+.1)
  }
  s[466]=s[530]=0
  step(true)
  for(const r of actors){
    for(const [i,p] of r.support.pose.pads.entries()){
      const pad=r.occluders[[0,1,4,5][i]]
      assert.ok(p.planted&&Math.hypot(pad.x-p.x,pad.y-p.y,pad.z-p.z)<.00001)
    }
    r.dispose()
  }
})

test('Two-shot crops keep a single plate through every exchange and line up with the last crossing frame',()=>{
  const noop={addEventListener(){}},prior=globalThis.window
  globalThis.window=noop
  const camera=new PerspectiveCamera(),view=framing(camera,noop)
  if(prior)globalThis.window=prior
  else delete globalThis.window
  const s=new Int32Array(592)
  for(const [w,h] of [[360,800],[393,852],[768,1024],[844,390]]){
    view.resize(w,h)
    const frame=()=>view.orient(null,0,0,s,null,.05,false)
    const center=new Vector3(-2.12,.88,.1)
    s.set([1,1,40,40],449)
    frame()
    const arrival=center.clone().project(camera)
    s[450]=0
    frame()
    assert.ok(arrival.distanceTo(center.clone().project(camera))<1e-6)
    assert.ok(Math.abs((1-arrival.y)*.5-.42)<.01)
    const lens=view.wide.projectionMatrix.clone(),matrix=view.wide.matrixWorld.clone()
    for(const phase of [2,3,4,5,6])for(let kind=1;kind<=9;kind++){
      s[450]=phase;s[451]=25;s[453]=kind
      frame()
      assert.ok(lens.equals(view.wide.projectionMatrix)&&matrix.equals(view.wide.matrixWorld))
      const crop=view.crop(new Vector4())
      for(const dx of [-.81,.81])for(const y of [.08,1.49]){
        const point=new Vector3(-2.12+dx,y,.1)
        const plate=point.clone().project(view.wide)
        point.project(camera)
        assert.ok(Math.abs(point.x)<.9&&point.y>-.52&&point.y<.74)
        assert.ok(Math.abs(plate.x-point.x*crop.z-(crop.x*2-1))<1e-6)
        assert.ok(Math.abs(plate.y-point.y*crop.z-(crop.y*2-1))<1e-6)
      }
    }
  }
})

test('Mature faces stay clear on the approach, even before the answer',()=>{
  const {actors,s,step}=fixture([1,1])
  s.set([2,0,18,1,0,0],450)
  s[464]=-2870;s[528]=-1370
  for(let n=0;n<=18;n++){
    s[451]=n
    s[467]=250+800*n/18;s[531]=-s[467]
    step(n===0)
    const [a,b]=actors.map(nose)
    assert.ok(b.x-a.x>.219)
  }
  for(const r of actors)r.dispose()
})
