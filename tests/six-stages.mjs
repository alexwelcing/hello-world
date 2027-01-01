import {depart,face} from './turn-sign.mjs'
// Optional long mobile smoke test. Run npm run build and npm start first,
// then node tests/six-stages.mjs. Only touchscreen actions change the garden.
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const output='test-results/estuary/'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']})
const context=await browser.newContext({deviceScaleFactor:Number(process.env.SWIPE_SCALE||1),viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const page=await context.newPage(),errors=[]
const started=Date.now()
const log=(...args)=>console.log(Math.round((Date.now()-started)/1000)+'s',...args)
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
const wait=(fn,arg,timeout=20000)=>page.waitForFunction(fn,arg,{timeout,polling:100})
const state=()=>page.evaluate(()=>gardenProbe().s)
const tap=id=>page.locator(id.startsWith('#')?id:'[data-do="'+id+'"]').tap({timeout:10000})
const ready=()=>wait(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
const shot=name=>page.screenshot({path:output+name+'.png'})

async function train(mode,field,times){
  await depart(page,10+mode)
  await wait(m=>gardenProbe().s[64]===m,mode)
  if(mode===3){
    await tap('lead')
    await wait(()=>gardenProbe().s[69]===1)
  }
  for(let i=1;i<=times;i++){
    await tap('go'+(24+mode))
    await wait(([field,i])=>gardenProbe().s[field]===i,[field,i])
  }
  log(mode===2?'Pip gathered light':'Brin wove shelters',times,'projects, team strength',(await state())[106])
}

async function catchSupplies(tier){
  // Re-arm after each eddy. A delayed touch can miss one, so use the same
  // later opportunities a player would have, up to the basket's capacity.
  for(let i=0;i<9;i++){
    const s=await state()
    if(s[110]===3)break
    const at=60+45*i
    if(s[66]>=at)continue
    const lane=(2*i+tier+Math.floor(i/3))%3
    await tap('go'+(31+lane))
    await wait(t=>gardenProbe().s[66]>=t,at)
  }
  assert.equal((await state())[110],3,'Three supplies should fit')
}

async function stage(mode,tier){
  const basket=mode===4
  if(!tier)await depart(page,basket?14:17)
  else await page.locator('#commands .primary').tap()
  await wait(([mode,tier])=>{
    const {s}=gardenProbe()
    return s[64]===mode&&s[65]===tier&&!s[68]
  },[mode,tier])
  if(basket)await catchSupplies(tier)
  else{
    await tap('go34')
    await wait(()=>gardenProbe().s[101]===1)
  }
  await wait(()=>gardenProbe().s[68]>0,null,60000)
  const s=await state()
  const title=await page.locator('h1').innerText()
  assert.equal(s[68],1,title+' failed at gate '+s[105])
  assert.equal(s[71+mode],(1<<(tier+1))-1,title+' medal')
  if(!basket)assert.equal(s[99],7,title+' gates')
  await page.locator('#commands .rule').filter({hasText:'Stage complete'}).waitFor()
  log('PASS',title,basket?s[110]+' supplies':'3 gates',s[74]+' shells')
}

try{
  await page.goto(origin)
  await ready()
  assert.deepEqual((await state()).slice(75,77),[0,0])
  // Nine five-second projects provide 18 points. Three runs and two
  // crossings add seven more, and an early call brings the pair to 31.
  await train(2,80,5)
  await train(3,89,4)
  assert.equal((await state())[106],18)
  for(const mode of [4,5]){
    for(let tier=0;tier<3;tier++)await stage(mode,tier)
    if(mode===4)assert.match(await page.innerText('#race'),/3\/6/)
  }
  await shot('six-stages-win')
  const won=await state()
  assert.deepEqual(won.slice(75,77),[7,7])
  assert.deepEqual(won.slice(102,105),[3,3,1])
  await tap('go10')
  await wait(()=>gardenProbe().s[64]===0)
  await context.setOffline(true)
  const response=await page.reload()
  assert.ok(response.fromServiceWorker())
  await ready()
  const restored=await state()
  await page.waitForTimeout(850)
  await shot('six-stages-koi')
  assert.equal(restored[64],0)
  assert.deepEqual(restored.slice(74,77),won.slice(74,77))
  assert.deepEqual(restored.slice(102,105),won.slice(102,105))
  await face(page,'#cross[data-do=go19]')
  assert.ok(await page.locator('#cross svg').isVisible())
  await shot('six-stages-offline')
  assert.deepEqual(errors,[])
  log('PASS offline sign reaches final course, shells, seed bed and crossing records intact')
}catch(error){
  console.error(errors,await page.evaluate(()=>({text:document.body.innerText.slice(-480),state:window.gardenProbe?.().s.slice(64,115)})))
  await shot('six-stages-error')
  throw error
}finally{
  await browser.close()
}
