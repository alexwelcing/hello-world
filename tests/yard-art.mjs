// Local survey and presentation contracts. Keep the terrain origin independent
// of the road direction and every animated mesh independent of save data.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,MeshBasicMaterial,Matrix4} from 'three'
import {daylight} from '../src/plains/sky-light.js'
import {yardArt} from '../src/roam/yard-art.js'

const ground=(x,z)=>6.12-.05*x+.074*Math.sin(z)
function fixture(){
  const propMaterial=new MeshBasicMaterial()
  propMaterial.uniforms={}
  const garden=yardArt(ground,{light:daylight(73),backplate:{},propMaterial})
  const s=new Int32Array(1348)
  s[978]=2;s[979]=13000;s[980]=-120000
  s[983]=1;s[987]=17000;s[988]=12000
  for(let i=2;i<29;i++){
    s[1000+10*i]=6210+655*i
    s[1001+10*i]=7100+1120*(i%8)
    s[1290+2*i]=1000
  }
  const before=s.slice()
  garden.draw(s,42,.05,false)
  assert.deepEqual(s,before)
  return {...garden,s,propMaterial,find:name=>garden.root.getObjectByName(name)}
}

test('The camp keeps one instanced colony, three skinned workers and bounded GPU allocations',t=>{
  const a=fixture(),b=fixture()
  const herd=a.find('Rattlebacks · three runs')
  assert.ok(herd.isInstancedMesh)
  assert.equal(herd.count,24)
  assert.equal(herd.geometry.attributes.motion.count,24)
  assert.deepEqual(herd.instanceMatrix.array,b.find(herd.name).instanceMatrix.array)
  const workers=a.root.children.filter(item=>item.isGroup&&item.children[0]?.material?.uniforms?.palette)
  assert.equal(workers.length,3)
  assert.equal(new Set(workers.map(o=>o.children[0].material.uniforms.species.value)).size,3)
  let draws=0,triangles=0,released=0,shared=0,bytes=0
  a.root.traverse(o=>{
    if(!o.geometry)return
    const {geometry:g}=o
    for(const list of [g.index,o.instanceMatrix,...Object.values(g.attributes)])if(list){
      assert.ok(list.array.every(Number.isFinite))
      bytes+=list.array.byteLength
    }
    if(g.index)assert.ok(g.index.array.every(idx=>idx<g.attributes.position.count))
    g.addEventListener('dispose',()=>released++)
    draws++
    if(g.index)triangles+=g.index.count/3*(o.isInstancedMesh?o.count:1)
  })
  t.diagnostic(JSON.stringify({draws,triangles,bytes}))
  assert.ok(draws<=11&&triangles<52000&&bytes<1100000)
  a.propMaterial.addEventListener('dispose',()=>shared++)
  const parent=new Group()
  parent.add(a.root)
  a.dispose()
  assert.equal(parent.children.length,0)
  assert.equal(released,draws)
  assert.equal(shared,0,'terrain paint still belongs to the landscape')
  b.dispose()
})

test('Grounded bodies and held cargo interpolate while warnings follow native aim',()=>{
  const {s,draw,find,dispose}=fixture()
  const cart=find('Disputed crate'),herd=find('Rattlebacks · three runs')
  const marks=find('Live tracks and ground shadows'),grit=find('Charge grit and iron scale')
  assert.equal(grit.visible,false)
  const next=s.slice()
  next[0]++;next[986]=1;next[987]=17100;next[993]=350
  next[1054]=3;next[1055]=15;next[1300]=-1000
  draw(next,42.05,.05,false)
  assert.equal(cart.position.x,17)
  draw(next,42.075,.025,false)
  assert.ok(Math.abs(cart.position.x-17.05)<1e-6)
  draw(next,42.1,.025,false)
  assert.ok(Math.abs(cart.position.y-ground(17.1,12)-.36)<1e-6)
  const matrix=new Matrix4()
  herd.getMatrixAt(0,matrix)
  assert.ok(Math.abs(matrix.elements[13]-ground(next[1050]*.001,next[1051]*.001))<1e-5)
  assert.ok(matrix.elements[8]<0)
  assert.equal(herd.geometry.attributes.motion.getZ(0),1)
  assert.equal(marks.instanceMatrix.array[3*16+10],1)
  assert.equal(grit.visible,true)
  assert.equal(grit.geometry.drawRange.count,6)
  const resumed=next.slice()
  resumed[0]+=7;resumed[983]=0;resumed[985]=15;resumed[986]=3
  draw(resumed,42.45,.35,true)
  assert.equal(cart.visible,false)
  assert.equal(grit.visible,false)
  assert.equal(find('Lure').visible,true)
  assert.ok(find('Striker').position.y<ground(10.25,18.55)+.2)
  assert.equal(herd.geometry.attributes.motion.getZ(0),1,'reduced motion retains windup')
  const lost=resumed.slice()
  lost[0]++;lost[986]=4
  draw(lost,42.5,.05,false)
  assert.equal(cart.visible,true)
  const {count}=cart.geometry.drawRange
  assert.ok(count>0&&count<cart.geometry.index.count,'a seized shipment leaves only empty slats')
  assert.ok(cart.position.x>14.42&&cart.position.x<17.58&&cart.position.z<8.45&&cart.position.z>6.55)
  draw(s,42.6,.1,false)
  assert.equal(cart.geometry.drawRange.count,cart.geometry.index.count,'a fresh lot still has its fruit')
  dispose()
})
