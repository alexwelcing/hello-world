// Touch-only market trip and offline pickup. Do not edit state to create
// inventory, advance the world clock or teleport a courier into the room.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='test-results/switch'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const origin=process.env.BASE_URL||'http://127.0.0.1:4173'
const viewport={width:390,height:844},deviceScaleFactor=Number(process.env.SWIPE_SCALE||1)
const context=await browser.newContext({viewport,deviceScaleFactor,isMobile:true,hasTouch:true})
const p=await context.newPage(),report={chrome:browser.version(),viewport,deviceScaleFactor,errors:[],checks:[]}
p.on('pageerror',e=>{report.errors.push(e.message);console.error(e.stack)})
p.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,140))})
p.setDefaultTimeout(40000)
const wait=f=>p.waitForFunction(f)
const tap=key=>p.locator(key).tap()
const hold=async key=>{
  const r=await p.locator(key).boundingBox()
  const cdp=await context.newCDPSession(p)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]})
  await p.waitForTimeout(860)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await cdp.detach()
}
const landed=i=>p.waitForFunction(n=>!document.querySelector('#street').hidden&&gardenStreet.index===n&&!gardenStreet.moving&&
  !document.querySelector('#street').classList.contains('crossing')&&gardenProbe().s[592]>0,i)
const read=()=>p.evaluate(()=>gardenProbe().s)
const ready=()=>wait(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
async function shot(name){
  const s=await read()
  console.log(name,s[0],s[592],s[612],s.slice(70,75))
  report.checks.push({name,day:s[592],serial:s[612],bag:s.slice(70,75),state:s.slice(592,656)})
  await p.screenshot({path:dir+'/'+name+'.png'})
}
async function fit(width,height){
  await p.setViewportSize({width,height})
  await p.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))))
  await p.waitForTimeout(450)
  const result=await p.evaluate(()=>{
    const buttons=[...document.querySelectorAll('#street button')].filter(e=>!e.disabled&&e.getClientRects().length)
    for(const [i,a] of buttons.entries())for(const b of buttons.slice(i+1)){
      const x=a.getBoundingClientRect(),y=b.getBoundingClientRect()
      if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&
        Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)return [[a.id,b.id,'overlap']]
    }
    return buttons.flatMap(e=>{
      const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2
      const hit=document.elementFromPoint(x,y)
      if(b.width>=48&&b.height>=48&&b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&e.contains(hit))return []
      return [[e.id,b.x,b.y,b.width,b.height,hit?.closest('button')?.id]]
    })
  })
  assert.deepEqual(result,[])
}
async function order(code,long=false){
  const serial=(await read())[612]
  await (long?hold:tap)('[data-command="'+code+'"]')
  await p.waitForFunction(([n,c])=>gardenProbe().s[612]>n&&gardenProbe().s[687]===c,[serial,code])
}
try{
  report.revision=(await (await p.request.get(origin+'/release.json')).json()).revision
  await p.goto(origin)
  await ready()
  await shot('bend')
  await tap('#switch')
  await landed(0)
  assert.equal(await p.locator('dialog, [role=menu]').count(),0)
  const firstTick=(await read())[0]
  await tap('#ms-talk')
  await wait(()=>document.getElementById('voice').innerText.includes('No buyer'))
  await p.waitForFunction(t=>gardenProbe().s[0]>t+8,firstTick)
  await shot('clerk')
  await fit(390,844)
  await order(101) // sell a length of cord to Ada
  assert.deepEqual((await read()).slice(73,75),[1,6])
  await order(102)
  assert.equal((await read())[596],6)
  assert.equal((await read())[625],4)
  await tap('#nextStall')
  await landed(1)
  await tap('#courier')
  await order(117)
  assert.equal((await read())[595],5)
  assert.equal((await read())[638],3)
  await shot('pump')
  await tap('#nextStall')
  await landed(2)
  await tap('#ms-loan')
  assert.equal((await read())[601],0)
  await order(129,true)
  assert.equal((await read())[601],5)
  await shot('freight-office')
  await hold('#ms-sun')
  await wait(()=>gardenProbe().s[592]===2)
  await order(129)
  assert.equal((await read())[601],0)
  await order(128)
  const job=await read()
  assert.equal(job[604],3)
  assert.equal(job[605],1)
  await shot('waybill')
  await tap('#ms-freight')
  await wait(()=>gardenProbe().s[120]>0)
  await wait(()=>gardenProbe().s[608]===1)
  await shot('collected')
  await context.setOffline(true)
  await p.reload()
  await ready()
  const restored=await read()
  assert.deepEqual(restored.slice(604,611),[3,1,job[606],job[607],1,job[609],job[610]])
  await tap('#denBack')
  await wait(()=>gardenProbe().s[120]===0)
  await tap('#switch')
  await landed(2)
  await order(128)
  assert.equal((await read())[604],0)
  assert.equal((await read())[74],job[74]+6)
  await tap('#ms-talk')
  await tap('#ms-talk')
  await shot('gazette')
  assert.match(await p.locator('#voice').innerText(),/empty manifest/i)
  await tap('#stock')
  await shot('ledger')
  await fit(320,568)
  await shot('compact')
  await fit(568,320)
  await shot('landscape')
  await fit(844,390)
  await fit(390,844)
  await tap('#goBend')
  await wait(()=>!gardenStreet.active)
  assert.deepEqual(report.errors,[])
  report.pass=true
  console.log('PASS trading, relief, repair, debt, dawn, county pickup, offline restoration, turn-in, lore, 4 viewports')
}finally{
  if(!report.pass){
    console.log(await p.evaluate(()=>document.body.innerText.slice(-600)).catch(()=>null))
    await p.screenshot({path:dir+'/failed.png',timeout:8000}).catch(()=>{})
  }
  writeFileSync(dir+'/result.json',JSON.stringify(report,null,2))
  await browser.close()
}
