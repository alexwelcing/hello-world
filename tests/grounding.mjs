import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {instantiate} from '../engine/host.mjs'
import {shade,jointPoint} from '../src/grounding.js'
import {createResident} from '../src/residents.js'
import {movableObjects} from '../src/den/movable.js'
import {trainingTrace} from './pose-trace.mjs'

test('A dual translation followed by a rotation matches the rig palette',()=>{
  const v=new T.Vector3(.32,-.11,.719),t=new T.Vector3(-3,4,8.4)
  for(let i=-32;i<=32;i++){
    const q=new T.Quaternion().setFromEuler(new T.Euler(i*.142,i*.65,i*.31))
    const d=new T.Quaternion(t.x/2,t.y/2,t.z/2,0).multiply(q)
    const p=jointPoint(new T.Vector3(),q,d,...v)
    assert.ok(p.distanceTo(v.clone().applyQuaternion(q).add(t))<1e-10)
  }
})

test('A cropped view of a rotated, rebased lot recovers the same local receiver',()=>{
  const crop=new T.Vector4(.57,.394,.72,0)
  const plate={crop,depth:new T.DepthTexture(420,756)}
  const s=shade(plate),lot=new T.Group()
  lot.rotation.y=-1.31
  lot.position.set(-12.6,1.12,-3.1)
  lot.scale.setScalar(1.32)
  s.position.set(1,.17,-.2)
  lot.add(s);lot.updateMatrixWorld(true)
  const lens=new T.PerspectiveCamera(49,420/756,.065,240)
  lens.position.set(-13,3.8,2)
  lens.lookAt(lot.position)
  lens.setViewOffset(420,756,420*(crop.x-crop.z/2),756*(1-crop.y-crop.z/2),420*crop.z,756*crop.z)
  lens.updateMatrixWorld(true)
  s.onBeforeRender({getDrawingBufferSize:v=>v.set(420,756)},null,lens)
  const u=s.material.uniforms
  assert.equal(u.surfaceZ.value,plate.depth)
  assert.equal(u.crop.value,crop)
  assert.deepEqual(u.screenScale.value.toArray(),[1/420,1/756])
  const wide=lens.clone()
  wide.clearViewOffset()
  for(const a of [[0,0,0],[.4,-.2,-.7],[-.9,.35,.45]]){
    const v=new T.Vector3(...a)
    const world=v.clone().applyMatrix4(s.matrixWorld)
    const ndc=world.clone().project(lens),ref=world.clone().project(wide)
    assert.ok(Math.abs(crop.x+ndc.x*.5*crop.z-(.5+.5*ref.x))<1e-10)
    assert.ok(Math.abs(crop.y+ndc.y*.5*crop.z-(.5+.5*ref.y))<1e-10)
    assert.ok(ndc.applyMatrix4(u.toLocal.value).distanceTo(v)<1e-9)
  }
  s.geometry.dispose();s.material.dispose();plate.depth.dispose()
})

test('Both active rigs project within the volume and transfer paw contacts to furniture',async t=>{
  const core=await instantiate(readFileSync('engine/build/garden.wasm'))
  const lot=new T.Group(),furniture=movableObjects(),actors=[]
  t.after(()=>furniture.dispose())
  lot.rotation.y=1.13
  for(let i=0;i<2;i++){
    const {recipe,frames}=trainingTrace(core,i)
    const r=createResident(i,recipe)
    const s=shade()
    t.after(()=>{r.dispose();s.geometry.dispose();s.material.dispose()})
    lot.add(r.root,s)
    const u=s.material.uniforms
    r.root.rotation.y=-.74
    r.root.scale.setScalar(1.16)
    for(const {t,s:pose,stage} of frames){
      if(!stage)continue
      r.root.position.set(.7,pose[266+i*11]/1000,-.57)
      r.animate({t:t/60,pose,ground:null})
      s.position.set(.7,.01,-.57)
      s.userData.fit(r,.81)
      const bounds=u.bounds.value,ray=u.shadowRay.value
      const sun=r.mesh.material.uniforms.sunDir.value.clone().applyQuaternion(lot.quaternion.clone().invert())
      assert.ok(Math.abs(ray.x*sun.z-ray.y*sun.x)<1e-8)
      for(const p of u.anchors.value){
        const x=p.x+p.y*ray.x,z=p.z+p.y*ray.y
        assert.ok(x>bounds.x&&x<bounds.z&&z>bounds.y&&z<bounds.w)
      }
    }
    actors.push({motion:{onTop:true},shadow:s})
  }
  const u=furniture.root.children[0].material.uniforms
  furniture.pads(actors)
  assert.equal(u.footCount.value,8)
  actors[0].motion.onTop=false
  furniture.pads(actors)
  assert.equal(u.footCount.value,4)
  const b=actors[1].shadow
  assert.ok(u.feet.value[0].distanceTo(b.material.uniforms.anchors.value[0].clone().add(b.position))<1e-8)
  furniture.pads([])
  assert.equal(u.footCount.value,0)
})

test('The light-plane mask follows a leap, reuses a held pose and is independent of frame history',async t=>{
  const core=await instantiate(readFileSync('engine/build/garden.wasm'))
  const {recipe,frames}=trainingTrace(core,0)
  const depth=new T.DepthTexture(1,1),s=shade({crop:new T.Vector4(),depth})
  const r=createResident(0,recipe)
  const u=s.material.uniforms,texture=u.silhouette.value
  let disposed=0
  texture.addEventListener('dispose',()=>disposed++)
  t.after(()=>{
    r.dispose();s.geometry.dispose();s.material.dispose();depth.dispose()
    assert.equal(disposed,1)
  })
  const jump=frames.find(f=>f.kind===1&&f.stage===2&&f.u>=500)
  r.animate({t:jump.t/60,pose:jump.s,ground:null})
  r.root.rotation.y=-.43
  const render=y=>{
    r.root.position.y=y
    s.userData.fit(r,.8)
    return texture.image.data
  }
  const floor=render(0).slice()
  const version=texture.version
  render(0)
  assert.equal(texture.version,version,'camera-only redraw reused the mask')
  const lifted=render(1.2)
  assert.equal(texture.version,version+1)
  assert.notDeepEqual(floor,lifted)
  assert.deepEqual(floor,render(0),'returning to the same pose reproduces every texel')
  // The four independent altitude channels must include ground, a lower
  // slope and receivers above the paws, not a copied flat shadow.
  const sums=[0,0,0,0]
  for(let i=0;i<floor.length;i++)sums[i%4]+=floor[i]
  assert.ok(sums.every(v=>v>0))
  assert.equal(new Set(sums).size,4)
})
