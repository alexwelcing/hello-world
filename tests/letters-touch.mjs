// Touch the real mail, not a debugger action. Reopen offline midway through
// a request, follow its address, give the lot and inspect the branch reply.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const root=process.env.BASE_URL||'http://127.0.0.1:4173'
const dest='test-results/letters'
mkdirSync(dest,{recursive:true})
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',deviceScaleFactor:Number(process.env.SWIPE_SCALE||1)})
const p=await c.newPage(),report={errors:[],checks:[],chrome:b.version()}
p.setDefaultTimeout(48000)
p.on('pageerror',e=>{console.log(e);report.errors.push(e.message)})
const tap=sel=>p.locator(sel).tap()
const at=(key,value)=>p.waitForFunction(([k,v])=>window.gardenProbe?.().s?.[k]===v,[key,value])
async function shot(name){
  const row=await p.evaluate(()=>({width:innerWidth,height:innerHeight,title:document.querySelector('#postTitle').textContent,post:Array.from(gardenProbe().s.slice(960)),bag:gardenProbe().s[70]}))
  await p.screenshot({path:dest+'/'+name+'.png'})
  report.checks.push({name,...row})
  console.log(name,row.title,row.post.slice(0,7))
}
try{
  report.revision=(await (await p.request.get(root+'/release.json')).json()).revision
  await p.goto(root)
  await p.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
  await shot('bend')
  await tap('#postmark');await shot('letter')
  await tap('#postBegin');await at(960,1)
  await shot('start')
  assert.match(await p.locator('#shift').textContent(),/Bowl with a Foot.*0\/4/)
  await tap('#postLocal');await at(960,3)
  await shot('rural')
  await tap('#postLocal');await at(960,1)
  await tap('#stamp0');await at(64,1)
  await tap('[data-do=go25]');await at(963,1)
  await tap('#cross');await at(64,0)
  await tap('#postmark');await shot('two-bowls')
  assert.match(await p.locator('#shift').textContent(),/1\/4Share a fruit/)
  for(const [width,height] of [[320,568],[844,390],[390,844]]){
    await p.setViewportSize({width,height})
    await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
    assert.ok(await p.evaluate(()=>Array.from(document.querySelectorAll('#letter button')).every(el=>{
      const r=el.getBoundingClientRect()
      return r.x>=0&&r.right<=innerWidth&&r.height>=48&&r.width>=48&&r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    })))
    if(width!==390)await shot('width-'+width)
  }
  await c.setOffline(true)
  await p.reload()
  await p.waitForFunction(()=>window.gardenProbe?.().ready)
  await at(963,1)
  await tap('#postmark');await tap('#stamp1');await at(850,501)
  const stock=await p.evaluate(()=>gardenProbe().s[70])
  await tap('#host0');await tap('#hostFruit');await at(963,2);await at(966,2)
  assert.equal(await p.evaluate(()=>gardenProbe().s[70]),stock-1)
  await tap('#postmark');await shot('reply')
  assert.match(await p.locator('#shift').textContent(),/2\/4Weave/)
  assert.match(await p.locator('#reply').textContent(),/quarters/)
  assert.equal(await p.locator('dialog,[role=menu]').count(),0)
  assert.deepEqual(report.errors,[])
  report.pass=true
  console.log('PASS postmark, rural detour, orchard, offline reload, household fork, physical inventory and reply')
}finally{
  if(!report.pass){console.log((await p.locator('body').innerText()).slice(-600));await p.screenshot({path:dest+'/fail.png'}).catch(()=>{})}
  writeFileSync(dest+'/result.json',JSON.stringify(report,null,2))
  await b.close()
}
