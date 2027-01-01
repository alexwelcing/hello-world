// Local release, touch input only. Never set a relationship, XP or clock.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const dir='test-results/together'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844},deviceScaleFactor=Number(process.env.SWIPE_SCALE||1)
const context=await browser.newContext({viewport,deviceScaleFactor,isMobile:true,hasTouch:true})
const page=await context.newPage(),report={chrome:browser.version(),viewport,deviceScaleFactor,errors:[],frames:[]}
page.on('pageerror',e=>{report.errors.push(e.message);console.error(e.message)})
page.setDefaultTimeout(60000)
const wait=async fn=>page.waitForFunction(fn,undefined,{polling:75})
const tap=sel=>page.locator(sel).tap()
const ready=()=>wait(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
const read=()=>page.evaluate(()=>gardenProbe().s)
const touch=await context.newCDPSession(page)
async function invite(i,dx=0,dy=0){
  await wait(()=>[0,1,6].includes(gardenProbe().s[450])&&!gardenProbe().s[458])
  const {x,y,toward}=await page.evaluate(i=>{
    const {pip,brin}=gardenProbe().points
    const {x,y}=i?brin:pip
    return {x,y,toward:(i?pip.x>brin.x:brin.x>pip.x)?1:-1}
  },i)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  if(dx||dy)await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*toward,y:y+dy}]})
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
}
async function shot(name){
  const {s,session,calls,triangles}=await page.evaluate(()=>gardenProbe())
  report.frames.push({name,tick:s[0],phase:s[450],bid:s[453],result:s[455],revision:session.revision,
    memories:s[473],pip:s.slice(469,488),brin:s.slice(533,552),calls,triangles})
  console.log(name,s[0],s[450],s[453],s[473])
  await page.screenshot({path:dir+'/'+name+'.png'})
}
async function fit(width,height){
  await page.setViewportSize({width,height})
  const hits=await page.evaluate(()=>[...document.querySelectorAll('#part,#kinWatch')].map(b=>{
    const r=b.getBoundingClientRect()
    return [r.left,r.top,r.right,r.bottom,r.width,r.height,b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))]
  }))
  assert.equal(hits.length,2)
  for(const [x,y,r,b,w,h,top] of hits)assert(x>=0&&y>=0&&r<=width&&b<=height&&w>=48&&h>=48&&top,JSON.stringify({width,height,x,y,r,b,w,h,top}))
}
try{
  report.revision=(await (await page.request.get(origin+'/release.json')).json()).revision
  await page.goto(origin)
  await ready()
  await shot('bend')
  await tap('#together')
  await wait(()=>gardenProbe().s[449]===1)
  await wait(()=>gardenProbe().s[450]===0)
  await shot('gestures')
  await invite(0)
  await wait(()=>gardenProbe().s[450]===4&&gardenProbe().s[451]>7)
  await shot('share')
  await wait(()=>gardenProbe().s[473]===1)
  const first=await read()
  assert.equal(first[70],4)
  assert.equal(first[475],1)
  assert.equal(first[545],1)
  assert.notEqual(first[491],first[555])
  await invite(1,60)
  await wait(()=>gardenProbe().s[450]===4&&gardenProbe().s[451]>8)
  await shot('chase')
  await wait(()=>gardenProbe().s[473]===2)
  await invite(0,0,-60)
  await wait(()=>gardenProbe().s[450]===4&&gardenProbe().s[451]>9)
  await shot('teach')
  await wait(()=>gardenProbe().s[473]===3)
  assert.equal((await read())[90],1)
  await wait(()=>gardenProbe().s[450]===0)
  await tap('[data-lead="1"]')
  assert.match(await page.locator('#kinCaption').innerText(),/Visit .*bound/)
  await tap('[data-lead="1"]')
  assert.match(await page.locator('#kinCaption').innerText(),/chase/)
  await shot('memory')
  assert.equal(await page.locator('dialog[open]').count(),0)
  await invite(1,0,60)
  await wait(()=>gardenProbe().s[450]===4&&gardenProbe().s[451]>12)
  await shot('rest')
  await wait(()=>gardenProbe().s[473]===4)
  assert.ok((await read())[459]&64)
  await invite(0,55,-55)
  await wait(()=>gardenProbe().s[450]===4&&gardenProbe().s[451]>9)
  await shot('tandem')
  await wait(()=>gardenProbe().s[479]>=1)
  await context.setOffline(true)
  await page.reload()
  await ready()
  await wait(()=>gardenProbe().s[449]===1)
  const resumed=await read()
  assert.ok(resumed[479]>=1)
  assert.equal(resumed[543],resumed[479])
  await fit(320,568)
  await shot('short')
  await fit(568,320)
  await shot('compact')
  await fit(844,390)
  await shot('landscape')
  await fit(390,844)
  await tap('#kinWatch')
  await page.waitForFunction(n=>gardenProbe().s[473]>n,resumed[473])
  await tap('#kinShow')
  await shot('autonomy')
  await tap('#part')
  await wait(()=>gardenProbe().s[449]===0)
  assert.ok((await read())[473]>=6)
  assert.equal(await page.locator('dialog[open]').count(),0)
  assert.deepEqual(report.errors,[])
  report.pass=true
  console.log('PASS two-way growth, tandem skill, offline recovery, autonomous play and four touch sizes')
}catch(e){
  await shot('failure')
  throw e
}finally{
  writeFileSync(dir+'/result.json',JSON.stringify(report,null,2))
  await browser.close()
}
