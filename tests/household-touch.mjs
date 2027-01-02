// A complete visit through the real signpost and touch surface. Probes
// read state only. No scripted actor positioning or inventory edits.
import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
import {road} from './turn-sign.mjs'
const dir='test-results/households'
mkdirSync(dir,{recursive:true})
const root=process.env.BASE_URL||'http://127.0.0.1:4173'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844},deviceScaleFactor=Number(process.env.SWIPE_SCALE||1)
const context=await browser.newContext({viewport,deviceScaleFactor,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
const p=await context.newPage(),report={viewport,deviceScaleFactor,chrome:browser.version(),errors:[],checks:[]}
p.setDefaultTimeout(50000)
p.on('pageerror',e=>{report.errors.push(e.message);console.log(e.stack?.slice(0,400))})
p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,130))})
const tap=id=>p.locator('#'+id).tap()
const wait=(f,arg)=>p.waitForFunction(f,arg)
const read=()=>p.evaluate(()=>gardenProbe().s)
const active=()=>wait(()=>window.gardenProbe?.().session.offline&&gardenProbe().s[848]===1)
async function shot(name){
  const {s,den,calls,triangles}=await p.evaluate(()=>gardenProbe())
  const row={name,tick:s[0],address:s[849],visits:s[851],focus:den.hostFocus,hosts:[s.slice(864,896),s.slice(896,928)],pantry:s.slice(852,857),bag:s.slice(70,75),calls,triangles}
  report.checks.push(row);console.log(name,row.tick,row.visits,row.focus,row.pantry,row.bag)
  await p.screenshot({path:dir+'/'+name+'.png'})
}
async function touchHost(i){
  const selector='#host'+i
  await p.locator(selector).waitFor({state:'visible'})
  await p.locator(selector).tap()
  await wait(n=>gardenProbe().den.hostFocus===n,i)
}
async function offer(id,i){
  const k=864+32*i
  await wait(j=>!gardenProbe().s[j+30],k)
  // A resident can work, eat or offer a gift during the animation
  // before Playwright actually presses. Compare the offer at contact.
  await p.locator('#'+id).evaluate(button=>button.addEventListener('pointerdown',()=>{
    window.atContact=gardenProbe().s
  },{once:true,capture:true}))
  await tap(id)
  const s=await p.evaluate(()=>window.atContact)
  await wait(([j,n])=>gardenProbe().s[j]>n,[k+17+(id==='hostWave'?1:0),s[k+17+(id==='hostWave'?1:0)]])
  return s
}
async function fit(width,height){
  await p.setViewportSize({width,height})
  await wait(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  const faults=await p.evaluate(()=>{
    const buttons=Array.from(document.querySelectorAll('#farmFamily button')).filter(el=>el.getClientRects().length)
    return buttons.filter(el=>{
      const r=el.getBoundingClientRect()
      return r.width<48||r.height<48||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||
        !el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    }).map(el=>el.id)
  })
  assert.deepEqual(faults,[])
}
try{
  report.revision=(await (await p.request.get(root+'/release.json')).json()).revision
  await p.goto(root)
  await wait(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
  await road(p)
  await p.locator('#countyNo').fill('379')
  await p.locator('#farmNo').fill('3965')
  await p.locator('#countyWalk:enabled').waitFor()
  await tap('countyWalk')
  await active()
  await shot('arrival')
  const first=await read()
  assert.notEqual(first[864],first[896])
  assert.equal(first[850],379)
  await touchHost(0)
  const gift=await offer('hostFruit',0)
  const given=await read()
  assert.equal(given[70],gift[70]-1)
  assert.ok(given[881]>=6)
  await shot('gift')
  await fit(320,568)
  await shot('compact')
  await fit(568,320)
  await shot('landscape')
  await fit(390,844)
  const purchase=await offer('hostBuy',0)
  const bought=await read()
  assert.equal(bought[74],purchase[74]-(purchase[889]&255))
  assert.equal(bought[70+first[865]],purchase[70+first[865]]+1)
  await shot('barter')
  await tap('hostEye')
  await p.locator('#wake').waitFor({state:'visible'})
  await shot('watch')
  await tap('wake')
  await tap('hostLeave')
  await touchHost(1)
  await tap('hostGuest')
  await offer('hostWave',1)
  await shot('hello')
  const prior=await read()
  assert.ok(prior[914]>0)
  await context.setOffline(true)
  await p.reload()
  await active()
  const restored=await read()
  assert.equal(restored[864],first[864])
  assert.equal(restored[851],1)
  assert.equal(restored[74],prior[74])
  assert.ok(restored[881]>=given[881])
  await tap('denBack')
  await wait(()=>gardenProbe().s[120]===0&&gardenProbe().s[118])
  await road(p)
  await tap('retracing')
  await p.locator('#countyWalk:enabled').waitFor()
  await tap('countyWalk')
  await active()
  const again=await read()
  assert.equal(again[849],first[849])
  assert.equal(again[851],2)
  assert.equal(again[896],first[896])
  assert.ok(again[881]>=given[881]&&again[914]>0)
  await touchHost(0)
  await shot('return')
  assert.equal(await p.locator('dialog,[role=menu]').count(),0)
  assert.deepEqual(report.errors,[])
  report.pass=true
  console.log('PASS named workers, fruit, household sale, Brin greeting, 3 viewports, quiet lens, offline reload and reunion')
}finally{
  if(!report.pass){
    console.log(await p.evaluate(()=>document.body.innerText.slice(-420)).catch(()=>null))
    await p.screenshot({path:dir+'/failed.png',timeout:8000}).catch(()=>{})
  }
  writeFileSync(dir+'/result.json',JSON.stringify(report,null,2))
  await browser.close()
}
