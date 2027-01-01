import {art,portrait,placeNames,stages,tokens} from './atlas.js'
import {call} from './audio.js'
import {fingerpost,rituals,bits,finds} from './roam/fingerpost.js'

const names=['Pip','Brin']
const work=['','Pick fruit','Gather light','Weave shelter']
const progress=['Taking a bite','Playing catch','Napping','Picking fruit','Gathering light','Weaving shelter']
const rewards=['Stamina +1','Agility +2','Stamina +2','3 fruit · 1 reed','2 glow · 1 reed · 1 shell','2 fiber · 1 shell']
const $=query=>document.querySelector(query)
const label=(id,text,kind='',disabled=false)=>`<button data-do="${id}" class="${kind}" ${disabled?'disabled':''}>${text}</button>`
const titles=['Garlands','Chimes','Lanterns']
const prices=[3,5,8]
function markup(node,html){if(node._last!==html){node.innerHTML=html;node._last=html}}
function text(node,value){if(node.textContent!==value)node.textContent=value}

export function createWorld({canvas,send,message,view,watch,resume,practice}){
  let s,drag,interactive=false,previous,pending=0
  const hud=$('#hud'),panel=document.createElement('div')
  panel.id='journey';panel.hidden=true
  panel.innerHTML='<div id="race"></div><div id="commands"></div>'
  hud.append(panel)
  const dock=$('#commands'),race=$('#race')
  const intent=n=>send('input',{intent:n})
  const sign=fingerpost({hud,send,intent,practice,message})
  const tags={}
  for(const n of [28,29,30,35,36]){
    const tag=document.createElement('button')
    tag.className='crateTag'
    tag.dataset.do='go'+n
    tag.hidden=true
    tag.innerHTML=n===36?'3 apples · 2 '+art('shell'):n===35?'Sell '+art('glow')+' + '+art('fiber')+' · 3 '+art('shell'):titles[n-28]+' · '+prices[n-28]+' '+art('shell')
    tag.setAttribute('aria-label',n===36?'Buy 3 apples for 2 shells':n===35?'Sell one glow and one fiber for 3 shells':'Buy '+titles[n-28]+' for '+prices[n-28]+' shells')
    tag.onclick=()=>{
      if(!interactive||pending)return
      if(n===35&&(!s[72]||!s[73]))return message('Gather glow in the shoals and fiber in Moonwood.')
      if(n!==35&&s[74]<(n===36?2:prices[n-28]))return message('Earn shells by finding stars and completing runs.')
      pending=n
      intent(n)
    }
    panel.append(tag)
    tags[n]=tag
  }
  function draw(){
    const goods=view()?.away?.stands
    if(!goods)return
    for(const g of goods){
      const el=tags[g.id]
      el.hidden=!interactive||!g.visible
      if(!el.hidden)el.style.translate=Math.min(canvas.clientWidth-63,Math.max(63,g.x))+'px '+g.y+'px'
    }
  }
  dock.onclick=e=>{
    const button=e.target.closest('button')
    if(!button||button.disabled)return
    const id=button.dataset.do
    if(id==='resumeAway')return resume()
    if(id==='watch')return watch(true)
    if(id==='focus')return view()?.away?.focus?.(s[69])
    if(id==='seek'){
      view()?.away?.seek?.()
      return message('Tap the floating gold star.')
    }
    if(id==='lead')return
    if(id==='go27'&&!s[71])return message('Find fresh reeds in Honey Orchard or at Reed Bend.')
    if(id.startsWith('go'))intent(+id.slice(2))
  }
  function leadGesture(){
    const button=dock.querySelector('.smallface')
    button.setAttribute('aria-label','Change leader. Swipe up to play, down to rest, sideways to feed.')
    const select=i=>{
      view()?.away?.focus?.(i)
      intent(20+i)
      message(names[i]+' leads. Swipe the portrait up to play, down to rest or across to feed.',3700)
    }
    // The handler lives only as long as this portrait. Avoid leaving global
    // listeners on discarded nodes when a task or location changes.
    button.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return
      button.setPointerCapture(e.pointerId)
      const who=s[69]
      button.onpointerup=b=>{
        if(b.pointerId!==e.pointerId||!interactive||s[69]!==who)return
        const x=b.clientX-e.clientX,y=b.clientY-e.clientY
        if(Math.hypot(x,y)<12)return select(1-who)
        if(Math.max(Math.abs(x),Math.abs(y))<26)return
        const n=Math.abs(x)>Math.abs(y)?22:y<0?23:24
        if(n===22&&!s[70])return message('Pick apples in Honey Orchard.')
        intent(n)
      }
      button.onlostpointercapture=button.onpointercancel=()=>{button.onpointerup=null}
    }
    button.onclick=e=>{if(!e.detail&&interactive)select(1-s[69])}
    button.onkeydown=e=>{
      const n={ArrowLeft:22,ArrowRight:22,ArrowUp:23,ArrowDown:24}[e.key]
      if(n&&interactive){e.stopPropagation();intent(n)}
    }
  }
  function setMode(mode){
    const away=!!mode,competition=mode>=4
    panel.hidden=!away
    $('footer').hidden=away
    hud.classList.toggle('away',away)
    hud.classList.toggle('course',competition)
    race.hidden=!competition
    for(const el of Object.values(tags))el.hidden=true
    text($('h1'),competition?stages[mode-4][s[65]]:placeNames[mode])
    if(away)watch(false)
    if(away&&!competition)message('Tap a path to walk · Drag to look around',3100)
  }
  function update(next,paused){
    s=next
    const m=s[64],tier=s[65],t=s[66],was=previous
    previous=s
    const moved=!was||was[64]!==m||was[65]!==tier||was[68]&&!s[68]
    interactive=!!m&&!paused&&!s[68]&&!!s[112]
    if(!interactive||moved)drag=null
    if(moved)setMode(m)
    sign.update(s,paused)
    if(!moved&&was[78]&&!s[78]){
      if(was[78]<46)message(names[s[69]]+' · '+rewards[was[78]-22])
      else message('Pip and Brin finished together.')
      call(s[69])
    }
    if(was&&s[108]&&s[108]!==was[108])message(names[s[69]]+' is full. You kept the fruit.')
    if(pending&&was&&was[74]===s[74]&&s[0]-was[0]>0)pending=0
    if(was&&was[74]!==s[74]&&pending){
      message(pending===35?'Traded for 3 shells':pending===36?'3 fruit added':titles[pending-28]+' added to Reed Bend')
      pending=0
    }
    if(was&&s[114]>was[114]&&m>0&&m<4){
      const n=finds(s,m-1)
      call(s[69])
      message(n===3?rituals[m-1]+' unlocked at home!':'Star '+n+' of 3 · 1 shell · '+names[s[69]]+' +1 skill',2600)
    }
    if(!m)return
    const run=m===4
    text($('#visit span'),m<4?'With '+names[s[69]]+' · '+s[74]+' shells':placeNames[m]+' · Stage '+(tier+1))
    if(paused){
      markup(dock,label('resumeAway','Resume','primary'))
      return
    }
    if(m<4){
      const i=s[69],task=s[78]
      const mid=task?progress[task-22]:work[m]
      const prior=dock.firstChild
      markup(dock,label('lead',portrait(i)+'<span>'+names[i]+'</span>','smallface',!!task)+
        label('go'+(m+24),(task?'':art(['','fruit','glow','fiber'][m]))+mid,'primary',!!task)+
        label('focus',art('target'),'focus')+
        label('watch','Watch','watch')+
        label('seek',art('glow')+finds(s,m-1)+' / 3','starhint',!!task||finds(s,m-1)===3))
      if(prior!==dock.firstChild)leadGesture()
      dock.querySelector('.focus').setAttribute('aria-label','Find '+names[i])
      if(task)dock.querySelector('.primary').style.setProperty('--done',100*s[79]/s[107]+'%')
      return
    }
    if(s[68]){
      if(!was||!was[68]||moved)call(0)
      const pass=s[68]===1,again=14+(m-4)*3+tier,step=pass&&tier<2
      const prize=run?(s[110]?s[110]+' supplies':'1 reed')+' · +1 agility':pass?'Seed bed at home':'Gate '+s[105]+' held'
      markup(dock,'<div class="rule">'+(pass?'Stage complete':'Run ended')+' · '+prize+'</div>'+
        label('go'+(again+Number(step)),step?'Next stage':'Run again','primary'))
      markup(race,art('flag')+'<span>'+ (bits(s[75])+bits(s[76]))+'/6</span><span>'+s[74]+' shells</span>')
      return
    }
    const left=Math.ceil((s[67]-t)/20)
    if(run){
      const full=s[110]===3
      const ended=t>=420
      const next=Math.max(0,Math.floor((t-60)/45)+1)
      const lane=(2*next+tier+Math.floor(next/3))%3
      const tip=full?'Basket full':ended?'Heading home':s[113]?(s[97]===lane?'In position':'Change lanes'):'Pick a lane to catch'
      const items=Array.from({length:9},(_,i)=>s[98]&(1<<i)?art(tokens[(i+tier)%4]):'').join('')
      markup(race,'<span>'+left+'s</span>'+items+'<span>'+s[110]+' / 3</span>')
      markup(dock,'<div class="rule">'+tip+'</div>'+
        ['Left','Middle','Right'].map((d,i)=>label('go'+(31+i),d,'lane '+(s[97]===i&&s[113]?'chosen':''),ended||full)).join(''))
      if(was&&s[98]>was[98])call(1,true)
    }else{
      const passed=bits(s[99])
      markup(race,'<span>'+left+'s</span><span>Gate '+passed+'/3</span><span>Strength '+(s[106]+(s[101]===1?6:0))+'</span>')
      const blocked=!!s[105]
      const signal=blocked?'Pod caught':s[101]===2?'Busy bracing':s[101]===1?'They heard you':t>=360?'Almost home':'Call once'
      markup(dock,'<div class="rule">'+(blocked?'Practice finish · Both gain a skill':passed===3?'All gates clear':s[111]?'Next gate needs '+s[111]:'Open water')+'</div>'+
        label('go34',art('sounder')+signal,'primary',blocked||!!s[100]||t>=360))
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!interactive||!e.isPrimary||e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0}
  })
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag?.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag.moved+=Math.hypot(dx,dy)
    if(drag.moved>5)view()?.away?.pan?.(dx,dy)
    drag.x=e.clientX;drag.y=e.clientY
  })
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==drag?.id)return
    const tap=drag.moved<10
    drag=null
    if(s[64]===4){
      const lane=view()?.away?.lane?.(e.clientX,e.clientY)??Math.max(0,Math.min(2,Math.floor(e.clientX*3/canvas.clientWidth)))
      intent(31+lane)
    }
    else if(tap&&s[64]<4){
      const i=view()?.away?.tap?.(e.clientX,e.clientY)
      if(i>=37&&i<=45&&s[112])intent(i)
      if((i===0||i===1)&&s[112]){intent(20+i);call(i);message(names[i]+' joined you.')}
    }
  })
  const cancel=e=>{if(drag?.id===e.pointerId)drag=null}
  canvas.addEventListener('pointercancel',cancel)
  canvas.addEventListener('lostpointercapture',cancel)
  document.addEventListener('keydown',e=>{
    if(!interactive||e.repeat||e.target.matches('input'))return
    const i=['ArrowLeft','ArrowUp','ArrowRight'].indexOf(e.key)
    if(s[64]===4&&i>=0)intent(31+i)
    if(s[64]===5&&e.key.toLowerCase()==='c')intent(34)
    if(s[64]<4&&e.key.startsWith('Arrow'))view()?.away?.pan?.(({ArrowLeft:60,ArrowRight:-60})[e.key]||0,({ArrowUp:60,ArrowDown:-60})[e.key]||0)
  })
  return {update,draw,survey:sign.survey,progress:()=>s[78]>=46?rituals[s[78]-46]:progress[s[78]-22]}
}
