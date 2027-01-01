// Read-only projection of the two native residents. No timers, XP or
// acceptance decisions on the host. A restored encounter takes this same path.
import {portrait,art} from './atlas.js'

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
  ['Provider',11,3,'Each apple shared satisfies more hunger.'],
  ['Playmate',20,3,'A fresh chase builds agility.'],
  ['Teacher',22,2,'Fresh lessons build stamina as well as agility for the pupil.'],
  ['Rival',12,2,'When both have two wins, a fresh bout trains them both and losses sting less.'],
  ['Shelter',21,4,'Resting together brings a deeper recovery.'],
  ['Wayfarer',19,5,'Five trail arrivals add 2 to the crew at Dusk Crossing.'],
  ['In step',15,3,'Three tandem leaps add 4 to the crew at Dusk Crossing.'],
  ['Peacemaker',14,2,'Making peace relieves up to 50 strain.']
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
function journal(s,i,skills){
  const k=offset(i),n=s[k+9],r=32+16*i
  const selector=(which,label,on)=>'<button '+(on?'class="main" ':'')+'data-do="kin'+which+'">'+label+'</button>'
  const tabs='<div class="row kinTabs">'+names.map((name,j)=>selector(j,portrait(j)+name,!skills&&i===j)).join('')+
    selector(2,'Growth',skills)+'</div>'
  if(skills)return tabs+
    '<p>Each new habit adds a copper horn band or a brass inlay. Vary activities for skill points. Pushing too hard can start a fight.</p>'+
    '<p>Two lessons and 45 respect help a pupil try climbing furniture in the den and outdoors.</p>'+
    '<section class="kinGoal"><h3>Tandem leap '+(s[459]&64?'· Ready':'')+'</h3>'+
    ['Both offer something','Complete a lesson','Both reach 50 trust','Both reach 35 joy','Both below 35 strain'].map((label,j)=>
      '<div>'+art([s[474]&&s[538],s[486]||s[550],Math.min(s[469],s[533])>=50,Math.min(s[470],s[534])>=35,Math.max(s[472],s[536])<35][j]?'check':'lock')+label+'</div>').join('')+'</section>'+
    paths.map(([title,idx,target,text],rank)=>'<div class="kinHabit"><h3>'+title+'</h3><small>'+
      ['Apples given','Chases','Lessons led','Bouts won','Shared rests','Farms reached','Leaps together','Apologies made'][rank]+'</small><div>'+
      names.map((name,j)=>'<b>'+name+' '+(s[offset(j)+idx]>=target?'✓':s[offset(j)+idx]+' / '+target)+'</b>').join('')+'</div><p>'+text+'</p></div>').join('')
  const prefers=s[462+i]
  const tendency=prefers?'<p>'+names[i]+' now tends to '+['','share food','start a chase','seek a quiet rest','','give lessons','ask for a bout','leap in step','make peace'][prefers]+'.</p>':''
  const climbing=s[k+13]>=2&&s[k+7]>=45?'<p>Tries the high climb on furniture.</p>':''
  const feelings=['Trust','Joy','Respect','Strain'].map((name,j)=>
    '<div><b>'+s[k+5+j]+'</b>'+name+'<i style="--score:'+s[k+5+j]+'%"></i></div>').join('')
  let history=''
  for(let j=0;j<Math.min(n,8);j++){
    const m=entry(s,i,j)
    history+='<li><small>Visit '+m.visit+' &nbsp;·&nbsp; Encounter '+(n-j)+'</small><h3>'+m.caption+'</h3>'+
      '<span>'+(m.diff.join(' · ')||'No change')+'</span>'+
      paths.map(([name],v)=>m.earned&(1<<v)?'<strong>Earned '+name+'</strong>':'').join('')+'</li>'
  }
  return tabs+'<h3>'+names[i]+' toward '+names[1-i]+' · '+tone(s,i)+'</h3><div class="kinScores">'+feelings+'</div>'+
    '<p>Hunger '+Math.round(s[r+6]/10)+'% &nbsp;·&nbsp; Fatigue '+Math.round(s[r+7]/10)+'%'+
    (s[k+17]?'<br>Wants to return a favor.':'')+'</p>'+
    tendency+climbing+'<div class="entry"><small>'+s[k+10]+' invitations made &nbsp;·&nbsp; '+s[k+13]+' lessons received</small></div>'+
    (n?'<ol class="kinHistory">'+history+'</ol>':'<p>Their first encounter will go here. Try sharing an apple, then give them a moment to choose for themselves.</p>')
}

export function companions({send,modal,message}){
  const $=id=>document.getElementById(id)
  let s,lead=0,prior='',quiet=false
  const together=document.createElement('button'),deck=document.createElement('div')
  together.id='together'
  together.innerHTML=tracks+'Together'
  together.hidden=deck.hidden=true
  $('dock').before(together)
  together.onclick=()=>send('input',{intent:68})
  deck.id='companions'
  document.querySelector('main').append(deck)
  deck.innerHTML=`<div class="kinHead">
    <button id="part" class="round" aria-label="Return to Reed Bend">${mark('return')}</button>
    <div><b>Pip &amp; Brin</b><span id="kinTitle"></span></div>
    <button id="kinWatch" class="round" aria-label="Hide companion controls">${mark('eye')}</button>
    <button id="kinBook" class="round" aria-label="Shared memories">${mark('book')}</button></div>
    <div id="kinDock">
    <div id="kinCaption" role="status"><strong></strong><span></span></div>
    <div class="kinPad"><div class="kinLeads" role="group" aria-label="Who makes the offer?">
    ${names.map((name,i)=>`<button data-lead="${i}" aria-label="Suggest as ${name}">${portrait(i)}<b>${name}</b><span></span></button>`).join('')}</div>
    <div class="kinActs">${acts.map(([label,drawing,hint],i)=>`<button data-bid="${i+1}" aria-label="${hint}">${drawing}<span>${label}</span></button>`).join('')}</div></div></div>
    <button id="kinShow" aria-label="Show companion controls" hidden></button>`
  const leads=[...deck.querySelectorAll('[data-lead]')],bids=[...deck.querySelectorAll('[data-bid]')]
  function hide(v){
    deck.classList.toggle('quiet',quiet=v)
    $('kinShow').hidden=!v
  }
  $('kinWatch').onclick=()=>hide(true)
  $('kinShow').onclick=()=>hide(false)
  $('part').onclick=()=>send('input',{intent:69})
  $('kinBook').onclick=()=>book(lead)
  function book(i){
    if(i<2)lead=i
    paint()
    modal(i===2?'Growing together':'Shared memories',journal(s,lead,i===2),'kinPage')
  }
  leads.forEach((b,i)=>b.onclick=()=>{lead=i;paint()})
  bids.forEach((b,j)=>b.onclick=()=>{
    if(j<9 && !(s[459]&(1<<j))){
      if(j===6)book(2)
      else message(j===0?'Gather apples in Honey Orchard.':'They’re at peace already.')
      return
    }
    send('input',{intent:j===9?89:70+lead*10+j})
  })
  function paint(){
    if(!s?.[449])return
    const phase=s[450],act=s[453],who=s[454],pending=s[458],n=s[473]
    const key=[phase,act,who,s[455],pending,n,lead,s[459],tone(s,0),tone(s,1),s[0]-s[489]<106].join()
    if(prior===key)return
    prior=key
    const scoring=!phase||phase===6
    const accepts=scoring||phase===1
    const last=n&&entry(s,lead)
    let headline='Who takes the lead?',note='Pick a move or let them choose.'
    if(phase===1)headline='Brin crosses the creek.'
    else if(scoring && last){
      headline=last.caption
      const earned=paths.findIndex((_,j)=>last.earned&(1<<j))
      note=earned>=0?names[lead]+' earned '+paths[earned][0]:
        s[0]-last.tick<106&&last.diff.length?names[lead]+' · '+last.diff.slice(0,2).join(' · '):'Choose a move or watch them decide.'
    }else if(phase===7){headline='Back to the bend.';note=''}
    else if(act){
      headline=phase===2?names[who]+' offers '+['','an apple.','a chase.','a rest.','a nuzzle.','a lesson.','a friendly bout.','a tandem leap.','peace.','some space.'][act]:
        describe(act,who,s[455],s[457],s[460])
      note=phase===2?'Waiting for '+names[1-who]+'.':phase===5?'Try giving them room.':names[who]+' leads · '+acts[act-1][0]
    }
    if(pending)note=pending===69?'Returning after this moment.':pending===89?'They’ll choose next.':names[+(pending>=80)]+' next · '+acts[pending%10][0]
    $('kinTitle').textContent=n?n+' shared '+(n===1?'memory':'memories'):'Reed Bend'
    $('kinCaption').querySelector('strong').textContent=headline
    $('kinCaption').querySelector('span').textContent=note
    $('part').disabled=phase===7||pending===69
    leads.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===lead))
      b.querySelector('span').textContent=tone(s,i)
    })
    bids.forEach((b,j)=>{
      b.disabled=!accepts||!!pending
      b.classList.toggle('inUse',j===act-1||pending>=70&&j===(pending===89?9:pending%10))
      b.classList.toggle('locked',j!==9&&!(s[459]&(1<<j)))
      if(!j)b.querySelector('span').textContent='Share · '+s[70]
    })
  }
  return {book,update(next,available){
    s=next
    together.hidden=!available||!s[118]||!!s[449]
    deck.hidden=!s[449]
    $('hud').classList.toggle('paired',!!s[449])
    if(!s[449]){prior='';if(quiet)hide(false);return}
    paint()
  }}
}
