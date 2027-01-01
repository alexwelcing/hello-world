// One mark for the motion in progress. A tap on the ground sends the same command.
const cut=ink=>'<svg class="fieldMark" aria-hidden="true" viewBox="0 0 64 38">'+ink+'</svg>'
const beast='<path fill-rule="evenodd" d="M2 12q9 9 19 5l-4-2 8-2-2-2 9 1-2-3 8 2 3-2-4-7 9 5 5-1 4-5 1 7 6 3-2 4-9 2 5 2 5-1 1 4-8 1-10-3 4 6-6 1-6-6-9 3-4 7-9 2 1-4 6-3 1-4-8 2-8 4-1-4 7-3Q5 20 2 12ZM51 10l3 1-3 2-1-1ZM24 18l10-4-6 4Z"/>'
export const moveIcon=cut(beast+'<path d="m26 31 13-4-9 5zm-24 4 10-4-4 4z"/>')
const doubleIcon=cut('<g transform="translate(8 -1) scale(.85)">'+beast+'</g><path d="m24 29 9-6 9 6-9-2zm0 7 9-6 9 6-9-2z"/>')
const sweepIcon=cut('<path d="M59 10Q26 0 10 17q-6 9 28 6l-5-3 12 1-3-4 18 3-11 11v-4Q11 35 4 23-4 4 44 5ZM8 29q10 5 34 2-13 7-34-2ZM24 16q11-7 32-4-17 0-32 4Z"/>')
const diveIcon=cut('<g transform="translate(28 -8) rotate(49) scale(.73)">'+beast+'</g><path d="m5 29 23 4-10-9 16 8-4 3h-9zm35 6 18-14-7 10 12-1-11 5z"/>')
const get=id=>document.getElementById(id)
const names=['Pip','Brin']
const moves=['','Jump','Double jump','Tail sweep','Dive']
const icons=[null,moveIcon,doubleIcon,sweepIcon,diveIcon]
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
const level=rank=>'Lv. '+rank
// A short frame represents a garden with no move experience yet.
// FTLC publishes the thresholds, unlocks, availability and move counts.
function record(s,i){
  const k=336+56*i
  const rank=s[k+9]||1,xp=s[k+10]||0,base=s[k+11]||0,next=s[k+12]??2
  const progress=next?(xp-base)/(next-base):1
  return {rank,xp,base,next,progress,unlocked:s[k+13]??5,k}
}
function nextStep({unlocked,next,xp}){
  if(!next)return 'Top level'
  const goal=!(unlocked&2)?'double jump':!(unlocked&8)?'dive':'next level'
  return (next-xp)+' XP to '+goal
}
export function strokeMove(dx,dy){
  if(Math.hypot(dx,dy)<22)return 1
  return Math.abs(dx)>Math.abs(dy)?3:dy>0?4:1
}
export function practicePanel({command,follow,message}){
  const deck=get('denControls'),panel=document.createElement('div')
  const opener=id=>{
    const button=document.createElement('button')
    button.id=id
    button.innerHTML=moveIcon+'Moves'
    button.setAttribute('aria-label','Practice moves')
    button.onclick=()=>command(58)
    return button
  }
  get('walkHide').before(opener('walkMoves'))
  const den=opener('denMoves')
  den.hidden=panel.hidden=true
  panel.id='moveDeck'
  panel.innerHTML=`<div id="movePrompt" role="status"></div>
    <button id="moveWho"><b><span></span><svg><path d="M4 7h16m-5-5 5 5-5 5M20 17H4l5-5m-5 5 5 5"/></svg></b><small></small><i></i></button>
    <button id="moveExit" aria-label="End practice"><svg><use href="#close"/></svg></button>
    <button id="moveStroke" aria-label="Tap to jump. Swipe sideways to sweep or down to dive."></button>`
  deck.append(den,panel)
  const prompt=get('movePrompt'),actor=get('moveWho'),stroke=get('moveStroke')
  let s,who,drag,shown
  get('moveExit').onclick=()=>command(59)
  function focus(i){
    follow(i)
    update(s,i,false)
  }
  actor.onclick=()=>focus(1-who)
  function move(kind){
    if(panel.hidden||get('hud').hidden)return
    const r=record(s,who)
    if(kind===4&&!(r.unlocked&8)){
      message('Dive opens at level 3. '+nextStep(r))
      return
    }
    // FTLC owns the motor buffer and double jump. Keep the key live
    // during takeoff, even when the renderer is a few steps behind.
    command((kind===4?62:kind===3?61:60)+who*4)
  }
  // A stroke on the body belongs to that creature even if the camera moves.
  // A stroke on the ground or the thumb mark belongs to the lens subject.
  function begin(e,target,hit=-1){
    if(panel.hidden||!e.isPrimary||e.button||drag)return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,actor:hit<0?who:hit}
    target.setPointerCapture(e.pointerId)
  }
  const clear=()=>{drag=null}
  stroke.onpointerdown=e=>begin(e,stroke)
  stroke.onclick=e=>{if(!e.detail)move(1)}
  for(const target of [stroke,get('garden')]){
    target.addEventListener('pointerup',e=>{
      if(e.pointerId!==drag?.id)return
      const kind=strokeMove(e.clientX-drag.x,e.clientY-drag.y),i=drag.actor
      clear()
      if(i!==who)focus(i)
      move(kind)
    })
    for(const name of ['pointercancel','lostpointercapture'])target.addEventListener(name,e=>{
      if(e.pointerId===drag?.id)clear()
    })
  }
  window.addEventListener('pointerdown',e=>{if(drag&&e.pointerId!==drag.id)clear()},true)
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()})
  window.addEventListener('keydown',e=>{
    if(e.repeat||panel.hidden||e.altKey||e.metaKey||e.ctrlKey)return
    const kind=({ArrowLeft:3,ArrowRight:3,ArrowUp:1,ArrowDown:4})[e.key]
    if(kind){e.preventDefault();move(kind)}
  })
  function update(state,subject,paused){
    const active=!!state[344]&&!paused
    den.hidden=active||paused||state[115]!==6||!state[208]
    deck.classList.toggle('practising',active)
    panel.hidden=!active
    if(!active||subject!==who||drag&&[115,120,137,138,209].some(k=>s[k]!==state[k]))clear()
    if(!active)return
    s=state;who=subject
    const r=record(s,who)
    const {rank,xp,base,next,unlocked,k}=r
    const kind=s[k],stage=s[k+1],ready=s[k+3],queued=s[k+7]
    const id=String(who)
    if(actor.dataset.subject!==id){
      actor.dataset.subject=id
      actor.setAttribute('aria-label','Switch to '+names[1-who])
    }
    text(actor.querySelector('span'),names[who])
    text(actor.querySelector('small'),level(rank)+' · '+xp+(next?' / '+next:'')+' XP')
    actor.lastElementChild.style.transform='scaleX('+r.progress+')'
    const mark=ready&2?2:(stage&&kind)||1
    if(shown!==mark){
      shown=mark
      stroke.innerHTML=icons[mark]+'<span>'+['','Jump','Again','Sweep','Dive'][mark]+'</span>'
    }
    stroke.classList.toggle('ready',!!(ready&3))
    const points=s[k+20],award=points&&s[k+21]<=60
    let label
    if(queued)label=moves[queued]+' queued'
    else if(stage===1||stage===2){
      const cue=ready&2?' · Tap again'+(ready&8?' or swipe down':''):ready&8?' · Swipe down to dive':''
      label=moves[kind]+cue
    }else if(award&&xp-points<base){
      label=level(rank)+(rank===2?' · Double jump unlocked':rank===3?' · Dive unlocked':' · More force')
    }else if(award)label=moves[s[k+22]]+' · +'+points+' XP'+(s[k+5]?' · Object hit':'')
    else if(!ready)label='Finding footing…'
    else if(!(unlocked&2))label='Tap to jump · Swipe sideways to sweep'
    else if(!(unlocked&8))label='Tap twice to double jump · '+nextStep(r)
    else label='Swipe sideways to sweep or down in air to dive'
    text(prompt,label)
    prompt.classList.toggle('reward',!!award&&!queued&&stage!==1&&stage!==2)
  }
  return {update,begin}
}
