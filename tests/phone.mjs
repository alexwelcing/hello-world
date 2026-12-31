// Run against the deployed site from an allowed network, or against npm start
// with --local. A new browser context has no saved games or login cookies.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const local=process.argv.includes('--local')
const origin=local ? 'http://127.0.0.1:'+(process.env.PORT||4173) : 'https://ftlc-garden-dev.web.app'
const proxy=local ? undefined : process.env.HTTPS_PROXY || process.env.https_proxy
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader'],
  ...(proxy ? {proxy:{server:proxy}} : {})
})
try {
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const response=await page.goto(origin+'/',{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200)
  assert.equal(page.url(),origin+'/')
  if(!local)assert.match(response.headers()['x-robots-tag']||'',/noindex/)
  const manifest=await context.request.get(origin+'/release.json',{maxRedirects:0})
  assert.equal(manifest.status(),200)
  const release=await manifest.json()
  assert.equal(release.dirty,false)
  const expected=process.env.EXPECT_REVISION
  if(expected)assert.equal(release.revision,expected)
  for(const [name,expectedHash] of Object.entries(release.assets)){
    assert.match(name,/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/)
    const asset=await context.request.get(origin+'/'+name,{maxRedirects:0})
    assert.equal(asset.status(),200,name)
    if(name==='garden.wasm')assert.match(asset.headers()['content-type'],/^application\/wasm/)
    const bytes=await asset.body()
    assert.equal(createHash('sha256').update(bytes).digest('hex'),expectedHash,name)
    if(process.argv.includes('--compare-dist'))assert.deepEqual(bytes,readFileSync('dist/'+name),name)
  }
  console.log('PASS anonymous page and release hashes',release.revision)
  await page.getByRole('button',{name:'Offer reed'}).tap()
  await page.getByRole('button',{name:'Next visit'}).waitFor({timeout:30000})
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  console.log('PASS Pip caught the seed and offline cache is ready')
  await context.setOffline(true)
  const second=await page.reload()
  assert.equal(second.fromServiceWorker(),true)
  await page.locator('#visit').getByText('Visit 2').waitFor()
  await page.locator('#caption').filter({hasText:'Brin caught it with a different reed!'}).waitFor({timeout:30000})
  assert.deepEqual(errors,[])
  console.log('PASS offline return and Brin caught the seed')
}finally{
  await browser.close()
}
