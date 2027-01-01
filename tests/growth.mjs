// MODEL-02 and MODEL-06. Re-evaluate the active shader's two-weight skinning
// on CPU. Test actual mesh triangles against their local bind-space winding,
// not a silhouette or an unposed cage.
import assert from 'node:assert/strict'
import {Quaternion, Vector3, Vector4} from 'three'
import {createResident} from '../src/residents.js'
import {J, SCALE, cageFor} from '../src/resident-geometry.js'

function checkFaces(mesh,juvenile,lead) {
  const {position,skin}=mesh.geometry.attributes
  const {qr,qd}=mesh.material.uniforms
  // Narrow uniform inputs to float32 as at upload. Computation here is
  // still CPU arithmetic, not a GPU readback.
  const narrow=value=>value.map(v=>new Vector4(...v.toArray().map(Math.fround)))
  const real=narrow(qr.value), dual=narrow(qd.value)
  const posed=[],bind=[],rotations=[]
  const r=new Vector4(),d=new Vector4(),v=new Vector3()
  for(let k=0;k<position.count;k++) {
    const i=skin.getX(k),j=skin.getY(k), f=skin.getZ(k)
    const ff=real[i].dot(real[j])<0?-f:f
    r.copy(real[i]).multiplyScalar(1-f).addScaledVector(real[j],ff)
    d.copy(dual[i]).multiplyScalar(1-f).addScaledVector(dual[j],ff)
    const len=r.length()
    r.multiplyScalar(1/len)
    d.multiplyScalar(1/len)
    const rot=new Quaternion(r.x,r.y,r.z,r.w)
    rotations.push(rot)
    const p=new Vector3().fromBufferAttribute(position,k)
    bind.push(p)
    const translate=v.set(
      r.w*d.x - d.w*r.x + r.y*d.z-r.z*d.y,
      r.w*d.y - d.w*r.y + r.z*d.x-r.x*d.z,
      r.w*d.z - d.w*r.z + r.x*d.y-r.y*d.x
    )
    posed.push(p.clone().applyQuaternion(rot).addScaledVector(translate,2))
  }
  const [start,end]=mesh.geometry.userData.pads[lead]
  const pad=new Vector3()
  for(let i=start;i<end;i++) pad.add(posed[i])
  mesh.localToWorld(pad.multiplyScalar(1/(end-start)))
  const edge=new Vector3(), normal=new Vector3(), reference=new Vector3()
  function triangle(vertices,a,b,c,out) {
    return out.subVectors(vertices[b],vertices[a]).cross(edge.subVectors(vertices[c],vertices[a]))
  }
  const idx=mesh.geometry.index.array
  let bad=0, reversed=0
  for(let k=0;k<idx.length;k+=3) {
    const a=idx[k],b=idx[k+1],c=idx[k+2]
    triangle(bind,a,b,c,reference)
    if(!(triangle(juvenile ?? bind,a,b,c,normal).dot(reference)>0)) reversed++
    reference.applyQuaternion(rotations[a])
    triangle(posed,a,b,c,normal)
    if(!(normal.dot(reference)>0)) bad++
  }
  return {bad,reversed,faces:idx.length/3,pad,bind,posed}
}

let inverted=0,reversedCount=0,faces=0,maxRelativeError=0
for(let variant=1;variant<=3;variant++)for(let index=0;index<2;index++) {
  const original=createResident(index)
  const juvenile=[]
  let lastReach=0, lastMantle=0
  for(let ageStep=0;ageStep<=10;ageStep++) {
    const {z,sockets}=original.measurements
    const recipe=[...z.map(x=>x*1000),...sockets]
    recipe[1]=ageStep*100
    recipe[26]=variant
    const resident=createResident(index,recipe)
    const {mesh,hand,root,measurements:m}=resident
    assert.equal(cageFor(m).length,256)
    assert.equal(mesh.material.uniforms.qr.value.length,J.count)
    assert.ok(m.reach>lastReach && m.mantle>lastMantle)
    lastReach=m.reach
    lastMantle=m.mantle
    root.position.set(index?1.13:-1.08,.16,-.35)
    root.rotation.y=(index?-1:1)*.93
    // One fixed reachable reed at the same shore position through all ages.
    const goal=root.localToWorld(new Vector3(index ? .216 : -.216,.265,.381).multiplyScalar(SCALE))
    resident.animate({t:2.1,look:new Vector3(0,.08,.5),grip:1,curious:.6,grasp:goal})
    const pose=mesh.material.uniforms.qr.value.map(x=>x.clone())
    const gaze=mesh.material.uniforms.gaze.value.clone()
    for(const low of [false,true]) {
      resident.setLowDetail(low)
      for(const [key,attr] of Object.entries(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),key)
      assert.deepEqual(new Set(mesh.geometry.attributes.kind.array),new Set([0,1,2,3]))
      assert.equal(mesh.material.uniforms.species.value,index)
      const {bad,reversed,faces:count,pad,bind}=checkFaces(mesh,juvenile[+low],index)
      juvenile[+low]??=bind
      reversedCount+=reversed
      inverted+=bad
      faces+=count
      assert.deepEqual(mesh.material.uniforms.qr.value,pose)
      assert.deepEqual(mesh.material.uniforms.gaze.value,gaze)
      const miss=pad.distanceTo(goal)
      assert.ok(pad.distanceTo(hand.getWorldPosition(new Vector3()))<1e-6)
      maxRelativeError=Math.max(maxRelativeError,miss/(SCALE*m.trunk))
    }
    resident.dispose()
  }
  original.dispose()
}
console.log(JSON.stringify({cases:'P03 MODEL-02/06',residents:2,ages:11,tiers:2,mantles:3,faces,inverted,reversedCount,maxRelativeError}))
assert.equal(inverted,0)
assert.equal(reversedCount,0)
assert.ok(maxRelativeError<.02)

// Check all four load-bearing joints, including the rear contacts used
// by ground occlusion. A trot has one diagonal in flight, then the other.
for(const index of [0,1]){
  const actor=createResident(index)
  const contacts=[0,1,4,5]
  const {pad,size}=actor.measurements
  const planted=[0,0,0,0],raised=[0,0,0,0]
  let diagonalBeats=0
  for(let i=0;i<120;i++){
    actor.animate({t:i/60,dt:1/60,walk:1})
    const lift=contacts.map(j=>(actor.occluders[j].y-pad)/size)
    assert.ok(lift.some(v=>v<.001),'one foot always on earth')
    for(let j=0;j<4;j++){
      assert.ok(lift[j]>-1e-6 && lift[j]<.12)
      if(lift[j]<.001)planted[j]++
      if(lift[j]>.08)raised[j]++
    }
    if((lift[0]>.06&&lift[3]>.06)||(lift[1]>.06&&lift[2]>.06))diagonalBeats++
  }
  assert.ok(diagonalBeats>=45)
  assert.ok(planted.every(n=>n>48&&n<82))
  assert.ok(raised.every(n=>n>18))
  actor.dispose()

  for(const low of [false,true]){
    const r=createResident(index,undefined,0,low),{mesh}=r
    const {skin}=mesh.geometry.attributes
    assert.equal(r.occluders.length,6)
    const joints=new Set()
    for(let j=0;j<skin.count;j++){
      joints.add(skin.getX(j));joints.add(skin.getY(j))
    }
    assert.equal(J.count,26)
    assert.deepEqual(joints,new Set(Array.from({length:J.count},(_,i)=>i)))
    // Gather actual skinned vertex heights, so a stationary indicator
    // cannot conceal underground teeth, loose claws or a buried tail.
    for(const pose of [{},{rest:1,shy:.42},{curious:1,shy:.82,look:new Vector3(0,.15,0)}]){
      for(let t=0;t<72;t++)r.animate({t:t/60,...pose})
      const {bad,posed}=checkFaces(mesh,null,index)
      assert.equal(bad,0)
      assert.ok(contacts.every(j=>Math.abs(r.occluders[j].y-pad)<1e-5))
      const minY=Math.min(...posed.map(v=>v.y))
      const maxY=Math.max(...posed.map(v=>v.y))
      assert.ok(Math.abs(minY)<.004,'grounded model')
      if(pose.rest){
        assert.equal(mesh.material.uniforms.expression.value.x,1)
        assert.ok(maxY<1.06)
      }else if(pose.look){
        const muzzle=Math.min(...posed.map((v,j)=>skin.getX(j)===J.head?v.y:Infinity))
        assert.ok(muzzle>.03&&muzzle<.21,'foraging muzzle approaches ground')
      }else{
        assert.ok(maxY>1.16&&maxY<1.4)
      }
    }
    r.dispose()
  }
}
console.log('PASS quadruped stance, diagonal gait, rest and foraging on both geometry tiers')

// A resident may have a home and an away mesh at the same time. A location
// change must never dispose a shared mesh, pose the other actor or keep all
// previous shapes on the GPU for the duration of a long play session.
{
  const home=createResident(0),away=createResident(0,undefined,2)
  const shape=home.mesh.geometry
  const homeUniforms=home.mesh.material.uniforms,awayUniforms=away.mesh.material.uniforms
  assert.equal(shape,away.mesh.geometry)
  assert.notEqual(homeUniforms.qr.value,awayUniforms.qr.value)
  assert.notEqual(homeUniforms.sunDir.value,awayUniforms.sunDir.value)
  const before=awayUniforms.expression.value.clone()
  home.animate({joy:1,t:2})
  assert.ok(before.equals(awayUniforms.expression.value))
  let disposed=0
  shape.addEventListener('dispose',()=>disposed++)
  home.setLowDetail(true)
  assert.notEqual(home.mesh.geometry,shape)
  const cold=createResident(0,undefined,3,true)
  assert.equal(cold.mesh.geometry,home.mesh.geometry)
  cold.dispose()
  home.dispose()
  const brin=createResident(1)
  brin.setLowDetail(true)
  brin.dispose()
  assert.equal(disposed,0)
  away.dispose()
  const back=createResident(0)
  assert.equal(back.mesh.geometry,shape)
  back.dispose()
  for(const low of [false,true])createResident(1,undefined,0,low).dispose()
  assert.equal(disposed,1)
  console.log('PASS immutable shared geometry, per-actor pose and light, bounded cache eviction')
}
