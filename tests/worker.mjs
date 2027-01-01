// Against the actual built /sim.js and /garden.wasm on a disposable origin.
// No app boot or service worker. The fault shim lives only in this test context.
import { chromium } from 'playwright-core'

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
  const checks = await page.evaluate(async () => {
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
    check(entered.s.length === 208 && moving.s[148] > 0 && moving.s[149] > 0 &&
      thrown.trace.at(-2) === impulse && thrown.bytes.byteLength === 132096,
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
    const old = await reader.send({ type: 'import', bytes })
    check(old.s.length === 144 && await same(bytes) && (await read()).id === head.id,
      'Physics • returning to a v1 snapshot clears the rehearsal bodies')
    reader.stop()
    db.close()
    return passed
  })
  console.log(browser.version(), checks.length + ' worker checks passed')
  for (const check of checks) console.log('  ' + check)
} finally {
  await browser.close()
}
