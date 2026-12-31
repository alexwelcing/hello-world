// A fixed-pose turntable driven by the production renderer. Each scene uses
// a recipe read from the production WebAssembly build. This test never modifies a player's save.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {instantiate} from '../engine/host.mjs'

const {outputFiles:[bundle]}=await build({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {createResident} from './src/residents.js'
export function plate({recipes,width,height,poses}){
  const canvas=document.querySelector('canvas')
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.setSize(width,height)
  renderer.autoClear=false
  renderer.setClearColor(0,0)
  const stats=[]
  renderer.setScissorTest(true)
  for(const {x=0,y=0,w=width,h=height,who,rot=0,offset=0,time=1.12,low=false,room=0,age,mantle,span=2.08,...action} of poses){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-span*w/h/2,span*w/h/2,span/2,-span/2,.01,50)
    camera.position.set(0,1.63,5)
    camera.lookAt(0,.76,0)
    const recipe=recipes[who].slice()
    if(age!==undefined)recipe[1]=age
    if(mantle)recipe[26]=mantle
    const r=createResident(who,recipe,room)
    scene.add(r.root)
    r.root.rotation.y=rot
    r.root.position.x=offset
    r.animate({t:time,...action})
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
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const errors=[]
const stats={}
async function sheet(name,width,height,poses) {
  const page=await browser.newPage({viewport:{width,height}})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1700))})
  page.on('pageerror',e=>errors.push(e.message))
  await page.setContent('<style>body{margin:0;background:radial-gradient(ellipse at 23% 46%,#634339 0,transparent 46%),radial-gradient(ellipse at 77% 47%,#254c68 0,transparent 48%),#111a2c}canvas{display:block}</style><canvas></canvas>')
  await page.addScriptTag({content:bundle.text})
  stats[name]=await page.evaluate(data=>rig.plate(data),{width,height,poses,recipes})
  await page.screenshot({path:out+'/'+name+'.png'})
  await page.close()
  assert.deepEqual(errors,[])
  assert.ok(stats[name].every((v,i)=>v.calls===1&&v.visible>poses[i].w*poses[i].h*.042),name+' visible in one draw')
  assert.ok(stats[name].every(v=>!v.edge),name+' silhouettes fit in their frames')
}
try{
  const pair=(w,h,n,describe)=>[0,1].flatMap(who=>Array.from({length:n},(_,i)=>({who,w,h,x:(i+n*who)*w,y:0,...describe(i,who)})))
  await sheet('duo',1200,630,pair(600,630,1,(_,i)=>({rot:i?-.17:.17,offset:i?-.033:.126,span:2.04})))
  if(!process.argv.includes('--quick')){
    await sheet('turn',1440,280,pair(240,280,3,i=>({rot:[0,1.22,2.91][i],span:2.4,offset:i===1?.262:0})))
    await sheet('feelings',1440,244,pair(180,244,4,(i,who)=>({offset:i>=2?(who?-.081:.10):0,span:2.85,...[{grip:1,curious:.55},{joy:.96},{shy:.77},{rest:1}][i]})))
    await sheet('growth',1440,276,pair(240,276,3,i=>({age:1000,mantle:i+1,span:2.31})))
    await sheet('tier',1008,205,pair(168,205,3,i=>({span:2.63,low:true,room:[0,3,5][i],rot:.22})))
    await sheet('thumb',336,64,pair(56,64,3,i=>({age:1000,mantle:i+1,span:2.34,low:true})))
  }
  console.log('PASS production rigs rendered in Chromium',browser.version(),JSON.stringify(stats.duo))
  writeFileSync(out+'/render.json',JSON.stringify({browser:browser.version(),recipes,stats,errors},null,2))
}finally{await browser.close()}
