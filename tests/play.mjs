import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync} from 'node:fs'
const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
mkdirSync('test-results',{recursive:true})
const profile=mkdtempSync('test-results/probe-')
function launch(offline=false) {
  return chromium.launchPersistentContext(profile,{
    executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader'],
    viewport:{width:390,height:844},deviceScaleFactor:Number(process.env.SWIPE_SCALE||1),hasTouch:true,isMobile:true,offline
  })
}
let context=await launch()
const failures=[]
const results={chrome:context.browser().version(),profile:'headless Chromium, SwiftShader, CSS viewport emulation, local loopback',checks:[],perf:[]}
mkdirSync('test-results',{recursive:true})
function ok(value,what){
  assert.ok(value,what);results.checks.push(what);console.log('PASS',what)
}
const probe=page=>page.evaluate(()=>gardenProbe())
const wait=async(p,f)=>{
  try{return await p.waitForFunction(f,null,{timeout:60000,polling:'raf'})}
  catch(e){
    console.error('Unexpected garden state',await p.evaluate(()=>({state:window.gardenProbe?.().s.slice(0,64),
      hidden:document.hidden,display:document.body.innerText.slice(-350)})),failures)
    throw e
  }
}
const screenshot=(p,key)=>p.screenshot({path:'test-results/'+key+'.png',timeout:24000})
async function open(ctx){
  // Chrome may recreate multiple tabs after Page.crash. This scenario
  // measures one offline return. tests/worker.mjs exercises concurrent saves.
  const page=await ctx.newPage()
  await Promise.all(ctx.pages().filter(tab=>tab!==page).map(tab=>tab.close()))
  page.on('pageerror',e=>failures.push(e.message))
  page.on('console',e=>{if(e.type()==='error')failures.push(e.text().slice(0,260))})
  await page.goto(origin)
  await wait(page,()=>window.gardenProbe?.().ready)
  return page
}
async function checkSize(page){
  const sizes=await page.evaluate(()=>Array.from(document.querySelectorAll('#hud button'),e=>{
    const r=e.getBoundingClientRect()
    return [e.id,r.width,r.height,r.x,r.y,r.right,r.bottom]
  }).filter(([,width,height])=>width||height))
  const {width,height}=page.viewportSize()
  const ids=sizes.map(a=>a[0])
  ok(['action','pause','visit','quiet','pip','brin'].every(k=>ids.includes(k)) &&
    sizes.every(([,w,h,x,y,r,b])=>w>=48&&h>=48&&x>=0&&y>=0&&r<=width&&b<=height),
    'WEB-06 '+width+'×'+height+' controls visible and at least 48 × 48')
}
function percent(x,p){return x.slice().sort((a,b)=>a-b)[Math.ceil(p*x.length)-1]}
async function perf(page,event){
  const {samples,triangles,calls,low}=await probe(page)
  const ms=samples.frames.slice(3)
  results.perf.push({event,...page.viewportSize(),readyMs:samples.firstReady,webgpu:samples.webgpu,
    frameSample:ms.length,frameP50:percent(ms,.50),frameP95:percent(ms,.95),stalls:samples.stalls,triangles,calls,low})
}
async function clickMode(page,m){
  await page.locator('#action[data-mode="'+m+'"]').tap({timeout:24000})
}
async function offerAfterOverlap(page){
  // Shrink just the projection so Pip and the bend overlap at their 48 px
  // minimum target size. Controls keep the phone viewport.
  const rect=await page.locator('#action').boundingBox()
  await page.evaluate(()=>{
    const canvas=document.querySelector('#garden')
    canvas.style.width='72px';canvas.style.height='288px'
    dispatchEvent(new Event('resize'))
  })
  await wait(page,()=>gardenProbe().points.pip.x<26)
  await page.mouse.move(rect.x+74,rect.y+26);await page.mouse.down()
  await page.mouse.move(24,144,{steps:3});await page.mouse.up()
  ok(await page.locator('dialog').count()===0&&(await probe(page)).s[4]===0&&
    (await page.locator('#notice').textContent()).includes('Pip'),'WEB-02 ambiguous drop leaves the reed uncommitted')
  await page.evaluate(()=>{
    const canvas=document.querySelector('#garden')
    canvas.style.width='';canvas.style.height=''
    dispatchEvent(new Event('resize'))
  })
  // Record the actual committed callback per DOM change. A slow compositor
  // may acknowledge a tap after the next several phases are already past.
  await page.evaluate(()=>{
    window.observed=[]
    const observe=new MutationObserver(()=>{
      const {s}=gardenProbe()
      window.observed.push({phase:s[4],tick:s[0],text:document.querySelector('#action span').textContent})
      if(s[4]===5)observe.disconnect()
    })
    observe.observe(document.querySelector('#action'),{attributes:true,childList:true,subtree:true})
  })
  await wait(page,()=>gardenProbe().points.pip.x>40)
  await page.locator('#pip').tap()
  await wait(page,()=>observed.some(p=>p.phase===1&&p.text==='Recall reed'))
  ok(!await page.locator('dialog').count(),'WEB-02 a tap on Pip resolves the overlap on the live bank')
}
try{
  const page=await open(context)
  const release=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()))
  assert.deepEqual(release,JSON.parse(readFileSync('dist/release.json')),'Test server is stale')
  results.revision=release.revision
  await wait(page,()=>gardenProbe().session.offline)
  ok(await page.evaluate(async()=>!!(await caches.match('/garden.wasm'))&&!!(await caches.match('/sim.js'))&&!!(await caches.match('/'))),'WEB-14 complete offline core installed')
  await checkSize(page)
  await screenshot(page,'garden')
  await page.locator('#quiet').tap()
  await wait(page,()=>gardenProbe().span<2.58)
  ok(!await page.locator('#action').isVisible(),'Watch brings the resident closer and hides controls')
  await screenshot(page,'watch')
  await page.locator('#wake').tap()
  await wait(page,()=>gardenProbe().span>=4.54)
  const afterWatch=await probe(page)
  ok(afterWatch.s[40]===500&&afterWatch.s[56]===500&&await page.locator('#action').isVisible(),
    'Leaving the close-up restores the pair without greeting anyone')
  const rect=await page.locator('#action').boundingBox()
  await page.mouse.move(rect.x+74,rect.y+26);await page.mouse.down()
  await page.mouse.move(187,420,{steps:3})
  await page.keyboard.press('Escape');await page.mouse.up()
  await page.waitForTimeout(220)
  ok((await probe(page)).s[4]===0,'WEB-03 cancel drag preserves inventory')
  await page.locator('#pip').focus();await page.keyboard.press('Enter')
  await wait(page,()=>gardenProbe().s[40]>500)
  ok((await probe(page)).s[56]===500,'POLICY-03 separate keeper trust')
  await page.focus('#action');await page.keyboard.press('Enter')
  await wait(page,()=>gardenProbe().s[4]===1)
  await page.keyboard.press('Enter')
  await wait(page,()=>gardenProbe().s[4]===0)
  ok(true,'WEB-04 keyboard offer and recall')
  await clickMode(page,'offer')
  await wait(page,()=>gardenProbe().s[4]===5)
  await screenshot(page,'pip')
  await wait(page,()=>gardenProbe().s[14]===1)
  const first=await probe(page)
  ok(first.s[10]===3&&first.s[11]>0&&first.s[42]===1&&first.s[58]===0,'SHOAL-01 both events seen, one Pip completion and no Brin credit')
  await screenshot(page,'memory')
  await perf(page,'first')
  const cdp=await context.newCDPSession(page)
  const crashed=page.waitForEvent('crash',{timeout:7000})
  cdp.send('Page.crash').catch(()=>{})
  await crashed
  await context.close()
  context=await launch(true)
  const second=await open(context);console.log('Opened new offline page')
  const restored=await probe(second)
  ok(restored.s[2]===2&&restored.s[6]===2&&restored.s[42]===1&&restored.s[11]===first.s[11]&&
    await second.evaluate(()=>!navigator.onLine),'WEB-08/14 renderer killed without unload, opened offline with replacement reed')
  await wait(second,()=>!!(gardenProbe().s[12]&2))
  await screenshot(second,'brin')
  await wait(second,()=>gardenProbe().s[13]===3)
  const done=await probe(second)
  ok(done.s[58]===1&&done.s[42]===1&&done.s[12]===3,'SHOAL-02 independent attempt and outcome, one completion each')
  await perf(second,'offline')
  await wait(second,()=>document.querySelector('#action').dataset.mode==='bond')
  await wait(second,()=>!document.getElementById('ball').hidden)
  ok(await second.locator('#fruit').isVisible()&&await second.locator('#ball').isVisible(),'CARE-01 bank objects available after the second visit')
  await second.locator('#ball').tap()
  await wait(second,()=>gardenProbe().s[78]===23)
  await wait(second,()=>!gardenProbe().s[78])
  await second.locator('#visit').focus()
  await second.keyboard.press('Shift+Enter')
  await wait(second,()=>gardenProbe().s[3]===1)
  await offerAfterOverlap(second)
  await wait(second,()=>observed.some(p=>p.phase===5&&p.text==='Holding steady'))
  results.observed=await second.evaluate(()=>observed)
  console.log('Offer phases',JSON.stringify(results.observed))
  await screenshot(second,'screened')
  await wait(second,()=>gardenProbe().s[14]===1)
  const screened=await probe(second)
  ok(screened.s[10]===0&&screened.s[11]===0&&screened.s[42]===1,'SHOAL-03 screened control has same demonstration with no witness')
  await clickMode(second,'visit')
  await wait(second,()=>gardenProbe().s[22]>0)
  ok((await probe(second)).s[12]===1,'SHOAL-03 screened Brin declines at seed 42')
  await second.setViewportSize({width:844,height:390})
  await second.waitForTimeout(540);await checkSize(second)
  await screenshot(second,'landscape')
  await second.setViewportSize({width:320,height:568})
  await second.waitForTimeout(540);await checkSize(second)
  await screenshot(second,'small')
  await second.locator('#pause').focus()
  await second.keyboard.press('Shift+Enter')
  await second.locator('#pause').tap()
  await second.waitForTimeout(350)
  const t=(await probe(second)).s[0]
  await second.waitForTimeout(430)
  ok((await probe(second)).s[0]===t,'WEB-07 explicit pause freezes active time')
  await clickMode(second,'resume')
  await wait(second,()=>gardenProbe().s[0]>0)
  const lost=await second.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2')
    const ext=gl.getExtension('WEBGL_lose_context')
    if(!ext)return false
    ext.loseContext();setTimeout(()=>ext.restoreContext(),450)
    return true
  })
  if(lost){
    await wait(second,()=>document.querySelector('#notice').textContent==='Garden restored.')
    await second.waitForTimeout(500)
    const recovered=await probe(second)
    ok(recovered.s[42]===1&&recovered.s[58]===0&&recovered.low,'MODEL-08 context restoration, reduced mesh, no duplicate award')
    await screenshot(second,'restored')
  }
  assert.deepEqual(failures,[])
  ok(true,'No browser errors during garden test')
}finally{
  writeFileSync('test-results/play.json',JSON.stringify({...results,failures},null,2)+'\n')
  await context.close()
}
