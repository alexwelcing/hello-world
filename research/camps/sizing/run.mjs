import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { strict as assert } from 'node:assert'
import { instantiate } from '../../../engine/host.mjs'

const dir = import.meta.dirname
const tools = resolve(process.env.TOOLS || join(dir, '../../../../scratch/toolchain/ftlc/build'))
const tmp = mkdtempSync(join(dir, '.run-'))
const source = ['-std=c23', '-Wall', '-Wextra', join(dir, 'pairs.c')]
const native = join(tmp, 'native'), wasm = join(tmp, 'pairs.wasm')
const p95 = a => a.sort((x, y) => x - y)[Math.ceil(a.length * .95) - 1].toFixed(2)
try {
  execFileSync(join(tools, 'stage1'), [...source, '-O3', '-o', native])
  execFileSync(join(tools, 'cross-wasm32-wasi'), [...source, '-Os', '-mexec-model=reactor',
    '-Wl,--max-memory=16384000,-z,stack-size=8388608',
    ...['place','scan','pairs','near_count','grid_bytes'].map(s => '-Wl,--export=' + s),
    '-o', wasm])
  const api = await instantiate(readFileSync(wasm))
  const lines = execFileSync(native, [], {encoding:'utf8', maxBuffer: 2**22}).trim().split('\n')
  assert.equal(Number(lines.shift()), api.grid_bytes())
  const memory = api.memory.buffer.byteLength
  console.log(process.version, process.platform, process.arch, 'grid bytes', api.grid_bytes(), 'reactor bytes', memory)
  const groups = new Map()
  let reference
  for (const line of lines) {
    const [n, gate, tick, grid, pairs, hits, sig, us] = line.split(' ').map(Number)
    if (!grid) {
      api.place(n, gate, tick)
      reference = [hits, sig]
      assert.equal(pairs, n * (n - 1) / 2)
    } else assert.deepEqual([hits, sig], reference)
    const start = performance.now()
    const result = api.scan(n, grid)
    const elapsed = (performance.now() - start) * 1000
    assert.deepEqual([api.pairs(), api.near_count(), result >>> 0], [pairs, hits, sig])
    if (tick < 200) continue
    const id = [n, gate ? 'gate' : 'yard', grid ? 'grid' : 'all'].join(' ')
    if (!groups.has(id)) groups.set(id, { candidates:0, hits:0, c:[], w:[] })
    const group = groups.get(id)
    group.candidates += pairs
    group.hits += hits
    group.c.push(us)
    group.w.push(elapsed)
  }
  assert.equal(api.memory.buffer.byteLength, memory)
  assert.equal(groups.size, 16)
  console.log('N layout method meanPairs meanNear nativeP95_us wasmP95_us')
  for (const [id, g] of groups) {
    assert.equal(g.c.length, 1000)
    console.log(id, (g.candidates / 1000).toFixed(1), (g.hits / 1000).toFixed(1), p95(g.c), p95(g.w))
  }
} finally {
  rmSync(tmp, { recursive:true, force:true })
}
