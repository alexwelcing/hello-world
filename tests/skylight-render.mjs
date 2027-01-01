// Usage after the native build: node tests/skylight-render.mjs
// Freeze FTLC actors and seek only the render clock. Real GLSL, terrain,
// framing and readbacks, synthetic elapsed time. No writes to a save.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {daylight} from '../src/plains/sky-light.js'

const out='test-results/skylight/proof'
mkdirSync(out,{recursive:true})
const driver=`
import {makeScene} from './src/scene.js'
import {instantiate} from './engine/host.mjs'
let world,s,canvas
export async function setup(wasm){
  const core=await instantiate(Uint8Array.from(atob(wasm),v=>v.charCodeAt(0)))
  core.garden_init(42,0)
  canvas=document.querySelector('canvas')
  world=makeScene(canvas,[0,1].map(i=>Int32Array.from({length:30},(_,k)=>core.garden_morph(i,k))),
    ()=>{throw Error('Lost context')})
  s=Int32Array.from({length:core.garden_get(208)>0?336:core.garden_get(144)>0?208:144},(_,k)=>core.garden_get(k))
}
export async function scene(seconds,coords,lag=false){
  if(coords){
    world.framing.watch(true)
    world.framing.survey(...coords)
  }else world.framing.watch(false)
  s[0]=Math.round(seconds*20)
  const px=new Uint8Array(4),gl=world.renderer.getContext(),frames=[]
  for(let n=0;n<3;n++){
    while(!world.available())await new Promise(r=>setTimeout(r,1))
    const t=performance.now()
    world.render(s,lag?(n===1?.1:.05):.35,false)
    gl.readPixels(8,8,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    const ms=performance.now()-t
    if(gl.getError()!==gl.NO_ERROR)throw Error('GL error')
    const {shadowBakes,bakes}=world.plains.stats()
    frames.push({ms,shadowBakes,bakes})
  }
  const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
  const pixels=new Uint8Array(width*height*4),rgb=[0,0,0]
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  for(let i=0;i<pixels.length;i+=4)for(let k=0;k<3;k++)rgb[k]+=pixels[i+k]
  return {png:canvas.toDataURL().split(',')[1],stats:world.plains.stats(),frames,rgb:rgb.map(c=>c/(width*height))}
}`
const mod=await build({stdin:{contents:driver,resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'probe',write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const errors=[],viewport={width:480,height:804}
const report={viewport,chrome:browser.version(),errors,scenes:{}}
try{
  const page=await browser.newPage({viewport,hasTouch:true,isMobile:true})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1400))})
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas><button hidden id=wake></button></body>')
  await page.addScriptTag({content:mod.outputFiles[0].text})
  await page.evaluate(wasm=>probe.setup(wasm),readFileSync('engine/build/garden.wasm').toString('base64'))
  for(const [name,seconds,coords] of [
    ['bend',0],['still',3.95],['renew',4],['wet',65],['noon',318],['sunset',632],
    ['shade',774],['dawn',860],['evening',646,[0,6.5,-1.28,1]],['high',610,[20,30,-1,32]]
  ]){
    const {png,stats,frames,rgb}=await page.evaluate(args=>probe.scene(...args),[seconds,coords])
    assert.deepEqual(errors,[])
    const {light,ecology,bakes,shadowBakes}=stats
    const expected=daylight(seconds,ecology.rain,ecology.dust)
    for(const key of Object.keys(expected)){
      const actual=[light[key]].flat(),target=[expected[key]].flat()
      assert.ok(target.every((x,i)=>Math.abs(x-actual[i])<1e-10),'unexpected '+key+' at '+seconds)
    }
    assert.ok(rgb.every(c=>c>18&&c<220),'crushed exposure at '+seconds)
    assert.ok(frames.every(f=>f.shadowBakes===shadowBakes),'uncached solar map at '+seconds)
    if(!coords)assert.ok(frames.every(f=>f.bakes===bakes),'uncached stationary plate at '+seconds)
    writeFileSync(out+'/'+name+'.png',Buffer.from(png,'base64'))
    console.log(name,frames.map(f=>Math.round(f.ms)),rgb.map(Math.round))
    report.scenes[name]={seconds,coords,stats,frames,rgb}
  }
  const {bend,still,renew,shade,wet}=report.scenes
  for(const count of ['bakes','shadowBakes']){
    assert.equal(still.stats[count],bend.stats[count])
    assert.equal(renew.stats[count],still.stats[count]+1)
  }
  assert.ok(bend.rgb[0]-bend.rgb[2]>16)
  assert.ok(shade.rgb[2]-shade.rgb[0]>8)
  assert.ok(wet.stats.ecology.rain>.5)
  // Miss two post-bake frame deadlines. The next map prepares before
  // the repaint. The colour cache keeps its original four-second cadence.
  const press=async t=>{
    const {stats,frames}=await page.evaluate(s=>probe.scene(s,null,true),t)
    assert.deepEqual(errors,[])
    report.scenes['pressure-'+t]={stats,frames}
    return stats
  }
  const first=await press(4),second=await press(8)
  const ahead=await press(11.8),changed=await press(12)
  assert.equal(first.compact,false)
  assert.equal(second.compact,false)
  assert.equal(ahead.shadowBakes,second.shadowBakes+1)
  assert.equal(ahead.bakes,second.bakes)
  assert.equal(changed.shadowBakes,ahead.shadowBakes)
  assert.equal(changed.bakes,ahead.bakes+1)
  assert.ok(changed.compact&&changed.plate[0]<second.plate[0])
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
