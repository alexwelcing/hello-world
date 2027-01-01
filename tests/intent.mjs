import test from 'node:test'
import assert from 'node:assert/strict'
import { TouchRing, PadAnchors, bindIntent } from '../src/intent.js'

const close = (a, b) => assert.ok(Math.abs(a - b) < 0.01, a + ' vs ' + b)

test('Spec 6 F1 • 240 Hz finite differences, first edge and dt clamps', () => {
  const ring = new TouchRing()
  const s = ring.samples
  for (const [x, ms] of [4, 8.2, 12.3, 16.5].entries()) ring.push(0, x, -x, ms, 9)
  assert.equal(s.buffer.byteLength, 4128)
  assert.equal(ring.heads[0], 4)
  assert.deepEqual([...s.slice(2, 6)], [0, 0, 0, 0])
  close(s[10], 1000 / 4.2)
  close(s[11], -1000 / 4.2)
  close(s[12], s[10] * 1000 / 4.2)
  close(s[20], (s[18] - s[10]) * 1000 / 4.1)
  assert.equal(s[ring.push(0, 4, 0, 16.5, 10) + 7], 1)
  assert.equal(s[ring.push(0, 4, 0, 470, -1) + 7], 64)
  const next = ring.push(0, 7, 4, 484, 2)
  assert.deepEqual([...s.slice(next + 2, next + 6)], [0, 0, 0, 0])
})

test('Spec 6 F1 • 528 B frame, binary16 padding, held bits and chronological wrap', () => {
  // Same packet on a nonisolated origin and on two views of a shared ring.
  for (const buffer of [new ArrayBuffer(4128), new SharedArrayBuffer(4128)]) {
    const writer = new TouchRing(buffer)
    const reader = new TouchRing(buffer)
    for (let i = 1; i <= 3; i++) writer.push(0, i, 0, i, 9)
    writer.push(1, 52, 58, 4, 9.6)
    const packet = reader.snapshotFramePacket(1)
    const bytes = new DataView(packet)
    const field = (i, j) => bytes.getUint16(16 + i * 16 + j * 2, true)
    assert.equal(packet.byteLength, 528)
    assert.deepEqual([...new Uint32Array(packet, 0, 4)], [1, 3, 3, 1])
    for (let i = 0; i < 13; i++) {
      assert.equal(field(i, 0), 0)
      assert.equal(field(i, 6), 0xbc00) // -1
      assert.equal(field(i, 7), 0x4c2b) // nearest half to 16.67
    }
    assert.deepEqual([13, 14, 15].map(i => field(i, 0)), [0x3c00, 0x4000, 0x4200])
    assert.equal(field(14, 4), 0x7bff) // finite saturated acceleration
    assert.equal(field(31, 6), 0x48cd) // +9.6
    writer.push(1, 52, 58, 5, 0)
    for (let i = 4; i <= 80; i++) writer.push(0, i, 0, i, 2)
    reader.snapshotFramePacket(2, packet)
    assert.equal(bytes.getUint32(4, true), 1)
    assert.equal(field(31, 6), 0xbc00)
    assert.equal(field(0, 0), 0x5410) // 65
    assert.equal(field(15, 0), 0x5500) // 80
  }
})

test('Spec 6 F2 • CPU origin, 21 mm excursion ratchet and inward snap', () => {
  const anchor = new PadAnchors()
  const a = anchor.values
  assert.equal(a.byteLength, 48)
  assert.equal(anchor.evolve(0, 40, 50, 0, 0, true), 0)
  assert.equal(anchor.evolve(0, 71, 50, 200, 0, true), 21)
  assert.equal(a[0], 50)
  anchor.evolve(1, 40, 50, 0, 0, true)
  anchor.evolve(1, 58, 50, -260, 0, true)
  assert.equal(a[2], 44.5)
  assert.equal(anchor.mask[0], 3)
  anchor.evolve(0, 71, 50, 0, 0, false)
  assert.equal(anchor.mask[0], 2)
  assert.equal(anchor.evolve(0, 64.5, 82, 0, 0, true), 0)
  assert.deepEqual([...a.slice(0, 2)], [64.5, 82])
})

// Minimal event targets exercise the same capture handlers as the canvas.
function setup() {
  const win = new EventTarget(), doc = new EventTarget(), canvas = new EventTarget()
  const button = new EventTarget()
  button.dataset = { mode: 'offer' }
  button.contains = node => node === button
  doc.defaultView = win
  canvas.ownerDocument = doc
  canvas.getBoundingClientRect = () => ({ left: 0, width: 390 })
  for (const el of [canvas, button]) {
    el.setPointerCapture = id => { el.captured = id }
    el.hasPointerCapture = id => el.captured === id
    el.releasePointerCapture = () => { el.captured = null }
  }
  const hits = { 1: ['reed'], 2: ['pip'], 3: ['brin'], 4: ['bend'],
    5: ['pip', 'brin'], 6: ['pip', 'bend'] }
  const calls = []
  const record = name => (...args) => calls.push([name, ...args])
  const ring = new TouchRing()
  const unbind = bindIntent({ canvas, reedButton: button, ring, hit: x => hits[x / 50] ?? [],
    preview: record('preview'), select: record('select'), choose: record('choose'),
    offer: record('offer'), cancel: record('cancel') })
  win.addEventListener('click', () => calls.push(['activate']))
  function fire(type, x, fields = {}, destination = win, target = canvas) {
    const event = Object.assign(new Event(type), {
      clientX: x, clientY: 20, pointerId: 1, button: 0, isPrimary: true, ...fields,
    })
    Object.defineProperty(event, 'target', { value: target })
    destination.dispatchEvent(event)
  }
  return { fire, calls, unbind, doc, canvas, button, ring }
}

test('WEB-02 • tap disambiguates, tap away clears, detached canvas is inert', () => {
  const { fire, calls, unbind } = setup()
  for (const x of [250, 360, 150]) {
    fire('pointerdown', x)
    fire('pointerup', x + 4)
  }
  unbind()
  fire('pointerdown', 50)
  fire('pointerup', 50)
  assert.deepEqual(calls, [['choose', ['pip', 'brin']], ['select', null], ['select', 'brin']])
})

test('WEB-03/04 • button drag, cancel, native taps and assistive activation', () => {
  const { fire, calls, button } = setup()
  const press = () => fire('pointerdown', 340, {}, undefined, button)
  const click = detail => fire('click', 340, { detail }, undefined, button)
  press()
  fire('pointermove', 100)
  fire('pointerup', 100)
  click(1)
  assert.deepEqual(calls.splice(0), [['preview', 100, 20, 'reed'], ['preview', null], ['offer', 'pip']])
  press()
  fire('pointercancel', 340)
  click(1)
  assert.deepEqual(calls.splice(0), [['cancel']])
  click(0)
  press()
  fire('pointerup', 340)
  click(1)
  button.dataset.mode = 'recall'
  press()
  fire('pointermove', 100)
  fire('pointerup', 100)
  click(1)
  assert.deepEqual(calls, [['activate'], ['activate'], ['activate']])
})

test('WEB-03 • one offer on release after coalesced motion, only legal targets', () => {
  const { fire, calls, ring } = setup()
  fire('pointerdown', 50)
  fire('pointermove', 100, {
    getCoalescedEvents: () => [70, 80, 90, 100].map(clientX => ({ clientX, clientY: 20, timeStamp: clientX })),
  })
  assert.equal(ring.heads[0], 5)
  assert.deepEqual(calls, [['preview', 100, 20, 'reed']])
  fire('pointerup', 100)
  fire('pointerup', 100)
  assert.deepEqual(calls.slice(1), [['preview', null], ['offer', 'pip']])
  for (const x of [150, 200, 300, 380]) {
    fire('pointerdown', 50)
    fire('pointerup', x)
  }
  assert.deepEqual(calls.slice(3), [['cancel'], ['offer', 'bend'], ['choose', ['pip', 'bend'], 'offer'], ['cancel']])
})

test('WEB-03 • interruptions lift the thumb, release preview and never offer', () => {
  for (const event of ['blur', 'pointercancel', 'pagehide', 'visibilitychange',
    'lostpointercapture', 'pointerdown', 'keydown']) {
    const { fire, calls, doc, canvas, ring } = setup()
    fire('pointerdown', 50)
    fire('pointermove', 200)
    doc.hidden = true
    if (event === 'pointerdown') fire(event, 290, { pointerId: 2, isPrimary: false })
    else if (event === 'visibilitychange') fire(event, 0, {}, doc)
    else if (event === 'lostpointercapture') fire(event, 0, {}, canvas)
    else fire(event, 0, { key: 'Escape' })
    fire('pointerup', 200)
    assert.deepEqual(calls, [['preview', 200, 20, 'reed'], ['preview', null], ['cancel']], event)
    assert.equal(canvas.captured, null)
    assert.equal(new DataView(ring.snapshotFramePacket(10)).getUint32(4, true), 0)
  }
})

test('Companions • reflected directions cover nine offers, including a cancelled drag', async () => {
  const {invitation} = await import('../src/bonds.js')
  for (const toward of [-1, 1]) {
    // Both residents can lead from either side of the other creature.
    const point = (dx, dy, moved) => invitation(dx * toward, dy, moved)
    assert.equal(point(2, -1), 1)
    assert.equal(point(2, -1, true), 0)
    assert.equal(point(55 * toward, 1), 2)
    assert.equal(point(-1, 55), 3)
    assert.equal(point(55 * toward, 52), 4)
    assert.equal(point(0, -56), 5)
    assert.equal(point(-58 * toward, -54), 6)
    assert.equal(point(56 * toward, -54), 7)
    assert.equal(point(-51 * toward, 53), 8)
    assert.equal(point(-53 * toward, -2), 9)
  }
})

test('Power moves • taps, flicks, sweeps and dives are independent of camera angle', async () => {
  const {strokeMove} = await import('../src/den/practice.js')
  for (const [dx, dy, command] of [[5, 0, 1], [0, -40, 1], [97, 20, 3], [-36, 12, 3], [-1, 60, 4]])
    assert.equal(strokeMove(dx, dy), command)
})
