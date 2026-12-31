// Run *after* testing the clean revision. Snapshot these exact bytes, without
// passing the checkout or any developer credentials to the build service.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
const digest = data => createHash('sha256').update(data).digest('hex')
function read(name) {
  const path = join(root, name)
  assert.ok(lstatSync(path).isFile(), 'Expected a regular file at ' + name)
  return readFileSync(path)
}

assert.ok(lstatSync(join(root, 'dist')).isDirectory())
assert.ok(lstatSync(join(root, 'tools')).isDirectory())
const meta = read('dist/release.json')
const release = JSON.parse(meta)
assert.equal(release.dirty, false, 'Build a clean revision before packaging')
assert.equal(release.revision, git('rev-parse', 'HEAD'), 'Rebuild and retest this revision')
assert.equal(git('status', '--porcelain'), '', 'Uncommitted changes')
for (const file of ['index.html', 'garden.js', 'garden.wasm', 'sim.js']) {
  assert.ok(Object.hasOwn(release.assets, file), 'Incomplete release, missing ' + file)
}
const files = new Map([['dist/release.json', meta], ['dist/sw.js', read('dist/sw.js')]])
for (const [name, expected] of Object.entries(release.assets)) {
  assert.match(name, /^[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(html|css|js|wasm|woff2|json|webmanifest|svg|txt)$/)
  const path = 'dist/' + name
  assert.ok(!files.has(path), 'Duplicate asset ' + name)
  const body = read(path)
  assert.equal(digest(body), expected, 'Modified release asset ' + name)
  files.set(path, body)
}
assert.equal(readdirSync(join(root, 'dist')).length, files.size, 'Unexpected files in dist')
files.set('tools/serve.mjs', read('tools/serve.mjs'))
files.set('Dockerfile', read('deploy/Dockerfile'))
files.set('.dockerignore', read('deploy/.dockerignore'))
const checks = [...files].map(([name, bytes]) => digest(bytes) + '  ' + name + '\n').join('')
files.set('tested.sha256', checks)

const context = mkdtempSync(join(root, 'deploy', '.context-'))
for (const folder of ['dist', 'tools']) mkdirSync(join(context, folder), { mode: 0o755 })
for (const [name, bytes] of files) writeFileSync(join(context, name), bytes, { mode: 0o644, flag: 'wx' })
console.log(JSON.stringify({ context, candidate: digest(checks), revision: release.revision }))
