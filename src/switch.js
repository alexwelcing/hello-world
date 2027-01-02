import {art} from './atlas.js'
import {handle} from './hands.js'

const names=['Pip','Brin']
const goods=['fruit','reeds','lamp oil','fiber','shells']
const icons=['fruit','stalk','glow','fiber','shell']
const sky=['Clear','Dust gale','Black blizzard','Rain']
const demand=[3,4,5,3]
const traders=['Ada Pike','Orris Vane','Moth Bell']
const titles=['Grain clerk','Pump fitter','Night freight']
const cargo=['Seed sacks','Pump leathers','Lamp wicks']
const unavailable=['','Short on supplies','Sold out','Till empty','No room','Once a day','Haul in progress','Visit the farm','Settle debt','Needs 3 trust','Already full','Closed']
const work=['Feed two','Fix pump','Light rail']
const price=['2 fruit','2 reed + fiber','1 lamp oil']
const lot=(n,kind)=>n+' '+(n===1&&kind===1?'reed':kind===2?'oil':goods[kind])
const sign=x=>x>0?'+'+x:String(x)
const mast='<svg aria-hidden="true" viewBox="0 0 25 24"><path d="M2 21h21M4 21V9l5-3 5 3v12M7 7V4l4-2 4 2v5M8 11v10m3-10v10m3-7 4-3 4 3v7M3 4h1m15 2 3-2"/></svg>'

// A separate run of the county paper is unlocked by each local favour
// and its first freight return. The facts of the day stay above the fold.
const clippings=[
  [
    ['No buyer for No. 6','First the bank took the wheat. Then it took the elevator. Ada Pike, the last badger on the payroll, still weighs every load on the old brass scale. She pays in river shells. The bank has no drawer for those.'],
    ['A meal without a name','The kitchen book has a column for every family on the creek. Ada tore the left edge off. All a hungry creature has to do now is put one paw through the hatch.'],
    ['The red stitch','A red stitch runs through the bottom of each sack that came in on your cart. It means seed wheat. Even when the kitchen goes cold, Ada puts those sacks upstairs.']
  ],[
    ['The wind runs both ways','Orris Vane was a leveret when his father dug the well. Now he hears sand in the rising main. He keeps a spanner under his pillow and sleeps with one ear against the floor.'],
    ['A cuff of canvas','The leather was gone. Orris wound your fiber over a split reed, soaked it and worked it down the pipe. A mole from the schoolhouse got the first clean dipper.'],
    ['Six feet of water','The new seals came wrapped in an auction bill. Orris marked the water line on it. In his father’s year, the same line would have been well above the door.']
  ],[
    ['The owl on the night wire','The railroad struck Mercy off its timetable in March. Moth Bell still climbs the signal ladder at dusk. Somewhere east of here, an engineer still looks for her lamp.'],
    ['A knot for every stop','When the wind takes the wire, Moth knots a piece of twine once for every occupied farm along the line. Tonight she counted three knots the county book had crossed out.'],
    ['The empty manifest','The boxcar door bore a chalk mark for empty. Behind it, stacked to the roof, were cans of oil and rolls of wick. Moth rubbed the line clean with the end of her scarf.']
  ]
]
function voice(s,id,who,k){
  const name=names[who]
  if(s[604]===id+1)return s[608]?'“I know that lash knot. You’ve brought the load in.”':'“Find the farm on the waybill. They keep the cargo indoors.”'
  if(id===0){
    if(s[600])return '“I turned '+s[600]+' away at dawn. I can still hear them in the yard.”'
    if(s[596]<demand[s[594]])return '“I count more mouths than bowls tomorrow. Can you spare some fruit?”'
    if(s[k+5+who]>=4)return '“I’ll set a bowl aside for you, '+name+'. Take it if you need it.”'
    return '“They took the wheat and left us the scales. What have you got?”'
  }
  if(id===1){
    if(!s[595])return '“The pump’s sucking air. Nothing grows here until we mend it.”'
    if(s[k+5+who]>=3)return '“Leave the reeds here, '+name+'. I’ll twist you a length of cord.”'
    return '“Dust eats a good seal faster than I can cut one.”'
  }
  if(s[603])return '“Your name’s gone round the line, '+name+'. Five shells clears it.”'
  if(s[601])return '“Five shells by day '+s[602]+'. I keep one book for both of you.”'
  if(!s[616])return '“No lamp, no train. Nobody brakes for a dark siding in that wind.”'
  return '“I can put four shells in your paw. I’ll need five back.”'
}
// Only describe decisions the simulation has already made. Following a
// traveller moves the camera, it never issues a motor or reserves a sale.
export function roadNote(s,id){
  const k=720+32*id,name=traders[id].split(' ')[0],county=s[k+3]
  const bundle=s[k+7]?lot(s[k+7],s[k+6]):'empty pack'
  const market='County '+county,weather=sky[s[k+11]]
  const purpose=['Seeking '+goods[s[k+16]],'Selling surplus','Bringing relief','Looking for food',
    'Waiting out the wind','Resting','Short of supplies','No deal','Returning to a familiar stop'][s[k+10]]
  const heading=name+' · '+market
  const receipt=[s[k+29]?'Gave '+s[k+29]+' fruit':'',s[k+26]?'Sold '+s[k+26]+' lots':'',
    s[k+17]?'Paid '+s[k+17]+' shells':''].filter(Boolean).join(' · ')
  switch(s[k]){
    case 1:return heading+' · '+weather+'\n'+purpose+' · '+bundle
    case 2:return heading+' · Farm '+s[k+4]+'\nChecking the price of '+goods[s[k+16]]
    case 3:return name+' · Homeward with '+bundle+'\n'+(receipt||'No trade this time')
    case 4:return name+' · '+(s[k+10]===4?'Waiting for safer roads':'Asleep after the long haul')
    case 5:return name+' · Taking a meal at the switch'
    case 6:return name+' · Unloading at Mercy Switch\n'+bundle+' · '+s[k+15]+' shells'
    case 7:return heading+' · '+weather+'\n'+(s[k+11]===2?'Sheltering from the storm':'Resting up before trade')
    default:return traders[id]+' · '+titles[id]+'\n'+(s[k+23]?
      'Back from '+market+' · '+(s[k+24]?lot(s[k+24],s[k+6]):'empty pack'):'Watching the road for news')
  }
}
function receipt(s,j=0){
  const k=686+j*4,code=s[k+1],paid=s[k+2]
  if(code===91)return 'Freight brought '+paid+' oil · '+(s[k+3]?s[k+3]+' went hungry':'Everyone ate')
  if(code===92||code===93)return cargo[paid-1]+(code===92?' · Haul given up':' · Deadline missed')
  if(code===94)return 'Moth called in the debt'
  const id=Math.floor((code-100)/10),who=Math.floor(code/5)%2,n=code%5
  if(id<0||id>2)return ''
  const action=['Bought '+lot(Math.abs(s[k+3]),id),'Sold '+lot(Math.abs(s[k+3]),[3,2,0][id]),
    ['Kitchen stocked','Pump patched','Siding lit'][id],paid?'Freight delivered':'Waybill signed',
    ['Drew a ration','Spun cord',paid>0?'Took credit':'Repaid Moth'][id]][n]
  return names[who]+' · '+action+(paid?' · '+sign(paid)+' shells':'')
}
// Bind the gesture to a single displayed offer. Day and transaction
// identity prevent reuse across an intervening customer or a loan change.
// A different rack selling out should not cancel a repair at the pump.
export function offerKey(s,code){
  const values=[s[592],s[611]]
  if(code>=130)values.push(s[816],s[821+code-130],...s.slice(70,75))
  else if(code>=100)values.push(s[656+code-100],s[601],s[604],s[605],s[608],s[610])
  else if(code>=93)values.push(s[69],s[70],s[720+32*(code-93)])
  else if(code===92)values.push(s[604],s[605],s[608],s[610])
  return values.join()
}
// The counter remains part of the outdoor scene. Each hit area follows
// a projected prop, and disappears while the camera crosses a storefront.
const keys=['goods','scale','work','freight','loan','talk','sun']
const get=id=>document.getElementById(id)
const use=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
function place(node,x,y){
  const style=Math.round(x)+'px '+Math.round(y)+'px'
  if(node.style.translate!==style)node.style.translate=style
}
export function exchange({canvas,view,send,message}){
  const door=document.createElement('button'),street=document.createElement('section')
  const hud=get('hud')
  door.id='switch';street.id='street'
  door.hidden=street.hidden=true
  hud.append(door)
  const yard=document.createElement('div')
  yard.id='farmTrade';yard.hidden=true
  yard.innerHTML='<button id="buyHere"></button><button id="sellHere"></button>'
  get('denControls').append(yard)
  document.querySelector('main').append(street)
  street.innerHTML='<button id="goBend" aria-label="Back to Reed Bend">'+use('return')+' Bend</button>'+
    '<button id="pursue"></button><button id="meetFarm" hidden>Visit farm</button><button id="provision" hidden></button>'+
    '<button id="courier" aria-label="Change courier"></button>'+
    keys.map(k=>'<button id="ms-'+k+'" class="priceTag"></button>').join('')+
    '<div id="supply"><button id="priorStall" aria-label="Walk left">'+art('arrow')+'</button>'+
      '<button id="stock" aria-label="Carried goods. Tap for receipts"></button>'+
      '<button id="nextStall" aria-label="Walk right">'+art('arrow')+'</button></div>'+
    '<div id="voice" aria-live="polite"></div>'
  const tags=keys.map(k=>get('ms-'+k))
  let s,id=0,who=0,pending=0,last='',news=0,ledger=0,until=0
  const camera=()=>view()?.street
  const active=()=>!street.hidden
  const say=(line,duration=6200)=>{get('voice').textContent=line;until=performance.now()+duration}
  const standing=()=>s[625+12*id+who]
  function talk(){
    camera().talk()
    const copy=clippings[id].filter((_,i)=>!i||s[626+12*id+i])
    const [head,body]=copy[news++%copy.length]
    say(head+'  ·  '+body,14000)
  }
  function follow(on){
    if(!active()||!s[718]||pending||camera().moving)return
    if(on)camera().follow(id)
    else camera().unfollow()
    until=0
    paint()
  }
  function step(delta){
    if(camera().following)return
    if(!active()||pending||camera().moving)return
    camera().step(delta)
    id=camera().index
    news=until=0
    paint()
  }
  function leave(){
    camera().exit()
    street.hidden=true
    hud.classList.remove('atMarket')
    document.querySelector('main').classList.remove('inStreet')
  }
  let paid=0,quote,display=''
  let submitted,retried
  function transact(intent,retry=false){
    if(pending||document.hidden||(!active()&&intent!==90&&intent<130))return
    pending=intent
    submitted=offerKey(s,intent)
    retried=retry
    if(intent>=130)paid=s[821+intent-130]&255
    send('market',{intent,serial:s[612]||0,site:s[816]||0})
  }
  // One visible bid and ask per farm. Honour the county's first choice
  // when possible, then fall back to a good we have and they can afford.
  function farm(enabled){
    yard.hidden=!enabled||!s[816]||s[136]!==4||!!s[344]
    if(yard.hidden)return
    const key=[s[816],s[612],...s.slice(70,75)].join()
    if(display===key)return
    display=key
    const outlook=s[831]>=4?'Food short':s[830]>=4?'Drought':sky[s[832]]
    yard.dataset.outlook='County '+s[816]+' · '+outlook+' · '+s[74]+' shells'
    for(const [side,btn] of Array.from(yard.children).entries()){
      const start=821+4*side,preferred=s[835-side]
      let n=preferred
      for(let j=0;j<4;j++)if(!(s[start+j]>>8)&&((s[start+n]>>8)||
        (n!==preferred&&(s[start+j]&255)>(s[start+n]&255))))n=j
      const amount=s[start+n]&255,reason=s[start+n]>>8
      btn.dataset.intent=130+4*side+n
      btn.classList.toggle('dry',!!reason)
      btn.innerHTML=art(icons[n])+'<span>'+(side?'Sell ':'Buy ')+lot(1,n)+
        '<small>'+(reason>1?unavailable[reason]:(side?'+':'')+amount+' shell'+(amount===1?'':'s'))+'</small></span>'
    }
  }
  for(const btn of yard.children){
    const key=()=>[btn.dataset.intent,offerKey(s,Number(btn.dataset.intent))].join()
    btn.onpointerdown=()=>{quote=key()}
    btn.onkeydown=()=>{quote=null}
    btn.onclick=()=>{
      if(yard.hidden||pending)return
      if(quote&&quote!==key())return message('The offer changed. Check the new price.')
      const intent=Number(btn.dataset.intent),reason=s[821+intent-130]>>8
      if(reason)return message(unavailable[reason]+' · County '+s[816])
      transact(intent)
    }
  }
  function open(){
    if(door.hidden||pending||!camera())return
    who=s[604]?s[605]:s[69]
    if(s[604])id=s[604]-1
    news=until=ledger=0;last=''
    street.hidden=false
    hud.classList.add('atMarket')
    document.querySelector('main').classList.add('inStreet')
    camera().enter(id)
    if(!s[592])transact(90)
    paint()
  }
  // Compare the offer itself at release. A trader leaving a different
  // booth can change the world's serial without changing these terms.
  const terms=()=>({who,id,s})
  let heldQuote
  function matchingQuote(code){
    if(!heldQuote)return true
    const matches=heldQuote.id===id&&heldQuote.who===who&&offerKey(heldQuote.s,code)===offerKey(s,code)
    if(!matches)say('The terms changed. Check the tag and try again.')
    return matches
  }
  function order(n){
    const code=100+id*10+who*5+n
    if(!active()||pending||!s[592]||camera().moving||!matchingQuote(code))return
    if(n===3&&s[604]){
      if(!s[608]){
        const address=s[610]
        if(!address)return
        leave()
        send('input',{intent:address})
        return message('County '+s[606]+' · Farm '+s[607]+'\nWait for '+names[s[605]]+' to go inside.',5200)
      }
      if(s[604]!==id+1||s[605]!==who){
        id=s[604]-1;who=s[605];until=news=0
        camera().enter(id)
        paint()
        return
      }
    }
    const reason=s[656+code-100]>>8
    if(reason)return say(unavailable[reason]+' · '+voice(s,id,who,620+id*12))
    transact(code)
  }
  function paint(){
    if(!s[592])return
    const k=620+id*12,q=s[k+11],b=656+id*10+who*5
    const on=s[604],ours=on===id+1&&s[605]===who
    const t=720+32*id,tracking=camera().following
    const feed=tracking&&s[t]===0&&s[t+8]>=200&&s[70]>0
    const signature=[id,who,tracking,feed,s[t],s[718],s[612],s[617],...s.slice(70,75)].join()
    if(last===signature)return
    last=signature
    street.classList.toggle('following',tracking)
    const pursue=get('pursue'),meal=get('provision')
    pursue.hidden=!s[718]
    pursue.innerHTML=tracking?use('return')+' Counter':use('path')+' Follow '+traders[id].split(' ')[0]
    get('meetFarm').hidden=!tracking||![1,2,7].includes(s[t])
    meal.hidden=!feed
    if(feed)meal.innerHTML=art('fruit')+' '+names[s[69]]+' · Share fruit'
    if(tracking)return
    get('priorStall').disabled=id===0
    get('nextStall').disabled=id===2
    get('courier').innerHTML=use('paw')+names[who]+' · '+standing()
    get('courier').setAttribute('aria-label',names[who]+' has '+standing()+' trust. Switch to '+names[1-who])
    get('stock').innerHTML=icons.map((icon,i)=>'<span aria-label="'+s[70+i]+' '+goods[i]+'">'+art(icon)+s[70+i]+'</span>').join('')
    const fare=n=>s[b+n]&255
    const labels=[
      ['Buy '+lot(q&255,s[k+9]),fare(0)+' shells'],
      ['Sell '+lot(q>>8,s[k+10]),'+'+fare(1)+' shells'],
      [work[id],price[id]],
      !on?['Take haul','+'+fare(3)+' shells']:
        !s[608]?['To farm '+s[607],'Due day '+s[609]]:ours?['Deliver','+'+fare(3)+' shells']:['Take it to',traders[on-1]],
      [['Eat ration','1 trust'],['Spin cord','3 reeds'],s[601]?['Repay 5',s[603]?'Overdue':'By day '+s[602]]:['Borrow 4','Owe 5 · D'+(s[592]+3)]][id],
      [traders[id],''],
      [use('sun')+' Day '+s[592],sky[s[593]]+' · '+Math.ceil(s[617]/60)+'m']
    ]
    tags.forEach((tag,n)=>{
      const [title,cost]=labels[n],reason=n<5&&!(n===3&&on)?s[b+n]>>8:0
      const line='<b>'+title+'</b>'+(cost?'<span>'+(reason>1?unavailable[reason]:cost)+'</span>':'')
      if(tag.innerHTML!==line)tag.innerHTML=line
      tag.classList.toggle('dry',!!reason)
      if(n<5)tag.dataset.command=100+id*10+who*5+n
    })
  }
  const forecast=()=>sky[s[594]]+' tomorrow · '+demand[s[594]]+' meals · '+s[616]+' oil inbound. Hold the sun to sleep till dawn.'
  // Pin a displayed quote at contact. A dawn or a second hand changing
  // the courier between pointerdown and release invalidates the gesture.
  street.addEventListener('pointerdown',e=>{
    if(e.isPrimary)heldQuote=terms()
  },true)
  street.addEventListener('keydown',()=>{heldQuote=null},true)
  tags.forEach((tag,n)=>{
    if(n===6)handle(tag,{tap:()=>say(forecast()),hold:()=>{if(matchingQuote(91))transact(91)}})
    else if(n===5)tag.onclick=talk
    else if(n===3)handle(tag,{tap:()=>order(n),hold:()=>{if(s[604]&&matchingQuote(92))transact(92)}})
    else if(n===4)handle(tag,{tap(){
      if(id===2&&!s[601])say('Hold the note to borrow 4 shells. Pay back 5 by day '+(s[592]+3)+'.')
      else order(n)
    },hold(){if(id===2&&!s[601])order(n)}})
    else handle(tag,{tap:()=>order(n)})
  })
  door.onclick=open
  get('pursue').onclick=()=>follow(!camera().following)
  get('meetFarm').onclick=()=>{
    const k=720+32*id
    if(pending||!camera().following||![1,2,7].includes(s[k])||!s[k+5])return
    leave()
    send('input',{intent:s[k+5]})
    message('County '+s[k+3]+' · Farm '+s[k+4]+'\n'+traders[id]+(s[k]===1?' is on the way.':' is here.'),4000)
  }
  get('provision').onclick=()=>{if(camera().following&&matchingQuote(93+id))transact(93+id)}
  get('goBend').onclick=leave
  get('courier').onclick=()=>{
    who=1-who;paint()
    say(names[who]+' · '+standing()+' trust with '+traders[id]+'. '+(standing()>=4?'You get the better price.':'At four, they offer better prices.'))
  }
  get('stock').onclick=()=>{
    const j=ledger++%(Math.min(8,s[611])+1)
    if(j)say('Day '+s[682+j*4]+' · '+receipt(s,j-1))
    else say('Well '+s[595]+'/6 · '+s[596]+' meals · Signal '+s[597]+'/4\n'+s[598]+' fed · '+s[599]+' went hungry · '+s[614]+' local trades\n'+s[719]+' cross-county sales · '+s[837]+' counties short of food')
  }
  get('priorStall').onclick=()=>step(-1)
  get('nextStall').onclick=()=>step(1)
  let start
  canvas.addEventListener('pointerdown',e=>{
    if(!active()||!e.isPrimary||e.button!==0)return
    heldQuote=terms()
    start={id:e.pointerId,x:e.clientX,y:e.clientY}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointercancel',()=>{start=null})
  canvas.addEventListener('pointerup',e=>{
    if(!active()||e.pointerId!==start?.id)return
    const x=e.clientX-start.x,y=e.clientY-start.y
    start=null
    if(camera().following)return
    const body=camera().points.trader
    if(body&&Math.hypot(x,y)<10&&Math.hypot(e.clientX-body.x,e.clientY-body.y)<Math.max(33,body.r*1.6))return follow(true)
    if(Math.abs(x)>Math.max(30,Math.abs(y)))step(x<0?1:-1)
    else if(Math.hypot(x,y)<10&&!camera().moving){
      const marks=camera().points
      // Touch the actual fruit, beam scale or box above the printed
      // price, including when the hand never intersects the price tag.
      const reach=(marks.freight.x-marks.goods.x)*.5
      const n=[0,1,3].find(j=>{
        const p=marks[keys[j]]
        return Math.abs(p.x-e.clientX)<reach*.43&&p.y-e.clientY>0&&p.y-e.clientY<reach*.92
      })
      if(n!==undefined)order(n)
      else talk()
    }
  })
  document.addEventListener('keydown',e=>{
    if(!active()||e.repeat)return
    if(e.key==='Escape')camera().following?follow(false):leave()
    if(e.key==='ArrowLeft')step(-1)
    if(e.key==='ArrowRight')step(1)
  })
  return {get active(){return active()},done(accepted,stale){
    const command=pending
    pending=0
    // Retry once only after an explicit worker refusal before any step.
    // A changed price, county, account or unavailable offer needs a new tap.
    if(stale&&!accepted&&!retried&&command>=91&&submitted===offerKey(s,command)&&
       (command>=130?!yard.hidden:active())&&!document.hidden)return transact(command,true)
    if(command>=130){
      if(!accepted)return message('The offer changed. Check the new price.')
      const sign=command>=134?1:-1
      return message((sign>0?'Sold ':'Bought ')+lot(1,(command-130)%4)+' · '+(sign>0?'+':'−')+paid+' shells · '+s[74]+' left')
    }
    if(!active())return
    if(!s[592]){leave();message('Come back when the bend is quiet.');return}
    if(!accepted)return say('The price changed. Check the tag and try again.')
    ledger=0;news=0
    if(command===90)return
    if(command>=93&&command<=95)return say(names[s[69]]+' shared fruit with '+traders[command-93]+'.',3300)
    if(command>=100&&command%5===3&&s[604]){
      say(cargo[id]+' · '+names[who]+' to County '+s[606]+', Farm '+s[607]+'. Tap the crate to go. Hold to abandon and lose 1 trust.',9000)
    }else say(receipt(s)+(command>=100&&command%5===2?' · Tap '+traders[id]+' for news.':''))
  },update(next,enabled){
    const prev=s
    s=next
    farm(enabled)
    if(enabled&&!s[592]&&!pending&&((s[120]&&[0,1,4].includes(s[136]))||(s[118]&&s[0]>=500&&!s[64]&&!s[449])))transact(90)
    door.hidden=!enabled||!s[118]||!!s[449]
    const label=s[608]?'Deliver':s[604]?'Waybill':'Mercy Switch'
    if(door.dataset.label!==label){door.dataset.label=label;door.innerHTML='<span>'+mast+label+'</span>'}
    if(active()){
      if(s[64]||s[115]||s[120]||s[449]||!enabled)leave()
      else paint()
    }
    if(prev?.[604]&&!prev[608]&&s[608]&&s[120])message('Freight loaded. Return to the bend for payment.',5900)
    if(prev?.[592]&&s[592]>prev[592]&&!s[120]&&!s[449]){
      const line='Day '+s[592]+' · '+sky[s[593]]+(s[600]?' · '+s[600]+' hungry':'')
      if(active())say(line)
      else message('Mercy Switch · '+line,3500)
    }
  },draw(){
    const v=camera()
    if(!v)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!active()){
      if(!door.hidden){
        const p=v.points.station
        const roof=get('shelter').getBoundingClientRect()
        place(door,Math.max(65,Math.min(p.x,roof.left-69)),Math.max(h<521?139:160,Math.min(h-116,p.y-18)))
      }
      return
    }
    const live=!v.moving&&!!s[592]
    street.classList.toggle('crossing',!live)
    if(!live)return
    if(v.following){
      const a=get('voice'),line=roadNote(s,id)
      if(performance.now()>until&&a.textContent!==line)a.textContent=line
      return
    }
    const compact=h<470
    tags.forEach((tag,n)=>{
      const p=v.points[keys[n]]
      const r=tag.offsetWidth*.5
      let x=p.x,y=p.y
      // Short landscape projects the counter more narrowly than three
      // fingers. Spread only the end tags, retaining their shelf order.
      if(n===0)x=Math.min(x,w*.5-2*r-5)
      if(n===3)x=Math.max(x,w*.5+2*r+5)
      if(n===5&&compact)y=Math.max(96,y)
      if(n===6&&compact)x=w*.29
      if(n===6)y=compact?32:Math.max(91,Math.min(h*.2,y))
      if(n<5)y=Math.min(y,h-(compact?75:156))
      place(tag,Math.min(w-r-4,Math.max(r+4,x)),Math.max(30,y))
    })
    if(performance.now()>until){
      const a=get('voice'),k=620+12*id
      const phase=s[720+32*id],away=phase&&phase!==6
      const line=away?roadNote(s,id).split('\n')[0]+'\nLeave payment in the counter tin.':voice(s,id,who,k)+'\n'+titles[id]+' · '+[s[596]+' meals left','Well '+s[595]+'/6','Signal '+s[597]+'/4'][id]
      if(a.textContent!==line)a.textContent=line
    }
  },reset(){pending=0;if(active())leave()}}
}
