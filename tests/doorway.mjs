// Fixed tick comparison with the actual production camera, FTLC reactor
// and renderer. The one-pixel readback forces completion of every pass.
// This is a rendering workload measurement, not an estimate of device FPS.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'.',label=process.argv[3]||'candidate'
const out='test-results/doorway/'+label
mkdirSync(out,{recursive:true})
const driver=`
import {makeScene} from './src/scene.js'
import {instantiate} from './engine/host.mjs'
export async function measure(wasm,step,walk){
  const core=await instantiate(Uint8Array.from(atob(wasm),v=>v.charCodeAt(0)))
  core.garden_init(42,0)
  const canvas=document.querySelector('canvas')
  const world=makeScene(canvas,[0,1].map(i=>Int32Array.from({length:30},(_,k)=>core.garden_morph(i,k))),()=>{throw Error('Lost context')})
  const renderer=world.renderer,gl=renderer.getContext(),px=new Uint8Array(4)
  const frames=[],captures={}
  let passes=[]
  const render=renderer.render.bind(renderer)
  renderer.render=(...args)=>{
    render(...args)
    const {calls,triangles}=renderer.info.render
    passes.push([calls,triangles])
  }
  for(let tick=0;tick<=(walk?247:394);tick++){
    const cmd=walk?(tick?0:54):tick===0?49:tick===190?50:tick===246?51:0
    core.garden_step(cmd);core.garden_step(0);core.garden_step(0)
    const s=Int32Array.from({length:core.garden_get(208)===1?290:core.garden_get(144)>0?208:144},(_,k)=>core.garden_get(k))
    const age=s[116],phase=s[115]
    if(!walk&&phase===1&&age>4&&age<139)continue
    if(walk&&tick>5&&tick<75)continue
    if(tick%step&&!cmd)continue
    while(!world.available())await new Promise(r=>setTimeout(r,1))
    const t=performance.now()
    passes=[]
    world.render(s,.05,false)
    const submitted=performance.now()-t
    gl.readPixels(8,8,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    const ms=performance.now()-t
    const {shot,open}=world.den.stats()
    const {plate,bakes,pressure}=world.plains.stats()
    const name=walk?(tick<75?'start':open?'farm':'closed'):shot
    frames.push({tick,phase,age,shot:name,open,ms,submitted,pressure,plate,bakes,passes})
    const at=walk?[110,146,170,185,228]:[178,215,240,276,308,324,336,360,392]
    if(at.some(v=>v>=tick&&v<tick+step))captures[tick]=canvas.toDataURL().split(',')[1]
  }
  return {frames,captures}
}`
const mod=await build({stdin:{contents:driver,resolveDir:resolve(dir)},bundle:true,format:'iife',globalName:'probe',write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const errors=[],viewport={width:390,height:844}
const report={viewport,chrome:browser.version(),errors,stats:{},frames:[]}
try{
  for(const walk of [false,true]){
    const page=await browser.newPage({viewport,hasTouch:true,isMobile:true})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,700))})
    await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas><button hidden id=wake></button></body>')
    await page.addScriptTag({content:mod.outputFiles[0].text})
    const {frames,captures}=await page.evaluate(args=>probe.measure(...args),[
      readFileSync('engine/build/garden.wasm').toString('base64'),Number(process.env.STRIDE||2),walk])
    await page.close()
    assert.deepEqual(errors,[])
    for(const [tick,data] of Object.entries(captures))writeFileSync(out+'/'+(walk?'farm':'den')+tick+'.png',Buffer.from(data,'base64'))
    report.frames.push(...frames)
  }
  for(const name of ['porch','latch','reverse','through','farm']){
    const rows=report.frames.filter(x=>x.shot===name)
    assert.ok(rows.length>5,'Insufficient '+name+' samples')
    const q=(value,p=.5)=>+rows.map(value).sort((a,b)=>a-b)[Math.ceil(p*rows.length)-1].toFixed(1)
    const stats={n:rows.length,p50:q(f=>f.ms),p95:q(f=>f.ms,.95),triangles:q(f=>f.passes.reduce((a,b)=>a+b[1],0))}
    report.stats[name]=stats
    console.log(name,stats)
  }
}finally{
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
