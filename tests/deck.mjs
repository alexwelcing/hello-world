// Actual mobile gestures, including stepping outdoors from a saved den.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const output='test-results/deck'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844}
const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:true})
const page=await ctx.newPage()
const report={viewport,chrome:browser.version(),frames:[],errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,400))})
async function capture(name){
  const data=await page.evaluate(()=>{
    const {s,den,calls,triangles}=gardenProbe()
    return {tick:s[0],shot:den.shot,cast:den.cast,open:den.open,calls,triangles,
      bodies:s.slice(208),objects:den.objects,actions:[s[270],s[281]]}
  })
  console.log(name,data.tick,data.shot,data.actions,data.cast.map(p=>p.map(x=>x.toFixed(2))))
  report.frames.push({name,...data})
  await page.screenshot({path:output+'/'+name+'.png'})
  return data
}
const tap=id=>page.locator('#'+id).tap()
try{
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  await page.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
  report.revision=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()).then(r=>r.revision))
  for(const [id,phase] of [['shelter',2],['denAction',4],['denAction',6]]){
    await tap(id)
    await page.waitForFunction(t=>gardenProbe().s[115]===t,phase)
  }
  const initial=await capture('den')
  assert.equal(initial.bodies.length,128)
  await tap('playDeck')
  await page.waitForFunction(()=>gardenProbe().s[209]===1&&gardenProbe().s[210]>=32)
  await capture('sill')
  await page.waitForFunction(()=>Math.min(gardenProbe().s[175],gardenProbe().s[184])< -1850)
  await capture('porch')
  await page.waitForFunction(()=>gardenProbe().den.shot==='deck')
  await capture('deck')
  await page.waitForFunction(()=>gardenProbe().s[276]+gardenProbe().s[287]>0,null,{timeout:45000})
  const jumped=await capture('leap')
  assert.ok(jumped.bodies[68]+jumped.bodies[79]>0)
  await ctx.setOffline(true)
  assert.ok((await page.reload()).fromServiceWorker())
  await page.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().den.shot==='deck')
  const restored=await capture('restored')
  assert.equal(restored.bodies[1],1)
  assert.ok(restored.bodies[68]+restored.bodies[79]>=jumped.bodies[68]+jumped.bodies[79])
  await tap('playDeck')
  await page.waitForFunction(()=>{
    const {s}=gardenProbe()
    return s[209]===0&&s[175]>-4240&&s[184]>-4240&&s[176]<-210&&s[185]<-210
  })
  await capture('back')
  assert.deepEqual(report.errors,[])
  console.log('PASS touch, outdoor deck, elevated takeoff, offline recovery and return')
}catch(e){
  report.failure=e.message
  await capture('failure').catch(()=>{})
  throw e
}finally{
  writeFileSync(output+'/report.json',JSON.stringify(report,null,2))
  await browser.close()
}
