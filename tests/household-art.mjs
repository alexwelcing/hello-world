import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createHost} from '../src/households/actors.js'
import {daylight} from '../src/plains/sky-light.js'
import {J} from '../src/traders/forge.js'

const delay=1/60,point=new Vector3(),other=new Vector3()
const close=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance,a+' should be near '+b)

test('Farm workers retain seeded profiles, materials, rig slots and geometry budgets',t=>{
  let bytes=0,triangles=0
  for(let seed=1;seed<=32;seed++){
    const role=seed>>2&3,host=createHost({seed,role,index:0})
    const copy=createHost({seed,role,index:1})
    assert.ok(host.height>1.48&&host.height<1.94)
    assert.ok(host.eyeHeight>1.19&&host.eyeHeight<1.4)
    assert.equal(host.root.children.length,1)
    assert.equal(host.uniforms.species.value,seed%4)
    assert.equal(host.mesh.material.isShaderMaterial,true)
    const geometry=host.mesh.geometry
    triangles=Math.max(triangles,geometry.index.count/3)
    let count=geometry.index.array.byteLength
    for(const [key,a] of Object.entries(geometry.attributes)){
      assert.ok(a.array.every(Number.isFinite))
      assert.deepEqual(a.array,copy.mesh.geometry.attributes[key].array)
      count+=a.array.byteLength
    }
    bytes=Math.max(bytes,count)
    const {position,link,detail}=geometry.attributes,eyes=new Set()
    for(let i=0;i<position.count;i++){
      assert.ok(link.getX(i)<J.count)
      if(detail.getZ(i)===1){
        assert.equal(link.getX(i),J.head)
        eyes.add(Math.sign(position.getX(i)))
      }
    }
    assert.equal(eyes.size,2)
    const indices=geometry.index.array
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      assert.ok(Math.max(a,b,c)<position.count)
      assert.ok(link.getX(a)===link.getX(b)&&link.getX(a)===link.getX(c))
    }
    const sun=copy.uniforms.sunDir.value.clone()
    host.pose({time:3,light:daylight(150)})
    assert.deepEqual(copy.uniforms.sunDir.value,sun)
    assert.notDeepEqual(host.uniforms.sunDir.value,sun)
    let released=0
    for(const item of [geometry,host.mesh.material])item.addEventListener('dispose',()=>released++)
    host.dispose();copy.dispose()
    assert.equal(released,2)
  }
  assert.ok(triangles<=8400&&bytes<250000)
  t.diagnostic('32 seed and role combinations, maximum '+triangles+' triangles, '+bytes+' indexed bytes each')
})

test('Walking a moving yard rig plants the supporting boot at the native pace',()=>{
  for(let seed=0;seed<4;seed++){
    const {pose,mesh,uniforms,dispose}=createHost({seed,role:seed})
    const bones=uniforms.palette.value,previous=[null,null],lifted=[false,false]
    const speed=.92+seed*.171,scale=mesh.scale.y
    for(let t=0;t<120;t++){
      pose({time:t*delay,dt:delay,action:1,walking:true,speed,seek:!t,fatigue:.85,load:1})
      let contact=false
      for(let i=0;i<2;i++){
        point.set(i?.13:-.13,.117,0).applyMatrix4(bones[J.boot+i])
        close(point.x,i?.13:-.13)
        assert.ok(point.y>.11699)
        if(point.y>.212)lifted[i]=true
        if(Math.abs(point.y-.117)<.00001){
          contact=true
          if(previous[i]!=null)close((previous[i]-point.z)*scale,speed*delay)
          previous[i]=point.z
        }else previous[i]=null
      }
      assert.ok(contact)
    }
    assert.deepEqual(lifted,[true,true])
    dispose()
  }
})

test('Each tool strikes its table at a fixed radius regardless of body size or fatigue',()=>{
  for(let seed=0;seed<16;seed++){
    const host=createHost({seed,role:seed>>2})
    const tool=host.uniforms.palette.value[J.tool]
    let low=2,high=0
    for(let t=0;t<120;t++){
      host.pose({time:t*delay,dt:delay,action:2,hunger:1,fatigue:1,seek:!t})
      point.set(0,-.62,0).applyMatrix4(tool)
      other.set(0,0,0).applyMatrix4(tool)
      close(point.distanceTo(other),.62)
      point.multiplyScalar(host.mesh.scale.y)
      close(point.x,.031)
      close(point.z,.77)
      low=Math.min(low,point.y)
      high=Math.max(high,point.y)
    }
    close(low,.713,.002)
    close(high,1.05,.002)
    host.dispose()
  }
})

test('Trade, sharing, meals, conversation and rest follow the native state on a cut',()=>{
  for(let seed=0;seed<8;seed++){
    const host=createHost({seed,role:seed%4})
    const u=host.uniforms,palette=u.palette.value
    for(let kind=0;kind<4;kind++){
      host.pose({action:5,kind,load:1,seek:true})
      for(let j=0;j<4;j++)assert.equal(palette[J.cargo+j].determinant(),+(kind===j))
      host.pose({action:7,kind,load:.5,seek:true})
      assert.equal(palette[J.cargo+kind].determinant(),1)
    }
    let bite=Infinity
    for(let i=0;i<120;i++){
      host.pose({action:3,time:i*delay,dt:delay,hunger:.82,seek:!i})
      point.set(0,0,0).applyMatrix4(palette[J.cargo])
      other.set(0,1.423,.48).applyMatrix4(palette[J.jaw])
      bite=Math.min(bite,point.distanceTo(other))
    }
    assert.ok(bite<.065,'fruit meets the mouth')
    host.pose({action:4,seek:true,reduced:true})
    assert.ok(u.eyes.value.x>.96)
    const head=palette[J.head].clone()
    host.pose({action:4,reduced:true,time:.181})
    assert.ok(head.equals(palette[J.head]))
    for(const action of [6,8,9,10]){
      host.pose({action,seek:true,time:1.5})
      assert.ok(palette.every(m=>m.elements.every(Number.isFinite)))
      assert.equal(palette[J.cargo].determinant(),0)
      assert.ok(!head.equals(palette[J.head]))
    }
    host.dispose()
  }
})
