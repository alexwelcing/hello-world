import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createTrader} from '../src/traders/actors.js'
import {J} from '../src/traders/forge.js'
import {hip,shoulder} from '../src/traders/tailoring.js'
import {daylight} from '../src/plains/sky-light.js'

const names=['Ada Pike','Orris Vane','Moth Bell']
for(const [id,name] of names.entries()){
  test(name+' has one reproducible, independently lit indexed skin',()=>{
    const a=createTrader(id),b=createTrader(id)
    const [mesh]=a.root.children,other=b.root.children[0]
    assert.equal(a.root.name,name)
    assert.equal(a.root.children.length,1)
    assert.ok(mesh.isMesh&&mesh.material.isShaderMaterial)
    const g=mesh.geometry,{link,position,detail}=g.attributes
    assert.ok(g.index.count/3<=10000)
    for(const [key,attribute] of Object.entries(g.attributes)){
      assert.ok(attribute.array.every(Number.isFinite))
      assert.deepEqual(attribute.array,other.geometry.attributes[key].array)
    }
    g.computeBoundingBox()
    const {min,max}=g.boundingBox
    assert.ok(min.y>=0&&min.y<.01)
    assert.ok(max.y>2&&max.y<(id===1?2.5:2.1))
    const eyes=new Set()
    for(let i=0;i<position.count;i++){
      assert.ok(Number.isInteger(link.getX(i))&&link.getX(i)>=0&&link.getX(i)<J.count)
      if(detail.getZ(i)===1){
        assert.equal(link.getX(i),J.head)
        assert.ok(position.getZ(i)>0)
        eyes.add(Math.sign(position.getX(i)))
      }
    }
    assert.deepEqual(eyes,new Set([-1,1]))
    // No triangle may span two rigid joints or material charts.
    for(let i=0;i<g.index.count;i++){
      const first=g.index.getX(i-i%3),v=g.index.getX(i)
      assert.ok(v<position.count)
      assert.equal(link.getX(first),link.getX(v))
      assert.equal(detail.getZ(first),detail.getZ(v))
    }
    const sun=other.material.uniforms.sunDir.value.clone()
    a.pose({time:1,light:daylight(300)})
    assert.deepEqual(other.material.uniforms.sunDir.value,sun)
    assert.notDeepEqual(mesh.material.uniforms.sunDir.value,sun)
    let released=0
    for(const item of [g,mesh.material])item.addEventListener('dispose',()=>released++)
    a.dispose()
    assert.equal(released,2)
    b.dispose()
  })

  test(name+' plants one boot and swings the other under a loaded pack',()=>{
    const {root,pose,dispose}=createTrader(id)
    const [mesh]=root.children,bones=mesh.material.uniforms.palette.value
    const {position,link}=mesh.geometry.attributes
    const boots=[[],[]],swung=[false,false]
    for(let i=0;i<position.count;i++){
      const j=link.getX(i)-J.boot
      if(j===0||j===1)boots[j].push(new Vector3().fromBufferAttribute(position,i))
    }
    const v=new Vector3(),previous=[null,null],dt=1/60,speed=[1.66,1.49,1.87][id]
    for(let t=0;t<180;t++){
      pose({time:2+t*dt,dt,walking:true,speed,load:.86,fatigue:.77,hunger:.41})
      assert.ok(bones.every(m=>m.elements.every(Number.isFinite)))
      let grounded=false
      for(const j of [0,1]){
        const matrix=bones[J.boot+j]
        let low=Infinity
        for(const vertex of boots[j])low=Math.min(low,v.copy(vertex).applyMatrix4(matrix).y)
        assert.ok(low>=-.001,'toe above ground')
        if(low>.1)swung[j]=true
        const x=(j*2-1)*hip[id]
        v.set(x,.119,0).applyMatrix4(matrix)
        assert.ok(Math.abs(v.x-x)<.001,'no lateral slip')
        if(Math.abs(v.y-.119)<1e-6){
          grounded=true
          assert.ok(low<.005)
          if(previous[j]!=null)assert.ok(Math.abs(previous[j]-v.z-speed*dt)<.001,'planted foot tracks travel speed')
          previous[j]=v.z
        }else previous[j]=null
      }
      assert.ok(grounded)
    }
    assert.deepEqual(swung,[true,true])
    dispose()
  })

  test(name+' follows the native consignment, gesture and appetite without replacing the skin',()=>{
    const {root,pose,dispose}=createTrader(id)
    root.position.set(2,4,6)
    const [mesh]=root.children,u=mesh.material.uniforms,bones=u.palette.value
    const hand=()=>new Vector3(shoulder[id]+.065,.638,.054).applyMatrix4(bones[J.hand+1])
    const low=hand().y
    assert.ok(bones[J.bundle].determinant()<1e-6)
    for(let kind=0;kind<4;kind++){
      pose({time:1+kind,action:'trade',kind,load:.65})
      assert.ok(hand().y>low+.25)
      assert.ok(bones[J.bundle].determinant()>.2)
      for(let i=0;i<4;i++)assert.equal(bones[J.cargo+i].determinant()>.2,i===kind)
    }
    let gap=Infinity
    for(let t=0;t<120;t++){
      pose({time:8+t/60,dt:1/60,action:'eat'})
      const fruit=new Vector3(shoulder[id]-.018,.535,.101).applyMatrix4(bones[J.ration])
      const mouth=new Vector3(0,1.407,[.476,.441,.441][id]).applyMatrix4(bones[J.jaw])
      gap=Math.min(gap,fruit.distanceTo(mouth))
    }
    assert.ok(gap<.09,'ration reaches the mouth')
    pose({time:16,action:'rest',reduced:true,fatigue:1})
    assert.ok(bones[J.ration].determinant()<1e-6)
    assert.ok(u.eyes.value.x>.8)
    const head=bones[J.head].clone()
    pose({time:16.25,action:'rest',reduced:true,fatigue:1})
    assert.ok(head.equals(bones[J.head]))
    assert.deepEqual(root.position.toArray(),[2,4,6])
    assert.equal(root.children[0],mesh)
    dispose()
  })
}
