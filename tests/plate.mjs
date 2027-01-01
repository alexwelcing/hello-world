// End-to-end motion regression: run two already-built releases in fresh
// contexts on the same Chromium. Usage: node tests/plate.mjs OLD_DIR [dist]
import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {extname,join} from 'node:path'
import assert from 'node:assert/strict'
const dirs=process.argv.slice(2)
assert.ok(dirs.length,'Supply a previous build directory, then the candidate (defaults to dist)')
const out='test-results/plate'
mkdirSync(out,{recursive:true})
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.wasm':'application/wasm',
  '.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'}
function serve(path){
  const files=new Map(readdirSync(path).filter(n=>types[extname(n)]).map(n=>['/'+n,readFileSync(join(path,n))]))
  const server=createServer((req,res)=>{
    const uri=req.url==='/'?'/index.html':req.url.split('?')[0]
    if(!files.has(uri)){res.writeHead(404);res.end();return}
    res.writeHead(200,{'Content-Type':types[extname(uri)]});res.end(files.get(uri))
  })
  return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server)))
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844},screencast=!!process.env.PLATE_CAST
const report={chrome:browser.version(),viewport,screencast,
  caveat:'Headless Chromium with software WebGL, loopback and touch emulation. Submitted frame intervals include adaptive pacing, host load and a canvas sample per shot. These are not device FPS.'}
async function run(dir,label){
  const server=await serve(dir)
  const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:true})
  try{
    const page=await ctx.newPage(),errors=[]
    page.setDefaultTimeout(20000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error'||/shader error|GL_INVALID|VALIDATE_STATUS false/i.test(m.text()))errors.push(m.text().slice(0,600))})
    await page.goto('http://127.0.0.1:'+server.address().port)
    await page.waitForFunction(()=>window.gardenProbe?.().ready).catch(e=>{assert.deepEqual(errors,[]);throw e})
    if(screencast){
      const cdp=await ctx.newCDPSession(page)
      cdp.on('Page.screencastFrame',({sessionId})=>cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{}))
      await cdp.send('Page.startScreencast',{format:'jpeg',quality:75})
    }
    await page.evaluate(()=>{
      const shots={},frames={}
      window.observation={frames,shots}
      const canvas=document.querySelector('#garden')
      const targets={porch:151,latch:26,reverse:22,through:84,sill:0,hearth:7}
      let index=-1,last=''
      function tick(){
        const {samples,den,plains,s}=gardenProbe()
        if(den&&index!==samples.frames.length){
          const name=den.shot
          const key=name==='sill'&&den.open===1?'open':name
          // The first interval after a cut belongs to the previous shot.
          if(last===key)(frames[key]??=[]).push(samples.frames.at(-1))
          last=key
          index=samples.frames.length
          if(!shots[key]&&s[116]>=targets[name]){
            const copy=document.createElement('canvas')
            copy.width=canvas.width;copy.height=canvas.height
            const c=copy.getContext('2d')
            c.drawImage(canvas,0,0)
            const png=copy.toDataURL()
            copy.width=26;copy.height=52
            c.drawImage(canvas,0,0,copy.width,copy.height)
            const sample=Array.from(c.getImageData(0,0,copy.width,copy.height).data).filter((_,i)=>i%4!==3)
            shots[key]={png,sample,age:s[116],open:den.open,plate:plains.plate,bakes:plains.bakes,pressure:plains.pressure,culled:plains.culled}
          }
        }
        if(!window.done)requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    const tap=id=>page.locator('#'+id).tap()
    const wait=phase=>page.waitForFunction(n=>gardenProbe().s[115]===n,phase)
    await tap('shelter')
    for(const phase of [2,4]){
      await wait(phase)
      await page.waitForTimeout(650)
      await tap('denAction')
    }
    await wait(6)
    await page.waitForTimeout(1450)
    const observation=await page.evaluate(()=>{window.done=true;return window.observation})
    const stats={}
    for(const [name,ms] of Object.entries(observation.frames)){
      if(!ms.length)continue
      const sorted=ms.slice().sort((a,b)=>a-b)
      stats[name]={n:ms.length,median:sorted[Math.ceil(.5*ms.length)-1],p95:sorted[Math.ceil(.95*ms.length)-1],ms}
    }
    for(const [name,shot] of Object.entries(observation.shots)){
      writeFileSync(join(out,label+'-'+name+'.png'),Buffer.from(shot.png.split(',')[1],'base64'))
      delete shot.png
      assert.ok(Math.max(...shot.sample)-Math.min(...shot.sample)>60,'Blank '+name)
    }
    for(const name of ['porch','sill','latch','open','reverse','through','hearth'])assert.ok(stats[name]?.n&&observation.shots[name],name+' not sampled')
    assert.deepEqual(errors,[])
    console.log(label,Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,[v.n,+v.median.toFixed(1),+v.p95.toFixed(1)]])))
    return {revision:JSON.parse(readFileSync(join(dir,'release.json'))).revision,stats,shots:observation.shots}
  }finally{
    await ctx.close()
    server.close()
  }
}
try{
  if(process.env.PLATE_ONLY!=='after')report.before=await run(dirs[0],'before')
  if(process.env.PLATE_ONLY!=='before')report.after=await run(dirs[1]||'dist','after')
  if(report.before&&report.after){
    // Compare the same native shot on a coarse colour grid. The phone
    // can skip ticks, and the storm and actors are independently animated.
    // A small shutter-time offset needs more tolerance on moving shots.
    const {before,after}=report
    const delta=report.comparison={}
    const travel=['latch','reverse','through']
    for(const [name,{age,sample}] of Object.entries(before.shots)){
      const candidate=after.shots[name]
      const drift=Math.abs(age-candidate.age)
      const error=sample.reduce((n,v,i)=>n+Math.abs(v-candidate.sample[i]),0)/sample.length
      const ratio=after.stats[name].median/before.stats[name].median
      delta[name]={tickOffset:drift,meanAbsoluteRgbError:+error.toFixed(2),medianRatio:+ratio.toFixed(3)}
      const moving=name==='porch'||travel.includes(name)
      assert.ok(error<(moving?29+Math.min(drift,6)*5:21),name+' changed appearance, inspect '+out)
    }
    const time=pass=>travel.reduce((n,name)=>n+pass.stats[name].median,0)
    const ratio=report.crossingRatio=+(time(after)/time(before)).toFixed(3)
    console.log(delta,'Crossing median sum ratio',ratio)
    assert.ok(ratio<=1.20,'Crossing regressed, rerun without competing GPU or CPU work')
  }
}finally{
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
