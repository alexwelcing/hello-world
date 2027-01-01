// A Watch tour of remote generated plots, separate from the saved den.
// Find real houses in the same landscape as the renderer. Only the approach
// uses survey coordinates. Door taps and walking go through normal controls.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {landform,hash} from '../src/plains/landform.js'
import {parcels,threshold} from '../src/plains/settlement.js'
import {cell} from '../src/plains/stream.js'
import {floorPlan,localToWorld} from '../src/buildings/plan.js'

const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const out='test-results/den-tour'
mkdirSync(out,{recursive:true})
const world=landform(42)
function findHouse(direction,rooms,side){
  // Opposite sides of the origin guarantee three disjoint stream windows.
  for(let k=15;k<=64;k++)for(let j=-10;j<=10;j++){
    const i=k*direction
    const plot=parcels(world,i,j).find(p=>p[0]==='house'&&Math.cos(p[3])<0)
    if(!plot)continue
    const seed=hash(i,j,world.seed+4131),plan=floorPlan(seed)
    const portal=plan.portals.find(p=>p.b===side)
    if(plan.rooms.length!==rooms||!portal)continue
    const frame=threshold(world,plot)
    const [x,,z]=localToWorld(frame,0,0,7.6)
    return {i,j,seed,rooms,portal,frame,view:{x,z,yaw:-frame.rotation,height:0,seed:world.seed}}
  }
  assert.fail('No remote '+rooms+'-room house with a '+side+' partition')
}
const houses=[findHouse(-1,2,'east'),findHouse(1,3,'west')]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
page.setDefaultTimeout(15000)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{
  if(m.type()==='error'||/shader error|VALIDATE_STATUS false|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,800))
})
const report={chrome:browser.version(),viewport:page.viewportSize(),errors,visits:{},intervals:{},
  profile:'Headless Chromium with SwiftShader and emulated touch. Short interior samples include adaptive pacing and host contention. They do not measure phone hardware.'}
const wait=(fn,arg)=>page.waitForFunction(fn,arg,{polling:30})
const probe=()=>page.evaluate(()=>gardenProbe())
const shot=name=>page.screenshot({path:out+'/'+name+'.png'})
const position=p=>[p.x,p.z,p.yaw,p.altitude]
const native=s=>({visit:s[2],experiment:s[4],trust:[s[40],s[56]],mode:s[64],phase:s[115],claimed:s[117]})
async function settled({x,z,seed},roaming){
  await wait(({x,z,i,j,seed,roaming})=>{
    const p=gardenProbe().plains
    return p.x===x&&p.z===z&&p.i===i&&p.j===j&&p.seed===seed&&p.roaming===roaming&&!p.pending&&!p.moving
  },{x,z,i:cell(x),j:cell(z),seed,roaming})
  const {plains:p,den,s}=await probe()
  assert.equal(p.live,p.limit)
  assert.equal(p.live,p.builds-p.evictions)
  assert.equal(den.loaded,0)
  assert.equal(den.tour,false)
  assert.equal(den.room,'outside')
  assert.deepEqual(native(s),report.native)
  return {plains:p,den}
}
async function sample(name){
  const start=await page.evaluate(()=>({index:gardenProbe().samples.frames.length,time:performance.now()}))
  await wait(({index,time})=>gardenProbe().samples.frames.length>=index+9&&performance.now()-time>=1050,start)
  const {samples,den,calls,triangles,low}=await probe()
  assert.equal(den.loaded,1)
  assert.equal(den.tour,true)
  const ms=samples.frames.slice(start.index+1)
  assert.ok(ms.length>=8&&ms.every(x=>Number.isFinite(x)&&x>0))
  const sorted=ms.slice().sort((a,b)=>a-b)
  const rank=q=>sorted[Math.ceil(ms.length*q)-1]
  report.intervals[name]={ms,count:ms.length,p50:rank(.5),p95:rank(.95),calls,triangles,low}
  console.log(name,ms.length,'frames, median',rank(.5).toFixed(1),'ms, p95',rank(.95).toFixed(1),'ms')
}
async function hold(key,until,target){
  // Start sampling before the browser acknowledges the key.
  try{await Promise.all([wait(until,target),page.keyboard.down(key)])}
  finally{await page.keyboard.up(key)}
}
try{
  await page.addInitScript(()=>{
    window.tourInputs=[]
    const post=Worker.prototype.postMessage
    Worker.prototype.postMessage=function(message,...args){
      if(message?.type==='input')window.tourInputs.push(message.intent)
      return post.call(this,message,...args)
    }
  })
  await page.goto(origin)
  const release=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()))
  assert.deepEqual(release,JSON.parse(readFileSync(process.env.SURVEY_RELEASE||'dist/release.json')),'Stale tour server')
  report.revision=release.revision
  await wait(()=>window.gardenProbe?.().ready)
  const {plains:start,s}=await probe()
  report.native=native(s)
  assert.equal(start.seed,world.seed)
  assert.equal(s[115],0)
  assert.equal(s[117],0)
  assert.ok(await page.locator('#doorTour').isHidden())
  let previous=start
  for(const house of houses){
    const {view,portal,rooms}=house,name=rooms+'-rooms'
    const visit=report.visits[name]={house}
    await page.evaluate(options=>gardenView(options),view)
    const {plains:p,den}=visit.approach=await settled(view,true)
    assert.deepEqual(position(p),[view.x,view.z,view.yaw,view.height])
    assert.ok(p.evictions>=previous.evictions+previous.live,'Previous grid not evicted')
    assert.deepEqual(den.nearby,house.frame)
    const door=page.locator('#doorTour')
    await door.waitFor({state:'visible'})
    await shot(name+'-outside')
    await door.tap()
    await wait(()=>gardenProbe().den.tour&&gardenProbe().den.room==='main')
    assert.ok(await door.isHidden())
    // At 2.01 m/s and a 0.1 s frame clamp, enter the clear part of
    // the opening and allow the release to take another frame or two.
    const aim=portal.z+Math.min(.30,portal.width/2-.21)
    await hold('w',z=>gardenProbe().den.z<=z,aim)
    const {den:main}=await probe()
    visit.main=main
    assert.equal(main.shot,'walk')
    assert.equal(main.interiorSeed,house.seed)
    assert.equal(main.rooms,rooms)
    assert.equal(main.room,'main')
    assert.ok(Math.abs(main.z-portal.z)<portal.width/2-.19,'Outside the clear doorway')
    await shot(name+'-inside')
    await sample(name)
    const sign=Math.sign(portal.x)
    await hold(sign>0?'d':'a',({x,sign})=>sign*(gardenProbe().den.x-x)>.72,{x:portal.x,sign})
    const {den:side,s:inside}=await probe()
    visit.side=side
    assert.equal(side.room,portal.b)
    assert.equal(side.loaded,1)
    assert.deepEqual(native(inside),report.native)
    await shot(name+'-'+side.room)
    await page.locator('#wake').tap()
    const back=visit.return=await settled(view,true)
    assert.deepEqual(position(back.plains),position(p),'Watch camera moved during the tour')
    assert.equal(back.plains.builds,p.builds)
    assert.equal(back.plains.residentBytes,p.residentBytes)
    await door.waitFor({state:'visible'})
    previous=back.plains
    console.log('PASS',name,'at',house.i,house.j,'through',side.room,'and back to Watch')
  }
  await page.locator('#wake').tap()
  const home=report.home=await settled(start,false)
  assert.ok(home.plains.evictions>=previous.evictions+previous.live)
  assert.equal(home.plains.residentBytes,start.residentBytes)
  assert.ok(await page.locator('#quiet').isVisible()&&await page.locator('#doorTour').isHidden())
  report.inputs=await page.evaluate(()=>window.tourInputs)
  assert.deepEqual(report.inputs,[],'Tour sent a gameplay command')
  assert.deepEqual(errors,[])
  console.log('PASS bounded grids, interior disposal, exact home bytes and no simulation commands')
}catch(e){
  report.failure=e.message
  report.last=await page.evaluate(()=>{const p=window.gardenProbe?.();return {den:p?.den,plains:p?.plains}}).catch(()=>null)
  console.error('Tour failed',errors,report.last)
  throw e
}finally{
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
