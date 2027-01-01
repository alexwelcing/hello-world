// Record the production camera and poses in an isolated training run. We
// advance the public motor, select the resident to follow and wait for GPU
// fences, so offline playback speed is independent of the test host's FPS.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const code=`
import {instantiate} from './engine/host.mjs'
import {makeScene} from './src/scene.js'
import {paper} from './src/plains/paper.js'
let game,scene,canvas,film,ctx,tooth,t=0
export async function start(bytes){
  game=await instantiate(Uint8Array.from(atob(bytes),x=>x.charCodeAt(0)))
  game.garden_init(42,0)
  const recipe=[0,1].map(i=>Int32Array.from({length:30},(_,j)=>game.garden_morph(i,j)))
  canvas=document.querySelector('canvas')
  scene=makeScene(canvas,recipe,()=>{throw Error('Context lost')})
  film=document.createElement('canvas')
  film.width=canvas.width;film.height=canvas.height
  ctx=film.getContext('2d')
  paper(document.body)
  const dry=new Image()
  dry.src=document.body.style.getPropertyValue('--tooth').slice(4,-1).replaceAll('"','')
  await dry.decode()
  tooth=ctx.createPattern(dry,'repeat')
}
const intents={0:67,9:60,60:64,112:61,176:65,231:60,254:60,304:64,335:64,366:60,396:62}
const focus={0:0,56:1,108:0,170:1,229:0,303:1,373:0}
export async function frame(n,dt){
  for(;t<=n;t++){
    if(t in focus)scene.den.follow(focus[t])
    const command=intents[t]||0
    const result=game.garden_step(command)
    if(command&&!(result&4))throw Error('Input rejected '+command+' at '+t)
  }
  while(!scene.available())await new Promise(r=>setTimeout(r,4))
  const s=Int32Array.from({length:448},(_,i)=>game.garden_get(i))
  scene.render(s,dt,false)
  ctx.drawImage(canvas,0,0)
  ctx.fillStyle=tooth;ctx.fillRect(0,0,film.width,film.height)
  return {jpeg:film.toDataURL('image/jpeg',.98).split(',')[1],focus:scene.den.stats().focus,
    moves:[0,1].map(i=>Array.from(s.slice(336+i*56,346+i*56)))}
}`
const {outputFiles}=await build({stdin:{contents:code,resolveDir:process.cwd()},format:'iife',globalName:'take',bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const out='test-results/pose-film',proof=process.argv.includes('--proof')
mkdirSync(out+'/frames',{recursive:true})
const frames=proof?[0,22,41,71,90,112,128,141,181,201,232,253,265,278,316,347,377,400,421]:
  Array.from({length:172},(_,i)=>Math.floor(60*i/24))
try{
  const viewport={width:396,height:704}
  const page=await browser.newPage({viewport,hasTouch:true,isMobile:true})
  const errors=[],samples=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,700))})
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas><button hidden id=wake></button></body>')
  await page.addScriptTag({content:outputFiles[0].text})
  await page.evaluate(b=>take.start(b),readFileSync('engine/build/garden.wasm').toString('base64'))
  for(const [index,n] of frames.entries()){
    const {jpeg,focus,moves}=await page.evaluate(([n,dt])=>take.frame(n,dt),[n,proof?.22:1/24])
    assert.deepEqual(errors,[])
    const path=proof?out+'/proof-'+n+'.jpg':out+'/frames/'+String(index).padStart(4,'0')+'.jpg'
    writeFileSync(path,Buffer.from(jpeg,'base64'))
    samples.push({n,focus,moves})
    if(index%24===0)console.log('captured',index,n,focus)
  }
  if(!proof){
    writeFileSync(out+'/capture.json',JSON.stringify({browser:browser.version(),viewport,samples}))
    execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','24','-i',out+'/frames/%04d.jpg','-frames:v',String(frames.length),
      '-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',out+'/Practice.mp4'])
  }
}finally{await browser.close()}
