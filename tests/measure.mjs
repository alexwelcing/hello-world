// Cold profiles, not cold hardware. Capture the first committed offer after
// one automation tap and the next frame after the local pet response.
import { chromium } from 'playwright-core'
import { cpus } from 'node:os'
import { mkdirSync,writeFileSync,readFileSync,readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
const count=Number(process.env.RUNS||30)
const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const sum=readdirSync('dist').reduce((a,f)=>a+gzipSync(readFileSync('dist/'+f)).length,0)
const data={chrome:browser.version(),host:cpus()[0].model,viewport:'390x844',scale:1,
  traffic:'CDP page target, 10 Mbit/s, 80 ms RTT, loopback, browser process reused, new context per run',
  release:JSON.parse(readFileSync('dist/release.json')).revision,compressedBuildBytes:sum,cold:[],responses:[]}
function quantile(xs,p){return +xs.slice().sort((a,b)=>a-b)[Math.ceil(p*xs.length)-1].toFixed(1)}
try{
  for(let i=0;i<count;i++){
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
    const p=await ctx.newPage()
    const client=await ctx.newCDPSession(p)
    await client.send('Network.enable')
    await client.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:1250000,uploadThroughput:1250000,connectionType:'cellular4g'})
    await p.addInitScript(()=>{
      window.responses=[]
      window.addEventListener('click',e=>{
        const t=e.timeStamp
        if(e.target.closest('#action'))window.offerAt=t
        const button=e.target.closest('.name')
        if(button)requestAnimationFrame(()=>{
          if(button.classList.contains('loved'))responses.push(performance.now()-t)
        })
      },true)
      new MutationObserver(()=>{
        if(document.querySelector('#action')?.dataset.mode==='recall'&&!window.acceptedAt)
          window.acceptedAt=performance.now()
      }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-mode']})
    })
    await p.goto(origin)
    await p.waitForFunction(()=>window.gardenProbe?.().ready)
    const xy=await p.locator('#action').boundingBox()
    await p.touchscreen.tap(xy.x+xy.width/2,xy.y+xy.height/2)
    await p.waitForFunction(()=>window.acceptedAt)
    const sample=await p.evaluate(()=>({ready:gardenProbe().samples.firstReady,dispatch:offerAt,accepted:acceptedAt}))
    data.cold.push(sample)
    console.log('cold',i+1,sample)
    if(i===count-1){
      data.driver=await p.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2')
        const ext=gl.getExtension('WEBGL_debug_renderer_info')
        return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)})
      await p.waitForFunction(()=>gardenProbe().s[14]===1)
      for(let j=0;j<100;j++){
        const name=j%2?'#brin':'#pip'
        const b=await p.locator(name).boundingBox()
        await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
        await p.waitForTimeout(110)
      }
      data.responses=await p.evaluate(()=>responses)
      assert.equal(data.responses.length,100)
      const state=await p.evaluate(()=>gardenProbe())
      const frames=state.samples.frames.slice(5)
      data.render={count:frames.length,p50:quantile(frames,.50),p95:quantile(frames,.95),slowTier:state.low,stalls:state.samples.stalls}
    }
    await ctx.close()
  }
  data.summary={readyP75:quantile(data.cold.map(d=>d.ready),.75),acceptedP75:quantile(data.cold.map(d=>d.accepted),.75),
    commitDelayP95:quantile(data.cold.map(d=>d.accepted-d.dispatch),.95),clickToNextFrameP95:quantile(data.responses,.95)}
  console.log(data.summary,data.render)
}finally{
  mkdirSync('test-results',{recursive:true})
  writeFileSync('test-results/performance.json',JSON.stringify(data,null,2)+'\n')
  await browser.close()
}
