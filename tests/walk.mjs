// Restore a moving simulation from a real service worker, using only
// the touch controls and the read-only development probe.
import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='test-results/farm'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844}
const context=await browser.newContext({viewport,hasTouch:true,isMobile:true})
const page=await context.newPage()
const report={chrome:browser.version(),viewport,frames:[],errors:[]}
page.setDefaultTimeout(60000)
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error|VALIDATE_STATUS false/i.test(m.text()))report.errors.push(m.text().slice(0,300))})
const shot=name=>page.screenshot({path:dir+'/'+name+'.png'})
const tap=selector=>page.locator(selector).tap()
async function observe(name,site,subject=0,age=0,memory=0){
  const handle=await page.waitForFunction(({site,subject,age,memory})=>{
    if(!window.gardenProbe?.().ready)return
    const {s,session,den,plains,calls,triangles}=gardenProbe()
    if(!session.offline||s[120]!==site||s[135]<age)return
    if(site&&(den.site!==site||den.focus!==subject||den.shot!=='follow'))return
    if((s[132]&s[133]&memory)!==memory)return
    return {site,subject,age:s[135],memory:s.slice(132,134),goals:s.slice(126,128),room:den.room,
      cast:den.cast,starts:s[134],tick:s[0],open:s[125],saved:session.revision,calls,triangles,
      live:plains.live,creek:[s[2],s[6],s[10],s[11],s[12],s[117]]}
  },{site,subject,age,memory})
  const point=await handle.jsonValue()
  await handle.dispose()
  assert.ok(point.live<=81)
  report.frames.push({name,...point})
  console.log(name,site,point.age,point.memory)
  await shot(name)
  return point
}
try{
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  const start=await observe('creek',0)
  report.revision=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()).then(v=>v.revision))
  await tap('#farmWalk')
  await observe('yard',1,0,34)
  const step=await observe('steps',1,0,114)
  assert.ok(step.open>0)
  await tap('[data-follow="1"]')
  await observe('brin',1,1,193)
  await tap('#walkHide')
  await page.locator('#wake').waitFor({state:'visible'})
  await page.waitForTimeout(510)
  await shot('quiet')
  await tap('#wake')
  await tap('#options')
  await tap('[data-do="pause"]')
  await page.locator('#denAction').waitFor({state:'visible'})
  await page.waitForTimeout(500)
  const tick=()=>page.evaluate(()=>gardenProbe().s[135])
  const age=await tick()
  await page.waitForTimeout(510)
  assert.equal(await tick(),age)
  await tap('#denAction')
  await tap('[data-follow="0"]')
  const ready=await observe('both-explored',1,0,age+5,7)
  await context.setOffline(true)
  assert.ok((await page.reload()).fromServiceWorker())
  const again=await observe('restored',1,0,ready.age,7)
  assert.equal(again.starts,ready.starts)
  assert.ok(again.saved>=ready.saved)
  await tap('#denBack')
  for(const [n,site] of [2,3,1].entries()){
    await page.setViewportSize([{width:320,height:568},{width:844,height:390},viewport][n])
    await observe('back-'+n,0)
    await tap('#farmWalk')
    const next=await observe('tour-'+n,site,0,8,site===1?7:0)
    assert.equal(next.starts,n+2)
    if(site===1)assert.match(await page.locator('#walkCaption').innerText(),/Remembers 3 rooms/)
    assert.deepEqual(next.memory,site===1?[7,7]:[0,0])
    await tap('#denBack')
  }
  const home=await observe('home',0)
  assert.deepEqual(home.creek,start.creek)
  assert.deepEqual(report.errors,[])
  console.log('PASS farm walk, both lenses, quiet view, pause, offline recovery and individual room recall')
}catch(e){
  report.failure=e.message
  await shot('failure').catch(()=>{})
  console.error(report.errors)
  throw e
}finally{
  writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
