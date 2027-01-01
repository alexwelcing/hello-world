import {countyAtlas} from './roam/county.js'
import {art,inventory,chart,portrait,placeNames,stages,tokens} from './atlas.js'
import {call} from './audio.js'
import {moveIcon,practiceLink} from './den/practice.js'

const names=['Pip','Brin']
const work=['','Pick fruit','Gather light','Weave shelter']
const progress=['Taking a bite','Playing catch','Napping','Picking fruit','Gathering light','Weaving shelter']
const rituals=['Windmill dance','Bubble parade','Star show']
const finds=(s,i)=>bits((s[114]>>(3*i))&7)
const rewards=['Stamina +1','Agility +2','Stamina +2','3 fruit · 1 reed','2 glow · 1 reed · 1 shell','2 fiber · 1 shell']
const $=query=>document.querySelector(query)
const bits=n=>n.toString(2).split('1').length-1
const count=s=>bits(s[75])+bits(s[76])
const label=(id,text,kind='',disabled=false)=>`<button data-do="${id}" class="${kind}" ${disabled?'disabled':''}>${text}</button>`
const pair=(...buttons)=>'<div class="row">'+buttons.join('')+'</div>'
const hint=t=>'<p class="tip">'+t+'</p>'
const level=x=>1+Math.floor(x/5)
const identities=['Growing mantle','Light fan','Shelter hood','Split mantle']
const titles=['Flower garlands','Wind chimes','Floating lanterns']
const shopPrices=[3,5,8]
const courseAction=(mode,tier)=>14+(mode-4)*3+tier
const meter=(percent)=>'<i class="meter"><i style="width:'+Math.min(100,percent)+'%"></i></i>'
function markup(node,html){if(node._last!==html){node.innerHTML=html;node._last=html}}
function text(node,value){if(node.textContent!==value)node.textContent=value}

export function createWorld({canvas,modal,close,send,message,view,watch,resume,practice}){
  let s,drag,interactive=false,previous,pending=0,selected=0
  const hud=$('#hud'),bar=document.createElement('div'),panel=document.createElement('div')
  bar.id='worldbar'
  bar.innerHTML=`<button id="explore">${art('chart')} Explore</button>
    <button id="farmWalk" hidden aria-label="Follow Pip and Brin on a farm walk"><svg><use href="#paw"/></svg>Farm walk</button>
    <button id="practice" hidden aria-label="Practice moves on a farm walk">${moveIcon}Moves</button>
    <button id="pack" aria-label="Bag and market">${art('pack')}<span></span>${art('shell')}</button>`
  panel.id='journey';panel.hidden=true
  panel.innerHTML=`<div id="race"></div><div id="commands"></div>`
  hud.append(bar,panel)
  const dock=$('#commands'),race=$('#race')
  const say=(title,html,page='guide')=>modal(title,html,page)
  function intent(n){
    close()
    send('input',{intent:n})
  }
  const counties=countyAtlas(send,intent,modal)
  function map(){
    say('Explore the estuary',(s[118]?practiceLink(s,s[69]):'')+chart(s)+
      '<div class="chartline">'+art('flag')+'<b>'+count(s)+'/6</b>'+
      label('discoveries',art('glow')+bits(s[114])+'/9')+
      label('bag','Market '+art('arrow'))+'</div>'+
      '<div class="farmLinks">'+label('county',art('chart')+'<span>County atlas<small>'+
        (s[118]?'1,000 counties':'At Reed Bend')+'</small></span>','countyLink',!s[118])+
      label('work','<span>Working farms<small>Six places to visit</small></span>'+art('arrow'),'countyLink',!s[118])+'</div>','atlas')
  }
  function discoveries(){
    const list=rituals.map((title,i)=>{
      const n=finds(s,i),unlocked=n===3,home=s[64]===0
      const action=unlocked?(home?'go'+(46+i):'go10'):s[64]===i+1?'seek':'go'+(11+i)
      const subtitle=unlocked?(home?'Perform at Reed Bend':'Travel to Reed Bend'):placeNames[i+1]+' · '+n+' of 3'
      return label(action,art(unlocked?'check':'glow')+'<span>'+title+'<small>'+subtitle+'</small></span>'+art('arrow'),'stage '+(unlocked?'won':''),!!s[78]||!s[112])
    }).join('')
    say('Star collection',hint('Find three golden stars in each habitat to unlock a new ritual for Pip and Brin at Reed Bend.')+
      list+hint('Drag to look around, then tap a star. Each discovery earns one shell and one skill point for your chosen friend.')+
      (s[104]?hint('Your crossing prize grows fiber beside the stream.'):hint('Win a Dusk Crossing to grow a seed bed at home.'))+
      pair(label('atlas','Map'),label('friends','Residents','main')))
  }
  function bag(){
    const canBuy=s[64]<4&&s[112]
    const shop=titles.map((name,i)=>{
      const own=s[77]&(1<<i)
      return label('go'+(28+i),'<span>'+name+'</span>'+(own?'In garden':shopPrices[i]+art('shell')),'sale',own||!canBuy||s[74]<shopPrices[i])
    }).join('')
    say('Shell market',inventory(s)+
      '<h3>Make the garden yours</h3>'+shop+
      '<h3>Trade supplies</h3>'+
      label('go35','<span>1 glow + 1 fiber</span> Get 3 '+art('shell'),'sale',!canBuy||!s[72]||!s[73])+
      label('go36','<span>3 fruit</span> Pay 2 '+art('shell'),'sale',!canBuy||s[74]<2)+
      hint(!canBuy?'Return to a quiet garden to trade.':'Gather glow on Lantern Shoals. Weave reeds into fiber in Moonwood. Shells also come from winning stages.')+
      pair(label('atlas','Explore'),label('friends','Residents','main')))
  }
  function friends(i=s[69]){
    selected=i
    const a=80+i*8,b=32+i*16,done=s[a]+s[a+1]
    const cards=names.map((name,j)=>label('friend'+j,portrait(j)+name,'friend '+(i===j?'active':''))).join('')
    const bars=['Agility','Craft','Stamina'].map((stat,k)=>{
      const xp=s[a+k+2]
      return '<div>'+stat+'<strong>Lv. '+level(xp)+'</strong>'+meter(xp%5*20)+'</div>'
    }).join('')
    const care=pair(...['Feed','Play','Rest'].map((title,k)=>label('care'+(k+22),art(['fruit','ball','moon'][k])+title,'care',!s[112]||s[64]>=4||(k===0&&!s[70]))))
    const info=i?'Brin likes a little space before joining in.':'Pip is usually first to try something new.'
    const state=s[b+6]<300?'Full':s[b+6]>650?'Hungry':'Peckish'
    say('Meet the residents','<div class="row">'+cards+'</div>'+
      hint(info)+'<div class="readings">'+art('heart')+Math.round(s[b+8]/10)+'% keeper trust · '+state+' · '+Math.round((1000-s[b+7])/10)+'% energy</div>'+
      (s[456]?'<div class="row">'+label('kin'+i,'Memories with '+names[1-i])+'</div>':'')+
      care+'<div class="skills">'+bars+'</div>'+practiceLink(s,i)+
      '<h3>'+identities[s[a+5]]+' · '+done+' projects</h3>'+meter(done*100/12)+
      hint(s[a]+' light · '+s[a+1]+' shelter. '+(done<12?'Finish twelve projects to settle a mantle. Nine of one kind shape a fan or hood. A mix forms a split edge.':'The first pattern stays, even as new skills grow.'))+
      pair(label('atlas','Explore'),label('use'+i,'Choose '+names[i],'main',s[64]>=4||!s[112])))
  }
  function courses(mode){
    const basket=mode===4,wins=s[mode+71],names=stages[mode-4]
    const cards=names.map((name,tier)=>{
      const ready=!tier||!!(wins&1<<(tier-1)),won=wins&1<<tier
      const info=basket?['Catch 2 · Calm water','Catch 2 · Quick water','Catch 3 · Strong current'][tier]:
        'Gate strength '+['0 · 0 · 6','8 · 12 · 16','18 · 24 · 30'][tier]
      return label('go'+courseAction(mode,tier),`<b>${tier+1}</b><span>${name}<small>${info}</small></span>${art(!ready?'lock':won?'check':'arrow')}`,'stage '+(won?'won':''),!ready)
    }).join('')
    say(placeNames[mode],'<div class="eventhero '+(basket?'run':'pass')+'">'+art(basket?'basket':'flag')+
      (basket?'24 seconds · 3 spaces':'21 seconds · 3 gates')+'</div>'+
      hint(basket?'Choose a lane for the next drifting supply. After it passes, choose again. Even an empty basket brings a reed home.':
        'Pip steers and Brin sets the baffles. Call once before a gate for +6 strength. If they’re already bracing, they may ignore you.')+
      cards+hint(basket?'Win shells and open the next course. Each run builds agility.':
        'Team strength '+s[106]+'. Every skill point helps. Each successful reed brace adds 3. Finish a crossing to earn a seed bed at home.')+
      hint(count(s)===6?'Two koi now live downstream at Reed Bend.':'Win all six stages to bring a pair of koi to Reed Bend.')+
      pair(label('atlas','Back to map'),label('friends','Skills')))
  }
  function results(){
    const run=s[64]===4,tier=s[65],win=s[68]===1
    const caught=Array.from({length:9},(_,i)=>s[98]&(1<<i)?art(tokens[(tier+i)%4]):'').join('')
    const note=run?(s[110]?'You brought back '+s[110]+' supplies.':'A reed washed into your basket on the way home.')+
      ' '+names[s[69]]+' gained 1 agility.':
      (win?'A seed bed at Reed Bend grows fiber while you’re there.':'Gate '+s[105]+' held the pod. Practice a skill or call earlier next time.')+
      ' Pip gained 1 craft and Brin gained 1 agility.'
    const id=courseAction(s[64],tier)
    say(win?'Stage complete':'Back from the water',
      '<div class="eventhero '+(run?'run':'pass')+'">'+art(win?'flag':'home')+stages[s[64]-4][tier]+'</div>'+
      '<div class="spoils">'+(run?caught||art('stalk'):win?art('fiber'):'')+(win?' + '+(run?2+tier:3+2*tier)+art('shell'):'')+'</div>'+
      hint(note)+(win&&count(s)===6?hint('Six flags! Two koi have found a new home at Reed Bend.'):'')+
      pair(label('go10','Go home'),label('go'+id,'Try again'))+
      pair(label('atlas','Map'),win&&tier<2?label('go'+(id+1),'Next stage','main'):label('list'+s[64],'All stages','main')))
  }
  function route(id){
    if(id==='resumeAway')resume()
    else if(id==='atlas')map()
    else if(id==='practice0'||id==='practice1'){
      close()
      practice(Number(id.slice(-1)))
    }
    else if(id==='work'&&s[118])counties.browse()
    else if(id==='county'&&s[118])counties.open()
    else if(id==='bag')bag()
    else if(id==='discoveries')discoveries()
    else if(id==='seek'){
      close()
      view()?.away?.seek?.()
      message('Tap the floating gold star.',1800)
    }
    else if(id==='friends')friends()
    else if(id==='results')results()
    else if(id.startsWith('friend'))friends(+id.slice(6))
    else if(id.startsWith('list'))courses(+id.slice(4))
    else if(id.startsWith('use')){
      const i=+id.slice(3)
      view()?.away?.focus?.(i)
      intent(20+i)
      message(names[i]+' is ready.')
    }else if(id.startsWith('care')){
      if(selected!==s[69])intent(20+selected)
      intent(+id.slice(4))
    }else if(id==='focus')view()?.away?.focus?.(s[69])
    else if(id==='watch')watch(true)
    else if(id.startsWith('go')){
      const n=+id.slice(2)
      if(n<=19 && !s[112]){
        close()
        message(s[78]?'Wait for '+names[s[69]]+' to finish.':'Wait for the reed to settle, then travel.')
      }else if(n===27&&!s[71]){
        say('Out of reeds',hint('Harvest fruit in Honey Orchard to find a fresh reed, or let the rushes grow at Reed Bend.')+pair(label('go10','Reed Bend'),label('go11','Orchard','main')))
      }else if(n<=19 && s[64]>=4 && !s[68]){
        say('Leave the course?',hint('You’ll keep your supplies. This attempt will end without a stage reward.')+
          pair(label('close','Stay'),label('leave'+n,'Leave','main')))
      }else{
        if((n>=28&&n<=30)||n===35||n===36)pending=n
        intent(n)
      }
    }else if(id.startsWith('leave'))intent(+id.slice(5))
    else return false
    return true
  }
  $('#explore').onclick=map
  const train=$('#practice')
  train.onclick=()=>practice(s[69])
  $('#pack').onclick=bag
  dock.onclick=e=>{
    const btn=e.target.closest('button')
    if(btn&&!btn.disabled)route(btn.dataset.do)
  }
  function setMode(mode){
    const away=!!mode,competition=mode>=4
    panel.hidden=!away
    $('footer').hidden=away
    hud.classList.toggle('away',away)
    hud.classList.toggle('course',competition)
    race.hidden=!competition
    $('#pack').hidden=competition
    $('#explore').innerHTML=art('chart')+(competition?'Leave':'Explore')
    text($('h1'),competition?stages[mode-4][s[65]]:mode?placeNames[mode]:'FTLC Garden')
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
    train.hidden=!s[118]||paused
    if(!moved&&was[78]&&!s[78]){
      if(was[78]<46)message(names[s[69]]+' · '+rewards[was[78]-22])
      else message('Pip and Brin finished together.')
      $('#pack').animate?.([{transform:'scale(1.08)'},{transform:'scale(1)'}],{duration:360})
      call(s[69])
    }
    if(was&&s[108]&&s[108]!==was[108])message(names[s[69]]+' is full. You kept the fruit.')
    if(was&&was[74]!==s[74]&&pending){
      message(pending===35?'Traded for 3 shells':pending===36?'3 fruit added':titles[pending-28]+' added to Reed Bend')
      pending=0
    }
    if(was&&s[114]>was[114]&&m>0&&m<4){
      const n=finds(s,m-1)
      call(s[69])
      message(n===3?rituals[m-1]+' unlocked at home!':'Star '+n+' of 3 · 1 shell · '+names[s[69]]+' +1 skill',2600)
    }
    text($('#pack span'),String(s[74]))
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
      markup(dock,label('friends',portrait(i)+'<span>'+names[i]+'</span>','smallface')+
        label('go'+(m+24),(task?'':art(['','fruit','glow','fiber'][m]))+mid,'primary',!!task)+
        label('focus',art('target'),'focus')+
        label('watch','Watch','watch')+
        label(finds(s,m-1)<3?'seek':'discoveries',art('glow')+finds(s,m-1)+' / 3','starhint',!!task))
      dock.querySelector('.focus').setAttribute('aria-label','Find '+names[i])
      if(task)dock.querySelector('.primary').style.setProperty('--done',100*s[79]/s[107]+'%')
      return
    }
    if(s[68]){
      if(!was||!was[68]||moved){call(0);results()}
      markup(dock,label('results','Stage results','primary'))
      markup(race,'')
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
  // Capture only the new activities. The home garden retains its coalesced
  // pointer path and its cancel/chooser semantics.
  canvas.addEventListener('pointerdown',e=>{
    if(!interactive||!e.isPrimary||e.button!==0||$('#sheet').open)return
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
    if(!interactive||e.repeat||$('#sheet').open)return
    const i=['ArrowLeft','ArrowUp','ArrowRight'].indexOf(e.key)
    if(s[64]===4&&i>=0)intent(31+i)
    if(s[64]===5&&e.key.toLowerCase()==='c')intent(34)
    if(s[64]<4&&e.key.startsWith('Arrow'))view()?.away?.pan?.(({ArrowLeft:60,ArrowRight:-60})[e.key]||0,({ArrowUp:60,ArrowDown:-60})[e.key]||0)
  })
  return {update,route,map,survey:counties.receive,progress:()=>s[78]>=46?rituals[s[78]-46]:progress[s[78]-22]}
}
