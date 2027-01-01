import {road} from './turn-sign.mjs'
// Drive the packaged application as a new visitor. All navigation after the
// first page load goes through touch targets with the network disabled.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {icon,labels} from '../src/roam/implements.js'
import {kits} from '../src/roam/county.js'
import {steads,stead} from '../src/plains/stead.js'
const {objects}=JSON.parse(readFileSync('world/objects/editions/work-01.json'))
const out='test-results/working-farms'
mkdirSync(out,{recursive:true})
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const context=await b.newContext({deviceScaleFactor:Number(process.env.SWIPE_SCALE||1),viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const p=await context.newPage(),errors=[],visits=[]
p.setDefaultTimeout(90000)
const tap=selector=>p.locator(selector).tap()
const shot=name=>p.screenshot({path:out+'/'+name+'.png'})
const ready=()=>p.locator('#countyWalk:enabled').waitFor()
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|shader error/i.test(m.text()))errors.push(m.text().slice(0,300))})
async function inspect(k){
  await ready()
  assert.equal(await p.inputValue('#farmNo'),'2')
  const n=Number(await p.inputValue('#countyNo'))
  assert.equal(await p.innerText('#countyTitle'),steads[k])
  const items=objects.slice(3*n-3,3*n)
  assert.deepEqual(items.map(o=>o.kind),kits[k])
  assert.equal(stead(...items[0].site),k)
  assert.equal(await p.innerText('#countyHint'),kits[k].map(key=>labels[key]).join(' · '))
  assert.ok(await p.locator('#countyHint').evaluate(s=>s.scrollWidth<=s.clientWidth))
  return n
}
async function yard(n){
  const items=objects.slice(3*n-3,3*n)
  const state=await p.waitForFunction(([i,j])=>{
    const v=window.gardenProbe?.()
    if(!v?.ready||v.s[120]!==4||v.den.site!==4||v.s[137]!==i||v.s[138]!==j)return
    return {kinds:[239,248,257].map(at=>v.s[at]),ids:[333,334,335].map(at=>v.s[at]),calls:v.calls,triangles:v.triangles}
  },items[0].site)
  const report=await state.jsonValue()
  assert.deepEqual(report.kinds,items.map(o=>Object.keys(icon).indexOf(o.kind)+1))
  assert.ok(report.ids.every(x=>x>=1000000))
  visits.push({county:n,site:items[0].site,...report})
  return report.ids
}
try{
  await p.goto(process.env.BASE_URL)
  await p.waitForFunction(()=>window.gardenProbe?.().session.offline&&navigator.serviceWorker.controller&&gardenProbe().s[118])
  await context.setOffline(true)
  await road(p)
  for(const k of [0,1,3,4,5,2]){
    if(k===4)await p.setViewportSize({width:320,height:568})
    if(k===2)await p.setViewportSize({width:390,height:844})
    for(let j=0;j<6;j++){
      await tap('#nextTrade');await ready()
      if(await p.innerText('#countyTitle')===steads[k])break
    }
    const n=await inspect(k)
    await shot('preview-'+k)
    if(k===2){
      await tap('#countyWalk')
      const ids=await yard(n)
      await shot('wheelwright')
      await p.reload()
      assert.deepEqual(await yard(n),ids)
    }else{
      await tap('#nextCounty')
      assert.notEqual(await inspect(k),n)
    }
  }
  assert.deepEqual(errors,[])
  console.log('Six working farm signs, offline trip and same three authored IDs on reload',visits)
  writeFileSync(out+'/results.json',JSON.stringify({chrome:b.version(),visits,errors},null,2)+'\n')
}finally{await b.close()}
