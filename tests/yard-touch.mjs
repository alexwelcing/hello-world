// Actual FTLC worker, IndexedDB and rendered controls, no replacement clock.
import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdirSync} from 'node:fs'
const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const out=process.env.YARD_SHOTS
if(out)mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>{console.log('page error',e.message);errors.push(e.message)})
  page.on('console',e=>{if(e.type()==='error')console.log('error',e.text().slice(0,190))})
  const wait=async (field,wanted)=>page.waitForFunction(([k,v])=>window.gardenProbe?.()?.ready&&window.gardenProbe().s[k]===v,[field,wanted],{timeout:45000})
  const show=async label=>{
    const {s,calls,triangles}=await page.evaluate(()=>window.gardenProbe())
    console.log(label,s.slice(978,993).join(' '),'draws',calls,'triangles',triangles)
    if(out)await page.screenshot({path:out+'/'+label+'.png'})
  }
  try{
    await page.goto(origin+'/explore.html?yard=1')
    await page.waitForURL('**/?yard=1')
    await wait(978,1)
    await show('road')
    await page.locator('#yardIron').tap()
    await wait(983,0)
    await show('iron')
    await page.waitForFunction(()=>window.gardenProbe().session.offline)
    await page.context().setOffline(true)
    await page.reload()
    await wait(978,2)
    await wait(983,0)
    assert.equal(await page.evaluate(()=>window.gardenProbe().s[984]),0)
    await page.locator('#yardLoad').tap()
    await wait(986,1)
    await show('carrying')
    await page.locator('#yardSouth').tap()
    await wait(989,5)
    await show('detour')
    await wait(986,3)
    await wait(978,4)
    await show('delivered')
    await page.goto(origin+'/?yard=practice')
    await wait(978,1)
    await page.locator('#yardFruit').tap()
    await wait(990,4)
    await page.locator('#yardLoad').tap()
    await page.waitForFunction(()=>window.gardenProbe().s[984]>0)
    await show('alarm')
    await page.goto(origin+'/')
    await page.waitForFunction(()=>window.gardenProbe?.()?.ready)
    assert.ok(!await page.evaluate(()=>window.gardenProbe().s[978]))
    assert.deepEqual(errors,[])
    console.log('PASS yard touch, quiet lift, offline return, delivery, lure, alarm and isolated home')
  }catch(e){
    console.log('error state',page.url(),await page.evaluate(()=>[document.body.innerText.slice(0,320),window.gardenProbe?.()?.s?.slice(978,1000)]))
    if(out)await page.screenshot({path:out+'/error.png'})
    throw e
  }
}finally{await browser.close()}
