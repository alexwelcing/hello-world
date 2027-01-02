// Verify the planning plate and data. No in-game scenario is exercised here.
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { validSnapshotSize } from '../../src/journal.js'

const here = import.meta.dirname
const tools = resolve(process.env.TOOLS || join(here, '../../../scratch/toolchain/ftlc/build'))
const dir = mkdtempSync(join(tmpdir(), 'ftlc-camps-'))
const engine = join(here, '../../engine')
const core = readFileSync(join(engine, 'Makefile'), 'utf8').match(/^CORE := (.+)$/m)[1].split(/\s+/)
const html = readFileSync(join(here, 'field-study.html'), 'utf8')
try {
  const scout = join(dir, 'scout')
  execFileSync(join(tools, 'stage1'), ['-std=c23', '-O2', '-Wall', '-Wextra', ...core,
    join(here,'scout.c'), '-lm', '-o', scout], {cwd:engine})
  const site = JSON.parse(execFileSync(scout))
  assert.deepEqual(site, JSON.parse(html.match(/id="survey">([\s\S]*?)<\/script>/)[1]))
  assert.equal(site.marks.length, 1)
  assert.equal(site.anchors.filter(([x,z]) => x>=0 && x<=30 && z>=0 && z<=30).length, 0)
  assert.ok(site.trail.every(([x]) => x === 4))
  assert.equal(Math.min(...site.cm.flat()),421)
  assert.equal(Math.max(...site.cm.flat()),635)
  console.log('FTLC data match', site.leg, site.metresLeft, 'm left')
} finally {
  rmSync(dir, {recursive:true, force:true})
}

// The first playable yard uses a smaller 4,092-byte extension than the study.
for(let n=0;n<=4096;n++) {
  assert.ok(validSnapshotSize(143360+n*648))
  assert.ok(validSnapshotSize(147452+n*648))
  assert.equal(validSnapshotSize(208892+n*648),false)
}
console.log('4,097 v7 and v8 lengths accepted, superseded proposal rejected')

const browser = await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium'})
try {
  const page = await browser.newPage({hasTouch:true})
  const problems=[]
  page.on('pageerror',e=>problems.push(e.message))
  page.on('request',r=>problems.push(r.url()))
  await page.setContent(html)
  for(const [width,height] of [[320,640],[390,844],[768,1024],[850,690],[1200,840]]){
    await page.setViewportSize({width,height})
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth &&
      [...document.querySelectorAll('button,input')].every(node=>node.getBoundingClientRect().height >= 44)))
  }
  await page.setViewportSize({width:390,height:844})
  await page.locator('#time').evaluate(node=>{node.value=160;node.dispatchEvent(new Event('input'))})
  const results=[]
  for(const n of [24,48,96,192]){
    const row=[]
    await page.getByRole('button',{name:String(n),exact:true}).tap()
    for(const [i,name] of ['Walk past','Rush the gap','Hush the iron','Throw fruit'].entries()){
      await page.getByRole('button',{name,exact:true}).tap()
      const values=await page.evaluate(()=>({
        valid:frames.length===241 && frames.every(f=>f.bodies.length===size &&
          f.bodies.every(b=>clear(...b.p)) && [f.gate,f.close,f.awake].every(k=>k>=0&&k<=size)),
        time:Number($('time').value),gate:Number($('gate').textContent),awake:Number($('awake').textContent)
      }))
      assert.ok(values.valid)
      assert.equal(values.time,160)
      assert.equal(values.awake,[0,n,n/3,n][i])
      row.push(values.gate)
    }
    results.push([n,...row])
  }
  assert.deepEqual(results[1],[48,0,37,0,10])
  console.log('48-body gate counts verified. All 16 sketches at 16 s',results)
  const slider=page.locator('#time'),play=page.locator('#play')
  await slider.press('End')
  await play.tap()
  await page.waitForFunction(()=>Number(document.querySelector('#time').value)>0&&Number(document.querySelector('#time').value)<240)
  await play.tap()
  const paused=await slider.inputValue()
  await page.waitForTimeout(210)
  assert.equal(await slider.inputValue(),paused)
  assert.deepEqual(problems,[])
  console.log('Offline Chromium layout, touch, keyboard, restart and pause passed')
} finally {
  await browser.close()
}
