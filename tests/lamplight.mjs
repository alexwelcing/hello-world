// Probe the room transfer field in isolation, then photograph a real C/Wasm
// den visit at three times of day, holding the actors and camera still.
import {strict as assert} from 'node:assert'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {instantiate} from '../engine/host.mjs'
import {chromium} from 'playwright-core'
import {bakeTransmission,borrow,receivers} from '../src/den/window-light.js'
import {movableObjects} from '../src/den/movable.js'
import {room} from '../src/den/room.js'
import {daylight} from '../src/plains/sky-light.js'
import {dayCoat,lenses} from '../src/character-light.js'

const voxels=new Uint8Array(85*30*61)
for(let i=42;i<voxels.length;i+=85)voxels[i]=255
const texture=bakeTransmission(voxels,85,30,61,[-2,1,-3],[2,1,-3])
const {data,width,height}=texture.image
const test=(x,channel)=>data[4*(x+width*(4+height*12))+channel]
assert.equal(data.byteLength,45500)
assert.ok(test(4,0)>244&&test(4,1)<80)
assert.ok(test(31,0)<80&&test(31,1)>244)
texture.dispose()

const cabin=room(42),u=cabin.opaque.material.uniforms,coat={...receivers(),...lenses[0]}
const preset=lenses[0].sunDir.value.clone(),light=daylight(774)
cabin.update(4,.83,false,light,Math.PI/2)
dayCoat(coat,light)
assert.deepEqual(coat.sunDir.value.toArray(),light.sun)
assert.ok(lenses[0].sunDir.value.equals(preset))
borrow(coat,light,Math.PI/2,u,.57)
assert.equal(coat.indoors.value,.57)
assert.equal(coat.transferGrid.value,u.transferGrid.value)
assert.equal(coat.raysMap.value,u.raysMap.value)
assert.ok(Math.abs(coat.localSun.value.x+light.sun[2])<1e-6)
assert.ok(Math.abs(coat.localSun.value.z-light.sun[0])<1e-6)
borrow(coat,light,0,null)
assert.equal(coat.transferGrid.value,null)
assert.equal(coat.raysMap.value,null)
assert.equal(coat.indoors.value,0)
cabin.dispose()

const furniture=movableObjects(),marks=furniture.root.children[0].material.uniforms.marks.value
function sample(id,slot){
  const p=[]
  p[slot]={x:1,y:0,z:1,yaw:1,floor:0,id}
  furniture.update(p)
  return marks[slot].toArray()
}
assert.deepEqual(sample(43,0),[0,0,0,0])
assert.deepEqual(sample(1000001,0),sample(1000001,2))
assert.notDeepEqual(sample(1000001,1),sample(1000002,1))
const wasm=readFileSync('engine/build/garden.wasm')
const county=await instantiate(wasm)
county.garden_init(42,0)
const finishes=new Set(),examples=[[],[],[]]
for(let k=1;k<=1000;k++){
  const house=county.garden_farm(k,1),slot=county.garden_card(house)
  assert.ok(slot>=7&&slot<=9)
  assert.ok(county.garden_step(house)&4)
  const id=county.garden_get(326+slot)
  assert.ok(id>=1000000)
  const mark=sample(id,slot-7)
  finishes.add(mark.join(','))
  if(!examples[slot-7].some(o=>o.r===mark[0]))examples[slot-7].push({id,r:mark[0]})
  assert.ok(county.garden_step(55)&4)
}
assert.equal(finishes.size,1000)
assert.ok(examples.every(row=>row.length===6))
console.log('PASS 1000 persistent county finishes, six palettes across all three forms')
furniture.dispose()

const entry=`
import {makeScene} from './src/scene.js'
import {daylight} from './src/plains/sky-light.js'
import {movableObjects} from './src/den/movable.js'
import * as T from 'three'
import {instantiate} from './engine/host.mjs'
let scene,canvas,state
export async function visit(wasm){
  const core=await instantiate(Uint8Array.from(atob(wasm),v=>v.charCodeAt(0)))
  core.garden_init(42,0)
  for(const [cmd,n] of [[49,540],[50,138],[51,414]]){
    if(!(core.garden_step(cmd)&4))throw Error('Den command rejected')
    for(let i=1;i<n;i++)core.garden_step(0)
  }
  canvas=document.querySelector('canvas')
  scene=makeScene(canvas,[0,1].map(i=>Int32Array.from({length:30},(_,k)=>core.garden_morph(i,k))),()=>{throw Error('Lost context')})
  state=Int32Array.from({length:336},(_,i)=>core.garden_get(i))
  return [state[115],state[208]]
}
export async function capture(seconds){
  const gl=scene.renderer.getContext()
  state[0]=seconds*20
  for(let n=0;n<2;n++){
    while(!scene.available())await new Promise(r=>setTimeout(r,1))
    scene.render(state,.05,true)
  }
  const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
  gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  let r=0,g=0,b=0
  for(let i=0;i<pixels.length;i+=4){r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2]}
  const {calls,triangles}=scene.renderer.info.render
  const {bakes,shadowBakes}=scene.plains.stats()
  return {rgb:[r,g,b].map(c=>+(4*c/pixels.length).toFixed(2)),calls,triangles,bakes,shadowBakes,
    size:[gl.drawingBufferWidth,gl.drawingBufferHeight],png:canvas.toDataURL().split(',')[1]}
}
// Paint the same set of forms with and without persistent IDs. Every
// mark travels with the rigid pose and costs no extra geometry.
export function plate(ids){
  const table=new T.Scene(),camera=new T.OrthographicCamera(-2.24,2.24,1.414,-1.414,.1,50)
  table.background=new T.Color(.563,.491,.378)
  camera.position.set(0,4.86,5.1)
  camera.lookAt(0,.23,0)
  const bodies=[]
  for(let row=0;row<3;row++){
    const group=movableObjects()
    group.update(ids.map((a,i)=>({x:[-1.23,0,1.23][i],y:0,z:(row-1)*1.15,
       outdoors:true,yaw:[.35,-.23,.56][i],floor:0,id:a[row]})))
    group.relight(daylight(143),0,null)
    table.add(group.root)
    bodies.push(group)
  }
  scene.renderer.setSize(960,606)
  scene.renderer.render(table,camera)
  const {calls,triangles}=scene.renderer.info.render
  for(const group of bodies)group.dispose()
  return {calls,triangles,png:canvas.toDataURL().split(',')[1]}
}
`
const out='test-results/lamplight'
mkdirSync(out,{recursive:true})
const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd()},format:'iife',globalName:'probe',bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const errors=[],frames={}
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.type()==='error'||/shader error|GL_INVALID|VALIDATE_STATUS false/i.test(m.text()))errors.push(m.text().slice(0,1500))
  })
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas><button hidden id=wake></button></body>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  assert.deepEqual(await page.evaluate(w=>probe.visit(w),wasm.toString('base64')),[6,1])
  for(const [name,t] of [['morning',0],['sundown',605],['blue',774],['return',0]]){
    const {png,...info}=await page.evaluate(t=>probe.capture(t),t)
    assert.deepEqual(errors,[])
    writeFileSync(out+'/'+name+'.png',Buffer.from(png,'base64'))
    console.log(name,info)
    frames[name]=info
  }
  assert.ok(frames.blue.rgb[0]<frames.morning.rgb[0]-3)
  assert.ok(frames.return.bakes>frames.blue.bakes)
  assert.equal(frames.return.shadowBakes,frames.morning.shadowBakes)
  for(let i=0;i<3;i++)assert.ok(Math.abs(frames.return.rgb[i]-frames.morning.rgb[i])<1)
  const plate=ids=>page.evaluate(ids=>probe.plate(ids),ids)
  const ids=examples.map(row=>row.slice(0,3).map(o=>o.id))
  const plain=await plate(ids.map(a=>a.map(()=>0)))
  const {png,calls,triangles}=await plate(ids)
  assert.deepEqual(errors,[])
  assert.notEqual(png,plain.png,'Persistent finishes did not reach the visible mesh')
  assert.equal(calls,plain.calls)
  assert.equal(triangles,plain.triangles)
  writeFileSync(out+'/county.png',Buffer.from(png,'base64'))
  writeFileSync(out+'/report.json',JSON.stringify({chrome:browser.version(),frames,
    finishes:finishes.size,plate:{ids,calls,triangles}},null,2)+'\n')
}finally{await browser.close()}
