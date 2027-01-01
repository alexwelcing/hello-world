// Drive the same controls as a player. gardenView only positions the free
// camera at the last, unscripted house. It cannot change simulation state.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {landform} from '../src/plains/landform.js'
import {localToWorld} from '../src/buildings/plan.js'
import {farmstead,surveys} from '../src/roam/sites.js'

const dir='test-results/trails'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844}
const context=await browser.newContext({viewport,hasTouch:true,isMobile:true})
const page=await context.newPage()
page.setDefaultTimeout(90000)
const report={chrome:browser.version(),viewport,frames:[],errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{
  if(m.type()==='error'||/GL_INVALID|shader error|VALIDATE_STATUS false/i.test(m.text()))
    report.errors.push(m.text().slice(0,300))
})
const shot=name=>page.screenshot({path:dir+'/'+name+'.png'})
const tap=selector=>page.locator(selector).tap()
const world=landform(42),start=surveys[0],next=[3,10],remote=[-10,-6]
const STAY=4,TRAVELLING=3,STOP_NEXT=5
async function observe(name,mode,cell,{focus=0,memory=0,legs=0}={}){
  const handle=await page.waitForFunction(({mode,focus,memory,legs})=>{
    const p=window.gardenProbe?.()
    if(!p?.ready)return
    const {s,session,den,plains,calls,triangles}=p
    const road=mode===3||mode===5
    if(s[120]!==4||s[136]!==mode||s[141]!==legs||den.site!==4||den.focus!==focus||
       den.shot!==(road?'trail':'follow')||(s[132]&s[133]&memory)!==memory)return
    return {mode,focus,age:s[135],legs,cell:s.slice(137,139),target:s.slice(139,141),
      metres:s[142],previous:s[143],memory:s.slice(132,134),goals:s.slice(126,128),
      saved:session.revision,starts:s[134],live:plains.live,limit:plains.limit,
      calls,triangles,den}
  },{mode,focus,memory,legs})
  const point=await handle.jsonValue()
  await handle.dispose()
  report.frames.push({name,...point})
  assert.deepEqual(point.cell,cell)
  assert.deepEqual(point.den.cell,cell)
  assert.equal(point.starts,1)
  assert.ok(point.live<=point.limit&&point.limit<=81)
  assert.ok([...point.den.eye,...point.den.aim,...point.den.cast.flat()].every(Number.isFinite))
  if(mode===STAY){
    const house=farmstead(world,4,...cell)
    assert.equal(point.den.loaded,1)
    assert.equal(point.den.interiorSeed,house.seed)
    assert.equal(point.den.rooms,house.plan.rooms.length)
    assert.equal(point.metres,0)
  }else{
    assert.equal(point.den.loaded,0)
    assert.deepEqual(point.goals,[10,10])
    assert.ok(point.metres>0)
  }
  console.log(name,point.age,cell,point.metres,point.memory)
  await shot(name)
  return point
}
async function home(){
  await page.waitForFunction(()=>{
    const p=window.gardenProbe?.()
    return p?.ready&&p.s[118]&&!p.s[120]&&!p.s[136]&&!p.den.site&&!p.den.loaded&&!p.plains.roaming
  })
  await page.locator('#farmWalk').waitFor({state:'visible'})
  assert.ok(await page.locator('#trailControls').isHidden())
}
try{
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  await home()
  report.revision=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()).then(v=>v.revision))
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await tap('#farmWalk')
  await tap('#range')
  const out=await observe('depart',TRAVELLING,start)
  assert.deepEqual(out.target,next)
  assert.equal(out.previous,0)
  assert.match(await page.locator('#range').innerText(),/Stop at next farm/)
  await tap('[data-follow="1"]')
  await tap('#range')
  const pause=await observe('brin',STOP_NEXT,start,{focus:1})
  assert.ok(pause.saved>out.saved)
  assert.match(await page.locator('#range').innerText(),/Keep roaming/)
  await context.setOffline(true)
  report.fromServiceWorker=(await page.reload()).fromServiceWorker()
  assert.ok(report.fromServiceWorker)
  const again=await observe('offline',STOP_NEXT,start)
  assert.deepEqual(again.target,next)
  assert.ok(again.saved>=pause.saved&&again.metres<=out.metres)
  await page.waitForFunction(()=>gardenProbe().s[142]<=20)
  const mid=await observe('crossing',STOP_NEXT,start)
  assert.ok(mid.metres<again.metres)
  const arrived=await observe('arrival',STAY,next,{legs:1})
  assert.equal(arrived.previous,1)
  await tap('[data-follow="1"]')
  await observe('rooms',STAY,next,{focus:1,legs:1,memory:5})
  await tap('[data-follow="0"]')
  await tap('#previousFarm')
  const back=await observe('retrace',STOP_NEXT,next,{legs:1})
  assert.deepEqual(back.target,start)
  assert.deepEqual(back.memory,[5,5])
  await observe('returned',STAY,start,{legs:2})
  await tap('#denBack')
  await home()

  const {frame}=farmstead(world,4,...remote)
  const [x,,z]=localToWorld(frame,0,0,7.6)
  await page.evaluate(view=>gardenView(view),{x,z,yaw:-frame.rotation,height:0,seed:world.seed})
  await page.locator('#walkHere').waitFor({state:'visible'})
  assert.deepEqual(await page.evaluate(()=>gardenProbe().den.nearby),frame)
  await shot('remote-yard')
  await tap('#walkHere')
  const local=await observe('remote',STAY,remote,{memory:1})
  assert.equal(local.previous,0)
  assert.ok(await page.locator('#previousFarm').isHidden())
  await tap('#denBack')
  await home()
  assert.deepEqual(report.errors,[])
  console.log('PASS touch trail, offline recovery in transit, generated rooms, retrace and remote Walk here')
}catch(e){
  report.failure=e.message
  report.last=await page.evaluate(()=>{const p=window.gardenProbe?.();return {s:p?.s.slice(115),den:p?.den}}).catch(()=>null)
  console.error('Trail failed',report.errors,report.last)
  await shot('failure').catch(()=>{})
  throw e
}finally{
  writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
