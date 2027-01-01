// Compare two source trees against a single FTLC build. Example:
// git archive <base> src engine/host.mjs | tar -x -C <empty-directory>
// node tests/lighting-pairs.mjs <directory> [candidate=.] [engine/build/garden.wasm]
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const [baseline,candidate='.',engine='engine/build/garden.wasm']=process.argv.slice(2)
assert.ok(baseline,'Provide the baseline source tree')
const wasm=read(engine)
const pageSource=side=>`
import {instantiate} from './engine/host.mjs'
import {makeScene} from './src/scene.js'
let scene,gl,s,core,jump
const px=new Uint8Array(4)
export async function open(w){
  core=await instantiate(Uint8Array.from(atob(w),c=>c.charCodeAt(0)))
  core.garden_init(42,0)
  scene=makeScene(document.querySelector('#${side}'),
    [0,1].map(i=>Int32Array.from({length:30},(_,k)=>core.garden_morph(i,k))),
    ()=>{throw Error('Lost context')})
  gl=scene.renderer.getContext()
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
}
export function set(name){
  core.garden_init(42,0)
  jump=name==='leap'
  if(name==='yard'||jump){
    if(!(core.garden_step(67)&4))throw Error('rejected practice')
    scene.den.follow(0)
    if(jump){
      for(let i=0;i<8;i++)core.garden_step(0)
      if(!(core.garden_step(60)&4))throw Error('rejected jump')
    }
  }
  if(name==='small')scene.lower()
  s=Int32Array.from({length:448},(_,k)=>core.garden_get(k))
  if(!jump)s[0]=name==='yard'?20:0
}
export async function frame(){
  while(!scene.available())await new Promise(r=>setTimeout(r,1))
  if(jump){
    core.garden_step(0);core.garden_step(0)
    for(let k=0;k<s.length;k++)s[k]=core.garden_get(k)
  }
  const t=performance.now()
  scene.render(s,1/30,false)
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
  const ms=performance.now()-t
  if(gl.getError()!==gl.NO_ERROR)throw Error('GL error')
  const {bakes,shadowBakes,plate,moving,compact,pressure}=scene.plains.stats()
  const {calls,triangles}=scene.renderer.info.render
  return {ms:+ms.toFixed(1),bakes,shadowBakes,calls,triangles,plate,moving,compact,pressure,
    low:scene.low,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],tick:s[0],move:s[336]}
}`
const opts={viewport:{width:420,height:756},hasTouch:true,isMobile:true,deviceScaleFactor:1}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const report={browser:browser.version(),engine:hash(wasm),errors:[],opts,scenes:{},warmup:4,
  motion:'Animated renderer at 30 Hz against held native poses except leap, advancing two motor steps per frame. Timing includes GL readback and excludes motor stepping.'}
try{
  const page=await browser.newPage(opts)
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,1500))})
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>canvas{width:100vw;height:100vh;position:fixed;left:0;top:0}</style><canvas id="old"></canvas><canvas id="current"></canvas><button id="wake" hidden></button>')
  for(const side of ['old','current']){
    const mod=await build({stdin:{contents:pageSource(side),resolveDir:resolve(side==='old'?baseline:candidate)},
      nodePaths:[resolve('node_modules')],bundle:true,format:'iife',globalName:side==='old'?'one':'two',write:false})
    report[side]=hash(mod.outputFiles[0].contents)
    await page.addScriptTag({content:mod.outputFiles[0].text})
  }
  const drivers=await page.evaluate(async w=>[await one.open(w),await two.open(w)],wasm.toString('base64'))
  assert.equal(drivers[0],drivers[1])
  report.renderer=drivers[0]
  for(const scene of ['bend','yard','leap','small']){
    const test=await page.evaluate(async name=>{
      const shots=[one,two],frames={old:[],current:[]}
      shots.forEach(v=>v.set(name))
      for(let n=0;n<28;n++){
        // Alternate who submits first so the same driver and scheduling
        // fluctuations affect both trees within each pair.
        for(const i of [n%2,1-n%2])frames[i?'current':'old'].push(await shots[i].frame())
      }
      return frames
    },scene)
    assert.deepEqual(report.errors,[])
    report.scenes[scene]=test
    // A lower sampling tier or a missed motor step invalidates a pair.
    const quality=({plate,low,compact,pressure,moving,move,tick})=>({plate,low,compact,pressure,moving,move,tick})
    assert.deepEqual(test.current.map(quality),test.old.map(quality))
    for(const [key,values] of Object.entries(test)){
      const run=values.slice(report.warmup)
      for(const f of run){
        assert.equal(f.low,scene==='small')
        assert.deepEqual(f.buffer,[420,756])
      }
      if(scene==='leap')assert.ok(run.some(f=>f.move===1&&f.moving)&&run.at(-1).tick>run[0].tick)
      else{
        assert.equal(new Set(run.map(f=>f.bakes)).size,1)
        assert.equal(new Set(run.map(f=>f.shadowBakes)).size,1)
      }
      const ms=run.map(f=>f.ms).sort((a,b)=>a-b)
      console.log(scene,key,'median',((ms[11]+ms[12])/2).toFixed(2),'p90',ms[21],
        'count',ms.length,'triangles',run[0].triangles,'low',run[0].low,'buffer',run[0].buffer)
    }
  }
}finally{
  await browser.close()
  mkdirSync('test-results',{recursive:true})
  write('test-results/lighting-pairs.json',JSON.stringify(report,null,2)+'\n')
}
