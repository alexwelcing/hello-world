// Full house visit through the mobile input surface. The probe observes
// committed state and camera poses. Only actual touches change the game.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'

const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const output='test-results/den-story'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844}
const context=await browser.newContext({viewport,isMobile:true,hasTouch:true})
const page=await context.newPage()
page.setDefaultTimeout(24000)
const report={chrome:browser.version(),viewport,checks:[],frames:[],errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{
  if(m.type()==='error'||/shader error|GL_INVALID|VALIDATE_STATUS false/i.test(m.text()))
    report.errors.push(m.text().slice(0,600))
})
const tap=id=>page.locator('#'+id).tap()
const ready=()=>page.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
const capture=name=>page.screenshot({path:output+'/'+name+'.png'})
const pass=text=>{report.checks.push(text);console.log('PASS',text)}
const duration=[0,180,0,46,0,138,0,90]

// The worker can publish a phase one frame before it is drawn. Wait for
// both signals and record the actual probe that met them in one callback.
async function frame(name,phase,{age=0,shot,hinge,tour,photo=true}={}){
  const observation=await page.waitForFunction(({phase,age,shot,hinge,tour})=>{
    const {s,den,plains,calls,triangles,session}=gardenProbe()
    if(s[115]!==phase||s[116]<age)return
    if(shot&&den?.shot!==shot)return
    if(tour!==undefined&&den?.tour!==tour)return
    if(hinge==='moving'&&!(den?.open>.05&&den.open<.95))return
    if(typeof hinge==='number'&&den?.open!==hinge)return
    return {s,den,plains,calls,triangles,revision:session.revision}
  },{phase,age,shot,hinge,tour})
  const {s,den,plains,calls,triangles,revision}=await observation.jsonValue()
  await observation.dispose()
  report.frames.push({name,phase,age:s[116],tick:s[0],claimed:s[117],revision,den,
    live:plains.live,residentBytes:plains.residentBytes,calls,triangles})
  assert.equal(s[119],duration[phase])
  assert.equal(s[118],Number(!phase))
  assert.equal(s[64],0)
  assert.equal(s[4],0)
  assert.ok(plains.live>=0&&plains.live<=plains.limit&&plains.limit===81)
  assert.equal(plains.builds-plains.evictions,plains.live)
  if(phase){
    assert.ok(den.shot&&den.open>=0&&den.open<=1)
    assert.equal(s[23],0)
    assert.equal(s[112],0)
  }
  if(photo)await capture(name)
  return s
}
async function action(label){
  const button=page.locator('#denAction')
  await button.waitFor({state:'visible'})
  assert.ok((await button.innerText()).toLowerCase().includes(label.toLowerCase()))
  await button.tap()
}
async function reloadOffline(){
  const response=await page.reload()
  assert.ok(response.fromServiceWorker())
  await ready()
  assert.equal(await page.evaluate(()=>navigator.onLine),false)
}
// Preserve trust, individual history, home active time, and seed positions
// even while global ticks and the stage-specific camera clock advance.
const creek=s=>[2,6,8,9,10,11,12,13,18,24,32,33,40,42,48,49,56,58,109].map(i=>s[i])

try{
  await page.goto(origin)
  await ready()
  const release=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()))
  assert.deepEqual(release,JSON.parse(readFileSync('dist/release.json')),'Stale test server')
  report.revision=release.revision
  const start=await frame('creek',0)
  assert.equal(start[117],0)
  await tap('shelter')
  await frame('aborted',1,{age:5,photo:false})
  await tap('denBack')
  assert.equal((await frame('cancelled',0,{photo:false}))[117],0)
  pass('Return during discovery preserves the unclaimed house')

  await tap('shelter')
  const approach=await frame('discovery',1,{age:10,shot:'discovery'})
  await frame('bridge',1,{age:74,shot:'bridge'})
  const porch=await frame('porch',2,{shot:'sill',hinge:0})
  assert.deepEqual(creek(porch),creek(approach))
  await tap('options')
  await page.locator('[data-do=pause]').tap()
  await action('Resume')
  await tap('sound')
  // A slow browser can deliver the tap acknowledgement after the animation.
  // Arm the probe first. It still requires the actual rendered hinge pose.
  await Promise.all([frame('hinge',3,{shot:'latch',hinge:'moving'}),action('Open door')])
  assert.equal((await frame('open',4,{hinge:1}))[117],0)
  await context.setOffline(true)
  await reloadOffline()
  const open=await frame('open-restored',4,{hinge:1,photo:false})
  assert.deepEqual(creek(open),creek(approach))
  assert.equal(open[117],0)
  pass('Discovery, approach and latch lead to an open door that survives offline reload')

  await action('Move in')
  await frame('reverse',5,{age:16,shot:'reverse',hinge:1})
  // Waiting for a full-resolution PNG here can block the test until the
  // door has already shut. Observe the transition before the next capture.
  const through=await frame('through',5,{age:78,shot:'through',hinge:1,photo:false})
  const closing=await frame('closing',5,{hinge:'moving'})
  assert.ok(closing[116]>through[116])
  assert.equal(closing[117],0)
  const inside=await frame('hearth',6,{age:6,shot:'hearth',hinge:0})
  assert.equal(inside[117],1)
  await reloadOffline()
  const restored=await frame('den-restored',6,{shot:'hearth',tour:false,hinge:0})
  assert.equal(restored[117],1)
  assert.deepEqual(creek(restored),creek(approach))
  pass('The door closes behind the pair, the den is claimed on arrival and it reopens offline')

  // In a slow renderer the residents may cross the room during the
  // sample. Count genuine camera cuts separately from static rebakes.
  const interval=await page.evaluate(async()=>{
    const first=gardenProbe(),started=performance.now()
    const key=p=>JSON.stringify([p.den.eye,p.den.aim,p.den.open,p.span])
    let lens=key(first),bakes=first.plains.bakes,count=first.samples.frames.length
    let cuts=0,rebuilt=0
    const frames=[]
    while(frames.length<24||performance.now()-started<2100){
      await new Promise(requestAnimationFrame)
      const p=gardenProbe()
      if(performance.now()-started>23000)throw Error('No stable hearth frames')
      if(p.samples.frames.length===count)continue
      count=p.samples.frames.length
      const next=key(p)
      if(next===lens){
        frames.push(p.samples.frames.at(-1))
        rebuilt+=p.plains.bakes-bakes
      }else cuts++
      bakes=p.plains.bakes;lens=next
    }
    const p=gardenProbe()
    return {frames,bakes:rebuilt,cuts,totalBakes:bakes-first.plains.bakes,
      low:p.low,calls:p.calls,triangles:p.triangles}
  })
  assert.ok(interval.cuts<interval.frames.length/2,'Den camera cutting continuously')
  const ms=interval.frames.slice().sort((a,b)=>a-b)
  assert.ok(ms.length>=24&&ms.every(t=>t>0&&Number.isFinite(t)))
  assert.ok(interval.bakes<3,'Idle camera rebuilt the static room continuously')
  const rank=q=>ms[Math.ceil(q*ms.length)-1]
  report.rest={...interval,p50:rank(.5),p95:rank(.95)}
  console.log('Hearth',ms.length,'render intervals, median',rank(.5).toFixed(1),'ms, p95',rank(.95).toFixed(1),'ms')
  await page.setViewportSize({width:844,height:390})
  await page.waitForTimeout(380)
  await capture('wide')
  await page.setViewportSize(viewport)
  await page.waitForTimeout(380)
  await tap('denLook')
  await frame('inspection',6,{tour:true})
  const cdp=await context.newCDPSession(page)
  const finger=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  await finger('touchStart',{id:1,x:255,y:390})
  for(let k=1;k<=6;k++)await finger('touchMove',{id:1,x:255-k*21,y:390+k*3})
  await finger('touchEnd')
  await page.waitForTimeout(340)
  assert.equal(await page.evaluate(()=>gardenProbe().den.tour),true)
  await tap('wake')
  const seated=await frame('inspected',6,{tour:false,photo:false})
  assert.deepEqual(creek(seated),creek(approach))
  pass('First-person inspection, touch steering and return leave both residents undisturbed')

  // Pip can be across the rug or behind a moving ball on return.
  const pick=await page.waitForFunction(()=>{
    const {points,den}=gardenProbe(),p=points.pip
    if(p.x<12||p.x>innerWidth-12||p.y<96||p.y>innerHeight-120)return
    // Long objects are picked along their full projected axis. A clear
    // centre can still be covered by the end of a branch or a bench.
    if(den.objects.some(h=>h.shown&&!h.local.outdoors&&Math.hypot(h.x-p.x,h.y-p.y)<
      (h.segment?Math.hypot(h.segment.x,h.segment.y)+h.segment.r:h.r)+20))return
    if(Math.hypot(points.brin.x-p.x,points.brin.y-p.y)<.6*points.brin.r)return
    return [p.x,p.y]
  })
  await page.touchscreen.tap(...await pick.jsonValue())
  await pick.dispose()
  await frame('greeting',6,{shot:'pip'})
  await frame('both',6,{shot:'hearth',photo:false})
  pass('A touch on Pip pulls the camera in and then restores the pair')
  await action('Step outside')
  await frame('leaving',7,{age:28,shot:'return'})
  await frame('steps',7,{shot:'steps',hinge:1})
  const back=await frame('returned',0)
  assert.equal(back[117],1)
  assert.equal(back[23],1)
  await page.locator('#shelter').waitFor({state:'visible'})
  assert.equal(await page.locator('#shelter b').innerText(),'Our den')
  await page.locator('#action[data-mode=offer]').waitFor({state:'visible'})
  assert.ok(await page.locator('#action').isEnabled())
  assert.deepEqual(report.errors,[])
  pass('Leaving restores the creek controls with the saved den and no browser errors')
}catch(error){
  report.failure=error.message
  console.error('Den story failed',report.errors,await page.evaluate(()=>({
    text:document.body.innerText.slice(-340),phase:window.gardenProbe?.().s.slice(115,120),
    camera:window.gardenProbe?.().den
  })).catch(()=>null))
  await capture('failed').catch(()=>{})
  throw error
}finally{
  writeFileSync(output+'/report.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
