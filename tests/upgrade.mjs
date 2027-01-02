// Run after npm run build. BEFORE_DIST can point at an archived release to
// check a real save migration. Otherwise emulate its old cache-first policy.
import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {once} from 'node:events'
import {extname,join} from 'node:path'
import assert from 'node:assert/strict'

function load(directory){
  return new Map(readdirSync(directory).map(name=>['/'+name,readFileSync(join(directory,name))]))
}
const after=load(process.env.UPGRADE_DIST||'dist')
assert.ok(after.has('/explore.html')&&after.has('/arrival.js'),'Rebuild the launcher first')
function emulate(){
  const files=new Map(after)
  files.delete('/shipment.js')
  files.delete('/shipment.html')
  files.delete('/arrival.js')
  files.delete('/explore.html')
  files.set('/release.json',Buffer.from('{"revision":"previous"}'))
  const paths=['/',...Array.from(files.keys()).filter(p=>p!=='/sw.js'&&!p.endsWith('.txt'))]
  files.set('/sw.js',Buffer.from(`
    const paths=${JSON.stringify(paths)}
    self.oninstall=e=>e.waitUntil(caches.open('ftlc-garden-old').then(c=>c.addAll(paths)))
    self.onactivate=e=>e.waitUntil(self.clients.claim())
    self.onfetch=e=>{
      const path=new URL(e.request.url).pathname
      if(paths.includes(path))e.respondWith(caches.match(path))
    }`))
  return files
}
const before=process.env.BEFORE_DIST?load(process.env.BEFORE_DIST):emulate()
const csp="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml',
  '.woff2':'font/woff2','.wasm':'application/wasm','.webmanifest':'application/manifest+json','.json':'application/json'}
let serving=before,corrupt=false
const server=createServer((req,res)=>{
  const resource=req.url.split('?')[0]
  const path=resource==='/'?'/index.html':resource
  let data=serving.get(path)
  if(!data){res.writeHead(404);res.end();return}
  if(corrupt&&path==='/garden.wasm')data=data.subarray(0,33) // partial file with HTTP 200
  res.writeHead(200,{'Content-Type':types[extname(path)]||'text/plain','Cache-Control':'no-cache',
    'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff'})
  res.end(data)
})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const root='http://127.0.0.1:'+server.address().port+'/'
  const context=await browser.newContext({deviceScaleFactor:Number(process.env.SWIPE_SCALE||1),viewport:{width:390,height:844}})
  const failures=[]
  async function open(ctx,path='',offline=false){
    const page=await ctx.newPage()
    page.on('pageerror',e=>failures.push(e.message))
    const first=await page.goto(root+path,{waitUntil:'commit'})
    if(offline)assert.ok(first.fromServiceWorker())
    await page.waitForURL(root)
    await page.waitForFunction(()=>window.gardenProbe?.().ready&&!!navigator.serviceWorker.controller)
    return page
  }
  const release=page=>page.evaluate(async()=>(await fetch('/release.json')).json())
  const save=page=>page.evaluate(async()=>{
    const db=await new Promise((done,fail)=>{
      const req=indexedDB.open('ftlc-garden')
      req.onsuccess=()=>done(req.result)
      req.onerror=()=>fail(req.error)
    })
    const tx=db.transaction(['heads','previous','pending'])
    const read=name=>tx.objectStore(name).get('home:0')
    const head=read('heads'),prev=read('previous'),pending=read('pending')
    await new Promise((done,fail)=>{tx.oncomplete=done;tx.onabort=()=>fail(tx.error)})
    db.close()
    return {id:head.result.id,revision:head.result.revision,previous:prev.result?.id,pending:pending.result.id}
  })
  const old=await open(context)
  await old.locator('#pip').focus()
  await old.keyboard.press('Enter')
  await old.waitForFunction(()=>gardenProbe().s[40]>500)
  // Archived releases pause via their settings, current releases directly.
  await old.locator('#pause, #options').first().click()
  await old.waitForFunction(()=>document.querySelector('#sheet')?.open||document.querySelector('#pause[aria-pressed=true]'))
  await old.evaluate(()=>{window.originalGarden=document.querySelector('#garden')})
  const firstRelease=await release(old)
  const previous=await save(old)
  assert.ok(previous.revision>1&&previous.pending===previous.id)

  serving=after
  corrupt=true
  await old.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready
    await reg.update()
    const worker=reg.installing
    if(worker)await new Promise(done=>{
      const check=()=>{if(worker.state!=='installing')done()}
      worker.addEventListener('statechange',check)
      check()
    })
    if(reg.waiting)throw Error('Partial update installed')
  })
  assert.deepEqual(await release(old),firstRelease)
  assert.deepEqual(await save(old),previous)
  console.log('PASS truncated Wasm rejected, original release and save intact')

  corrupt=false
  // With an archive, also exercise the case where a background check has
  // already staged the release. The default run starts the install on arrival.
  if(process.env.BEFORE_DIST){
    await old.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
    await old.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting)
    assert.deepEqual(await release(old),firstRelease)
    console.log('PASS complete update waited without replacing a running visit')
  }
  const latest=JSON.parse(after.get('/release.json'))
  if(process.env.SHIPMENT_UPGRADE){
    const trial=await context.newPage()
    trial.on('pageerror',e=>failures.push(e.message))
    await trial.goto(root+'shipment.html?shipment=unseen')
    await trial.waitForURL(root+'?shipment=unseen')
    await trial.waitForFunction(()=>window.gardenProbe?.().ready&&gardenProbe().s[978]===1)
    assert.equal(await trial.evaluate(()=>gardenProbe().s[1360]),1)
    assert.deepEqual(await release(trial),latest)
    assert.deepEqual(await save(trial),previous)
    console.log('PASS first upgrade preserved the requested trial and left the home save unchanged')
    await trial.close()
  }
  const updated=await open(context,'explore.html')
  assert.deepEqual(await release(updated),latest)
  const loaded=await updated.evaluate(()=>gardenProbe())
  assert.ok(loaded.s.length===144&&loaded.s[40]>500&&loaded.session.revision>=previous.revision)
  assert.ok(await old.evaluate(()=>window.originalGarden===document.querySelector('#garden')&&Boolean(document.querySelector('#sheet')?.open||document.querySelector('#pause[aria-pressed=true]'))))
  console.log('PASS explicit launch upgraded on first navigation, restored trust, kept old tab open')

  await updated.locator('#brin').focus()
  await updated.keyboard.press('Enter')
  await updated.waitForFunction(()=>gardenProbe().s[56]>500)
  await updated.locator('#pause').click()
  const saved=await save(updated)
  assert.equal(saved.pending,saved.id)
  assert.ok(saved.revision>previous.revision&&saved.previous)
  await context.setOffline(true)
  const offline=await open(context,'explore.html',true)
  assert.equal(await offline.evaluate(()=>navigator.onLine),false)
  const resumed=await offline.evaluate(()=>gardenProbe())
  assert.ok(resumed.s[40]>500&&resumed.s[56]>500&&resumed.session.revision>=saved.revision)
  assert.deepEqual(await release(offline),latest)
  console.log('PASS offline launch restored the upgraded garden')
  await context.close()

  const fresh=await browser.newContext({deviceScaleFactor:Number(process.env.SWIPE_SCALE||1),viewport:{width:390,height:844}})
  const first=await open(fresh,'explore.html')
  assert.deepEqual(await release(first),latest)
  assert.equal(await first.evaluate(()=>gardenProbe().s[40]),500)
  assert.deepEqual(failures,[])
  console.log('PASS fresh launcher and first visit')
}finally{
  await browser.close()
  server.close()
}
