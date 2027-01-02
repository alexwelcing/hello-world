import {tracks} from '../wild/controls.js'
import {steads,stead} from '../plains/stead.js'
import {district,districts} from '../plains/district.js'
import {impulse,pickDistance,activeMask} from './playfield.js'
import {practicePanel} from './practice.js'
import {yardControls,yardOutcome} from '../roam/yard-controls.js'
import {helping} from './support.js'
import {receiptLine} from '../households/interface.js'
import {atYard} from '../roam/yard-shot.js'
const get=id=>document.getElementById(id)
const actions={2:['Open door',50],4:['Move in',51],6:['Step outside',52]}

// The simulation acknowledges every change. A tap does not assume the
// write succeeded, and a reload can resume any of the waiting frames.
export function denInterface({view,send,watch,message,pet,resume}){
  const hud=get('hud'),marker=get('shelter'),cancel=get('denBack'),go=get('denAction')
  const look=get('denLook'),tour=get('doorTour'),deck=get('denControls')
  const yard=get('playDeck')
  const house=get('denTitle'),trail=get('farmWalk'),panel=get('walkPanel')
  const local=get('walkHere'),range=get('range'),previous=get('previousFarm')
  const rangeText=range.querySelector('span'),travel=get('trailControls')
  const choices=[...panel.querySelectorAll('[data-follow]')],caption=get('walkCaption')
  const activity=['','Approaching the house','Exploring the main room','Exploring the west room',
    'Exploring the east room','Looking around','Resting','Heading outside','Exploring the yard','Meeting in the yard','On the trail']
  let subject=0,first=0
  function follow(i){
    subject=i
    view()?.den.follow(i)
    choices.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)))
  }
  choices.forEach((btn,i)=>{btn.onclick=()=>follow(i)})
  get('walkHide').onclick=()=>watch(true)
  trail.onclick=()=>{if(s?.[118])command(54)}
  let s,paused=false,last=-1,owned=-1,freightUntil=0
  function command(intent){
    if(!paused&&s&&!s[64])send('input',{intent})
  }
  const moves=practicePanel({command,follow,message})
  const camp=yardControls({view,send,watch,message})
  function practice(i){
    if(!s?.[118])return
    first=i
    command(67)
  }
  yard.onclick=()=>{
    if(s?.[115]===6)command(s[209]?0x30000002:0x30000001)
  }
  marker.onclick=()=>{if(s?.[118])command(49)}
  range.onclick=()=>command(56)
  previous.onclick=()=>{
    if(paused||!s)return
    if(s[1366])send('followMark',{site:s[1366],serial:s[1367]})
    else command(57)
  }
  local.onclick=()=>{
    const address=view()?.plains.houses.address
    if(address&&s?.[118])command(address)
  }
  cancel.onclick=()=>command(s?.[120]?55:53)
  go.onclick=()=>{
    if(paused)return resume()
    const choice=actions[s?.[115]]
    if(choice)command(choice[1])
  }
  function inspect(residents){
    if(residents)watch(true)
    if(view()?.plains.houses.inspect(residents)){
      tour.hidden=true
      message('Drag to walk and turn. Tap to return.',2500)
    }else if(residents)watch(false)
  }
  look.onclick=()=>inspect(true)
  tour.onclick=()=>inspect(false)
  // Select the object at pointer-down. A moving ball can leave the
  // fingertip before release. A cancellation must never become a shove.
  const canvas=get('garden')
  const wild=tracks({view,send,canvas,deck})
  let held,greeting,suppress=false,hinted=false
  function residentAt(x,y){
    const pts=view().points
    const d=[pts.pip,pts.brin].map(p=>Math.hypot(x-p.x,y-p.y)/p.r)
    return Math.min(...d)<=1.15?Number(d[1]<d[0]):-1
  }
  // A frame can stream out while a finger is still down. Never send
  // its impulse to a newly arrived load or another parcel's same slot.
  function address(id){
    if(s[144]!==2)return s[144]+','+s[209]
    const road=s[136]===3||s[136]===5
    return [s[120],road,s[137],s[138],road&&s[139],road&&s[140],s[327+id]].join(',')
  }
  function canThrow(){
    return s?.[144]&&!atYard(s)&&!paused&&!hud.hidden&&!s[64]&&
      (s[115]===6||s[120]||s[78]===23)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    held=greeting=null;suppress=false
    if(!canThrow())return
    const {hits}=view().den.play
    let best=1
    for(let id=0;id<(s[144]===3?1:s[208]?9:3);id++){
      const h=hits[id]
      if(!h.shown)continue
      const score=pickDistance(h,e.clientX,e.clientY)
      if(score>best)continue
      if(s[208]===1&&!!h.local.outdoors!==!!s[209])continue
      if(s[208]===2&&h.id!==(s[327+id]||0))continue
      const indoors=s[144]===2&&s[136]!==3&&s[136]!==5&&s[122+2*subject]<0
      if(s[144]!==3&&(!h.local.outdoors||indoors)&&view().plains.houses.obstructed(h.local))continue
      held={pointer:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,h:{...h},scene:s[144],area:address(id),id}
      best=score
    }
    if(held)canvas.setPointerCapture(e.pointerId)
    else if(s[344]){
      moves.begin(e,canvas,residentAt(e.clientX,e.clientY))
    }else if(s[115]===6){
      // Keep the visible subject through the tap. The pair can move
      // or the camera can cut while the browser synthesizes a click.
      greeting={pointer:e.pointerId,x:e.clientX,y:e.clientY,who:residentAt(e.clientX,e.clientY)}
    }
  })
  canvas.addEventListener('pointerup',e=>{
    if(!held||e.pointerId!==held.pointer)return
    const a=held
    held=null;suppress=true
    if(canThrow()&&a.scene===s[144]&&a.area===address(a.id)&&
        (s[144]!==2||(activeMask(s)&(1<<a.id)))){
      const group=a.id<3?a.scene:a.id<6?0:5
      const word=impulse(group,a.id%3,a.h,e.clientX-a.x,e.clientY-a.y,e.timeStamp-a.time)
      command(word)
    }
  })
  function drop(e){
    if(held?.pointer===e.pointerId)held=null
    if(e.type==='pointercancel'&&greeting?.pointer===e.pointerId)greeting=null
  }
  canvas.addEventListener('pointercancel',drop)
  canvas.addEventListener('lostpointercapture',drop)
  canvas.addEventListener('click',e=>{
    if(suppress){suppress=false;return}
    if(!s?.[115]||paused||s[344]||get('hud').hidden)return
    if(s[115]===2||s[115]===4){
      const p=view().doorPoint
      if(Math.abs(e.clientX-p.x)<=p.r&&Math.abs(e.clientY-p.y)<=1.38*p.r)go.click()
    }else if(s[115]===6){
      const down=greeting
      greeting=null
      if(down&&Math.hypot(down.x-e.clientX,down.y-e.clientY)>10)return
      const who=down?.who??residentAt(e.clientX,e.clientY)
      if(who>=0)pet(who)
    }
  })
  function update(state,locked){
    const changed=paused!==locked
    if(s?.[604]&&!s[608]&&state[608]&&state[120])freightUntil=state[0]+118
    s=state;paused=locked
    const walking=!!s[120],phase=walking?8:s[115]
    if(!canThrow())held=null
    marker.hidden=!!s[64]||!s[118]||paused
    trail.hidden=marker.hidden
    travel.hidden=panel.hidden=!walking||paused
    if(last===8&&!walking)follow(0)
    const encounter=wild.update(s,subject,paused)
    if(walking){
      if(last!==8){follow(first);first=0}
      const mode=s[136],road=mode===3||mode===5
      const label=['Follow trail','Stay here','Setting out…','Stop at next farm',
        'Follow trail','Keep roaming','Heading back…'][mode]
      if(rangeText.textContent!==label)rangeText.textContent=label
      range.disabled=mode===2||mode===6
      previous.hidden=!s[1366]&&(!s[143]||(mode!==1&&mode!==4))
      deck.classList.toggle('hasReturn',!previous.hidden)
      const back=s[1366]?'To farm':'Previous farm'
      if(previous.lastChild.textContent!==back)previous.lastChild.textContent=back
      const mask=s[132+subject],goal=s[126+subject]
      const count=(mask&1)+((mask>>1)&1)+((mask>>2)&1)
      const recall=count===1?'Remembers one room':'Remembers '+count+' rooms'
      const h=266+subject*11,held=s[208]===2?s[h+3]:0
      const words=held?(held>3?'Carrying a '+({6:'broom',9:'mallet',12:'rolling pin'}[s[212+9*(held-4)]]||'branch'):held===1?'Carrying the ball':held===2?'Carrying the apple':'Carrying a load'):
        road?'On the trail · '+s[142]+' m':count&&(s[135]<86||goal===5)?recall:activity[goal]
      const freight=s[608]&&s[0]<freightUntil?'Freight aboard · Return for pay':''
      const text=encounter||yardOutcome(s)||helping(s)||freight||receiptLine(s)||(subject?'Brin':'Pip')+' · '+words
      if(caption.textContent!==text)caption.textContent=text
    }
    if(owned!==s[117]){
      owned=s[117]
      marker.querySelector('b').textContent=owned?'Our den':'Small house'
      marker.setAttribute('aria-label',owned?'Return to our den':'Discover the small house')
    }
    if(phase!==last||changed){
      if(last>0&&phase===0||last<=0&&phase>0)watch(false)
      last=phase
      hud.classList.toggle('den',!!phase)
      deck.hidden=!phase
      house.hidden=!phase
      cancel.hidden=!phase||phase>5&&!walking
      look.hidden=phase!==6
      house.textContent=walking?'Farm walk':phase===6?'The den':s[117]?'Our den':'Small house'
      go.hidden=!paused&&!actions[phase]
      go.querySelector('span').textContent=paused?'Resume':phase===4&&owned?'Go inside':actions[phase]?.[0]||''
      go.querySelector('use').setAttribute('href',paused?'#resume':'#door')
    }
    if(walking){
      const title=atYard(s)?'Clatter Yard':s[136]===3||s[136]===5?'Open country':s[141]?'Farm '+(s[141]+1):
        s[136]===4?(s[144]===2?steads[stead(s[137],s[138])]:districts[district(s[137],s[138])]):'Farm walk'
      if(house.textContent!==title)house.textContent=title
    }
    yard.hidden=phase!==6||!s[208]||paused
    if(phase===6&&s[208]){
      const outside=!!s[209]
      const label=outside?'Go inside':'Deck'
      if(yard.querySelector('span').textContent!==label){
        yard.querySelector('span').textContent=label
        yard.querySelector('use').setAttribute('href',outside?'#door':'#path')
        yard.setAttribute('aria-label',outside?'Call them inside':'Play on the outdoor deck')
      }
      const title=helping(s)||(outside?'The deck':'The den')
      if(house.textContent!==title)house.textContent=title
      look.hidden=outside||paused
      go.hidden=!paused&&outside
    }
    if(phase===6&&!paused&&!hinted&&s[144]){
      hinted=true
      message('Flick a toy or push a seat. Tap Deck to head outdoors.',3200)
    }
    cancel.disabled=look.disabled=paused
    moves.update(s,subject,paused||atYard(s))
    camp.update(s,paused)
  }
  function draw(width,height){
    const v=view(),p=v.doorPoint
    camp.draw(width,height)
    wild.draw(width,height)
    tour.hidden=get('wake').hidden||!!s?.[64]||!!s?.[115]||!!s?.[120]||!v.plains.houses.near
    local.hidden=tour.hidden||!s?.[118]||!v.plains.houses.address||v.plains.world.seed!==42
    if(marker.hidden||hud.hidden)return
    const x=Math.round(Math.min(width-72,Math.max(72,p.x)))
    const y=Math.round(Math.max(height<521?142:157,Math.min(height-88,p.y-20)))
    const anchor=x+'px '+y+'px'
    if(marker.style.translate!==anchor)marker.style.translate=anchor
  }
  return {draw,update,practice}
}
