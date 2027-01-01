// Field marks for the three thumb controls. Use the same horned outline
// on every surface, including the resident book and the small home button.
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
const how=['','Push off the ground.','Tap Jump twice.','Swing at loose objects.','Tap Dive after a jump.']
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
export function practiceLink(s,i){
  const r=record(s,i)
  return '<button class="moveLink" data-do="practice'+i+'" '+(s[118]?'':'disabled')+'>'+moveIcon+
    '<span>'+(s[118]?'Practice moves':'Power moves')+' · '+level(r.rank)+
    '<small>'+names[i]+' · '+r.xp+' XP · '+nextStep(r)+'</small></span>'+
    (s[118]?'<svg><path d="M4 12h15m-6-6 6 6-6 6"/></svg>':'')+'</button>'
}
function guide(s,i){
  const r=record(s,i),k=r.k
  return '<div class="moveSummary"><b>'+level(r.rank)+' · '+r.xp+' XP</b>'+nextStep(r)+
    '<i class="meter"><i style="width:'+100*r.progress+'%"></i></i></div>'+
    moves.slice(1).map((name,j)=>{
      const open=r.unlocked&(1<<j)
      return '<div class="moveRow">'+icons[j+1]+'<span>'+name+'<small>'+how[j+1]+'</small></span>'+
        '<b>'+(open?'× '+s[k+14+j]:j===1?'Lv. 2':'Lv. 3')+'</b></div>'
    }).join('')+
    '<div class="moveTotals">'+['Moves','Objects','Skills'].map((name,j)=>
      '<span>'+name+'<b>'+s[k+[18,24,25][j]]+' XP</b></span>').join('')+'</div>'+
    '<p>Earn 1 XP for a jump or sweep, 2 for a double jump and 3 for a dive. Hit objects or land on them for extra XP.</p>'+
    '<p>Agility, craft and stamina count too. Each level past 3 adds power.</p>'+
    '<div class="row"><button class="main" data-do="close">Back to practice</button></div>'
}

export function practicePanel({command,follow,modal}){
  const deck=get('denControls'),panel=document.createElement('section')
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
  panel.setAttribute('aria-label','Practice moves')
  panel.innerHTML='<div id="movePrompt" role="status"></div><div class="moveRecord">'+
    names.map((name,i)=>'<button data-train="'+i+'">'+name+'<small></small><i></i></button>').join('')+
    '<button id="moveBook"><svg><use href="#book"/></svg><span></span></button>'+
    '<button id="moveExit" aria-label="End practice"><svg><use href="#close"/></svg></button></div>'+
    '<div class="moveKeys">'+[3,1,4].map(kind=>
      '<button data-move="'+kind+'">'+icons[kind]+'<span>'+moves[kind]+'</span></button>'
    ).join('')+'</div>'
  deck.append(den,panel)
  const residents=[...panel.querySelectorAll('[data-train]')],buttons=[...panel.querySelectorAll('[data-move]')]
  const [sweep,jump,dive]=buttons,book=get('moveBook'),prompt=get('movePrompt')
  const current=book.querySelector('span')
  let s,who
  get('moveExit').onclick=()=>command(59)
  book.onclick=()=>modal(names[who]+' · Power moves',guide(s,who),'guide')
  residents.forEach((button,i)=>{
    button.onclick=()=>{
      follow(i)
      update(s,i,false)
    }
  })
  // Send every tap, including two before the next paint. Only the native
  // motor can accept a buffered move. Keep unlocked keys responsive even
  // when a slow renderer still shows the preceding readiness mask.
  buttons.forEach((button,j)=>{
    const key=[61,60,62][j]
    const press=()=>command(key+4*who)
    button.onpointerdown=e=>{if(e.button===0)press()}
    button.onclick=e=>{if(!e.detail)press()} // keyboard & assistive activation
  })
  function update(state,subject,paused){
    const active=!!state[344]&&!paused
    den.hidden=active||paused||state[115]!==6||!state[208]
    deck.classList.toggle('practising',active)
    panel.hidden=!active
    if(!active)return
    s=state;who=subject
    const r=record(s,who)
    const {rank,xp,base,next,unlocked,k}=r
    const kind=s[k],stage=s[k+1],ready=s[k+3],queued=s[k+7]
    residents.forEach((button,i)=>{
      const resident=i===who?r:record(s,i)
      const pressed=String(i===who)
      if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed)
      text(button.querySelector('small'),level(resident.rank))
      button.lastElementChild.style.transform='scaleX('+resident.progress+')'
    })
    text(current,xp+(next?' / '+next:'')+' XP')
    const description=names[who]+' · '+level(rank)+' · '+current.textContent+' · Open move guide'
    if(book.getAttribute('aria-label')!==description)book.setAttribute('aria-label',description)
    // Readiness is a visual cue. Locked moves are the only disabled keys.
    dive.disabled=!(unlocked&8)
    text(dive.lastElementChild,dive.disabled?'Dive · Lv. 3':'Dive')
    text(jump.lastElementChild,ready&2?'Jump again':'Jump')
    sweep.classList.toggle('ready',!!(ready&4))
    jump.classList.toggle('ready',!!(ready&3))
    dive.classList.toggle('ready',!!(ready&8))
    const points=s[k+20],award=points&&s[k+21]<=100
    let label
    if(queued)label=moves[queued]+' queued'
    else if(stage===1||stage===2){
      const cue=ready&2?' · Jump again'+(ready&8?' or Dive':''):ready&8?' · Tap Dive':''
      label=(s[k+6]?names[who]+' · ':'')+moves[kind]+cue
    }else if(award&&xp-points<base){
      label=level(rank)+(rank===2?' · Double jump unlocked':rank===3?' · Dive unlocked':' · More force')
    }else if(award)label=moves[s[k+22]]+' · +'+points+' XP'+(s[k+5]?' · Object hit':'')
    else if(!ready)label='Finding footing…'
    else if(!(unlocked&2))label=nextStep(r)
    else if(!(unlocked&8))label='Tap Jump twice · '+nextStep(r)
    else label='Jump twice or Jump then Dive'
    text(prompt,label)
    prompt.classList.toggle('reward',!!award&&!queued&&stage!==1&&stage!==2)
  }
  return {update}
}
