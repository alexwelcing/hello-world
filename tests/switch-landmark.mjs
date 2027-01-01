// node --test tests/switch-landmark.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Triangle,PerspectiveCamera} from 'three'
import {landform,SIZE} from '../src/plains/landform.js'
import {batch} from '../src/plains/mesh.js'
import {clearings,clearance,farm} from '../src/plains/settlement.js'
import {switchYard,hasSwitch} from '../src/plains/switch-yard.js'

import {streetMesh,marketStreet} from '../src/plains/market-street.js'
import {gate} from '../src/camera/director.js'

const world=landform(42)
function geometry(lod){
  const mesh=batch(0,-2*SIZE)
  switchYard(mesh,lod)
  return mesh.finish()
}

test('Mercy Switch returns byte-identical after changing detail and stays in the terrain batch',t=>{
  for(const [lod,budget] of [3300,2500,450,450].entries()){
    const g=geometry(lod),p=g.attributes.position,I=g.index.array
    const other=geometry((lod+1)%4),again=geometry(lod)
    assert.deepEqual(g.index.array,again.index.array)
    for(const name of ['position','pigment'])assert.deepEqual(g.attributes[name].array,again.attributes[name].array)
    assert.ok(I.length/3<=budget)
    const face=new Triangle()
    for(let k=0;k<I.length;k+=3){
      face.setFromAttributeAndIndices(p,I[k],I[k+1],I[k+2])
      assert.ok(face.getArea()>0,'Collapsed face '+k/3)
    }
    const farmMesh=batch(0,-2*SIZE)
    farm(farmMesh,world,0,-2,lod)
    assert.deepEqual(farmMesh.finish().attributes.position.array.slice(-p.array.length),p.array)
    t.diagnostic('Level '+lod+', '+I.length/3+' triangles')
    g.dispose();other.dispose();again.dispose()
  }
})

test('Survey clears all roofs and wires and the planting pass clears the spur across the cell edge',()=>{
  assert.ok(hasSwitch(world))
  assert.ok(!hasSwitch(landform(41)))
  const p=geometry(0).attributes.position,v=new Vector3()
  for(let k=0;k<p.count;k++){
    v.fromBufferAttribute(p,k)
    const x=v.x,z=v.z-2*SIZE
    const eye=Math.max(.06,world.surface(x,z))+1.89+clearance(world,x,z)
    assert.ok(eye>v.y+.1,'Obstruction above '+x+','+z)
  }
  for(const z of [-58,-52,-48.01,-47.99,-41]){
    const j=Math.floor(z/SIZE+.5)
    assert.ok(clearings(world,0,j)(-7.77,z))
  }
  assert.equal(clearance(world,0,0),0)
})

test('The market approach, shelves and crates stay under survey clearance and within one terrain parcel',t=>{
  const v=new Vector3(),face=new Triangle()
  for(const lod of [0,1,2]){
    const mesh=batch(0,-SIZE)
    streetMesh(mesh,lod)
    const g=mesh.finish(),p=g.attributes.position,I=g.index.array
    if(lod===2){assert.equal(I.length,0);continue}
    for(let k=0;k<p.count;k++){
      v.fromBufferAttribute(p,k)
      const x=v.x,z=v.z-SIZE
      assert.ok(Math.abs(x)<16&&Math.abs(v.z)<16)
      assert.ok(world.surface(x,z)+1.89+clearance(world,x,z)>v.y+.1,'Obstruction above '+x+','+z)
    }
    for(let k=0;k<I.length;k+=3){
      face.setFromAttributeAndIndices(p,I[k],I[k+1],I[k+2])
      assert.ok(face.getArea()>0,'Collapsed face '+k/3)
    }
    assert.ok(I.length/3<[8000,1200][lod])
    t.diagnostic('Arcade level '+lod+', '+I.length/3+' triangles')
    g.dispose()
  }
})

test('The rail travels continuously, clamps to either end and cuts with reduced motion',()=>{
  const street=marketStreet()
  assert.equal(street.track(1,false),null)
  street.enter()
  assert.ok(street.moving)
  const start=street.track(.07,false).shot
  const ada=street.track(.82,false).shot
  assert.ok(start.eye[2]>ada.eye[2]+4)
  street.step(-1)
  assert.equal(street.index,0)
  assert.equal(street.moving,false)
  street.step(1)
  const mid=street.track(.27,false).shot
  const vane=street.track(.3,false).shot
  assert.ok(ada.eye[0]<mid.eye[0]&&mid.eye[0]<vane.eye[0])
  assert.ok(mid.moving&&!vane.moving)
  street.step(4)
  const bell=street.track(0,true).shot
  assert.ok(!bell.moving&&bell.eye[0]>vane.eye[0])
  assert.equal(street.index,2)
  street.step(-1)
  assert.ok(street.track(.02,false,111).shot.moving)
  assert.equal(street.track(.02,false,127).shot.moving,false)
  street.exit()
  assert.equal(street.active,false)
  assert.equal(street.track(0,false),null)
})

test('All stalls present separate physical price tags in either orientation, relative to the streaming origin',()=>{
  for(const [w,h] of [[320,568],[390,844],[568,320],[844,390],[1200,800]]){
    const street=marketStreet()
    for(let i=0;i<3;i++){
      street.enter(i)
      const {shot:{eye,aim,span,height}}=street.track(0,true)
      const camera=new PerspectiveCamera(gate(eye,aim,span,height,w/h).fov,w/h,.065,240)
      camera.position.set(...eye);camera.position.z+=SIZE
      camera.lookAt(aim[0],aim[1],aim[2]+SIZE)
      camera.updateMatrixWorld()
      street.project((point,x,y,z)=>{
        const v=new Vector3(x,y,z).project(camera)
        point.x=(1+v.x)*.5*w
        point.y=(1-v.y)*.5*h
      },0,-SIZE)
      const {goods,scale,freight,talk,work,loan}=street.points
      for(const p of [goods,scale,freight,talk,work,loan]){
        assert.ok(p.x>36&&p.y>44&&p.x<w-36&&p.y<h-44)
      }
      assert.ok(scale.x-goods.x>78&&freight.x-scale.x>78)
      assert.ok(talk.x-work.x>77&&loan.x-talk.x>77)
      assert.ok(goods.y-work.y>68&&freight.y-loan.y>68)
    }
  }
})
