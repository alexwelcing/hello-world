// Follow a departure, trade at that exact farm, then recover the visit
// offline. Read-only probes observe the scene, all input uses touch.
import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
const root=process.env.BASE_URL||'http://127.0.0.1:4173'
const dir='test-results/routes'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844},deviceScaleFactor=Number(process.env.SWIPE_SCALE||1)
const context=await browser.newContext({viewport,deviceScaleFactor,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
const page=await context.newPage()
page.setDefaultTimeout(60000)
const report={viewport,deviceScaleFactor,chrome:browser.version(),checks:[],errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,150))})
const read=()=>page.evaluate(()=>gardenProbe().s)
const wait=(f,arg)=>page.waitForFunction(f,arg)
const ready=()=>wait(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
const tap=sel=>page.locator(sel).tap()
async function shot(name){
  const s=await read()
  const row={name,tick:s[0],phase:s[720],county:s[723],farm:s[724],bag:s.slice(70,75),cargo:s.slice(726,728),countyStock:s.slice(817,821),trades:s[733],trips:s[734]}
  console.log(name,s[0],s[720],s[723],row.bag)
  report.checks.push(row)
  await page.screenshot({path:dir+'/'+name+'.png'})
}
async function deal(id){
  await page.locator(id).evaluate(button=>{
    button.addEventListener('pointerdown',()=>{
      window.atContact={intent:Number(button.dataset.intent),before:gardenProbe().s}
    },{once:true,capture:true})
  })
  await tap(id)
  const {intent,before}=await page.evaluate(()=>window.atContact)
  const kind=(intent-130)%4,qty=intent<134?1:-1
  const delta=qty*(before[821+intent-130]&255)
  await wait(n=>gardenProbe().s[74]===n,before[74]-delta)
  const after=await read()
  assert.equal(after[70+kind],before[70+kind]+qty)
  assert.equal(after[817+kind],before[817+kind]-qty)
  assert.equal(after[829],before[829]+delta)
  assert.equal(after[816],before[816])
}
try{
  report.revision=(await (await page.request.get(root+'/release.json')).json()).revision
  await page.goto(root)
  await ready()
  await tap('#switch')
  await wait(()=>window.gardenStreet?.active&&!gardenStreet.moving&&gardenProbe().s[718]===1)
  await tap('#pursue')
  await wait(()=>gardenStreet.following)
  assert.equal(await page.locator('#supply').isVisible(),false)
  await tap('#provision')
  await wait(()=>gardenProbe().s[742]===1)
  await shot('supper')
  await wait(()=>gardenProbe().s[720]===1&&gardenProbe().s[721]>40)
  await shot('gate')
  const first=await read()
  await wait(()=>{const s=gardenProbe().s;return s[720]===1&&s[721]/s[722]>.54})
  await shot('road')
  await wait(()=>gardenProbe().s[720]===2)
  await shot('trade')
  await tap('#meetFarm')
  await wait(n=>gardenProbe().s[816]===n&&gardenProbe().s[136]===4,first[723])
  assert.equal((await read())[137],(first[725]>>>15&32767)-16384)
  assert.equal((await read())[138],(first[725]&32767)-16384)
  await shot('meeting')
  // At seed 42 Orris and Ada both shop in 379. Let both clear before
  // checking the exact one-customer inventory and till deltas below.
  await wait(()=>{
    const s=gardenProbe().s
    return s[743]+s[733]+s[748]>0&&s[765]+s[780]>0
  })
  await deal('#buyHere')
  await deal('#sellHere')
  await shot('exchange')
  const state=await read()
  assert.equal(state[733]+state[748],1)
  await context.setOffline(true)
  await page.reload()
  await ready()
  const restored=await read()
  assert.equal(restored[816],first[723])
  assert.equal(restored[742],1)
  assert.equal(restored[74],state[74])
  assert.ok(restored[721]!==0||restored[720]!==0)
  await tap('#denBack')
  await wait(()=>gardenProbe().s[120]===0)
  await tap('#switch')
  await wait(()=>gardenStreet.active&&!gardenStreet.moving)
  await tap('#pursue')
  await wait(()=>gardenProbe().s[743]===1)
  await shot('home')
  await tap('#pursue')
  await wait(()=>!gardenStreet.following)
  await tap('#goBend')
  await wait(()=>!gardenStreet.active)
  assert.equal(await page.locator('dialog,[role=menu]').count(),0)
  assert.deepEqual(report.errors,[])
  report.pass=true
  console.log('PASS shared meal, native road, exact farm meeting, bid and ask, offline return and deposit')
}finally{
  if(!report.pass){
    console.log(await page.evaluate(()=>document.body.innerText.slice(-460)).catch(()=>null))
    await page.screenshot({path:dir+'/failed.png',timeout:8000}).catch(()=>{})
  }
  writeFileSync(dir+'/result.json',JSON.stringify(report,null,2))
  await browser.close()
}
