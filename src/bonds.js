// Read-only projection of the two native residents. No timers, XP or
// acceptance decisions on the host. A restored encounter takes this same path.
import {art} from './atlas.js'

const names=['Pip','Brin']
const offset=i=>464+64*i
const mark=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const pen=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
const tracks=pen('M2 18 Q7 4 12 14 T22 9 M2 10 Q5 3 10 7 M14 17 Q18 22 22 16')
const acts=[
  ['Share',art('fruit'),'Share an apple'],
  ['Play',pen('M2 18q2-8 9-10l-1-5 7 4 5 5-6 2-3-2-4 3-1 5M2 10 6 7m-3 8 2-2m10 4 4 2'),'Give chase'],
  ['Rest',art('moon'),'Rest side by side'],
  ['Nuzzle',pen('M3 6Q8 3 11 12L7 16 2 13M21 6Q16 3 13 12l4 4 5-3M7 8 8 9m9-1-1 1M8 19q4 3 8 0'),'Offer comfort'],
  ['Teach',pen('M2 18Q10-8 22 13m-6-1 6 1-1-6M7 19q5-10 12 0'),'Teach a bound'],
  ['Spar',pen('M6 3 9 9 3 7l8 7-4 7M18 3l-3 6 6-2-8 7 4 7M2 15l4 1m16-1-4 1'),'Test their strength'],
  ['Tandem',pen('M2 17Q5 6 14 4m-5 0h5v5M9 20Q12 10 21 8m-5 0h5v5'),'Leap in step'],
  ['Mend',pen('M12 21C-8 8 7-2 12 7c5-9 20 1 0 14ZM12 7l-2 4 4 2-2 4M8 10l5 1m-2 3 5 1'),'Make peace'],
  ['Space',pen('M10 12H2l4-4m-4 4 4 4m8-4h8l-4-4m4 4-4 4M12 5v2m0 10v2'),'Give space'],
  ['Free will',tracks,'Let them choose now']
]
const paths=[
  ['Provider','Each apple shared satisfies more hunger.'],
  ['Playmate','A fresh chase builds agility.'],
  ['Teacher','Fresh lessons build stamina as well as agility for the pupil.'],
  ['Rival','When both have two wins, a fresh bout trains them both and losses sting less.'],
  ['Shelter','Resting together brings a deeper recovery.'],
  ['Wayfarer','Five trail arrivals add 2 to the crew at Dusk Crossing.'],
  ['In step','Three tandem leaps add 4 to the crew at Dusk Crossing.'],
  ['Peacemaker','Making peace relieves up to 50 strain.']
]
function describe(k,a,result,reason,winner){
  const p=names[a],q=names[1-a]
  if(result===2||result===3)return ['They part.',q+' needs rest.',q+' is full.',q+' draws back. Give them space.',
    q+' wants to see more first.',q+' snaps at '+p+'.','', '',q+' needs food.'][reason]
  return ['',reason===6?p+' returns the favor.':p+' shares an apple with '+q+'.',
    q+' takes up the chase.','They settle shoulder to shoulder.',q+' leans into '+p+'.',
    q+' follows '+p+'’s bound.',names[winner-1]+' wins the bout.','They leap in step.',
    q+' accepts '+p+'’s apology.',reason===8?'They forage along the bank.':p+' gives '+q+' room.','They reached another farm.',
    'They made the house their den.','They celebrated together.','They finished a course together.',
    'They came up short on the course.','Brin used a new reed after watching Pip.'][k]
}
function entry(s,i,j=0){
  const at=offset(i)+24+j*5,code=s[at],changes=s[at+3]
  const diff=['Trust','Joy','Respect','Strain'].map((name,v)=>{
    const d=((changes>>7*v)&127)-64
    return d?name+' '+(d>0?'+':'')+d:''
  }).filter(Boolean)
  return {caption:describe(code&15,code>>4&1,code>>5&7,code>>8&15,code>>12),
    diff,visit:s[at+2],tick:s[at+1],earned:s[at+4]}
}
function tone(s,i){
  const k=offset(i),r=32+16*i
  if(s[k+8]>=35)return 'On guard'
  if(s[r+7]>=720)return 'Tired'
  if(s[r+6]>=850)return 'Hungry'
  if(s[k+17])return 'Grateful'
  if(s[k+8]>=14)return 'Uneasy'
  if(s[k+5]>=75)return 'Devoted'
  if(s[k+6]>=55)return 'Playful'
  if(s[k+7]>=55)return 'Impressed'
  return s[k+5]>=40?'At ease':i?'Watchful':'Curious'
}
// X is signed relative to the other creature at contact, even if the
// actors cross during a gesture. A drag returned to the origin cancels.
export function invitation(x,y,moved=false){
  if(Math.hypot(x,y)<24)return moved?0:1
  const sector=Math.round(Math.atan2(y,x)*4/Math.PI)
  return [2,4,3,8,9,6,5,7][(sector+8)%8]
}
function hint(s){
  const both=Math.min(s[469],s[533]),joy=Math.min(s[470],s[534])
  if(!s[474]||!s[538])return 'Have each of them offer something.'
  if(!s[486]&&!s[550])return 'Drag up to teach a bound first.'
  if(both<50)return 'They need more trust to leap together. '+both+' / 50'
  if(joy<35)return 'They need more joy to leap together. '+joy+' / 35'
  return 'Give them room to ease the strain.'
}
function prompt(s){
  if(s[459]&128)return 'Drag down and away to make peace.'
  if(!s[473])return 'Tap a creature to share an apple. Drag to invite.'
  if(s[459]&64&&!s[479])return 'Drag up toward a friend to leap in step.'
  return ['Tap a name to recall a shared moment.','Drag toward a friend for a chase.',
    'Drag up to show them how to bound.','Drag down to rest together.','Drag apart to give them space.',
    'Drag down toward a friend to nuzzle.','Drag up and away for a friendly bout.',
    'Tap the grass to let them decide.'][s[473]%8]
}
export function companions({send,view}){
  const $=id=>document.getElementById(id)
  const canvas=$('garden'),together=document.createElement('button'),deck=document.createElement('div')
  together.id='together'
  together.innerHTML=tracks+'Together'
  together.hidden=deck.hidden=true
  $('dock').before(together)
  const command=intent=>send('input',{intent})
  together.onclick=()=>command(68)
  deck.id='companions'
  document.querySelector('main').append(deck)
  deck.innerHTML=`
    <button id="part" class="round" aria-label="Return to Reed Bend">${mark('return')}</button>
    <button id="kinWatch" class="round" aria-label="Watch without controls">${mark('eye')}</button>
    <button id="kinShow" aria-label="Show companion controls" hidden></button>
    ${names.map((name,i)=>`<button data-lead="${i}" aria-label="Recall ${name}’s memories"><b>${name}</b><span></span></button>`).join('')}
    <div id="kinCaption" role="status"><strong></strong><span></span></div>
    <div id="kinTrack" hidden></div>
    <div id="kinAim" hidden></div>`
  const tags=[...deck.querySelectorAll('[data-lead]')]
  tags.forEach(tag=>{tag.hidden=true})
  const part=$('part'),caption=$('kinCaption'),aim=$('kinAim'),track=$('kinTrack')
  let s,prior='',drag,available=false,shown=false,recall,leader=0
  const positions=()=>{const {pip,brin}=view().points;return [pip,brin]}
  const accepting=()=>available&&s[449]&&!s[458]&&[0,1,6].includes(s[450])
  function cancel(){
    drag=null
    aim.hidden=track.hidden=true
  }
  function hide(v){
    cancel()
    deck.classList.toggle('quiet',v)
    $('kinShow').hidden=!v
  }
  $('kinWatch').onclick=()=>hide(true)
  $('kinShow').onclick=()=>hide(false)
  part.onclick=()=>{cancel();command(69)}
  function say(head,note){
    caption.firstElementChild.textContent=head
    caption.lastElementChild.textContent=note
  }
  function narrate(head,note,index=-1){
    recall={head,note,index,until:s[0]+80}
    say(head,note)
  }
  function memory(i){
    const k=offset(i),n=Math.min(8,s[k+9])
    const j=recall?.who===i?(recall.index+1)%(n+1):0
    if(j===n){
      narrate(names[i]+' · '+tone(s,i),'Trust '+s[k+5]+' · Joy '+s[k+6]+' · Respect '+s[k+7]+' · Strain '+s[k+8],j)
    }else{
      const m=entry(s,i,j)
      narrate('Visit '+m.visit+' · '+m.caption,names[i]+' · '+(m.diff.join(' · ')||tone(s,i)),j)
    }
    recall.who=i
  }
  function bid(i,b){
    if(!b||!accepting())return
    if(b!==10&&!(s[459]&1<<(b-1))){
      narrate(acts[b-1][2],b===1?'Gather apples in Honey Orchard.':b===7?hint(s):'They’re at peace already.')
      return
    }
    recall=null
    prior=''
    leader=i
    command(b===10?89:69+i*10+b)
  }
  tags.forEach((tag,i)=>{
    tag.onclick=()=>memory(i)
    tag.onkeydown=e=>{
      if(!e.repeat&&/^[0-9]$/.test(e.key))bid(i,+e.key||10)
    }
  })
  // Pointer ownership lasts until release, loss of capture, or a native
  // decision. No presentation gesture pauses or overwrites that decision.
  canvas.addEventListener('pointerdown',e=>{
    if(!accepting()||e.button||!e.isPrimary||!shown||!$('kinShow').hidden)return
    const pts=positions(),x=e.clientX,y=e.clientY
    const distances=pts.map(p=>Math.hypot(x-p.x,y-p.y)/Math.max(28,p.r))
    const i=Number(distances[1]<distances[0])
    drag={x,y,i,pointer:e.pointerId,toward:pts[1-i].x>=pts[i].x?1:-1,ground:distances[i]>1.42}
    canvas.setPointerCapture(e.pointerId)
  })
  function gesture(e){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)>=24)drag.moved=true
    if(drag.ground)return drag.moved?0:10
    return invitation(dx*drag.toward,dy,drag.moved)
  }
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.pointer)return
    const b=gesture(e)
    if(!drag.moved||drag.ground)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    track.hidden=aim.hidden=false
    track.style.translate=drag.x+'px '+drag.y+'px'
    track.style.rotate=Math.atan2(dy,dx)+'rad'
    track.style.width=Math.hypot(dx,dy)+'px'
    if(drag.preview!==b){
      aim.innerHTML=b?acts[b-1][1]+acts[b-1][0]:'Cancel'
      aim.classList.toggle('locked',!!b&&!(s[459]&1<<(b-1)))
      drag.preview=b
    }
    const x=Math.max(72,Math.min(innerWidth-72,e.clientX))
    aim.style.translate=x+'px '+Math.max(30,e.clientY-68)+'px'
  })
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==drag?.pointer)return
    const b=gesture(e),i=drag.i
    cancel()
    bid(i,b)
  })
  for(const event of ['pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
    if(e.pointerId===drag?.pointer)cancel()
  })
  window.addEventListener('pointerdown',e=>{if(drag&&e.pointerId!==drag.pointer)cancel()},true)
  window.addEventListener('blur',cancel)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()})
  function paint(){
    const phase=s[450],act=s[453],who=s[454],pending=s[458],n=s[473]
    if(recall&&(s[0]>=recall.until||pending===69||phase===7)){recall=null;prior=''}
    const key=[phase,act,who,s[455],pending,n,s[459],tone(s,0),tone(s,1),s[0]-s[489]<58].join()
    if(prior===key)return
    prior=key
    part.disabled=phase===7||pending===69
    tags.forEach((tag,i)=>{tag.lastElementChild.textContent=tone(s,i)})
    if(recall)return
    let headline='At the bend',note=prompt(s)
    if(phase===1)headline='Brin crosses the creek.'
    else if((!phase||phase===6)&&n){
      const m=entry(s,leader)
      headline=m.caption
      const earned=paths.findIndex((_,j)=>m.earned&(1<<j))
      if(s[0]-m.tick<58){
        if(earned>=0)note=names[leader]+' earned '+paths[earned][0]+' · '+paths[earned][1]
        else if(m.diff.length)note=names[leader]+' · '+m.diff.join(' · ')
      }
    }else if(phase===7){headline='Back to the bend.';note=''}
    else if(act){
      headline=phase===2?names[who]+' offers '+['','an apple.','a chase.','a rest.','a nuzzle.','a lesson.','a friendly bout.','a tandem leap.','peace.','some space.'][act]:
        describe(act,who,s[455],s[457],s[460])
      note=phase===2?'Waiting for '+names[1-who]+'.':phase===5?'Try giving them room.':''
    }
    if(pending)note=pending===69?'Returning after this moment.':pending===89?'They’ll choose next.':names[+(pending>=80)]+' next · '+acts[pending%10][0]
    say(headline,note)
  }
  function draw(width,height){
    if(!s?.[449]||!$('kinShow').hidden)return
    const pts=positions()
    shown=pts.every(p=>Number.isFinite(p.r)&&p.r>0)
    if(!shown)return
    const x=pts.map(p=>Math.min(width-50,Math.max(50,p.x)))
    if(Math.abs(x[1]-x[0])<98){
      const left=x[1]<x[0]?1:0
      const mid=Math.min(width-100,Math.max(100,(x[0]+x[1])/2))
      x[left]=mid-50;x[1-left]=mid+50
    }
    const active=accepting()
    tags.forEach((tag,i)=>{
      const p=pts[i]
      const y=Math.min(height-100,Math.max(41,p.y-p.r*1.15-26))
      tag.hidden=!active||p.x<0||p.x>width||p.y<0||p.y>height||
        (y<94&&(x[i]<123||x[i]>width-123))
      tag.style.translate=Math.round(x[i])+'px '+Math.round(y)+'px'
    })
  }
  return {draw,update(next,live){
    s=next;available=live
    together.hidden=!available||!s[118]||!!s[449]
    deck.hidden=!s[449]
    $('hud').classList.toggle('paired',!!s[449])
    if(drag&&!accepting())cancel()
    if(!s[449]){
      if(shown||prior){shown=false;prior='';recall=null;hide(false)}
      return
    }
    paint()
  }}
}
