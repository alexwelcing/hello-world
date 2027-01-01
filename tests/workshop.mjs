import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,mkdtempSync} from 'node:fs'
import {createServer} from 'node:http'
import {once} from 'node:events'
const dir='test-results/workshop'
execFileSync(process.execPath,['tools/workshop.mjs'],{stdio:'inherit'})
const html=readFileSync(dir+'/Yard-Workshop.html')
const server=createServer((req,res)=>{
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
  res.end(html)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port+'/Yard-Workshop.html'
const download=mkdtempSync(dir+'/download-')
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--disable-webgl']})
try{
  for(const [width,height] of [[1250,860],[390,844]]){
    const p=await b.newPage({viewport:{width,height},hasTouch:width===390,isMobile:width===390})
    const problems=[]
    p.on('pageerror',err=>problems.push(err.message))
    p.on('request',r=>{if(r.url().startsWith('http')&&r.url()!==url)problems.push(r.url())})
    await p.goto(url)
    await p.context().setOffline(true)
    await p.evaluate(()=>document.fonts.ready)
    await p.waitForSelector('#export:enabled',{timeout:2500})
    console.log(width,await p.locator('#where').textContent(),await p.locator('#current').textContent())
    await p.screenshot({path:dir+'/workshop-'+width+'.png',fullPage:true})
    assert.equal(await p.locator('#pieces use').count(),6)
    await p.click('#farm summary')
    await p.fill('#county','1001')
    assert.ok(await p.locator('#find').isDisabled())
    await p.fill('#county','420')
    await p.click('#find')
    assert.equal(await p.inputValue('#i'),'-724')
    assert.equal(await p.inputValue('#j'),'-1519')
    assert.ok(await p.locator('#slot option[value="8"]').isDisabled())
    await p.fill('#county','1')
    await p.fill('#number','2')
    await p.click('#find')
    assert.equal(await p.textContent('#setting'),'Farm kitchen')
    assert.equal(await p.locator('#kinds button').count(),12)
    for(const [j,name] of ['stool','bench','fork','crate','trunk','broom','tub','sawhorse','mallet','bale','desk','pin'].entries()){
      await p.click('#'+name+'Btn')
      const slot=4+j%3
      assert.equal(await p.inputValue('#slot'),String(slot))
      assert.ok(await p.locator('#slot option[value="'+(slot+3)+'"]').isDisabled())
      assert.ok(await p.locator('#pilot use:last-child').evaluate(el=>el.getBBox().width>0))
      assert.equal(await p.locator('#pilot use:last-child').getAttribute('href'),'#'+name)
    }
    await p.fill('#name','work-0001-pin')
    assert.ok(await p.locator('#export').isDisabled())
    await p.fill('#name','field-pin')
    await p.fill('#x','1382');await p.fill('#z','7167')
    assert.ok(await p.locator('#export').isDisabled())
    await p.fill('#x','2550');await p.fill('#z','9600')
    assert.ok(await p.locator('#export').isEnabled())
    await p.click('#farm summary')
    await p.fill('#i','0');await p.fill('#j','0');assert.ok(await p.locator('#export').isDisabled())
    await p.selectOption('#preset','-9,-1');assert.ok(await p.locator('#export').isEnabled())
    await p.selectOption('#preset','3,11')
    await p.click('#forkBtn')
    assert.equal(await p.locator('#slot').inputValue(),'6')
    assert.ok(await p.locator('#slot option[value="9"]').isDisabled())
    await p.fill('#name','orchard-fork');assert.ok(await p.locator('#export').isDisabled())
    await p.fill('#name','bent-stool');await p.click('#stoolBtn')
    await p.fill('#x','-1600');await p.fill('#z','6000');assert.ok(await p.locator('#export').isDisabled())
    const map=await p.locator('#map').boundingBox()
    if(width===390)await p.touchscreen.tap(map.x+map.width*.72,map.y+map.height*.8)
    else {
      await p.mouse.move(map.x+map.width*.3,map.y+map.height*.5)
      await p.mouse.down()
      await p.mouse.move(map.x+map.width*.72,map.y+map.height*.8,{steps:5})
      await p.mouse.up()
    }
    assert.ok(await p.locator('#export').isEnabled())
    await p.locator('#yaw').press('End')
    const pending=p.waitForEvent('download')
    await p.click('#export')
    const dl=await pending
    await dl.saveAs(download+'/'+dl.suggestedFilename())
    const json=JSON.parse(readFileSync(download+'/'+dl.suggestedFilename()))
    console.log(json);assert.equal(json.kind,'stool');assert.equal(json.yaw,6282)
    console.log(execFileSync('python3',['tools/catalog.py','validate',download]).toString())
    assert.deepEqual(problems,[])
    await p.close()
  }
}finally{server.close();await b.close()}
