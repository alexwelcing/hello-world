// Send real touch events to the first team-authored fork. Its stable
// ID and changed pose must survive an offline restart in the yard.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const output='test-results/field-touch'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844}
// Preserve the CSS hit area while allowing a lighter SwiftShader draw.
const deviceScaleFactor=process.env.SWIPE_SCALE==='0.5' ? 0.5 : 1
const ctx=await browser.newContext({viewport,deviceScaleFactor,hasTouch:true,isMobile:true})
const page=await ctx.newPage()
const report={viewport,deviceScaleFactor,chrome:browser.version(),frames:[],errors:[]}
const touch=await ctx.newCDPSession(page)
const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints})
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,300))})
const origin=1380655494
async function state(name){
  // Start observing before input. A cold browser may acknowledge the
  // touch only after the camera has followed the resident beyond the tool.
  // Read the projection and pose together on the same rendered frame.
  const ref=await page.waitForFunction(({name,origin})=>{
    const {s,den,calls,triangles,session}=gardenProbe()
    const pick=den?.objects?.[8]
    if(s[208]!==2||!pick||pick.id!==origin)return
    if(name==='fresh'&&(s[135]<6||!pick.shown))return
    if(name==='air'&&!(s[259]>75&&(s[324]||s[325])))return
    const {x,y,id,shown}=pick
    if(name==='fresh')window.pressTool(x,y)
    return {age:s[135],site:s[120],id:s[335],mask:s[326],pose:s.slice(257,266),
      rotation:s.slice(320,326),hit:{x,y,id,shown},calls,triangles,revision:session.revision}
  },{name,origin},{timeout:name==='air'?5000:30000})
  const sample=await ref.jsonValue()
  await ref.dispose()
  assert.equal(sample.id,origin)
  assert.equal(sample.site,1)
  report.frames.push({name,...sample})
  return sample
}
try{
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  await page.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
  report.revision=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()).then(r=>r.revision))
  // Send a real contact as soon as its projection is known. Waiting for a
  // round trip after reading the coordinates can leave the camera far ahead.
  let started
  await page.exposeFunction('pressTool',(x,y)=>{
    started=send('touchStart',{x,y})
  })
  const [before]=await Promise.all([state('fresh'),page.locator('#farmWalk').tap()])
  assert.deepEqual(before.pose.slice(0,4),[3,-1600,0,6000])
  const {x,y}=before.hit
  assert.ok(started)
  await started
  await send('touchMove',{x:x+72,y:y-113})
  const [air]=await Promise.all([state('air'),send('touchEnd')])
  assert.ok(air.revision>before.revision)
  await page.screenshot({path:output+'/flick.png'})
  await ctx.setOffline(true)
  assert.ok((await page.reload()).fromServiceWorker())
  await page.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().den.objects?.[8]?.id)
  const back=await state('returned')
  assert.notDeepEqual(back.pose,before.pose)
  assert.ok(back.revision>=air.revision)
  assert.deepEqual(report.errors,[])
  console.log('PASS real touch, airborne team object, same ID after offline restore')
}finally{
  writeFileSync(output+'/report.json',JSON.stringify(report,null,2))
  await browser.close()
}
