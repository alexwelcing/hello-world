// Render the local interior against a bright threshold without depending
// on the exterior, resident rigs or any assets in a deployment bundle.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='test-results/room'
mkdirSync(out,{recursive:true})
const entry=`
import * as T from 'three'
import {room} from './src/den/room.js'
import {vertexBytes} from './src/plains/mesh.js'
import {shell,floorPlan} from './src/buildings/plan.js'
import {fittings} from './src/buildings/fittings.js'
let renderer
export function render({w,h,eye,target,fov,seed=42,empty=false,open=0,reduced=false,withBatch=false}){
  const canvas=document.querySelector('canvas')
  renderer??=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(w,h)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(fov,w/h,.035,80)
  scene.background=new T.Color(0xffe6b9)
  const more=withBatch?fittings(floorPlan(seed,false)):null
  const started=performance.now()
  const {root,furniture,update,dispose}=room(seed,empty,more)
  const built=performance.now()-started
  scene.add(root)
  root.position.set(42.7,2.4,-23.51)
  root.rotation.y=-.36
  root.updateMatrixWorld()
  camera.position.copy(root.localToWorld(new T.Vector3(...eye)))
  camera.lookAt(root.localToWorld(new T.Vector3(...target)))
  update(3.78,open,reduced)
  const u=root.children[0].material.uniforms
  if(u.opened.value!==open||u.clock.value!==(reduced?0:3.78))throw Error('Light timing')
  if(u.lamplit.value!==Number(!empty||withBatch))throw Error('Phantom light')
  if(withBatch){
    const {stove,lamp,bounds}=more.userData.lights
    if(!u.fireAt.value.equals(new T.Vector3(...stove))||!u.wick.value.equals(new T.Vector3(...lamp))||
      !u.kitchen.value.equals(new T.Vector2(...bounds)))throw Error('Fixture light does not follow plan')
  }
  const children=root.children.filter(n=>n.isMesh)
  for(const {geometry:g} of children){
    for(const a of Object.values(g.attributes))if(!a.array.every(Number.isFinite))throw Error('Nonfinite attribute')
    if(!g.index.array.every(i=>i<g.attributes.position.count))throw Error('Invalid index')
  }
  const ray=new T.Raycaster()
  const doorway=[]
  const edge=shell.entry/2-.023
  for(const x of [-edge,0,edge])for(const y of [.037,shell.lintel*.5,shell.lintel-.019]){
    const from=root.localToWorld(new T.Vector3(x,y,-.611))
    const to=root.localToWorld(new T.Vector3(x,y,.2))
    ray.set(from,to.sub(from).normalize())
    if(ray.intersectObjects(children).length)doorway.push([x,y])
  }
  renderer.render(scene,camera)
  const {calls,triangles}=renderer.info.render
  const bytes=vertexBytes([root])
  const colors=children[0].geometry.attributes.pigment.array
  const sample=Array.from({length:24},(_,i)=>colors[4*((31+i*991)%Math.floor(colors.length/4))])
  dispose()
  return {calls,triangles,bytes,built,doorway,furniture,sample,retained:{...renderer.info.memory}}
}
`
const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd()},format:'iife',globalName:'test',bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const errors=[],stats={}
const forward={w:390,h:844,eye:[0,1.35,-.35],target:[0,1,-4.45],fov:90,open:1}
const backward={...forward,eye:[1.7,1,-4.8],target:[0,1,0],open:1}
const shots={hearth:{...forward,open:0,eye:[0,1.29,-.31],target:[0,.87,-4.12]},inside:forward,outside:backward,
  wide:{...forward,w:984,h:548,fov:57},
  reverse:{...backward,w:984,h:548,fov:57},
  embers:{...forward,w:622,h:584,eye:[-.45,1.03,-2.75],target:[-1.29,.98,-5.3],fov:53,open:0},
  calendar:{w:824,h:544,eye:[1.871,1.55,-2.544],target:[4.1,1.36,-3.1],fov:52},
  alternate:{...forward,seed:8714,reduced:true},
  empty:{...forward,w:778,h:416,fov:59,empty:true,open:0},
  side:{...forward,seed:8714,empty:true,withBatch:true,reduced:true},
  remote:{...forward,w:778,h:416,fov:59,empty:true,open:0,withBatch:true}}
try{
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,1700))})
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent('<style>body{margin:0}canvas{display:block}</style><canvas></canvas>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  for(const [name,pose] of Object.entries(shots)){
    if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue
    await page.setViewportSize({width:pose.w,height:pose.h})
    const r=stats[name]=await page.evaluate(p=>test.render(p),pose)
    assert.deepEqual(errors,[])
    assert.deepEqual(r.doorway,[],'Threshold obstructed')
    assert.ok(r.calls<=3&&r.triangles>0)
    assert.ok(r.triangles<(pose.empty?25000:50000),'Room triangle budget')
    assert.ok(r.bytes<(pose.empty?1000000:1580000),'Room geometry budget')
    assert.equal(r.retained.geometries,0,'Room kept geometry on eviction')
    assert.equal(r.retained.textures,0,'Room kept textures on eviction')
    if(pose.empty)assert.deepEqual(r.furniture,[])
    else assert.ok(r.furniture.length>0,'Missing household collisions')
    for(const f of r.furniture){
      assert.ok(Object.values(f).every(Number.isFinite))
      assert.ok(Math.abs(f.x)-f.width/2>=2||f.z+f.depth/2<=-4.85,'Collision on the main path')
    }
    await page.screenshot({path:out+'/'+name+'.png'})
    console.log(name,r.calls,'draws',r.triangles,'triangles',r.bytes,'geometry bytes',r.built.toFixed(1),'ms construction')
  }
  if(stats.hearth&&stats.inside)assert.deepEqual(stats.inside.sample,stats.hearth.sample,'Repeat seed changed')
  if(stats.hearth&&stats.alternate)assert.notDeepEqual(stats.alternate.sample,stats.hearth.sample,'Seed ignored')
  if(stats.remote&&stats.empty)assert.ok(stats.remote.bytes>stats.empty.bytes,'Missing merged fittings')
}finally{
  writeFileSync(out+'/report.json',JSON.stringify({stats,errors},null,2)+'\n')
  await browser.close()
}
