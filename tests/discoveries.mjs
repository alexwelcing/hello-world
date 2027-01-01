import {depart,face} from './turn-sign.mjs'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

mkdirSync('test-results/estuary',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const ctx=await browser.newContext({deviceScaleFactor:Number(process.env.SWIPE_SCALE||1),viewport:{width:390,height:844},hasTouch:true,isMobile:true})
const page=await ctx.newPage(),errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,240))}})
const tap=id=>page.locator(id.startsWith('#')?id:'[data-do="'+id+'"]').tap({timeout:7500})
const wait=(fn,arg,timeout=40000)=>page.waitForFunction(fn,arg,{polling:70,timeout})
const shot=name=>page.screenshot({path:'test-results/estuary/'+name+'.png'})
try{
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  await wait(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
  for(let i=0;i<3;i++){
    await depart(page,11+i)
    await wait(i=>gardenProbe().s[64]===i+1,i)
    await page.waitForTimeout(980)
    for(let j=0;j<3;j++){
      await tap('seek')
      await page.waitForTimeout(920)
      if(j===1)await shot('star'+i)
      await page.touchscreen.tap(195,432)
      const mask=2**(3*i+j+1)-1
      await wait(m=>gardenProbe().s[114]===m,mask,3500)
    }
    console.log('PASS three hidden stars, habitat',i+1)
  }
  await depart(page,10)
  await wait(()=>gardenProbe().s[64]===0)
  await ctx.setOffline(true)
  await page.reload()
  await wait(()=>window.gardenProbe?.().ready)
  assert.deepEqual(await page.evaluate(()=>[gardenProbe().s[74],gardenProbe().s[114]]),[13,511])
  for(let i=0;i<3;i++){
    await face(page,'#cross[data-do=go'+(46+i)+']')
    if(!i)await shot('discoveries')
    await tap('go'+(46+i))
    await wait(i=>gardenProbe().s[78]===46+i&&gardenProbe().s[79]>=40,i)
    await shot('ritual'+i)
    await wait(()=>gardenProbe().s[78]===0)
    console.log('PASS ritual',i+1)
  }
  assert.deepEqual(errors,[])
} catch(e) {
  console.error(await page.evaluate(()=>[document.body.innerText,window.gardenProbe?.().s.slice(64,115)]))
  await shot('stars-error')
  throw e
}finally{await browser.close()}
