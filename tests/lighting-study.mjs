// Same production camera, native seed, motor steps and viewport on both
// revisions. Committed daylight is seekable independently of FTLC poses.
import {build} from 'esbuild'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const source=resolve(process.env.STUDY_SOURCE||'.')
const out=resolve(process.env.STUDY_OUT||'test-results/light-pass')
const width=Number(process.env.STUDY_WIDTH||420),height=Math.round(width*1.8)
const viewport={width,height}
const timing=process.argv.includes('--timing')
mkdirSync(out,{recursive:true})
const driver=`
import {instantiate} from './engine/host.mjs'
import {makeScene} from './src/scene.js'
let core,scene,canvas
export async function setup(wasm){
  core=await instantiate(Uint8Array.from(atob(wasm),c=>c.charCodeAt(0)))
  core.garden_init(42,0)
  canvas=document.querySelector('canvas')
  scene=makeScene(canvas,[0,1].map(i=>Int32Array.from({length:30},(_,k)=>core.garden_morph(i,k))),()=>{throw Error('context lost')})
}
export async function shot([name,seconds,commands,focus,low=false]){
  core.garden_init(42,0)
  if(low)scene.lower()
  for(const [cmd,count] of commands){
    if(!(core.garden_step(cmd)&4))throw Error('rejected input '+cmd)
    for(let n=1;n<count;n++)core.garden_step(0)
  }
  if(focus!=null)scene.den.follow(focus)
  const s=Int32Array.from({length:448},(_,k)=>core.garden_get(k))
  s[0]=Math.round(seconds*20)
  const gl=scene.renderer.getContext()
  const px=new Uint8Array(4)
  const times=[]
  let bakes=0,shadows=0
  for(let n=0;n<${timing?24:6};n++){
    while(!scene.available())await new Promise(r=>setTimeout(r,1))
    const start=performance.now()
    scene.render(s,1/30,false)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    times.push(+(performance.now()-start).toFixed(1))
    if(gl.getError()!==gl.NO_ERROR)throw Error('GL error at '+name)
    if(n===1){const a=scene.plains.stats();bakes=a.bakes;shadows=a.shadowBakes}
  }
  const stats=scene.plains.stats(),{calls,triangles}=scene.renderer.info.render
  const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
  gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  let mean=0,m2=0,black=0,white=0
  for(let j=0;j<pixels.length;j+=4){
    const y=.2126*pixels[j]+.7152*pixels[j+1]+.0722*pixels[j+2]
    mean+=y;m2+=y*y;black+=y<4;white+=y>251
  }
  const n=pixels.length/4;mean/=n
  return {png:canvas.toDataURL().split(',')[1],calls,triangles,times,
    mean,rms:Math.sqrt(m2/n-mean*mean),black:black/n,white:white/n,
    stationaryBakes:stats.bakes-bakes,extraShadowBakes:stats.shadowBakes-shadows,
    memory:stats.residentBytes,tiles:stats.live,sun:stats.light.sun,phase:s[115],
    moves:[s[336],s[392]],tick:core.garden_get(0)}
}`
const {outputFiles:[js]}=await build({stdin:{contents:driver,resolveDir:source},nodePaths:[resolve('node_modules')],bundle:true,format:'iife',globalName:'study',write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const report={viewport,chrome:browser.version(),errors:[],scenes:{}}
try{
  const page=await browser.newPage({viewport,hasTouch:true,isMobile:true})
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,2000))})
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas><button hidden id=wake></button></body>')
  await page.addScriptTag({content:js.text})
  await page.evaluate(wasm=>study.setup(wasm),readFileSync('engine/build/garden.wasm').toString('base64'))
  const den=[[49,540],[50,138],[51,414]]
  for(const shot of [
    ['bend',0,[]],['sunset',632,[]],['rain',65,[]],
    ['yard',1,[[67,1]],0],['leap',1,[[67,9],[60,31]],0],
    ['brin',2,[[67,60],[64,31]],1],
    ['den',26,den],['lamp',774,den],['small',0,[],null,true]
  ]){
    const [name]=shot
    if(timing&&name!=='bend'&&name!=='yard')continue
    const {png,...metrics}=await page.evaluate(args=>study.shot(args),shot)
    assert.deepEqual(report.errors,[])
    assert.equal(metrics.extraShadowBakes,0)
    assert.ok(metrics.calls<=16&&metrics.triangles<=40000,'live draw budget at '+name)
    assert.ok(metrics.tiles<=81&&metrics.memory<20*1024*1024)
    assert.ok(metrics.mean>18&&metrics.mean<215&&metrics.white<.1&&metrics.black<.23&&metrics.rms>10)
    if(shot[2]===den)assert.equal(metrics.phase,6)
    if(name==='leap')assert.equal(metrics.moves[0],1)
    if(name==='brin')assert.equal(metrics.moves[1],1)
    if(!shot[2].length)assert.equal(metrics.stationaryBakes,0)
    report.scenes[name]=metrics
    writeFileSync(out+'/'+name+'.png',Buffer.from(png,'base64'))
    console.log(name,metrics.calls,metrics.triangles,metrics.memory,metrics.times)
  }
}finally{
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2))
  await browser.close()
}
