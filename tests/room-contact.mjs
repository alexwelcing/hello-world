// A small, known room isolates the underside bake from camera motion,
// changing daylight, cloth and the separate moving-body shadows.
import assert from 'node:assert/strict'
import {joinery} from '../src/den/room-mesh.js'
import {finishRoom} from '../src/den/room-light.js'

function bake(){
  const g=joinery(42)
  g.box(0,1.3,-3,8,.15,6,0x222222) // shell, excluded
  const casters=g.indexCount
  g.box(0,.02,-3,7,.02,4,0x856944) // flat rug, excluded
  g.box(-1,.12,-3,.5,.1,.5,0x995533)
  g.box(1,.67,-3,.5,.1,.5,0x995533)
  const geometry=g.geometry()
  const {wall,uniforms}=finishRoom(geometry,casters,42,true)
  const texture=uniforms.underside.value
  const {width,height,data}=texture.image
  let released=0
  texture.addEventListener('dispose',()=>released++)
  wall.dispose()
  geometry.dispose()
  assert.equal(released,1)
  assert.ok(data.byteLength<=65536)
  const at=x=>data[Math.floor((x+4.25)*width/8.5)+Math.floor(3.1*height/6.1)*width]
  assert.equal(at(0),0,'shell and rug should not cast')
  assert.ok(at(-1)>220&&at(1)>80&&at(1)<140,'coverage should fall off with clearance')
  assert.ok(at(-1)>at(-.75)&&at(-.75)>0,'filtered edge missing')
  return data
}
assert.deepEqual(bake(),bake())
console.log('PASS room underside clearance, edge filtering, deterministic replay and disposal')
