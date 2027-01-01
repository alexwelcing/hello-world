// Travel through the same sheet a phone uses, including a cold offline
// visit, a remembered address and the final entry on the last page.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {district,districts} from '../src/plains/district.js'
const core=await instantiate(readFileSync('engine/build/garden.wasm'))
const {objects}=JSON.parse(readFileSync('world/objects/editions/county-01.json'))
const output='test-results/counties'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const viewport={width:390,height:844}
const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:true})
const page=await ctx.newPage()
const report={viewport,chrome:browser.version(),visits:[],errors:[]}
page.on('pageerror',e=>report.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text()))report.errors.push(m.text().slice(0,300))})
const tap=id=>page.locator(id).tap()
const shot=name=>page.screenshot({path:output+'/'+name+'.png'})
async function atlas(){
  await page.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().s[118]&&!gardenProbe().s[120])
  await tap('#explore')
  await tap('[data-do=county]')
  await page.locator('#countyWalk:enabled').waitFor()
}
async function visit(county,n,name){
  const address=core.garden_farm(county,n)
  const i=((address>>15)&32767)-16384,j=(address&32767)-16384
  const value=await page.waitForFunction(({i,j,slot})=>{
    const p=window.gardenProbe?.()
    if(!p?.ready||p.s[120]!==4||p.s[136]!==4||p.den.site!==4||p.s[137]!==i||p.s[138]!==j)return
    return {id:slot?p.s[326+slot]:null,tick:p.s[4],calls:p.calls,triangles:p.triangles}
  },{i,j,slot:core.garden_card(address)})
  const point=await value.jsonValue()
  if(n===1)assert.ok(point.id>=1000000)
  report.visits.push({name,county,n,i,j,...point})
  await shot(name)
  return point.id
}
try{
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  await page.waitForFunction(()=>window.gardenProbe?.().session.offline&&!!navigator.serviceWorker.controller)
  report.revision=await page.evaluate(()=>fetch('/release.json').then(r=>r.json()).then(r=>r.revision))
  await atlas()
  await shot('atlas')
  const field=page.locator('#farmNo'),county=page.locator('#countyNo')
  await tap('#nextCounty')
  await page.locator('#countyWalk:enabled').waitFor()
  assert.equal(await county.inputValue(),'2')
  const box=await page.locator('#sectionMap').boundingBox()
  await page.touchscreen.tap(box.x+box.width*.3,box.y+box.height*.8)
  await page.locator('#countyWalk:enabled').waitFor()
  assert.ok(+await field.inputValue()>1)
  for(const [input,value] of [[field,'4097'],[field,''],[field,'1.5'],[county,'1001']]){
    await input.fill(value)
    assert.ok(await page.locator('#countyWalk').isDisabled())
  }
  await field.fill('1')
  await county.fill('420')
  await page.locator('#countyWalk:enabled').waitFor()
  assert.equal(await page.locator('#countyTitle').innerText(),districts[district(...objects[419].site)])
  await shot('featured')
  await tap('#countyWalk')
  const first=await visit(420,1,'first')
  await ctx.setOffline(true)
  await page.reload()
  assert.equal(await visit(420,1,'offline'),first)
  await tap('#denBack')
  await page.setViewportSize({width:320,height:568})
  await atlas()
  assert.ok(await page.evaluate(()=>document.querySelector('#sheet').scrollWidth<=document.querySelector('#sheet').clientWidth))
  await shot('small')
  await page.locator('#revisit').selectOption(String(core.garden_farm(420,1)))
  assert.equal(await visit(420,1,'revisit'),first)
  await tap('#denBack')
  await page.setViewportSize(viewport)
  await atlas()
  await county.fill('1000')
  await field.fill('4096')
  await page.locator('#countyWalk:enabled').waitFor()
  await shot('last')
  await tap('#countyWalk')
  await visit(1000,4096,'border')
  assert.deepEqual(report.errors,[])
  console.log('PASS touch county atlas, map selection, invalid entries, offline restore, saved return and farm 4096000')
}catch(e){
  report.failure=e.message
  await shot('failure').catch(()=>{})
  throw e
}finally{
  writeFileSync(output+'/report.json',JSON.stringify(report,null,2))
  await browser.close()
}
