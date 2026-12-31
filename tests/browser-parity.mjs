// Run `make -C engine test` first. No HTTP server or game UI required.
// The schedules below are synthetic presentation clocks, not measured FPS.
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const path = 'test-results/browser-parity.json'
const snapshot = 512 + 2 * 65536
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const report = { checks: ['C03', 'GCP-01', 'WEB-13', 'WEB-16', 'WEB-17'], passed: false }
mkdirSync('test-results', { recursive: true })
let browser
try {
  const wasm = readFileSync('engine/build/garden.wasm')
  const fixture = readFileSync('engine/build/fixture.bin')
  const native = readFileSync('engine/build/native.bin')
  if (fixture.length !== 3000 * 8 || native.length !== 10 * snapshot) {
    throw Error('Expected 3,000 ordered input/record pairs and ten native checkpoints.')
  }
  const tools = spawnSync('make', ['-s', '-C', 'engine', 'versions'], { encoding: 'utf8' })
  report.toolchains = tools.status === 0
    ? tools.stdout.trim().split('\n').map(s => s.replace(/  .*\/(stage1|cross-wasm32-wasi)$/, '  $1')) : null
  report.nativeSHA256 = hash(readFileSync('engine/build/garden'))
  report.wasm = { sha256: hash(wasm), bytes: wasm.length, gzipBytes: gzipSync(wasm).length }
  report.fixture = { sha256: hash(fixture), seed: 42, flags: 0, inference: false,
    schema: native.readUInt32LE(4), policy: native.readUInt32LE(16), model: native.readUInt32LE(20) }
  report.reference = Array.from({ length: 10 }, (_, i) => ({
    tick: 100 * (i + 1), sha256: hash(native.subarray(i * snapshot, (i + 1) * snapshot)),
  }))
  const bundle = await build({ entryPoints: ['engine/host.mjs'], bundle: true, write: false,
    format: 'iife', globalName: 'reactorHost', target: 'es2020' })
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  report.chromium = browser.version()
  const page = await browser.newPage()
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const result = await page.evaluate(async ({ binaries, snapshot }) => {
    const [bytes, fixture, reference] = binaries.map(s => Uint8Array.from(atob(s), c => c.charCodeAt(0)))
    const input = new DataView(fixture.buffer)
    const elapsed = start => Math.round((performance.now() - start) * 10) / 10
    const t0 = performance.now()
    const module = await WebAssembly.compile(bytes)
    const stats = {
      compileMs: elapsed(t0),
      imports: WebAssembly.Module.imports(module), exports: WebAssembly.Module.exports(module),
      calls: {}, schedules: [],
    }
    // Ignore derived checksums only while naming a more useful divergent
    // payload field. Checksum-only differences also fail the comparison.
    function firstDifference(actual, base) {
      let checksum = -1
      for (let j = 0; j < snapshot; j++) {
        if (actual[j] === reference[base + j]) continue
        const local = j < 512 ? j : (j - 512) % 65536
        if (local < 12 || local >= 16) return j
        if (checksum < 0) checksum = j
      }
      return checksum
    }
    for (const hz of [30, 60, 120]) {
      const startup = [], replayCalls = []
      let calls = startup
      const start = performance.now()
      const core = await reactorHost.instantiate(module, name => {
        stats.calls[name] = (stats.calls[name] ?? 0) + 1
        calls.push(name)
      })
      calls = replayCalls
      core.garden_init(42, 0)
      const run = { hz, instantiateAndInitMs: elapsed(start), startup, replayCalls,
        memoryStartBytes: core.memory.buffer.byteLength, ticksMatched: [], frames: 50 * hz }
      stats.schedules.push(run)
      let motors = 0, commits = 0, decisions = 0
      const playbackStart = performance.now()
      for (let frame = 1; frame <= run.frames; frame++) {
        // Rational time gives 2, 1 or alternating 0/1 motors per frame.
        while ((motors + 1) * hz <= frame * 60) {
          const intent = input.getUint32(motors * 8, true)
          const record = input.getUint32(motors * 8 + 4, true)
          motors++
          const fail = details => ({ ...stats, divergence: {
            hz, frame, motor: motors, tick: core.garden_get(0), intent, record, ...details,
          } })
          if (intent === 6 && !core.garden_visit()) return fail({ field: 'world.visit' })
          const events = core.garden_replay(intent === 6 ? 0 : intent, record)
          if (events < 0) return fail({ field: 'world.record', actualRecord: core.garden_record() >>> 0 })
          if (events & 1) commits++
          if (events & 2) decisions++
          if (motors % 300) continue
          const size = core.garden_save()
          if (size !== snapshot) return fail({ field: 'world.size', size })
          const actual = new Uint8Array(core.memory.buffer, core.garden_buffer(), size)
          const base = (motors / 300 - 1) * snapshot
          const offset = firstDifference(actual, base)
          if (offset >= 0) return fail({ offset, actual: actual[offset], expected: reference[base + offset] })
          run.ticksMatched.push(core.garden_get(0))
        }
        // Sample the renderer interface at this schedule, including frames
        // without a simulation step. Reads must never advance state.
        for (let field = 0; field < 64; field++) core.garden_get(field)
      }
      run.replayAndReadMs = elapsed(playbackStart)
      run.memoryEndBytes = core.memory.buffer.byteLength
      Object.assign(run, { motors, commits, decisions })
      if (replayCalls.length || run.memoryEndBytes !== run.memoryStartBytes) {
        return { ...stats, divergence: { hz, field: replayCalls.length ? 'host calls' : 'memory growth' } }
      }
      if (motors !== 3000 || commits !== 1000 || decisions !== 200 ||
          run.ticksMatched.some((tick, i) => tick !== 100 * (i + 1))) {
        return { ...stats, divergence: { hz, field: 'clock' } }
      }
    }
    return stats
  }, { binaries: [wasm, fixture, native].map(b => b.toString('base64')), snapshot })
  Object.assign(report, result)
  if (report.divergence) {
    const mismatch = report.divergence
    if (Number.isInteger(mismatch.offset)) {
      mismatch.field = execFileSync('engine/build/garden', ['field', String(mismatch.offset)], { encoding: 'utf8' })
    }
    throw Error('Replay stopped at first divergence ' + JSON.stringify(mismatch))
  }
  report.passed = true
  console.log('C03 WEB-13/16/17 GCP-01 PASS Chromium', report.chromium,
    '• 10 native byte matches per synthetic presentation schedule (30/60/120 Hz) •', path)
} catch (error) {
  report.failure = error.message
  throw error
} finally {
  writeFileSync(path, JSON.stringify(report, null, 2) + '\n')
  await browser?.close()
}
