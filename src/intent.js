// Spec 6 CPU baseline. Only the keeper produces input here. A resident's
// decision to take a reed belongs to the simulation, never to a thumb.
const slots = 64, width = 8, windowSize = 16
const ringBytes = 32 + 2 * slots * width * 4 // 4,128 bytes for both pads
const cssMm = 25.4 / 96 // CSS reference units, not calibrated digitizer data
const tapSlop = 7 * cssMm

// Portable binary16 for browsers without DataView.setFloat16. Clamp large
// acceleration spikes to the largest finite half, round ties to even.
function half(n) {
  const magnitude = Math.min(65504, Math.abs(n))
  const exponent = Math.max(-14, Math.floor(Math.log2(magnitude)))
  const scaled = magnitude * 2 ** (10 - exponent)
  const bits = Math.floor(scaled)
  const fraction = scaled - bits
  const round = fraction > 0.5 || (fraction === 0.5 && (bits & 1))
  return (n < 0 ? 0x8000 : 0) | ((exponent + 14) * 1024 + bits + Number(round))
}

// Single producer publishes a head only after writing the entire slot.
// A worker can consume the same buffer when cross-origin isolation permits.
export class TouchRing {
  constructor(buffer = new (globalThis.SharedArrayBuffer ?? ArrayBuffer)(ringBytes)) {
    if (buffer.byteLength !== ringBytes) throw new RangeError('Wrong touch ring size')
    this.heads = new Uint32Array(buffer, 0, 8)
    this.samples = new Float32Array(buffer, 32)
    this.times = new Float64Array(2)
  }

  push(pad, x, y, timeMs, signedMajorMm) {
    const head = Atomics.load(this.heads, pad)
    const s = this.samples
    const start = pad * slots
    const at = (start + head % slots) * width
    const prev = (start + (head + slots - 1) % slots) * width
    const dt = head ? Math.max(1, Math.min(64, timeMs - this.times[pad])) : 16.67
    const continuing = signedMajorMm > 0 && s[prev + 6] > 0
    this.times[pad] = timeMs
    s[at] = x
    s[at + 1] = y
    for (let j = 0; j < 4; j++) {
      s[at + 2 + j] = continuing ? (s[at + j] - s[prev + j]) * 1000 / dt : 0
    }
    s[at + 6] = signedMajorMm > 0 ? signedMajorMm : -1
    s[at + 7] = dt
    Atomics.store(this.heads, pad, head + 1)
    return at
  }

  // LE header: world frame, held bits, left and right sample counts.
  // Each pad ends at its newest sample, with idle history on the left.
  snapshotFramePacket(frameTick, packet = new ArrayBuffer(528)) {
    if (packet.byteLength !== 528) throw new RangeError('Wrong touch packet size')
    const out = new DataView(packet)
    let flags = 0
    for (let pad = 0; pad < 2; pad++) {
      let head, held
      do {
        head = Atomics.load(this.heads, pad)
        for (let i = 0; i < windowSize; i++) {
          const seq = head + i - windowSize
          const offset = (pad * slots + seq % slots) * width
          const dest = 16 + 16 * (pad * windowSize + i)
          held = seq >= 0 && this.samples[offset + 6] > 0
          for (let j = 0; j < width; j++) {
            const idle = j === 6 ? -1 : j === 7 ? 16.67 : 0
            out.setUint16(dest + j * 2, half(seq < 0 ? idle : this.samples[offset + j]), true)
          }
        }
        // Retry only when a concurrent producer may have lapped the reader.
      } while ((Atomics.load(this.heads, pad) - head >>> 0) > slots - windowSize)
      flags |= Number(held) << pad
      out.setUint32(8 + 4 * pad, head, true)
    }
    out.setUint32(0, frameTick, true)
    out.setUint32(4, flags, true)
    return packet
  }
}

// Two vec2 origins, radius, held mask and reserved space in a 48-byte block.
export class PadAnchors {
  constructor() {
    this.values = new Float32Array(12)
    this.values[4] = 21
    this.mask = new Uint32Array(this.values.buffer, 20, 1)
  }

  evolve(pad, x, y, vx, vy, held) {
    const a = this.values, k = pad * 2, bit = 1 << pad
    if (!held) {
      this.mask[0] &= ~bit
      return 0
    }
    if (!(this.mask[0] & bit)) {
      a[k] = x
      a[k + 1] = y
      this.mask[0] |= bit
      return 0
    }
    const dx = x - a[k], dy = y - a[k + 1], r = a[4]
    const d = Math.hypot(dx, dy)
    let shift = 0
    if (d > r) shift = 1 - r / d
    else if (d > 0.45 * r && vx * dx + vy * dy < -12 * d && Math.hypot(vx, vy) > 95) shift = 0.25
    a[k] += shift * dx
    a[k + 1] += shift * dy
    return Math.min(r, d * (1 - shift))
  }
}

// WEB-02/03. Pointer capture is presentation only. No simulation command is
// emitted until release, and a tap on overlapping targets requires a choice.
export function bindIntent({ canvas, reedButton, hit, preview, select, choose, offer, cancel,
  enabled = () => true, ring = new TouchRing(), anchors = new PadAnchors() }) {
  const doc = canvas.ownerDocument, win = doc.defaultView
  const listeners = new AbortController()
  const capture = { capture: true, signal: listeners.signal }
  let active = null
  let suppressClick = false

  function sample(e, held) {
    const { pad } = active
    const major = held ? Math.max(1, e.width || 1, e.height || 1) * cssMm : -1
    const i = ring.push(pad, e.clientX * cssMm, e.clientY * cssMm, e.timeStamp, major)
    const s = ring.samples
    const d = anchors.evolve(pad, s[i], s[i + 1], s[i + 2], s[i + 3], held)
    if (d >= tapSlop) active.moved = true
    active.last = e
  }

  function clear(e) {
    const { pointerId, dragging, source } = active
    sample(e, false)
    active = null
    if (source.hasPointerCapture(pointerId)) source.releasePointerCapture(pointerId)
    if (dragging) preview(null)
  }

  function abort() {
    if (!active) return
    suppressClick = true
    clear(active.last)
    cancel()
  }

  function down(e) {
    // A second contact anywhere, including on an overlay, voids the drag.
    if (active) return abort()
    if (!enabled() || !e.isPrimary || e.button !== 0) return
    const fromButton = reedButton?.contains(e.target)
    if (fromButton) {
      suppressClick = false
      if (reedButton.disabled || reedButton.dataset.mode !== 'offer') return
    } else if (e.target !== canvas) return
    const source = fromButton ? reedButton : canvas
    const box = canvas.getBoundingClientRect()
    const pad = Number(e.clientX >= box.left + box.width / 2)
    const ids = fromButton ? ['reed'] : hit(e.clientX, e.clientY)
    active = { source, pointerId: e.pointerId, pad, ids, moved: false, dragging: false }
    source.setPointerCapture(e.pointerId)
    sample(e, true)
  }

  function move(e) {
    if (e.pointerId !== active?.pointerId) return
    const burst = e.getCoalescedEvents?.()
    if (burst?.length) {
      for (const point of burst) sample(point, true)
    } else sample(e, true)
    if (active.moved && active.ids[0] === 'reed') {
      active.dragging = true
      preview(e.clientX, e.clientY, 'reed')
    }
  }

  function up(e) {
    if (e.pointerId !== active?.pointerId) return
    const { ids, moved, source } = active
    const start = anchors.values, k = active.pad * 2
    // A short swipe can begin and end without a delivered pointermove.
    const displaced = Math.hypot(e.clientX * cssMm - start[k], e.clientY * cssMm - start[k + 1])
    clear(e)
    const tapped = !moved && displaced < tapSlop
    if (source === reedButton) {
      if (reedButton.disabled || reedButton.dataset.mode !== 'offer') {
        suppressClick = true
        return cancel()
      }
      if (tapped) return // let the real button handle native activation
      suppressClick = true
    }
    if (tapped) {
      if (ids.length > 1) choose(ids)
      else select(ids[0] ?? null)
      return
    }
    if (ids[0] !== 'reed') return cancel()
    const recipients = hit(e.clientX, e.clientY).filter(id => id === 'pip' || id === 'bend')
    if (recipients.length > 1) choose(recipients, 'offer')
    else if (recipients.length) offer(recipients[0])
    else cancel()
  }

  function interrupt(e) {
    if (e.pointerId === active?.pointerId) abort()
  }

  win.addEventListener('pointerdown', down, capture)
  win.addEventListener('pointermove', move, capture)
  win.addEventListener('pointerup', up, capture)
  win.addEventListener('pointercancel', interrupt, capture)
  canvas.addEventListener('lostpointercapture', interrupt, capture)
  if (reedButton) {
    reedButton.addEventListener('lostpointercapture', interrupt, capture)
    // A browser may synthesize click even after cancellation or a successful
    // drop. Never eat keyboard/assistive activation (detail zero).
    win.addEventListener('click', e => {
      if (suppressClick && e.detail && reedButton.contains(e.target)) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    }, capture)
  }
  win.addEventListener('blur', abort, { signal: listeners.signal })
  win.addEventListener('pagehide', abort, capture)
  win.addEventListener('keydown', e => { if (e.key === 'Escape') abort() }, capture)
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) abort() }, capture)
  return () => {
    abort()
    listeners.abort()
  }
}
