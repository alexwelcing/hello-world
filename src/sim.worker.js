import { instantiate } from '../engine/host.mjs'
import { commitHead, readHead, StaleHead, validSnapshotSize } from './journal.js'

// Numeric fields and events from engine/api.h. Only this worker advances time.
const TICK = 0, SUBSTEP = 1, VISIT = 2, FLAGS = 3, REED = 6, OWNER = 7
const SUCCESSES = 13, CAN_VISIT = 14, EVENTS = 21
const COMMIT = 1, ACCEPT = 4, CHANGE = 8, AWARD = 16, RESOLVED = 32
const MODE = 64
const OBJECTS = 144, HANDLING = 208
const motorMs = 1000 / 60
const inputs = []
let wasm, current, blocked, timer, due, hidden = true

async function engine() {
  if (!wasm) {
    const response = await fetch('/garden.wasm')
    if (!response.ok) throw new Error('Could not load the garden engine.')
    wasm = await WebAssembly.compile(await response.arrayBuffer())
  }
  return instantiate(wasm)
}

function snapshot(core) {
  const size = core.garden_save()
  if (!validSnapshotSize(size)) throw new Error('The garden snapshot could not be encoded.')
  const start = core.garden_buffer()
  return core.memory.buffer.slice(start, start + size)
}

// WEB-15. Always decode into a separate instance. No browser state or prior
// journal entry changes if validation fails, including a wrong control arm.
function restore(core, bytes, flags, control) {
  if (!(bytes instanceof ArrayBuffer) || !validSnapshotSize(bytes.byteLength))
    throw new Error('This file has the wrong garden snapshot size.')
  new Uint8Array(core.memory.buffer, core.garden_buffer(), bytes.byteLength).set(new Uint8Array(bytes))
  if (!core.garden_load(bytes.byteLength))
    throw new Error('This save is damaged or uses an incompatible garden version.')
  if (core.garden_get(FLAGS) !== flags || core.garden_get(1360)!==control)
    throw new Error('This save belongs to a different experiment. Select its condition first.')
}

function publish(events = 0, recipe = false) {
  const { core, flags, rehearsal, revision } = current
  const s = new Int32Array(core.garden_get(1382)?1602:(core.garden_get(1348)||core.garden_get(1370)||core.garden_get(1360)||core.garden_get(1366)) ? 1382 : core.garden_get(978) ? 1348 : core.garden_get(960) ? 978 : core.garden_get(718) ? 960 : core.garden_get(592) ? 718 : core.garden_get(456) ? 592 : core.garden_get(448) ? 448 : core.garden_get(HANDLING) > 0 ? 336 : core.garden_get(OBJECTS) > 0 ? 208 : 144)
  for (let i = 0; i < s.length; i++) s[i] = core.garden_get(i)
  s[EVENTS] = events // never reissue a prior award on restore or resume
  const state = { type: 'state', s, events, flags, rehearsal, revision, paused: hidden }
  if (recipe || (events & AWARD)) {
    // Optional ornament channel is derived from saved habits. The
    // 30 genetically stable native morphology fields remain unmodified.
    state.morph = [0, 1].map(id => Int32Array.from({ length: s[456] ? 31 : 30 },
      (_, i) => i === 30 ? s[480+64*id] : core.garden_morph(id, i)))
  }
  self.postMessage(state, [s.buffer])
}

async function persist(session, kind, events = 0, recipe = false, announce = true) {
  const { garden_get: get } = session.core
  // No other task may step or publish until IndexedDB fires oncomplete.
  // Freeze even if encoding fails, keeping one operation ID across retries.
  let head
  blocked = {
    session,
    async resume() {
      head ??= {
        id: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
        revision: session.revision + 1, parent: session.parent,
        tick: get(TICK), substep: get(SUBSTEP), visit: get(VISIT), flags: get(FLAGS),
        reed: get(REED), owner: get(OWNER), successes: get(SUCCESSES), events, kind,
        bytes: snapshot(session.core), trace: Uint32Array.from(session.trace),
      }
      await commitHead(session.key, head)
      session.revision = head.revision
      session.parent = head.id
      session.trace.length = 0
      current = session
      blocked = null
      if (announce) publish(events, recipe)
    },
  }
  await blocked.resume()
}

async function visit(recipe = false) {
  if (current.core.garden_visit()) {
    inputs.length = 0
    await persist(current, 'visit', CHANGE, recipe)
  } else publish(0, recipe)
}

async function init(msg) {
  const { flags = 0, seed = 42, rehearsal = false } = msg
  if (![0, 1, 2, 4].includes(flags)) throw new Error('Unknown garden condition.')
  inputs.length = 0
  if (!blocked && current?.trace.length) await persist(current, 'switch', 0, false, false)
  hidden = Boolean(msg.hidden)
  const yard=!!msg.yard && flags===0
  const trial=yard&&['seen','unseen','forget'].includes(msg.shipment)?msg.shipment:null
  const control=trial==='unseen'?1:trial==='forget'?2:0
  const tracks=!yard&&!flags&&!rehearsal&&/^[0-9]{1,4}-[0-9]{1,4}$/.test(msg.wild)?msg.wild.split('-').map(Number):null
  const trip=tracks&&tracks[0]>=1&&tracks[0]<=1000&&tracks[1]>=1&&tracks[1]<=4096?tracks:null
  const key = (trip?'wild:'+trip.join('-')+':':trial?'shipment:'+trial+':':yard?'yard:':'')+(rehearsal ? 'practice:' : 'home:') + flags
  blocked = { resume: () => init(msg) }
  const [core, prior] = await Promise.all([engine(), readHead(key)])
  const session = { core, key, flags, control, rehearsal, parent: prior?.id ?? null,
    revision: prior?.revision ?? 0, trace: [], returning: false }
  if (!prior || rehearsal) {
    core.garden_init(seed, flags | (control<<3))
    // Enter by the ordinary road. Never edit a home save or fabricate a
    // snapshot. Use an explicit break at the ruts in this opt-in arrival.
    if(trip){
      const address=core.garden_farm(...trip)
      for(const action of [90,address,171]){
        if(!action||!(core.garden_step(action)&ACCEPT))throw Error('Tracks unavailable at this farm.')
      }
    }
    if(yard){
      core.garden_step(90)
      core.garden_step(core.garden_farm(921,4))
      core.garden_step(56)
      for(let k=0;k<12000&&!core.garden_get(978);k++)core.garden_step(0)
      if(core.garden_get(978)!==1)throw Error('The approach to Clatter Yard is unavailable.')
      core.garden_step(170)
    }
    await persist(session, rehearsal ? 'rehearsal' : 'start', 0, true)
  } else {
    restore(core, prior.bytes, flags, control)
    blocked = null
    current = session
    session.returning = !core.garden_get(MODE) && Boolean(core.garden_get(CAN_VISIT))
    if (session.returning && !hidden) {
      session.returning = false
      await visit(true)
    } else publish(0, true)
  }
  due = performance.now() + motorMs
}

async function frame() {
  if (hidden || blocked || !current) return
  const now = performance.now()
  if (now - due > 200) {
    // Suspend a stalled visit instead of granting invisible elapsed time.
    self.postMessage({ type: 'lag', ms: Math.round(now - due) })
    due = now + motorMs
    return
  }
  const { core, trace } = current
  while (due <= now && !hidden) {
    due += motorMs
    const next = inputs.shift() ?? 0
    const input = typeof next==='number' ? next : next.serial===core.garden_get(981) ? next.intent : 0
    const events = core.garden_step(input)
    trace.push(input, core.garden_record())
    if (events & (ACCEPT | CHANGE | AWARD | RESOLVED)) {
      await persist(current, 'event', events)
    } else if (events & COMMIT) {
      const clock = core.garden_get(TICK)
      if (clock % 100 === 0) await persist(current, 'checkpoint', events)
      else publish(events)
    }
  }
}

async function command(msg) {
  if (msg.type === 'init') return init(msg)
  if (msg.type === 'export') {
    const session = blocked?.session ?? current
    if (!session) throw new Error('No garden is available to export yet.')
    const bytes = snapshot(session.core)
    self.postMessage({ type: 'export', bytes }, [bytes])
    return
  }
  if (msg.type === 'retry' && blocked) {
    await blocked.resume()
    due = performance.now() + motorMs
    return
  }
  if (msg.type === 'pause') {
    hidden = Boolean(msg.hidden)
    inputs.length = 0
    due = performance.now() + motorMs
    if (blocked || !current) return
    if (hidden && current.trace.length) return persist(current, 'suspend')
    if (!hidden && current.returning) {
      current.returning = false
      return visit()
    }
    return publish()
  }
  if (blocked || !current) return
  // One order occupies the next live motor slot. The same serialized
  // queue advances time and commits a purchase, so an old quote cannot
  // be debited twice. Acknowledge only after the durable write.
  if (msg.type === 'market' || msg.type === 'household') {
    const {intent, serial} = msg
    const {core, trace} = current
    // A shelf price also belongs to its county. A delayed touch from a
    // previous stop cannot buy from the same shelf in another county.
    // A household exchange belongs to one exact yard, even when another
    // farm shares the same county. Family and county quotes expire separately.
    const household = msg.type === 'household'
    const valid = Number.isInteger(intent) && (household
      ? intent>=140 && intent<=151 && msg.site>0 && msg.site===core.garden_get(849)
      : (intent>=90 && intent<=95) || (intent>=100 && intent<=129) ||
        (intent>=130 && intent<=137 && msg.site>0 && msg.site===core.garden_get(816)))
    let accepted = false
    const live = !hidden && valid && !current.rehearsal
    const stale = live && serial!==core.garden_get(household?953:612)
    if (live && !stale) {
      due += motorMs
      const events = core.garden_step(intent)
      trace.push(intent,core.garden_record())
      accepted = Boolean(events & ACCEPT)
      await persist(current,msg.type,events)
    }
    self.postMessage({type:msg.type+'Result',accepted,stale})
    return
  }
  if(msg.type==='rail'){
    const {core,trace}=current
    if(hidden||!msg.site||msg.site!==core.garden_get(849)||!core.garden_get(1399)||
       msg.serial!==core.garden_get(1398)||!core.garden_get(1520))return
    const address=msg.home?core.garden_get(1528):msg.back?core.garden_get(1526):core.garden_farm(core.garden_get(1522),core.garden_get(1523))
    if(!address||address===msg.site)return
    // Replay the two ordinary inputs. The journal never sees the gap
    // between farms. A full atlas leaves the current visit untouched.
    const before=snapshot(core),offset=trace.length
    inputs.length=0
    let events=0
    for(const intent of [55,address]){
      const result=core.garden_step(intent)
      trace.push(intent,core.garden_record())
      events|=result
      if(!(result&ACCEPT))break
    }
    if(core.garden_get(849)!==address||!core.garden_get(1382)){
      restore(core,before,current.flags,current.control)
      trace.length=offset
      publish()
      return
    }
    await persist(current,'rail',events)
    due=performance.now()+motorMs
    return
  }
  if(msg.type==='wild'){
    const {core,trace}=current
    const {intent,site,serial}=msg
    if(hidden||!Number.isInteger(intent)||!site||site!==core.garden_get(849)||
       !(intent===171||intent===172||intent===175||intent>=180&&intent<250))return
    if(intent!==171&&serial!==core.garden_get(1398))return
    due+=motorMs
    const events=core.garden_step(intent)
    trace.push(intent,core.garden_record())
    if(events&ACCEPT)await persist(current,'tracks',events)
    else publish(events)
    return
  }
  if(msg.type==='followMark'){
    // A single durable trip. Both commands are recorded for native replay.
    const {core,trace}=current
    if(hidden||!msg.site||msg.site!==core.garden_get(1366)||msg.serial!==core.garden_get(1367))return
    inputs.length=0
    let events=0
    for(const intent of [55,msg.site]){
      const e=core.garden_step(intent)
      trace.push(intent,core.garden_record())
      due+=motorMs
      events|=e
      if(!(e&ACCEPT))break
    }
    await persist(current,'followMark',events)
    return
  }
  if (msg.type === 'post') {
    const {intent, serial, site} = msg
    const {core, trace} = current
    let accepted=false
    if (!hidden && !current.rehearsal && !current.flags && Number.isInteger(intent) &&
        intent>=152 && intent<=158 && serial===core.garden_get(965) &&
        site===core.garden_get(849)) {
      due+=motorMs
      const events=core.garden_step(intent)
      trace.push(intent,core.garden_record())
      accepted=!!(events&ACCEPT)
      await persist(current,'post',events)
    }
    self.postMessage({type:'postResult',accepted})
    return
  }
  if (msg.type === 'survey') {
    const {ticket,county,number,includeSaved}=msg
    if (!Number.isInteger(county)||county<1||county>1000||
        !Number.isInteger(number)||number<1||number>4096) return
    const c=current.core, count=c.garden_address(-1)
    const first=number-(number-1)%64
    const addresses=Array.from({length:64},(_,n)=>c.garden_farm(county,first+n))
    const saved=includeSaved?Array.from({length:count},(_,n)=>c.garden_address(n)).filter(Boolean):null
    self.postMessage({type:'survey',ticket,addresses,saved,count,slot:c.garden_card(addresses[number-first])})
    return
  }
  if (msg.type === 'import') {
    const core = await engine()
    restore(core, msg.bytes, current.flags, current.control)
    inputs.length = 0
    await persist({ ...current, core, returning: false, trace: [] }, 'import', 0, true)
    due = performance.now() + motorMs
  }
  if (hidden) return
  if (msg.type === 'visit') return visit()
  if (msg.type === 'input' && Number.isInteger(msg.intent) && inputs.length < 16) {
    const i = msg.intent
    if ((i>=160 && i<=169) || (i>=0x38000000 && i<=0x38ffffff)) {
      if(current.core.garden_get(978) && msg.yardSerial===current.core.garden_get(981))
        inputs.push({intent:i,serial:msg.yardSerial})
      return
    }
    if ((i >= 1 && i <= 5) || (i >= 10 && i <= 89 && i !== 63 && i !== 79) ||
        (i >= 0x20000000 && i <= 0x2fffffff) || // physical impulse
        i === 0x30000001 || i === 0x30000002 || // yard and den
        (i >= 0x34000000 && i <= 0x36ffffff) || // deck compound impulse
        (i >= 0x40000000 && i <= 0x7fffffff)) inputs.push(i) // survey address
  }
}

// One serialized command stream, one outstanding timer. A visibility message
// can interrupt a batch between steps even while a durability write is pending.
let queue = Promise.resolve()
function enqueue(work) {
  queue = queue.then(work).catch(error => {
    const stale = error instanceof StaleHead
    const message = blocked?.session && !stale
      ? 'Unsaved on this device. Retry or export your garden. ' + (error.name ?? '')
      : error.message
    self.postMessage({ type: 'error', message, stale, retryable: Boolean(blocked) && !stale })
  }).then(() => {
    if (!hidden && current && !blocked && !timer) {
      timer = setTimeout(() => {
        timer = null
        enqueue(frame)
      }, Math.max(1, due - performance.now()))
    }
  })
}

self.onmessage = ({ data }) => {
  if (data.type === 'pause' && data.hidden) hidden = true
  enqueue(() => command(data))
}
