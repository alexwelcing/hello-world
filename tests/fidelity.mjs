// A fixed-pose turntable driven by the production renderer. Each scene uses
// a recipe read from the production WebAssembly build. This test never modifies a player's save.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {instantiate} from '../engine/host.mjs'
import {measurements,buildResidentGeometry,J} from '../src/resident-geometry.js'

const {outputFiles:[bundle]}=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {createResident} from './src/residents.js'
import {shade} from './src/props.js'
export function plate({recipes,width,height,poses}){
  const canvas=document.querySelector('canvas')
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setSize(width,height)
  renderer.autoClear=false
  renderer.setClearColor(0,0)
  const stats=[]
  renderer.setScissorTest(true)
  for(const {x=0,y=0,w=width,h=height,who,rot=0,offset=0,time=1.12,low=false,room=0,age,mantle,habits,span=2.08,aim,steps=1,...action} of poses){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-span*w/h/2,span*w/h/2,span/2,-span/2,.01,50)
    camera.position.set(0,1.63,5)
    camera.lookAt(0,poses.length===2?.66:.76,0)
    const recipe=recipes[who].slice()
    if(age!==undefined)recipe[1]=age
    if(mantle)recipe[26]=mantle
    if(habits!==undefined)recipe[30]=habits
    const r=createResident(who,recipe,room)
    scene.add(r.root)
    r.root.rotation.y=rot
    r.root.position.x=offset
    const look=aim?r.root.localToWorld(new T.Vector3(...aim)):undefined
    for(let k=0;k<steps;k++) r.animate({t:time+k/60,look,...action})
    r.setLowDetail(low)
    renderer.setViewport(x,height-y-h,w,h)
    renderer.setScissor(x,height-y-h,w,h)
    renderer.clear()
    renderer.info.reset()
    renderer.render(scene,camera)
    const gl=renderer.getContext()
    const bytes=new Uint8Array(w*h*4)
    gl.readPixels(x,height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
    let visible=0,edge=0
    for(let i=0;i<w*h;i++){
      if(bytes[i*4+3]>128){
        visible++
        if(i<w||i>=w*(h-1)||i%w===0||i%w===w-1)edge++
      }
    }
    stats.push({visible,edge,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})
    // Composite the game's contact shadow only after recording the isolated
    // body draw and silhouette. Retain its depth, including overhanging toes.
    scene.remove(r.root)
    const shadow=shade()
    shadow.position.copy(r.root.position)
    shadow.userData.fit(r)
    scene.add(shadow)
    // The two-column portraits share a floor. Let the projected shadow
    // continue into the first column without changing the geometry sample.
    if(poses.length===2){
      camera.left-=x*span/h
      camera.right+=(width-x-w)*span/h
      camera.updateProjectionMatrix()
      renderer.setViewport(0,0,width,height)
      renderer.setScissor(0,0,width,height)
    }
    renderer.render(scene,camera)
    shadow.material.dispose()
    shadow.geometry.dispose()
    r.dispose()
  }
  renderer.dispose()
  return stats
}`},format:'iife',bundle:true,globalName:'rig',write:false})
const out=process.env.PLATES||'test-results/fidelity'
mkdirSync(out,{recursive:true})
const sim=await instantiate(await WebAssembly.compile(readFileSync('engine/build/garden.wasm')))
sim.garden_init(42,0)
const recipes=[0,1].map(i=>Array.from({length:30},(_,j)=>sim.garden_morph(i,j)))
// The facial markings live in the model chart. Test the complete head,
// including guard hairs, eye coordinates, and the chipped horn, through
// each growth outcome. Use normalized lengths on both mesh tiers.
const anchors=[]
for(const [who,raw] of recipes.entries())for(const low of [false,true]){
  let juvenile
  for(const mantle of [0,1,2,3]){
    const recipe=raw.slice()
    recipe[1]=mantle?1000:0
    if(mantle)recipe[26]=mantle
    const m=measurements(who,recipe),g=buildResidentGeometry(m,low)
    const {skin,position,tint,chart,kind}=g.attributes
    const marks=[]
    let left=0,right=0,high=0
    for(let i=0;i<skin.count;i++){
      if(skin.getX(i)!==J.head)continue
      for(const layer of [chart,tint])marks.push(layer.getX(i),layer.getY(i),layer.getZ(i))
      const y=position.getY(i)/m.face
      if(Math.round(kind.getX(i))!==1||y<.18)continue
      high=Math.max(high,y)
      const depth=-position.getZ(i)/m.face
      if(position.getX(i)<0)left=Math.max(left,depth)
      else right=Math.max(right,depth)
    }
    g.dispose()
    if(!mantle){
      juvenile=marks
      anchors.push({who,low,headVertices:marks.length/6,left,right,high})
    }
    assert.ok(marks.length===juvenile.length&&marks.every((v,i)=>v===juvenile[i]),
      'facial pigment and strokes remain anchored through growth')
    assert.ok(who?high>.46&&left>.2&&right>.2:right>left+.05&&left>.32,
      'the antler crown and chipped longhorn keep their profiles')
  }
}
console.log('PASS model-space pigment, stroke and horn identity on both tiers')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const errors=[]
const stats={}
async function sheet(name,width,height,poses) {
  const page=await browser.newPage({viewport:{width,height}})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1700))})
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent('<style>body{margin:0;background:linear-gradient(175deg,#807e74,#c6bca6 48%,#ac9579 77%,#79634e)}canvas{display:block}</style><canvas></canvas>')
  await page.addScriptTag({content:bundle.text})
  stats[name]=await page.evaluate(data=>rig.plate(data),{width,height,poses,recipes})
  await page.screenshot({path:out+'/'+name+'.png'})
  await page.close()
  assert.deepEqual(errors,[])
  assert.ok(stats[name].every((v,i)=>v.calls===1&&v.visible>poses[i].w*poses[i].h*.042),name+' visible in one draw')
  assert.ok(stats[name].every(v=>!v.edge),name+' silhouettes fit in their frames')
  assert.ok(stats[name].every((v,i)=>v.triangles<=(poses[i].low?10000:22000)),name+' triangle budget')
}
try{
  const pair=(w,h,n,describe)=>[0,1].flatMap(who=>Array.from({length:n},(_,i)=>({who,w,h,x:(i+n*who)*w,y:0,...describe(i,who)})))
  await sheet('duo',1200,630,pair(600,630,1,(_,i)=>({rot:i?-.60:.59,offset:i?-.20:.277,span:2.08})))
  if(process.argv.includes('--habits')||!process.argv.includes('--quick')){
    await sheet('cuffs',1200,630,pair(600,630,1,(_,i)=>({rot:i?-.60:.59,offset:i?-.20:.277,span:2.08,habits:255})))
    assert.deepEqual(stats.cuffs.map(r=>r.triangles),stats.duo.map(r=>r.triangles))
    assert.ok(stats.cuffs.every((r,i)=>r.visible>stats.duo[i].visible),
      'the rolled lip raises each horn silhouette on the existing mesh')
    const stages=[0,1,3,15,255]
    await sheet('habits',1300,556,[0,1].flatMap(who=>stages.map((habits,i)=>({
      who,x:i*260,y:who*278,w:260,h:278,habits,low:true,rot:who?-.39:.42,span:2.13,offset:who?-.12:.17
    }))))
  }
  if(!process.argv.includes('--quick')){
    await sheet('broadside',1440,482,pair(720,482,1,(_,who)=>({span:1.86,rot:who?-1.35:1.35,offset:who?-.19:.26})))
    await sheet('turn',1680,214,pair(280,214,3,i=>({rot:[0,1.22,2.91][i],span:2.01,offset:i===1?.262:0})))
    await sheet('feelings',1760,236,pair(220,236,4,(i,who)=>({offset:who?-.15:.279,span:2.13,rot:who?-.27:.27,...[{grip:1,curious:.55},{joy:.96},{shy:.77},{rest:1}][i]})))
    await sheet('motion',1920,185,pair(240,185,4,(i,who)=>({
      rot:who?-1.19:1.19,offset:who?-.21:.23,span:2.06,
      ...(i===3?{aim:[0,.15,0],curious:1,shy:.82}:{steps:4+8*i,walk:1})
    })))
    await sheet('growth',1800,249,pair(300,249,3,(i,who)=>({age:1000,mantle:i+1,span:2.31,rot:who?-.91:.91,offset:who?-.21:.285})))
    await sheet('tier',1008,205,pair(168,205,3,i=>({span:2.17,low:true,room:[0,3,5][i],rot:.22})))
    await sheet('thumb',336,64,pair(56,64,3,i=>({age:1000,mantle:i+1,span:2.34,low:true})))
  }
  console.log('PASS production rigs rendered in Chromium',browser.version(),JSON.stringify(stats.duo))
  writeFileSync(out+'/render.json',JSON.stringify({browser:browser.version(),recipes,stats,errors,anchors},null,2))
}finally{await browser.close()}
