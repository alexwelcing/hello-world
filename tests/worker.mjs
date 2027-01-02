// Against the actual built /sim.js and /garden.wasm on a disposable origin.
// No app boot or service worker. The fault shim lives only in this test context.
import { chromium } from 'playwright-core'
import { instantiate } from '../engine/host.mjs'

const origin = process.env.BASE_URL || 'http://127.0.0.1:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
try {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  await page.route('**/worker-check', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.route('**/abort-once.js', route => route.fulfill({ contentType: 'application/javascript', body: `
    let fail = true
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function(value, key) {
      if (fail && this.name === 'pending' && value.kind === 'event') {
        fail = false
        throw new DOMException('Injected failure on final write', 'QuotaExceededError')
      }
      return put.call(this, value, key)
    }
    importScripts('/sim.js')
  ` }))
  await page.goto(new URL('/worker-check', origin).href)
  // Reach the den using the same reactor without waiting through the
  // approach in real time. Import this exact state into a fresh worker.
  const core = await instantiate(await (await page.request.get(origin + '/garden.wasm')).body())
  core.garden_init(42, 0)
  for (const [command, ticks] of [[49,180],[50,46],[51,138]])
    for (let i = 0; i < ticks * 3; i++) core.garden_step(i ? 0 : command)
  const size = core.garden_save()
  const den = Buffer.from(core.memory.buffer, core.garden_buffer(), size).toString('base64')
  const checks = await page.evaluate(async encoded => {
    const passed = []
    function check(ok, label) {
      if (!ok) throw Error(label)
      passed.push(label)
    }
    function client(url = '/sim.js') {
      const worker = new Worker(url)
      const messages = []
      worker.onmessage = ({ data }) => messages.push(data)
      function send(msg, predicate = d => d.type === 'state') {
        return new Promise((resolve, reject) => {
          const timeout = setTimeout(() => finish(null, Error('Worker timeout on ' + msg?.type)), 6000)
          function finish(reply, error) {
            clearTimeout(timeout)
            worker.removeEventListener('message', receive)
            if (error) reject(error)
            else resolve(reply)
          }
          function receive({ data }) {
            if (predicate(data)) finish(data)
            else if (data.type === 'error') finish(null, Error(data.message))
          }
          worker.onerror = e => finish(null, Error(e.message))
          worker.addEventListener('message', receive)
          if (msg) worker.postMessage(msg)
        })
      }
      const paused = hidden => send({ type: 'pause', hidden }, m => m.paused === hidden)
      const snapshot = async () => (await send({ type: 'export' }, m => m.type === 'export')).bytes
      return { send, paused, snapshot, messages, stop: () => worker.terminate() }
    }
    const main = client()
    const start = await main.send({ type: 'init' })
    check(start.s.length === 144 && start.morph.every(m => m.length === 30), 'T49 • pose and recipe')
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('ftlc-garden')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    function read(store = 'heads', key = 'home:0') {
      return new Promise((resolve, reject) => {
        const req = db.transaction(store).objectStore(store).get(key)
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
    }
    await main.send(null, m => m.s?.[0] >= 2)
    const paused = await main.paused(true)
    const bytes = await main.snapshot()
    await new Promise(done => setTimeout(done, 270))
    const resumed = await main.paused(false)
    check(paused.s[0] === resumed.s[0] && paused.s[1] === resumed.s[1], 'WEB-07 • hidden time adds zero motor steps')
    await main.send(null, m => m.s?.[0] > resumed.s[0])
    await main.paused(true)
    const restored = await main.send({ type: 'import', bytes })
    const saved = await read()
    check(restored.s[0] === paused.s[0] && saved.bytes.byteLength === 131584, 'P04 • explicit restore and full envelope')
    const error = m => m.type === 'error'
    const damaged = bytes.slice(0)
    new Uint8Array(damaged)[1024] ^= 1
    await main.send({ type: 'import', bytes: damaged }, error)
    await main.send({ type: 'import', bytes: bytes.slice(0, -1) }, error)
    const after = new Uint8Array(await main.snapshot())
    check((await read()).id === saved.id && new Uint8Array(bytes).every((b, i) => b === after[i]),
      'WEB-15 • incompatible import preserves durable and active bytes')

    const other = client()
    for (const flags of [1, 2, 4]) {
      const state = await other.send({ type: 'init', flags, hidden: true })
      await other.send({ type: 'import', bytes }, error)
      check(state.s[3] === flags && (await read('heads', 'home:' + flags)).revision === 1,
        'SHOAL-03 • independent condition ' + flags + ' rejects foreign history')
    }
    await other.send({ type: 'init', rehearsal: true, hidden: true })
    const practice = await read('heads', 'practice:0')
    const fresh = await other.send({ type: 'init', rehearsal: true, hidden: true })
    check(fresh.s[0] === 0 && fresh.revision === practice.revision + 1 && (await read()).id === saved.id,
      'P04 • rehearsal leaves the home garden intact')
    other.stop()

    const writer = client('/abort-once.js')
    await writer.send({ type: 'init' })
    const failed = await writer.send({ type: 'input', intent: 1 }, error)
    check(failed.retryable && !writer.messages.some(m => m.s?.[4] === 1) &&
      (await read()).id === saved.id && (await read('pending')).id === saved.id,
      'WEB-09 • last write aborted, transaction rolled back, no visible offer')
    check((await writer.snapshot()).byteLength === bytes.byteLength, 'P04 • unsaved candidate remains exportable')
    const accepted = await writer.send({ type: 'retry' }, m => m.events & 4)
    writer.stop() // no suspend, no unload, no further step
    const head = await read()
    check(head.revision === accepted.revision && head.parent === saved.id &&
      (await read('previous')).id === saved.id && (await read('pending')).id === head.id &&
      head.trace.at(-2) === 1, 'WEB-08 • one acknowledged offer, pending operation and prior revision')
    await main.paused(false)
    const stale = await main.send({ type: 'input', intent: 3 }, error)
    check(stale.stale && !stale.retryable && (await read()).id === head.id, 'P04 • competing writer cannot overwrite a newer head')
    main.stop()
    const reload = client()
    const next = await reload.send({ type: 'init', hidden: true })
    check(next.s[4] === 1 && next.s[0] === head.tick && next.s[1] === head.substep &&
      next.events === 0 && next.revision === head.revision, 'WEB-08 • forced worker termination restores offer once')
    reload.stop()

    // A farm walk exercises both packet sizes, including a mid-flight body.
    // Use a separate rehearsal journal so the interrupted offer stays intact.
    const farm = client()
    await farm.send({ type: 'init', rehearsal: true })
    const entered = await farm.send({ type: 'input', intent: 54 }, m => m.s?.[144] === 2)
    const impulse = 0x28000000 | (30 << 18) | (256 << 9) | 352
    const moving = await farm.send({ type: 'input', intent: impulse }, m => m.events & 4)
    const thrown = await read('heads', 'practice:0')
    check(entered.s.length === 336 && entered.s[208] > 0 && moving.s[148] > 0 && moving.s[149] > 0 &&
      thrown.trace.at(-2) === impulse && thrown.bytes.byteLength === 133120 + 540,
      'Physics • impulse, velocity and trace persisted before display')
    farm.stop()
    const reader = client()
    await reader.send({ type: 'init', rehearsal: true, hidden: true })
    const landed = await reader.send({ type: 'import', bytes: thrown.bytes })
    const same = async source => {
      const now = new Uint8Array(await reader.snapshot())
      return now.length === source.byteLength && new Uint8Array(source).every((v, i) => now[i] === v)
    }
    check(moving.s.slice(144).every((v, i) => v === landed.s[144+i]) && await same(thrown.bytes),
      'Physics • fresh worker restores all physical fields and exact bytes')
    const bad = thrown.bytes.slice(0)
    new Uint8Array(bad)[bad.byteLength-1] ^= 1
    await reader.send({ type: 'import', bytes: bad }, error)
    await reader.send({ type: 'import', bytes: thrown.bytes.slice(0, 131584) }, error)
    check((await read('heads', 'practice:0')).revision === landed.revision && await same(thrown.bytes),
      'Physics • damaged or truncated trailer preserves both heads')
    const handled = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0)).buffer
    const inside = await reader.send({ type: 'import', bytes: handled })
    check(handled.byteLength === 133120 && inside.s.length === 336 && inside.s[208] === 1 &&
      inside.s[115] === 6 && await same(handled), 'Handling • den import publishes full state and exact bytes')
    const broken = handled.slice(0)
    new Uint8Array(broken)[132108] ^= 1
    await reader.send({ type: 'import', bytes: broken }, error)
    await reader.send({ type: 'import', bytes: handled.slice(0, 132096) }, error)
    check((await read('heads', 'practice:0')).revision === inside.revision && await same(handled),
      'Handling • damaged HAND and truncated schema 4 preserve both heads')
    await reader.paused(false)
    const go = intent => reader.send({ type: 'input', intent }, m => m.events & 4)
    const leaving = await go(0x30000001)
    const nudged = await go(0x36000000 | (30 << 18) | (256 << 9) | 352)
    const back = await go(0x30000002)
    await reader.paused(true)
    check(leaving.s[209] === 1 && nudged.s[265] > 0 && nudged.s[238] === 0 && back.s[209] === 0,
      'Handling • worker forwards travel requests and preserves the deck fork identity')
    const prior = await reader.send({ type: 'import', bytes: thrown.bytes })
    check(prior.s.length === 336 && prior.s[144] === 2 && await same(thrown.bytes),
      'Handling • return to the farm restores the prior object set')
    const old = await reader.send({ type: 'import', bytes })
    check(old.s.length === 144 && await same(bytes) && (await read()).id === head.id,
      'Physics • returning to a v1 snapshot clears the rehearsal bodies')
    const order=(c,intent,serial,site)=>c.send({type:'market',intent,serial,site},m=>m.type==='marketResult')
    const call=(c,intent,serial,site)=>c.send({type:'household',intent,serial,site},m=>m.type==='householdResult')
    check(!(await order(reader,90,0)).accepted,'Mercy • rehearsal cannot start the county clock')
    reader.stop()
    const clerk=client()
    await clerk.send({type:'init',hidden:true})
    await clerk.send({type:'import',bytes})
    check(!(await order(clerk,90,0)).accepted,'Mercy • background orders rejected')
    await clerk.paused(false)
    check((await order(clerk,90,0)).accepted,'Mercy • the counter opens on a live clock')
    const sale=await order(clerk,101,1)
    const receipt=await read()
    const duplicate=await order(clerk,101,1)
    const later=await clerk.send(null,m=>m.s?.[0]>receipt.tick+3)
    check(sale.accepted&&receipt.kind==='market'&&!duplicate.accepted&&duplicate.stale&&later.s[612]===2&&later.s[73]===1&&later.s[74]===6,
      'Mercy • one live sale commits, a stale double-tap cannot spend twice, and the clock advances')
    const page=await clerk.send({type:'survey',ticket:1,county:11,number:2},m=>m.type==='survey'&&m.ticket===1)
    const farmFrame=await clerk.send({type:'input',intent:page.addresses[1]},m=>m.s?.[816]===11)
    const state=farmFrame.s
    check(state.length===960&&state[718]===1&&state[952]===1&&state[849]===page.addresses[1],
      'Home • the native household and address arrive with the county')
    const good=state.slice(821,825).findIndex(q=>(q>>8)===0)
    check(good>=0,'Road • a reachable local shelf has stock')
    const price=state[821+good]&255
    check(!(await order(clerk,130+good,state[612],12)).accepted&&
          !(await order(clerk,130+good,state[612])).accepted,
      'Road • wrong-county and missing-county releases are ignored')
    const purchase=await order(clerk,130+good,state[612],11)
    const shelf=clerk.messages.findLast(m=>m.type==='state').s
    check(purchase.accepted&&shelf[70+good]===state[70+good]+1&&shelf[817+good]===state[817+good]-1&&
      shelf[74]===state[74]-price&&shelf[829]===state[829]+price,
      'Road • one purchase moves one lot and the quoted cash exactly once')
    const finalShelf=(await clerk.paused(true)).s
    clerk.stop()
    const reopened=client()
    const stock=(await reopened.send({type:'init',hidden:true})).s
    check(stock.length===960&&stock.slice(592).every((n,i)=>n===finalShelf[i+592]),
      'Road • market, travelers and local stores survive a worker restart')
    check(!(await call(reopened,141,stock[953],stock[849])).accepted,
      'Home • a hidden farm cannot spend visitor supplies')
    await reopened.paused(false)
    const bid=stock[825+good]&255
    const resale=await order(reopened,134+good,stock[612],11)
    const settled=reopened.messages.findLast(m=>m.type==='state').s
    check(resale.accepted&&settled[70+good]===state[70+good]&&settled[817+good]===state[817+good]&&
      settled[74]===stock[74]+bid&&settled[829]===stock[829]-bid,
      'Road • selling back the same lot transfers exactly the bid from the county')
    const yard=settled[849],serial=settled[953]
    check(!(await call(reopened,141,serial,page.addresses[0])).accepted&&
          !(await call(reopened,141,serial)).accepted&&
          !(await call(reopened,130,serial,yard)).accepted&&
          !(await order(reopened,141,settled[612],yard)).accepted,
      'Home • another yard in this county and crossed market commands are rejected')
    const gift=await call(reopened,141,serial,yard)
    const echo=await call(reopened,141,serial,yard)
    const shared=reopened.messages.findLast(m=>m.type==='state').s
    check(gift.accepted&&!echo.accepted&&echo.stale&&shared[70]===settled[70]-1&&shared[953]!==serial,
      'Home • a fruit offered to a farm resident is debited only once')
    const hello=await call(reopened,149,shared[953],yard)
    const kin=(await reopened.paused(true)).s
    check(hello.accepted&&kin[859]===1&&kin[860]===3,
      'Home • Brin can greet the other worker independently')
    const homeBytes=await reopened.snapshot()
    const packet=new DataView(homeBytes)
    check(packet.getUint32(4,true)===9&&packet.getUint32(147452,true)===0x31474953&&packet.getUint32(142848,true)===0x454d4f48,
      'Home • the worker exports schema 9 with shipment and HOME records')
    reopened.stop()
    const family=client()
    const again=(await family.send({type:'init',hidden:true})).s
    check(again.slice(848).every((n,i)=>n===kin[i+848])&&again[70]===kin[70],
      'Home • actions, pantry and relationships survive an IndexedDB restart')
    await family.paused(false)
    await family.send({type:'input',intent:55},m=>m.s?.[120]===0)
    check(!(await call(family,141,again[953],yard)).accepted,
      'Home • no off-site gift after leaving the yard')
    const revisit=(await family.send({type:'input',intent:yard},m=>m.s?.[849]===yard)).s
    check(revisit[851]===2&&revisit[953]!==again[953],
      'Home • the same family records the second visit and refreshes its offers')
    await family.send({type:'input',intent:55},m=>m.s?.[120]===0)
    const post=(intent,serial,site=0)=>family.send({type:'post',intent,serial,site},m=>m.type==='postResult')
    check((await post(152,0)).accepted&&(await read()).kind==='post',
      'Mail • breaking the seal commits before acknowledgement')
    check(!(await post(157,0)).accepted&&!(await post(157,1,yard)).accepted&&
      (await post(157,1)).accepted&&!(await post(157,1)).accepted,
      'Mail • stale envelope, old yard and duplicate touches are ignored')
    await family.paused(true)
    check(!(await post(157,2)).accepted,'Mail • hidden letters cannot be switched')
    family.stop()
    const postman=client()
    const letter=(await postman.send({type:'init',hidden:true})).s
    check(letter.length===978&&letter[960]===3&&letter[965]===2&&letter[972]===1&&letter[967]>0,
      'Mail • the active local request and address survive an IndexedDB restart')
    postman.stop()
    db.close()
    return passed
  }, den)
  console.log(browser.version(), checks.length + ' worker checks passed')
  for (const check of checks) console.log('  ' + check)
} finally {
  await browser.close()
}
