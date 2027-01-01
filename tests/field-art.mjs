// Run with node --test tests/field-art.mjs. Count the opaque earth,
// plant, building, wind wheel and animated oat buffers around the first
// camera. Power lines, actors, water and render targets are excluded.
import test from 'node:test'
import assert from 'node:assert/strict'
import {batch} from '../src/plains/mesh.js'
import {SIZE,landform} from '../src/plains/landform.js'
import {land,flora} from '../src/plains/earth.js'
import {farm} from '../src/plains/settlement.js'
import {seedHeads} from '../src/plains/brome.js'

test('The first nine field cells retain the interaction corridor within the near geometry budget',t=>{
  const world=landform(42)
  let triangles=0,bytes=0
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const lod=i||j?1:0,mesh=batch(i*SIZE,j*SIZE)
    land(mesh,world,i,j,lod)
    const first=mesh.count
    flora(mesh,world,i,j,lod)
    const end=mesh.count
    const wheels=farm(mesh,world,i,j,lod)
    const ground=mesh.finish(),oats=seedHeads(world,i,j)
    if(!lod){
      const leftRight=[0,0]
      for(const g of [ground,oats]){
        const {position,pigment}=g.attributes
        const start=g===ground?first:0,stop=g===ground?end:position.count
        for(let k=start;k<stop;k++){
          const x=position.getX(k),z=position.getZ(k),y=position.getY(k)
          if(Math.abs(z)>1.3)continue
          const [c,w]=world.row(x,z),d=Math.abs(x-c)
          assert.ok(d>.3,'A plant or stone entered the middle of the shallows')
          if(g===ground&&pigment.getW(k)===2&&Math.abs(d-w)<.12&&y>.05)leftRight[+(x>c)]++
        }
      }
      assert.ok(leftRight.every(n=>n>0),'Missing exposed stone on a bank')
    }
    for(const g of [ground,oats,...wheels.map(({g})=>g)]){
      triangles+=g.index.count/3
      bytes+=g.index.array.byteLength
      for(const a of Object.values(g.attributes))bytes+=a.array.byteLength
      g.dispose()
    }
  }
  t.diagnostic(`${triangles} resident triangles, ${bytes} geometry bytes before culling`)
  assert.ok(triangles<235000)
  assert.ok(bytes<8*1024*1024)
})
