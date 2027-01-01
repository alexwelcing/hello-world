// The district and the trade are independent. Exercise every pairing, with
// actual emitted buffers, and re-enter with a clean mesh to test streaming.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,DoubleSide,MeshBasicMaterial,Vector3,Raycaster} from 'three'
import {trades} from '../src/farm-trades.js'
import {homestead} from '../src/homestead.js'
import {districts} from '../src/plains/district.js'
import {stead,steads} from '../src/plains/stead.js'
import {site,hash,landform,SIZE} from '../src/plains/landform.js'
import {batch} from '../src/plains/mesh.js'
import {farm,parcels} from '../src/plains/settlement.js'
import {floorPlan,shell} from '../src/buildings/plan.js'
import {fittings,practicalLights} from '../src/buildings/fittings.js'

function geometry(region,seed,work,far){
  const mesh=batch(0,0)
  homestead({mesh,type:'house',ground:()=>0,x:0,z:0,region,seed,work,far})
  return mesh.finish()
}

function audit(g){
  const p=g.attributes.position.array,index=g.index.array
  assert.ok(index instanceof Uint16Array)
  assert.ok(p.every(Number.isFinite))
  for(let i=0;i<index.length;i+=3){
    const a=3*index[i],b=3*index[i+1],c=3*index[i+2]
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
    assert.ok((x*v-u*y)**2+(z*v-w*y)**2+(x*w-u*z)**2>0,'Collapsed triangle '+i/3)
  }
}

function repeat(g,other){
  assert.deepEqual(g.index.array,other.index.array)
  for(const name of Object.keys(g.attributes))assert.deepEqual(g.attributes[name].array,other.attributes[name].array)
  other.dispose()
}

test('All six workshops preserve the entry sightlines of all eight districts',()=>{
  assert.equal(trades.length,steads.length)
  assert.equal(new Set(trades.map(t=>t.word)).size,6)
  const material=new MeshBasicMaterial({side:DoubleSide})
  const ray=new Raycaster(new Vector3(),new Vector3(0,0,-1),0,site.porch+.5)
  for(const region of districts.keys())for(const work of steads.keys())for(const far of [false,true]){
    const seed=hash(region,work,119)
    const g=geometry(region,seed,work,far)
    audit(g)
    assert.ok(g.index.count/3<(far?740:7750))
    if(!region)repeat(g,geometry(region,seed,work,far))
    const mesh=new Mesh(g,material)
    // The original diagonal roof braces clip the top corners. A full
    // head-height line must remain clear directly under the sign.
    for(const x of [-.72,0,.72])for(const y of [.055,.941,1.54,x===0?2.01:1.79]){
      ray.ray.origin.set(x,site.floor+y,site.front+site.porch+.43)
      assert.equal(ray.intersectObject(mesh).length,0,[districts[region],steads[work],far,x,y].join(' '))
    }
    g.dispose()
  }
  material.dispose()
})

test('A streamed house gets the same trade at both distances and inside',()=>{
  const visited=new Set(),world=landform(42)
  for(let i=-36;i<=36&&visited.size<6;i++)for(let j=-36;j<=36;j++){
    const work=stead(i,j)
    if(visited.has(work)||parcels(world,i,j)[0]?.[0]!=='house')continue
    visited.add(work)
    const trade=trades[work]
    for(const lod of [1,2]){
      const mesh=batch(i*SIZE,j*SIZE)
      for(const {g} of farm(mesh,world,i,j,lod))g.dispose()
      const g=mesh.finish()
      const p=g.attributes.pigment.array
      let painted=0
      for(let k=0;k<p.length;k+=4)if((p[k]<<16|p[k+1]<<8|p[k+2])===trade.paint)painted++
      assert.ok(painted>=4,'Missing painted trade board')
      g.dispose()
    }
    const seed=hash(i,j,world.seed+4131),plan=floorPlan(seed)
    const g=fittings(plan,work)
    assert.equal(g.userData.trade,trade)
    assert.deepEqual(g.userData.lights,practicalLights(plan))
    repeat(g,fittings(floorPlan(seed),work))
    g.dispose()
  }
  assert.equal(visited.size,6)
})

test('Workstations fit the shell without changing doors, navigation or practical lights',()=>{
  for(const seed of [0,42,44671,572,672534,36473]){
    const plan=floorPlan(seed),sizes=new Set()
    for(const work of steads.keys()){
      const g=fittings(plan,work)
      audit(g)
      sizes.add(g.index.count)
      assert.ok(g.index.count/3<15000)
      assert.ok(g.attributes.grainUV.array.every(Number.isFinite))
      g.computeBoundingBox()
      const {min,max}=g.boundingBox
      assert.ok(min.x>=-shell.half-.00001&&max.x<=shell.half+.00001)
      assert.ok(min.z>=-shell.depth-.00001&&max.z<=.00001)
      assert.ok(min.y>=-.00001&&max.y<=shell.height+.00001)
      assert.deepEqual(g.userData.lights,practicalLights(plan))
      assert.deepEqual(plan,floorPlan(seed))
      g.dispose()
    }
    assert.equal(sizes.size,6,'Each type has different geometry even on an identical survey')
  }
})
