// Local renderer acceptance test. Send actual touch contacts through Chrome,
// then use survey coordinates for distances that would take days to walk.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {cell} from '../src/plains/stream.js'

const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const out='test-results/survey'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']})
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
const page=await context.newPage()
page.setDefaultTimeout(6500)
const cdp=await context.newCDPSession(page)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{
  if(m.type()==='error'||/shader error|VALIDATE_STATUS false|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,800))
})
const report={chrome:browser.version(),viewport:page.viewportSize(),errors,visits:{},intervals:{},
  profile:'Headless Chromium with SwiftShader and emulated touch. Render intervals include adaptive pacing, tile work and host contention. Short samples are not hardware phone benchmarks.'}
const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:50})
const probe=()=>page.evaluate(()=>gardenProbe())
const shot=name=>page.screenshot({path:out+'/'+name+'.png'})
const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
const position=p=>[p.x,p.z,p.yaw,p.altitude]
const native=s=>[s[4],s[40],s[56]]
function record(label,p){
  for(const [key,value] of Object.entries(p)){
    if(typeof value==='number')assert.ok(Number.isFinite(value),label+' '+key)
  }
  assert.ok(p.plate.every(v=>Number.isFinite(v)&&v>0))
  assert.ok(p.residentBytes>0)
  assert.equal(p.live,p.limit)
  assert.equal(p.live,p.builds-p.evictions,label+' live geometry accounting')
  assert.equal(p.pending,0)
  assert.equal(p.moving,false)
  report.visits[label]=p
}
async function settled(label,{x,z,seed},roaming){
  await wait(({x,z,i,j,seed,roaming})=>{
    const p=gardenProbe().plains
    return p.x===x&&p.z===z&&p.i===i&&p.j===j&&p.seed===seed&&p.roaming===roaming&&!p.moving&&!p.pending
  },{x,z,i:cell(x),j:cell(z),seed,roaming})
  const {plains:p}=await probe()
  record(label,p)
  return p
}
async function jump(label,target){
  await page.evaluate(options=>gardenView(options),target)
  const p=await settled(label,target,true)
  assert.deepEqual(position(p),[target.x,target.z,target.yaw,target.height])
  for(const k of ['dust','breeze','exposure'])assert.equal(p[k],target[k])
  return p
}
// Drop the interval spanning each transition. Keep the raw intervals and
// adaptive tier for each sample window alongside the nearest ranks.
async function sample(name,moving){
  const start=await page.evaluate(()=>({index:gardenProbe().samples.frames.length,time:performance.now()}))
  await wait(({index,time})=>gardenProbe().samples.frames.length>=index+9&&performance.now()-time>=1050,start)
  const {samples,plains,calls,triangles,low}=await probe()
  assert.equal(plains.moving,moving)
  const ms=samples.frames.slice(start.index+1)
  assert.ok(ms.length>=8&&ms.every(x=>Number.isFinite(x)&&x>0))
  const sorted=ms.slice().sort((a,b)=>a-b)
  const rank=q=>sorted[Math.ceil(ms.length*q)-1]
  report.intervals[name]={ms,count:ms.length,p50:rank(.5),p95:rank(.95),calls,triangles,low}
  console.log(name,ms.length,'frames, median',rank(.5).toFixed(1),'ms, p95',rank(.95).toFixed(1),'ms')
}
try{
  // Observe commands without filtering or replacing any worker messages.
  await page.addInitScript(()=>{
    window.surveyInputs=[]
    const post=Worker.prototype.postMessage
    Worker.prototype.postMessage=function(message,...args){
      if(message?.type==='input')window.surveyInputs.push(message.intent)
      return post.call(this,message,...args)
    }
  })
  await page.goto(origin)
  const release=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()))
  assert.deepEqual(release,JSON.parse(readFileSync(process.env.SURVEY_RELEASE||'dist/release.json')),'Stale survey server')
  report.revision=release.revision
  await wait(()=>window.gardenProbe?.().ready)
  const {plains:start,s}=await probe()
  record('home',start)
  assert.deepEqual(native(s),[0,500,500])
  await shot('home')
  await page.locator('#quiet').tap()
  await page.locator('#wake').waitFor({state:'visible'})
  const steer={id:1,x:186,y:356},lift={id:2,x:292,y:570}
  await touch('touchStart',{id:1,x:109,y:510})
  await touch('touchMove',{id:1,x:109,y:356})
  await wait(z=>gardenProbe().plains.z<z-.5,start.z)
  await touch('touchMove',steer)
  await wait(()=>gardenProbe().plains.yaw>.07&&gardenProbe().plains.x>0)
  await touch('touchStart',steer,lift)
  await touch('touchMove',steer,{...lift,y:460})
  await wait(()=>gardenProbe().plains.altitude>.5)
  const before=(await probe()).plains
  await sample('travel',true)
  const flying=(await probe()).plains
  assert.ok(flying.yaw>before.yaw&&flying.altitude>before.altitude)
  await touch('touchEnd')
  await wait(()=>!gardenProbe().plains.moving&&!gardenProbe().plains.pending)
  const stopped=(await probe()).plains
  record('released',stopped)
  assert.ok(stopped.roaming&&stopped.altitude>=flying.altitude)
  await sample('stationary',false)
  const still=(await probe()).plains
  assert.deepEqual(position(still),position(stopped),'The camera drifted after release')
  assert.equal(still.builds,stopped.builds,'Stationary view kept rebuilding tiles')
  const {travel,stationary}=report.intervals
  report.medianTravelMinusStationaryMs=travel.p50-stationary.p50
  console.log('Travel minus stationary median',report.medianTravelMinusStationaryMs.toFixed(1),'ms on headless SwiftShader')
  assert.ok(await page.locator('#wake').isVisible()&&!await page.locator('#quiet').isVisible())
  await page.locator('#wake').tap()
  await settled('tapReturn',start,false)
  assert.ok(await page.locator('#quiet').isVisible())
  assert.deepEqual(native((await probe()).s),native(s))
  console.log('PASS forward, turn, lift, stationary release and tap to leave Watch')

  const road={x:63.6,z:1,yaw:0,height:0,seed:start.seed,dust:1.21,breeze:1.32,exposure:.96}
  const a=await jump('road',road)
  await shot('road')
  // At this scale, a single global float32 position would lose the
  // fractional metres and could even place the camera in another cell.
  const far={...road,x:134217807.625,z:-67108880.25,yaw:-.74,height:21,dust:.86}
  const b=await jump('far',far)
  assert.ok(b.evictions>=a.evictions+a.live,'Non-overlapping cells were retained')
  await shot('far')
  const c=await jump('reseed',{...far,seed:start.seed+17,dust:1.73,breeze:.72,exposure:.87})
  assert.ok(c.builds>=b.builds+b.live&&c.evictions>=b.evictions+b.live,'A seed change left stale tiles')
  const back=await jump('roadReturn',road)
  assert.equal(back.residentBytes,a.residentBytes,'Road geometry was not reproducible')
  await page.evaluate(({dust,breeze,exposure})=>gardenView({dust,breeze,exposure}),start)
  await page.locator('#wake').tap()
  const home=await settled('homeReturn',start,false)
  assert.equal(home.residentBytes,start.residentBytes,'Home geometry was not reproducible')
  assert.deepEqual(native((await probe()).s),native(s))
  assert.deepEqual(await page.evaluate(()=>window.surveyInputs),[],'Camera control sent a simulation command')
  assert.deepEqual(errors,[])
  console.log('PASS rebase, seed replacement, bounded live tiles, exact return bytes and no camera inputs to simulation')
}catch(e){
  report.failure=e.message
  console.error('Survey failed',errors,await page.evaluate(()=>window.gardenProbe?.()?.plains).catch(()=>null))
  throw e
}finally{
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
