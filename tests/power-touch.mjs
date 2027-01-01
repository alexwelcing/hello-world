// Exercise the installed app through real touch input. gardenProbe only
// observes the native frame and camera; no clock, object or XP overrides.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir='test-results/power-touch'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844}
const deviceScaleFactor=process.env.SWIPE_SCALE==='0.5' ? .5 : 1
const context=await browser.newContext({viewport,deviceScaleFactor,isMobile:true,hasTouch:true})
const page=await context.newPage()
const touch=await context.newCDPSession(page)
const report={chrome:browser.version(),viewport,deviceScaleFactor,frames:[],errors:[]}
page.setDefaultTimeout(60000)
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,400))})
const tap=selector=>page.locator(selector).tap()
const shot=name=>page.screenshot({path:dir+'/'+name+'.png'})
const ready=()=>page.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().session.offline)
const active=()=>page.waitForFunction(()=>gardenProbe().s[344]===1&&gardenProbe().s[400]===1)
const grounded=who=>page.waitForFunction(i=>gardenProbe().s[339+i*56]===5,who,{polling:50})
async function read(name){
  const frame=await page.evaluate(()=>{
    const {s,den,calls,triangles,session}=gardenProbe()
    return {site:s[120],tick:s[0],focus:den.focus,shot:den.shot,revision:session.revision,calls,triangles,
      pip:s.slice(336,362),brin:s.slice(392,418),caption:document.querySelector('#movePrompt').textContent}
  })
  report.frames.push({name,...frame})
  console.log(name,frame.tick,frame.caption)
  return frame
}
async function fit(width,height){
  await page.setViewportSize({width,height})
  const keys=await page.evaluate(()=>[...document.querySelectorAll('#moveDeck button')].map(el=>{
    const {width,height,x,y,right,bottom}=el.getBoundingClientRect()
    return [width,height,x,y,right,bottom,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]
  }))
  assert.equal(keys.length,3)
  for(const [w,h,x,y,r,b,dx,dy] of keys){
    assert.ok(w>=48&&h>=48&&x>=0&&y>=0&&r<=width&&b<=height,'48px touch targets within viewport')
    assert.ok(dx<=1&&dy<=1,'Labels must fit their keys')
  }
}
async function combo(i,kind,...taps){
  const k=336+i*56
  // Cache the actual touch centres before wind-up. Waiting for a locator
  // to settle a second time can take longer than a leap in SwiftShader.
  const {x,y}=await page.evaluate(()=>{
    const r=document.querySelector('#moveStroke').getBoundingClientRect()
    return {x:r.left+r.width/2,y:r.top+r.height/2-18}
  })
  await grounded(i)
  const before=await page.evaluate(k=>gardenProbe().s[k],k+13+kind)
  const award=page.waitForFunction(({k,before,kind})=>{
    const {s}=gardenProbe()
    if(s[k+13+kind]<=before)return
    return {kind:s[k+22],rank:s[k+9],xp:s[k+10],points:s[k+20],tick:s[0]}
  },{k,before,kind},{timeout:15000,polling:60})
  await Promise.all(taps.flatMap(move=>[
    touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]}),
    ...(move===1?[]:[touch.send('Input.dispatchTouchEvent',{type:'touchMove',
      touchPoints:[{x:move===3?x-55:x,y:move===4?y+45:y}]})]),
    touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  ]))
  const result=await (await award).jsonValue()
  assert.equal(result.kind,kind)
  assert.ok(result.points>=[0,1,2,1,3][kind])
  await read((i?'Brin ':'Pip ')+['','jump','double','sweep','dive'][kind])
  return result
}
try{
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  await ready()
  report.revision=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()).then(r=>r.revision))
  await shot('home')
  await tap('#turnLeft')
  await tap('#practice')
  await active()
  await fit(390,844)
  assert.equal((await read('first')).pip[13]&8,0)
  await combo(0,1,1)
  const second=await combo(0,3,3)
  assert.ok(second.rank>=2)
  await shot('level')
  let result=await combo(0,2,1,1)
  if(result.rank<3)result=await combo(0,2,1,1)
  assert.ok(result.rank>=3)
  assert.ok((await read('dive ready')).pip[13]&8)
  await combo(0,4,1,4)
  await tap('#moveWho')
  await page.waitForFunction(()=>gardenProbe().den.focus===1)
  await combo(1,3,3)
  const earned=await read('both')
  assert.ok(earned.pip[15]&&earned.pip[17]&&earned.brin[16])
  assert.match(await page.locator('#moveWho').innerText(),/Brin[\s\S]*XP/)
  assert.equal(await page.locator('dialog[open]').count(),0)
  await shot('brin')
  await fit(320,568)
  await shot('narrow')
  await fit(568,320)
  await shot('landscape')
  await page.setViewportSize(viewport)
  await context.setOffline(true)
  assert.ok((await page.reload()).fromServiceWorker())
  await ready()
  await active()
  const back=await read('offline')
  for(const who of ['pip','brin']){
    assert.ok(back[who][10]>=earned[who][10])
    assert.ok(back[who][9]>=earned[who][9])
  }
  await tap('#moveExit')
  await tap('#walkMoves')
  await active()
  await tap('#denBack')
  await tap('#turnLeft')
  await tap('#practice')
  await active()
  await tap('#moveWho')
  await page.waitForFunction(()=>gardenProbe().den.focus===1)
  await tap('#denBack')
  for(const [id,phase] of [['shelter',2],['denAction',4],['denAction',6]]){
    await tap('#'+id)
    await page.waitForFunction(p=>gardenProbe().s[115]===p,phase)
  }
  await tap('#denMoves')
  await active()
  await combo(0,1,1)
  await tap('#moveExit')
  await tap('#playDeck')
  await page.waitForFunction(()=>gardenProbe().s[209]===1)
  await tap('#denMoves')
  await active()
  await combo(0,3,3)
  await shot('deck')
  assert.deepEqual(report.errors,[])
  console.log('PASS native power moves, separate XP, offline restore, farm, den and deck')
}catch(e){
  report.failure=e.message
  await read('failure').catch(()=>{})
  await shot('failure').catch(()=>{})
  console.error(report.errors)
  throw e
}finally{
  writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
