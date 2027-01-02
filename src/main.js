import {postbag} from './letters.js'
import {households} from './households/interface.js'
import {exchange} from './switch.js'
import {companions} from './bonds.js'
import {denInterface} from './den/interface.js'
import {paper} from './plains/paper.js'
import {createWorld} from './world.js'
import {art} from './atlas.js'
import {handle} from './hands.js'
import {makeScene} from './scene.js'
import {bindIntent} from './intent.js'
import {validSnapshotSize} from './journal.js'
import {toggleSound,call,acoustics} from './audio.js'
const $=s=>document.querySelector(s)
const worker=new Worker('/sim.js')
paper($('.light'))
const canvas=$('#garden'),action=$('#action')
const names=['Pip','Brin'], conditions=['Open view','Screened','Memory off',null,'No demonstration']
const keys=['pip','brin']
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const session={revision:0,rehearsal:false,flags:0,offline:false}
let s,view,hidden=false,lost=false,paused=false,fatal=false,ready=false,muted=true,oldMode,oldCaption
let reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
let showNames=true,descriptions=true,frameTime=0,showUntil=0
let submitted=false,paceUntil=0
let sampleScene=-1,measured=0,slow=0
const samples={frames:[],stalls:[],renderer:'WebGL 2',webgpu:'unavailable'}
function send(type,values={}){worker.postMessage({type,...values})}
function start(flags=0,rehearsal=false){
  const route=new URLSearchParams(location.search).get('yard')
  const shipment=new URLSearchParams(location.search).get('shipment')
  const wild=new URLSearchParams(location.search).get('wild')
  const yard=route==='1'||route==='practice'||['seen','unseen','forget'].includes(shipment)
  send('init',{flags,rehearsal:rehearsal||route==='practice',seed:42,yard,shipment,wild,hidden:!ready||document.hidden||paused||lost})
}
function message(text,ms=2200){
  $('#notice').textContent=text;$('#notice').hidden=false;showUntil=performance.now()+ms
}
function resume(){if(!lost){paused=false;syncPause();update()}}
const shared={view:()=>view,send,watch,message,resume}
const world=createWorld({...shared,canvas,session,practice:i=>den.practice(i)})
const den=denInterface({...shared,pet})
const pair=companions(shared)
const market=exchange({...shared,canvas})
const family=households({...shared,canvas})
const mail=postbag({...shared,market})
function pet(i){
  if(!ready||paused||lost||s?.[449]||s?.[64]||s?.[78])return
  view?.framing.pick(i)
  send('input',{intent:i+3})
  const el=$('#'+keys[i])
  el.classList.add('loved')
  setTimeout(()=>el.classList.remove('loved'),1450)
  call(i)
}
function offer(){
  if(!s?.[23]||paused||lost)return
  send('input',{intent:1})
  action.dataset.mode='placing'
  action.querySelector('span').textContent='Placing…'
}
// Two overlapping hits cannot silently choose a resident or spend a reed.
// Keep the scene running. The next deliberate tap can resolve the ambiguity.
let aiming=0
function choose(ids,mode){
  aiming=mode==='offer'?performance.now()+5000:0
  message(aiming?'Tap Pip’s name to give the reed.':'Tap a name, or point to open water.')
}
function selected(id){
  if(aiming>performance.now()&&(id==='pip'||id==='bend')){aiming=0;offer();return}
  aiming=0
  if(id==='pip'||id==='brin')greet(keys.indexOf(id))
  else if(id==='bend')send('input',{intent:5})
  else if(id==='reed'&&s[4]===1)send('input',{intent:2})
}
function atBend(){
  return ready&&!hidden&&!paused&&!lost&&!market.active&&!s[64]&&!s[115]&&!s[120]&&!s[449]
}
function greet(i){
  if(!atBend())return
  pet(i)
  if(s[112]&&s[69]!==i)send('input',{intent:20+i})
  const a=80+i*8,b=32+i*16
  const condition=s[b+6]<300?'Full':s[b+6]>650?'Hungry':'Peckish'
  message(names[i]+' · '+condition+' · '+Math.round((1000-s[b+7])/10)+'% energy · '+Math.round(s[b+8]/10)+'% trust'+
    '\n'+['Agility','Craft','Stamina'].map((k,j)=>k+' '+(1+Math.floor(s[a+2+j]/5))).join('  ·  ')+
    '\nHold their name to rest.',4300)
}
function care(n,i=s[69]){
  if(!atBend()||session.rehearsal)return
  if(!s[112])return message('Let the reed settle first.')
  if(n===22&&!s[70])return message('The basket is empty. Fruit grows in Honey Orchard.')
  if(s[69]!==i)send('input',{intent:20+i})
  send('input',{intent:n})
  message(names[i]+[' takes a bite.',' is ready to catch.',' curls up to sleep.'][n-22])
}
const objects=[$('#fruit'),$('#ball')]
const ghost=$('#ghost')
objects.forEach((el,j)=>handle(el,{
  tap:()=>care(22+j),
  drag(e){
    if(ghost.hidden)ghost.innerHTML=art(j?'ball':'fruit')
    ghost.hidden=false
    ghost.style.translate=e.clientX+'px '+e.clientY+'px'
  },
  drop(e){
    const d=keys.map(k=>{
      const p=view.points[k],r=$('#'+k).getBoundingClientRect()
      return Math.min(Math.hypot(e.clientX-p.x,e.clientY-p.y)/p.r,Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)/32)
    })
    if(Math.min(...d)<1.25)care(22+j,Number(d[0]>d[1]))
  },
  cancel(){ghost.hidden=true}
}))
function shoreDraw(){
  const visible=atBend()&&!session.rehearsal&&view.shore?.root.visible
  for(const [j,el] of objects.entries()){
    el.hidden=!visible||!s[112]||!j&&!s[70]
    if(el.hidden)continue
    const p=view.shore.points[j]
    const x=Math.round(Math.max(35,Math.min(innerWidth-35,p.x)))
    const y=Math.round(Math.max(32,Math.min(innerHeight-32,p.y)))
    el.style.translate=x+'px '+y+'px'
    if(!j&&el.firstChild.textContent!=='Feed · '+s[70])el.firstChild.textContent='Feed · '+s[70]
  }
}
function sound(){
  muted=!muted;toggleSound(!muted)
  $('#sound').innerHTML=icon(muted?'mute':'volume')
  $('#sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound')
}
let suspended=true
function syncPause(){
  const next=!ready||document.hidden||paused||lost
  if(next===suspended)return
  suspended=next
  send('pause',{hidden:next})
  if(!muted)toggleSound(!next)
  frameTime=0
}
function watch(value){
  if(!value)view?.plains.houses.stop()
  view?.framing.watch(value)
  view?.den?.wild.observe(value)
  hidden=value
  $('#hud').hidden=value;$('#wake').hidden=!value
  $('#notice').hidden=true
}
function error(text,retryable=false,stale=false){
  const problem=$('#problem')
  problem.hidden=false
  problem.textContent=text+(retryable?' Tap to retry.':stale?' Tap to reopen.':' Tap to dismiss.')
  problem.onclick=()=>{
    problem.hidden=true
    if(stale)location.reload()
    if(retryable)send('retry')
  }
}
async function loadFile(){
  const file=$('#file').files[0]
  if(!validSnapshotSize(file?.size))return error('Incompatible garden file. Your saved visit is intact.')
  const bytes=await file.arrayBuffer()
  send('import',{bytes})
}
let pendingFile
$('#file').onchange=()=>{
  clearTimeout(pendingFile)
  $('#replace').hidden=!$('#file').files[0]
  pendingFile=setTimeout(()=>{$('#replace').hidden=true},9000)
}
handle($('#replace'),{hold(){ $('#replace').hidden=true;loadFile() },tap(){ $('#replace').hidden=true }})
function importSave(){ $('#file').value='';$('#file').click() }
handle($('#keeper'),{
  tap:()=>message('Hold the windmill to save a copy. Swipe it up to restore one.',4200),
  hold:()=>send('export'),
  drop(e,p){if(p.y-e.clientY>20)importSave()}
})
const trials=[1,2,4,0]
handle($('#visit'),{
  tap(){
    if(session.rehearsal)start(trials[(trials.indexOf(session.flags)+1)%4],true)
    else message((session.offline?'Ready offline. ':'Installing offline files. ')+(s[592]?'Day '+s[592]+' · '+s[598]+' fed · '+s[599]+' missed meals.\n':'')+'Hold the sun at the bend to practice with a reed.',3900)
  },
  hold(){
    if(!atBend())return
    if(session.rehearsal){start();message('Home at Reed Bend.')}
    else {start(1,true);message('Practice · Tap the sun to change conditions. Hold it to go home.',4800)}
  }
})
handle($('#sound'),{tap:sound,hold(){descriptions=!descriptions;message(descriptions?'Captions on':'Captions off')}})
handle($('#pause'),{
  tap(){paused=!paused;syncPause();update()},
  hold(){reduced=!reduced;message(reduced?'Reduced motion':'Full motion')}
})
$('#quiet').onclick=()=>{
  watch(true)
  message('Drag to travel. Slide a second finger up to rise. Tap to return.',2600)
}
function endWatch(){
  if(view?.plains.houses.touring&&!s?.[115]){
    view.plains.houses.stop()
    $('#notice').hidden=true
  }else watch(false)
}
$('#wake').onclick=endWatch
for(let i=0;i<2;i++)handle($('#'+keys[i]),{tap:()=>selected(keys[i]),hold:()=>care(24,i)})
document.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||market.active||e.target.tagName==='INPUT')return
  if(e.code==='KeyP'&&!s?.[449]&&!hidden)$('#pause').click()
  if(e.code==='KeyN')showNames=!showNames
  if(e.code==='KeyI'&&e.shiftKey)importSave()
  if(e.code==='KeyS'&&e.shiftKey)send('export')
  if(atBend()&&e.code==='KeyR')care(24)
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&hidden)endWatch()})
document.addEventListener('visibilitychange',syncPause)
window.addEventListener('pagehide',()=>{suspended=true;send('pause',{hidden:true})})
window.addEventListener('pageshow',e=>{if(e.persisted)syncPause()})
action.onclick=()=>{
  const mode=action.dataset.mode
  if(mode==='offer')offer()
  if(mode==='recall')send('input',{intent:2})
  if(mode==='visit')send('visit')
  if(mode==='bond')$('#together').click()
  if(mode==='cue'){send('input',{intent:5});message('You pointed to the seed.')}
  if(mode==='resume'){paused=false;syncPause();update()}
}
bindIntent({canvas,reedButton:action,enabled:()=>!hidden&&!market.active&&!s?.[449]&&!s?.[64]&&!s?.[78]&&!s?.[115]&&!s?.[120],hit(x,y){
  if(!view||lost||paused)return []
  return Object.keys(view.points).filter(key=>{
    const p=view.points[key]
    return (key!=='reed'||s[4]===1)&&Math.hypot(x-p.x,y-p.y)<p.r
  }).reverse()
},preview(x,y){
  if(ghost.hidden&&x!==null)ghost.innerHTML=icon('reed')
  ghost.hidden=x===null
  if(x!==null)ghost.style.translate=x+'px '+y+'px'
},select:selected,choose,offer,cancel(){ $('#ghost').hidden=true }})
function update(){
  if(!s)return
  if($('#pause').getAttribute('aria-pressed')!==String(paused)){
    $('#pause').setAttribute('aria-pressed',String(paused))
    $('#pause').setAttribute('aria-label',paused?'Resume':'Pause visit')
    $('#pause').innerHTML=icon(paused?'resume':'pauseIcon')
  }
  world.update(s,paused)
  den.update(s,paused||lost)
  pair.update(s,ready&&!paused&&!lost&&!session.rehearsal)
  family.update(s,ready&&!paused&&!lost&&!session.rehearsal)
  market.update(s,ready&&!paused&&!lost&&!session.rehearsal)
  mail.update(s,ready&&!paused&&!lost&&!session.rehearsal&&!session.flags)
  if(s[449]||s[64])return
  const phase=s[4],who=names[s[2]-1]
  let mode='cue',title='Point to seed',glyph='eye',caption=''
  if(s[23]){mode='offer';title='Offer reed';glyph='reed'}
  else if(phase===1){mode='recall';title='Recall reed';glyph='return'}
  else if(s[14]){mode='visit';title='Next visit';glyph='sun'}
  else if(phase>=2&&phase<=6||phase===9){
    mode='wait';title=phase===9?'Looking around':phase<4?'Taking a look':phase===4?'Picking it up':'Holding steady'
    glyph='eye'
  }
  if(phase===2)caption=who+' spotted the reed.'
  if(phase===6)caption='The current is slowing…'
  if(phase===7||phase===8||phase===10){
    if(s[2]===1&&s[13]&&(phase!==8||s[5]<120))caption=s[10]===3?'Brin saw Pip catch the seed.':'The screen blocked Brin’s view.'
    else if(s[2]===2&&(phase===7||s[5]<70))caption=s[13]&2?'Brin caught it with a different reed!':s[12]&2?'The seed slipped past Brin.':'Brin left the reed alone.'
  }
  if(s[2]===2&&phase===8&&!session.rehearsal){mode='bond';title='Call them together';glyph='paw'}
  if(s[78]){mode='wait';glyph='sun';title=world.progress();caption=names[s[69]]+' · '+Math.ceil((s[107]-s[79])/20)+'s'}
  if(paused){mode='resume';glyph='resume';title='Resume';caption='Visit paused'}
  if(mode!==oldMode||action.dataset.mode!==mode||action.querySelector('span').textContent!==title){
    oldMode=mode;action.dataset.mode=mode;action.disabled=mode==='wait'
    action.innerHTML=icon(glyph)+'<span>'+title+'</span>'
  }
  $('#together').classList.toggle('combined',mode==='bond')
  const label=(session.rehearsal?conditions[s[3]]+' · ':'')+'Visit '+s[2]
  if($('#visit span').textContent!==label)$('#visit span').textContent=label
  if(!descriptions)caption=''
  if(caption!==oldCaption){$('#caption').textContent=caption;$('#caption').hidden=!caption;oldCaption=caption}
}
function frame(now){
  requestAnimationFrame(frame)
  if(showUntil<now)$('#notice').hidden=true
  if(!view||document.hidden||lost||paused&&frameTime)return
  // When a draw is still in flight, or the callback has already lost
  // half a 60 Hz frame, give input and compositing more time. Retry the
  // native refresh rate after a second of headroom. The worker runs on
  // its own fixed clocks throughout.
  if(!view.available()){paceUntil=now+1000;return}
  // The first draw may still be compiling shaders. Keep the loader until
  // the corresponding WebGL fence signals, so the visible controls work
  // as soon as they appear and the readiness metric includes GPU startup.
  if(!ready&&submitted){
    ready=true;$('#loading').hidden=true;$('#hud').hidden=false
    samples.firstReady=performance.now()
    // First visible frame starts the encounter, even on a slow shader build.
    syncPause()
    frameTime=0
    update()
    return
  }
  const ms=frameTime?now-frameTime:0
  if(performance.now()-now>8)paceUntil=now+1000
  if(ms>0&&ms<31&&now<paceUntil)return
  frameTime=now
  if(ms>0){
    samples.frames.push(ms)
    // Reassess each destination independently. The cached home shore can
    // be smooth on devices that struggle with a moving camera on a course.
    const scene=s[64]*4+s[65]
    if(scene!==sampleScene){sampleScene=scene;measured=slow=0}
    else if(!view.low&&(s[64]||!view.framing.moving)){
      if(ms>36)slow++
      if(++measured===80){
        if(slow>24)view.lower()
        measured=slow=0
      }
    }
    if(samples.frames.length>1800)samples.frames.splice(0,900)
  }
  view.render(s,Math.min(.1,ms/1000),reduced)
  world.draw()
  den.draw(canvas.clientWidth,canvas.clientHeight)
  pair.draw(canvas.clientWidth,canvas.clientHeight)
  market.draw()
  family.draw()
  shoreDraw()
  for(const k of keys){
    const label=$('#'+k)
    if(s[449]||s[64]||s[115]||s[120]){label.hidden=true;continue}
    const p=view.points[k]
    label.hidden=!showNames||!!s[64]||market.active
    label.classList.toggle('chosen',s[69]===keys.indexOf(k))
    const y=Math.max(32,p.y-p.r*1.47-21)
    const a=s[(k==='pip'?32:48)+2]
    label.classList.toggle('resting',a===3)
    label.classList.toggle('happy',a===9)
    label.style.translate=Math.round(Math.max(34,Math.min(innerWidth-34,p.x)))+'px '+Math.round(y)+'px'
  }
  submitted=true
}
worker.onmessage=({data})=>{
  if(data.type==='postResult')return mail.done(data.accepted)
  if(data.type==='householdResult')return family.done(data)
  if(data.type==='marketResult')return market.done(data.accepted,data.stale)
  if(data.type==='survey')return world.survey(data)
  if(data.type==='error'){family.reset();market.reset();return error(data.message,data.retryable,data.stale)}
  if(data.type==='lag'){samples.stalls.push(data.ms);return}
  if(data.type==='export'){
    const link=document.createElement('a')
    link.download='ftlc-garden-'+Date.now()+'.ftlc'
    link.href=URL.createObjectURL(new Blob([data.bytes],{type:'application/octet-stream'}))
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);return
  }
  if(data.type!=='state')return
  s=data.s
  acoustics(s)
  Object.assign(session,{revision:data.revision,rehearsal:data.rehearsal,flags:data.flags})
  if(view&&data.morph)view.setRecipe(data.morph)
  if(!view&&!fatal){
    try{
      view=makeScene(canvas,data.morph,down=>{
        lost=down;syncPause()
        message(down?'Graphics paused. Restoring the garden…':'Garden restored.',down?60000:1800)
      })
      requestAnimationFrame(frame)
    }catch(e){
      fatal=true;console.error(e);paused=true;syncPause()
      error('This garden needs WebGL 2. Enable hardware acceleration or try a WebGL 2 browser.');return
    }
  }
  if(data.events&64)message("Your garden remembers 4,096 places. Revisit a known farm or export this garden before starting another.",8500)
  if(!s[64]&&data.events&8&&s[4]===6)call(0,true)
  if(!s[64]&&data.events&16&&s[4]===7)call(s[2]-1)
  update()
}
worker.onerror=e=>error(e.message||'The local engine did not load.')
start()
if('serviceWorker' in navigator){
  // A controlled page can boot straight from its installed cache even
  // when the browser cannot reach the network to check for an update.
  navigator.serviceWorker.ready.then(()=>{session.offline=true})
  navigator.serviceWorker.register('/sw.js').catch(()=>{
    if(!navigator.serviceWorker.controller)message('Offline cache unavailable. Keep this tab open.')
  })
}
// A device probe is distinct from the production WebGL 2 path.
if(navigator.gpu)navigator.gpu.requestAdapter().then(a=>a?.requestDevice()).then(d=>{
  samples.webgpu=d?'device acquired':'no device';d?.destroy()
}).catch(()=>samples.webgpu='device unavailable')
if(location.hostname==='127.0.0.1'||location.hostname==='localhost')
  window.gardenProbe=()=>({ready,paused,s:Array.from(s||[]),session,samples,span:view?.framing.span,plains:view?.plains.stats(),den:view?.den.stats(),points:view?.points,
    calls:view?.renderer.info.render.calls,triangles:view?.renderer.info.render.triangles,low:view?.low})

// Local renderer workbench. Replacing the visual world must never move
// the native actors, dispatch an input, or write anything into a save.
if(location.hostname==='127.0.0.1'||location.hostname==='localhost'){
  window.gardenView=({x,z,yaw=0,height=0,...options}={})=>{
    if(!view||s[64]||s[115]||s[120])return
    view.plains.tune(options)
    if([x,z,yaw,height].every(Number.isFinite)&&Math.max(Math.abs(x),Math.abs(z))<1e10){
      watch(true)
      view.framing.survey(x,z,yaw,height)
    }
  }
}
