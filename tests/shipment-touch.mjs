// Phone-width tests use the same service worker and IndexedDB as a player.
// Leave the tab after delivery, restore offline and follow the farm mark.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const out=process.env.SHIPMENT_SHOTS
if(out)mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']})
const errors=[]
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1})
const open=async()=>{
  const p=await context.newPage()
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(90000)
  return p
}
let page=await open()
const wait=(i,value)=>page.waitForFunction(([i,v])=>window.gardenProbe?.()?.ready&&gardenProbe().s[i]===v,[i,value])
const tap=id=>page.locator('#'+id).tap()
const state=()=>page.evaluate(()=>Array.from(gardenProbe().s))
const capture=async file=>{
  const s=await state()
  console.log(file,s[0],s.slice(1348,1362).join('/'),s.slice(1370,1382).join('/'))
  if(out)await page.screenshot({path:out+'/'+file+'.png'})
}
try{
  await page.goto(origin+'/shipment.html?shipment=seen')
  await page.waitForURL('**/?shipment=seen')
  await wait(978,1)
  await tap('yardIron');await wait(983,0)
  await tap('yardLoad');await wait(986,1)
  await tap('yardSouth');await wait(989,5)
  await wait(1349,1);await capture('brace')
  await wait(986,3);await wait(978,4)
  await page.waitForFunction(()=>gardenProbe().session.offline)
  const first=await state()
  assert.ok(first[1353]&&first[1359]&&first[1366]&&first[1376])
  assert.equal(first[1371],2)
  await capture('delivered')
  await context.setOffline(true)
  await page.close()
  page=await open()
  await page.goto(origin+'/shipment.html?shipment=seen')
  await page.waitForURL('**/?shipment=seen')
  await wait(978,4)
  const label=page.locator('#previousFarm')
  assert.equal(await label.innerText(),'To farm')
  for(const width of [320,390]){
    await page.setViewportSize({width,height:844})
    const box=await label.boundingBox()
    assert.ok(box.width>=48&&box.height>=48&&box.x>=0&&box.x+box.width<=width,'farm sign reachable at '+width)
  }
  const second=await state()
  assert.equal(first[1348],second[1348])
  await tap('previousFarm');await wait(848,1)
  assert.equal(await page.locator('#walkCaption').innerText(),'Sybil stored the fruit')
  await capture('homecoming')
  await wait(1354,1)
  const later=await state()
  assert.equal(later[1349],2)
  assert.equal(later[1352],2)
  assert.notEqual(later[1351],first[1351])
  assert.equal(later[1361],first[1348])
  assert.ok(later[1378])
  assert.equal(later[1370],first[1370])
  assert.equal(await page.locator('#walkCaption').innerText(),'Brin returns Pip’s favor')
  await capture('return')
  await page.reload();await wait(1354,1)
  assert.equal((await state())[1348],later[1348])
  await context.setOffline(false)
  for(const [name,arm] of [['unseen',1],['forget',2]]){
    await page.goto(origin+'/?shipment='+name)
    await wait(1360,arm);await wait(978,1)
    assert.equal((await state())[1348],0)
  }
  await page.goto(origin+'/')
  await page.waitForFunction(()=>window.gardenProbe?.()?.ready)
  assert.ok(!(await state())[978])
  assert.deepEqual(errors,[])
  console.log('PASS two visits, offline cold return, in-world direction, different load, actor reversal and isolated control saves')
}catch(e){
  if(out)await page.screenshot({path:out+'/error.png'})
  console.log('Last frame',await page.evaluate(()=>document.body.innerText.slice(0,290)),errors)
  throw e
}finally{await browser.close()}
