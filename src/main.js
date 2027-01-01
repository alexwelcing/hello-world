import {companions} from './bonds.js'
import {denInterface} from './den/interface.js'
import {paper} from './plains/paper.js'
import {createWorld} from './world.js'
import {portrait} from './atlas.js'
import {makeScene} from './scene.js'
import {bindIntent} from './intent.js'
import {validSnapshotSize} from './journal.js'
import {toggleSound,call,acoustics} from './audio.js'
const $=s=>document.querySelector(s)
const worker=new Worker('/sim.js')
paper($('.light'))
const sheet=$('#sheet'),contents=$('#contents'),canvas=$('#garden'),action=$('#action')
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
  send('init',{flags,rehearsal,seed:42,hidden:document.hidden||paused||lost||sheet.open})
}
function message(text,ms=2200){
  $('#notice').textContent=text;$('#notice').hidden=false;showUntil=performance.now()+ms
}
function dismiss(){
  if(sheet.open){sheet.close();syncPause()}
  if(paused){paused=false;syncPause()}
}
const world=createWorld({canvas,modal,close:dismiss,send,message,view:()=>view,watch,session,
  practice:i=>den.practice(i),
  resume:()=>{paused=false;syncPause();update()}})
const den=denInterface({view:()=>view,send,watch,message,pet,modal,
  resume:()=>{if(!lost){paused=false;syncPause();update()}}})
const pair=companions({send,modal,message})
function modal(title,body,page=''){
  sheet.className=page
  sheet.scrollTop=0
  $('#sheet h2').textContent=title
  contents.innerHTML=body
  if(!sheet.open){sheet.showModal();syncPause()}
}
function btn(label,id,primary=false){
  return '<button '+(primary?'class="main" ':'')+'data-do="'+id+'">'+label+'</button>'
}
const row=(...b)=>'<div class="row">'+b.join('')+'</div>'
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
function choose(ids,mode){
  modal('Choose a target',row(...ids.map(k=>btn(({pip:'Pip',brin:'Brin',bend:'The bend',reed:'Reed'})[k],mode==='offer'?'offer':k)))+row(btn('Cancel','close')))
}
function journal(){
  const seen=s[10]===3, held=s[13]&1
  const story=held?'Pip held the seed in place. '+(seen?(s[11]?'Brin watched the reed touch the seed and saw the current slow.':'Brin saw the brace. Memory is off for this trial.'):'The reeds hid the contact from Brin.'):
    s[3]===4?'No reed was offered to Pip.':'A seed keeps slipping past the bend. Pip can reach it with a reed.'
  const returnNote=s[2]===1?'':s[13]&2?'Brin steadied the seed with a new green reed.':s[12]&2?(s[4]===10?'Brin tried a new reed. The seed slipped past.':'Brin is trying a new reed.'):(s[22]?'Brin left the new reed alone.':'A green reed lies on Brin’s bank. The first reed is gone.')
  modal('Field journal',row(btn(portrait(0)+'Pip','friend0'),btn(portrait(1)+'Brin','friend1'))+
    (s[456]?row(btn(icon('book')+' Shared memories','kin0')):'')+
    row(btn('Explore','atlas',true),btn('Star collection','discoveries'))+'<small>'+conditions[s[3]]+' · '+(session.rehearsal?'Practice':'Home garden')+'</small>'+
    '<h3>First visit</h3><p>'+story+'</p>'+(returnNote?'<h3>Return visit</h3><p>'+returnNote+'</p>':'')+
    '<div class="entry"><h3>Say hello</h3><p>Pip likes to explore. Brin takes a little longer to approach.</p>'+
    row(btn('Greet Pip','pip'),btn('Greet Brin','brin'))+'</div>'+
    '<p>Tap either friend, or point out the seed by tapping the stream. Drag the reed to Pip or tap Offer reed.</p>'+
    row(btn('Reed experiment','experiments',true))+row(btn('Back to garden','close'))+
    '<small>Deterministic behavior · Stored on this device</small>')
}
function options(){
  modal('Garden settings',row(btn(paused?'Resume':'Pause visit','pause'),btn(muted?'Sound on':'Mute','sound'))+
    row(btn(reduced?'Full motion':'Reduce motion','motion'),btn(showNames?'Hide names':'Show names','names'))+
    row(btn(descriptions?'Hide captions':'Show captions','captions'),btn('Reed trials','experiments'))+
    '<h3 class="entry">This device</h3><p>'+(session.offline?'Ready offline.':'Preparing offline files…')+
    ' Your garden stays in this browser. Clearing site data removes it.</p>'+
    row(btn('Export save','export'),btn('Import save','import'))+
    '<small>Local revision '+session.revision+' · No cloud backup</small>')
}
function experiments(){
  modal('Reed experiment','<p>Offer a reed, then return after Pip catches the seed. Watch what Brin does when the first reed is gone.</p>'+
    '<label for="condition">Practice conditions</label><select id="condition">'+conditions.map((v,i)=>v?'<option value="'+i+'" '+(s[3]===i?'selected':'')+'>'+v+'</option>':'').join('')+'</select>'+
    '<p>Each trial restarts this condition with seed 42. Your home garden stays separate.</p>'+
    row(btn('Start practice','trial',true))+row(btn('Back to home garden','home'))+
    '<small>This is a deterministic utility baseline with authored motion. Memory changes a score. No model is training.</small>')
}
function sound(){
  muted=!muted;toggleSound(!muted)
  $('#sound').innerHTML=icon(muted?'mute':'volume')
  $('#sound').setAttribute('aria-label',muted?'Enable sound':'Mute sound')
}
let suspended=document.hidden
function syncPause(){
  const next=document.hidden||paused||lost||sheet.open
  if(next===suspended)return
  suspended=next
  send('pause',{hidden:next})
  if(!muted)toggleSound(!next)
  frameTime=0
}
function watch(value){
  if(!value)view?.plains.houses.stop()
  view?.framing.watch(value)
  hidden=value
  $('#hud').hidden=value;$('#wake').hidden=!value
  $('#notice').hidden=true
}
function error(text,retryable=false,stale=false){
  modal('Garden paused','<p id="problem"></p>'+row(...(retryable?[btn('Retry','retry',true)]:stale?[btn('Reopen latest','reload',true)]:[]),btn('Export save','export'))+row(btn('Close','close')))
  $('#problem').textContent=text
}
function accept(id){
  if(id.startsWith('kin'))return pair.book(+id.slice(3))
  if(id==='reload')return location.reload()
  if(world.route(id))return
  if(id==='experiments')return experiments()
  if(id==='trial')start(Number($('#condition').value),true)
  if(id==='home')start()
  if(id==='sound'||id==='motion'||id==='names'||id==='captions'){
    if(id==='sound')sound()
    if(id==='motion')reduced=!reduced
    if(id==='names')showNames=!showNames
    if(id==='captions')descriptions=!descriptions
    options();return
  }
  if(sheet.open){sheet.close();syncPause()}
  // The worker drops input while the chooser is open. Resume it first.
  if(id==='offer')offer()
  if(id==='pause'){paused=!paused;syncPause();update()}
  if(id==='pip'||id==='brin')pet(keys.indexOf(id))
  if(id==='bend')send('input',{intent:5})
  if(id==='reed'&&s[4]===1)send('input',{intent:2})
  if(id==='retry'||id==='export')send(id)
  if(id==='import'){$('#file').value='';$('#file').click()}
  if(id==='replace')loadFile()
}
async function loadFile(){
  const file=$('#file').files[0]
  if(!validSnapshotSize(file?.size))return error('Incompatible garden file. Your saved visit is intact.')
  const bytes=await file.arrayBuffer()
  send('import',{bytes})
}
$('#file').onchange=()=>modal('Import a garden','<p>Replace this visit with the selected save? Incompatible files will be rejected.</p>'+row(btn('Cancel','close'),btn('Import','replace',true)))
sheet.onclose=()=>{if(!sheet.open)syncPause()}
sheet.onclick=e=>{
  if(e.target===sheet){
    const r=sheet.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()
  }
  const id=e.target.closest('button')?.dataset.do
  if(id)accept(id)
}
$('.close').onclick=()=>sheet.close()
$('#journal').onclick=journal;$('#options').onclick=options;$('#sound').onclick=sound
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
for(let i=0;i<2;i++)$('#'+keys[i]).onclick=()=>pet(i)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&hidden)endWatch()})
document.addEventListener('visibilitychange',syncPause)
window.addEventListener('pagehide',()=>{suspended=true;send('pause',{hidden:true})})
window.addEventListener('pageshow',e=>{if(e.persisted)syncPause()})
action.onclick=()=>{
  const mode=action.dataset.mode
  if(mode==='offer')offer()
  if(mode==='recall')send('input',{intent:2})
  if(mode==='visit')send('visit')
  if(mode==='bond')world.route('friends')
  if(mode==='cue'){send('input',{intent:5});message('You pointed to the seed.')}
  if(mode==='resume'){paused=false;syncPause();update()}
}
bindIntent({canvas,reedButton:action,enabled:()=>!s?.[449]&&!s?.[64]&&!s?.[78]&&!s?.[115]&&!s?.[120],hit(x,y){
  if(!view||lost||paused)return []
  return Object.keys(view.points).filter(key=>{
    const p=view.points[key]
    return (key!=='reed'||s[4]===1)&&Math.hypot(x-p.x,y-p.y)<p.r
  }).reverse()
},preview(x,y){
  const ghost=$('#ghost')
  ghost.hidden=x===null
  if(x!==null)ghost.style.translate=x+'px '+y+'px'
},select(id){if(id)accept(id)},choose,offer,cancel(){ $('#ghost').hidden=true }})
function update(){
  if(!s)return
  world.update(s,paused)
  den.update(s,paused||lost)
  pair.update(s,ready&&!paused&&!lost&&!session.rehearsal)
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
  if(s[2]===2&&phase===8&&!session.rehearsal){mode='bond';title='Care & play';glyph='book'}
  if(s[78]){mode='wait';glyph='sun';title=world.progress();caption=names[s[69]]+' · '+Math.ceil((s[107]-s[79])/20)+'s'}
  if(paused){mode='resume';glyph='resume';title='Resume';caption='Visit paused'}
  if(mode!==oldMode||action.dataset.mode!==mode||action.querySelector('span').textContent!==title){
    oldMode=mode;action.dataset.mode=mode;action.disabled=mode==='wait'
    action.innerHTML=icon(glyph)+'<span>'+title+'</span>'
  }
  const label=(session.rehearsal?conditions[s[3]]+' · ':'')+'Visit '+s[2]
  if($('#visit span').textContent!==label)$('#visit span').textContent=label
  if(!descriptions)caption=''
  if(caption!==oldCaption){$('#caption').textContent=caption;$('#caption').hidden=!caption;oldCaption=caption}
}
function frame(now){
  requestAnimationFrame(frame)
  if(showUntil<now)$('#notice').hidden=true
  if(!view||document.hidden||lost||(paused||sheet.open)&&frameTime)return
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
  den.draw(canvas.clientWidth,canvas.clientHeight)
  for(const k of keys){
    const label=$('#'+k)
    if(s[449]||s[64]||s[115]||s[120]){label.hidden=true;continue}
    const p=view.points[k]
    label.hidden=!showNames||!!s[64]
    const y=Math.max(32,p.y-p.r*1.47-21)
    const a=s[(k==='pip'?32:48)+2]
    label.classList.toggle('resting',a===3)
    label.classList.toggle('happy',a===9)
    label.style.translate=Math.round(p.x)+'px '+Math.round(y)+'px'
  }
  submitted=true
}
worker.onmessage=({data})=>{
  if(data.type==='survey')return world.survey(data)
  if(data.type==='error')return error(data.message,data.retryable,data.stale)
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
  window.gardenProbe=()=>({ready,s:Array.from(s||[]),session,samples,span:view?.framing.span,plains:view?.plains.stats(),den:view?.den.stats(),points:view?.points,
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
