// Exercise the actual triangle buffers at both tiers. No native changes
// are needed to cross a district boundary or enter a regional house.
import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {landform,SIZE,site} from '../src/plains/landform.js'
import {district,districts,pigments} from '../src/plains/district.js'
import {underpaint,brush} from '../src/plains/district-ground.js'
import {parcels} from '../src/plains/settlement.js'
import {homestead,footprint} from '../src/homestead.js'
import {batch,blend} from '../src/plains/mesh.js'

test('The survey crosses all eight districts in connected runs of related farms',()=>{
  const world=landform(42),farms=Array(8).fill(0)
  assert.equal(districts.length,8)
  assert.equal(new Set(districts).size,8)
  let alike=0,total=0
  for(let i=-48;i<48;i++)for(let j=-48;j<48;j++){
    const d=district(i,j)
    assert.ok(Number.isInteger(d)&&d>=0&&d<8)
    if(parcels(world,i,j)[0]?.[0]==='house')farms[d]++
    if(d===district(i-1,j))alike++
    total++
  }
  assert.ok(farms.every(n=>n>=4),farms)
  assert.ok(alike/total>.74&&alike/total<.97)
})

test('Ground pigment is continuous at district boundaries after distant cache eviction',()=>{
  let different=0
  for(const i of [0,61,-183,30217,-524287])for(let j=-19;j<=15;j++){
    const x=i*SIZE,z=j*SIZE
    const soil=pigments[district(i,j)].soil
    const south=pigments[district(i,j+1)].soil
    const mid=blend(soil,south,.5)
    if(mid!==soil)different++
    assert.equal(underpaint(x,z),soil)
    assert.equal(underpaint(x-1e-7,z+SIZE/2),mid)
    underpaint(-x+8192,-z-8192)
    assert.equal(underpaint(x+1e-7,z+SIZE/2),mid)
  }
  assert.ok(different>8)
})

function geometry(type,region,seed,far){
  const mesh=batch(0,0)
  homestead({mesh,type,seed,region,far,x:0,z:0,ground:()=>0})
  const geo=mesh.finish()
  const p=geo.attributes.position.array
  assert.ok(p.length&&p.every(Number.isFinite))
  return geo
}

test('Regional architecture leaves the resident path clear through the porch',()=>{
  const surface=new MeshBasicMaterial({side:DoubleSide})
  const ray=new Raycaster(new Vector3(),new Vector3(0,0,-1),0,site.porch+.74)
  for(const d of districts.keys())for(const seed of [15,180,442])for(const far of [false,true]){
    const geo=geometry('house',d,seed,far)
    const door=new Mesh(geo,surface)
    // Far geometry has a closed backing just behind the sill.
    ray.far=site.porch+(far?.46:.74)
    for(const x of [-.72,0,.72])for(const h of [.05,.43,.89,1.54]){
      ray.ray.origin.set(x,site.floor+h,site.front+site.porch+.43)
      assert.equal(ray.intersectObject(door).length,0,[districts[d],seed,far,x,h].join(' '))
    }
    assert.ok(geo.index.count/3<(far?720:6800))
    geo.dispose()
  }
  surface.dispose()
})

test('Cisterns fit a surveyed pump lot at both tiers and stand on its ground',()=>{
  const {width,depth}=footprint('mill')
  for(const d of [2,4,7])for(const seed of [1,22,73])for(const far of [false,true]){
    const geo=geometry('mill',d,seed,far)
    geo.computeBoundingBox()
    const {min,max}=geo.boundingBox
    assert.ok(min.y<0&&max.y>6)
    assert.ok(min.x>=-width/2&&max.x<=width/2&&min.z>=-depth/2&&max.z<=depth/2)
    assert.ok(geo.index.count/3<(far?240:800))
    geo.dispose()
  }
})

test('Painted wild plants remain three-dimensional after a large origin shift',()=>{
  const x=17458769,z=-61433781
  for(const d of districts.keys()){
    const m=batch(x,z)
    for(let i=0;i<64;i++)brush(m,d,x+1.1*i,2,z,i/64)
    const geo=m.finish(),p=geo.attributes.position,I=geo.index.array
    const a=new Vector3(),b=new Vector3(),c=new Vector3()
    for(let k=0;k<I.length;k+=3){
      a.fromBufferAttribute(p,I[k])
      b.fromBufferAttribute(p,I[k+1]).sub(a)
      c.fromBufferAttribute(p,I[k+2]).sub(a)
      assert.ok(b.cross(c).lengthSq()>0,districts[d])
    }
    assert.ok(I.length<=64*30*3)
    geo.dispose()
  }
})
