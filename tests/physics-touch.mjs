// Real touch delivery through the HUD, renderer, worker and shipping Wasm.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const output='test-results/objects'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844}
const context=await browser.newContext({viewport,isMobile:true,hasTouch:true})
const page=await context.newPage()
const touch=await context.newCDPSession(page)
const dispatch=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
const report={chrome:browser.version(),viewport,frames:[],errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{
  if(m.type()==='error'||/shader error|GL_INVALID|VALIDATE_STATUS false/i.test(m.text()))
    report.errors.push(m.text().slice(0,400))
})
async function state(){
  return page.evaluate(()=>{
    const {s,den,calls,triangles,session}=gardenProbe()
    return {tick:s[0],phase:s[115],age:s[116],scene:s[144],rag:s.slice(145,155),
      hits:[s[183],s[192]],contacts:[s[183]+s[273]+s[275]+s[276],s[192]+s[284]+s[286]+s[287]],action:[s[34],s[50]],objects:den.objects,shot:den.shot,
      calls,triangles,revision:session.revision}
  })
}
async function frame(name){
  const data=await state()
  report.frames.push({name,...data})
  console.log(name,data.tick,data.shot,data.hits,data.rag.slice(0,6))
  return data
}
const photo=name=>page.screenshot({path:output+'/'+name+'.png'})
const waitPhase=n=>page.waitForFunction(n=>gardenProbe().s[115]===n,n)
try{
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  await page.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
  for(const [id,phase] of [['shelter',2],['denAction',4],['denAction',6]]){
    await page.locator('#'+id).tap()
    await waitPhase(phase)
  }
  const start=await frame('resting')
  assert.equal(start.scene,1)
  const {x,y,shown}=start.objects[0]
  assert.ok(shown)
  await dispatch('touchStart',{x,y})
  await dispatch('touchMove',{x:x+45,y:y-63})
  await dispatch('touchCancel')
  await page.waitForFunction(t=>gardenProbe().s[0]>t+1,start.tick)
  const cancelled=await frame('cancel')
  assert.deepEqual(cancelled.rag,start.rag)
  await dispatch('touchStart',{x,y})
  await dispatch('touchMove',{x:x+82,y:y-92})
  await dispatch('touchEnd')
  await page.waitForFunction(()=>gardenProbe().s[146]>206,null,{timeout:2000})
  const launched=await frame('flick')
  assert.ok(launched.rag[3]>0&&launched.rag[5]<0)
  assert.ok(!launched.action.includes(5))
  await photo('flick')
  for(const age of [100,200,320]){
    await page.waitForFunction(age=>gardenProbe().s[116]>=age,age)
    const playing=await frame('play-'+age)
    assert.equal(playing.phase,6)
    await photo('play-'+age)
  }
  // Either resident can pick up or shove instead of batting a ball.
  assert.ok(report.frames.at(-1).contacts.every(n=>n>0))
  assert.ok(report.frames.at(-1).hits.some(n=>n>0))
  assert.deepEqual(report.errors,[])
  console.log('PASS cancelled swipe, directed impulse and autonomous play by both residents')
}catch(e){
  console.error(await state().catch(()=>null))
  await photo('failed').catch(()=>{})
  throw e
}finally{
  writeFileSync(output+'/touch.json',JSON.stringify(report,null,2))
  await browser.close()
}
