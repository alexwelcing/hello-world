import {milepost} from './county.js'
import {art,placeNames,stages} from '../atlas.js'
import {moveIcon} from '../den/practice.js'

const glyph=key=>'<svg aria-hidden="true"><use href="#'+key+'"/></svg>'
const names=['Pip','Brin']
const work=['','Pick fruit','Gather light','Weave shelter']
export const rituals=['Windmill dance','Bubble parade','Star show']
export const bits=n=>n.toString(2).split('1').length-1
export const finds=(s,i)=>bits((s[114]>>(3*i))&7)
const wood=`<svg class="timber" viewBox="0 0 307 60" preserveAspectRatio="none" aria-hidden="true">
  <path fill="#331f14" d="M2 32 23 7l75-2 31 1L282 3l23 26-24 27-56-1-20 2-80-1-104 2Z"/>
  <path fill="#665138" d="M3 30 24 5l102-1 33 1 122-4 24 26-23 26-92 1-9-1-156 2Z"/>
  <path fill="#44382a" d="M5 29 24 7l51-2 102 2 103-4 22 24-22 24-45-1-51 2-88-1-71 2Z"/>
  <path fill="#806045" d="M25 7l17 1-16 43-18-20Zm258-2 18 22-20 22-17-45Z"/>
  <path fill="none" stroke="#f2d290" stroke-width="1.4" d="m9 30 17-20 97-2 29 2 127-4 19 21-19 21-147-1-7 2-98 1Z"/>
  <path fill="#ddc28a" opacity=".35" d="m31 13 48-2 22 2h-1M10 27l50-2-28 2Zm271-13-47 1 12-2Zm-204 23-39 2 8-2Zm91 8 52-3-38 3Zm60-15 49 2 14-1-20 2Zm-63-17-61-1 27-1Zm-86 28 69 1-16-2Zm175-4-36 1 12 1Z"/>
  <path stroke="#1d1610" d="M8 32h38M17 22l36-2M240 11h47M185 46l105-2M36 44l62 1M199 5l-42 9M13 40l26 3"/>
  ${[46,261].map(x=>`<circle cx="${x}" cy="29" r="3.5" fill="#281b13"/><circle cx="${x}" cy="28" r="2.3" fill="#c8a56b"/>`).join('')}</svg>`
function tip(title,hint,icon=''){
  return icon+'<span><b>'+title+'</b><small>'+hint+'</small></span>'
}
const turn=(id,label)=>`<button id="${id}" aria-label="${label} trail">${art('arrow')}</button>`

// A single fingerpost stays on the live scene. Rotate the board either
// way, then touch its painted name. A drag or cancellation never travels.
export function fingerpost({hud,send,intent,practice,message}){
  const bar=document.createElement('div')
  bar.id='worldbar'
  bar.innerHTML=`<div id="fingerpost" role="group" aria-label="Turn the trail sign and tap its name to travel">
    ${wood}${turn('turnLeft','Previous')}
    <div id="plank" aria-live="polite">
      <div data-stop="farm"><button id="farmWalk" aria-label="Follow Pip and Brin on a farm walk">${tip('Farm walk','Follow the trail',glyph('paw'))}</button></div>
      <div data-stop="practice"><button id="practice" aria-label="Practice moves on a farm walk"></button></div>
      <button data-stop="county" id="countyWalk" disabled><span><b id="countyTitle"></b><small id="countyHint"></small></span></button>
      <button data-stop="travel" id="cross"></button>
    </div>${turn('turnRight','Next')}
    </div>`
  hud.append(bar)
  const sign=bar.querySelector('#fingerpost'),plank=bar.querySelector('#plank')
  const land=bar.querySelector('#cross'),train=bar.querySelector('#practice')
  const miles=milepost(bar,send,intent,message)
  const stopKeys=['farm','county','practice']
  let stops=[],at=0,key='',s,confirmUntil=0
  train.onclick=()=>practice(s[69])
  land.onclick=()=>{
    const n=stops[at]
    if(!(n>=10))return
    if(s[64]>=4&&!s[68]&&performance.now()>confirmUntil){
      confirmUntil=performance.now()+2400
      message('Tap again to leave this run without a prize.')
      return
    }
    intent(n)
  }
  function paint(){
    const n=stops[at]
    const show=stopKeys.includes(n)?n:'travel'
    for(const el of plank.children)el.hidden=el.dataset.stop!==show
    miles.show(n==='county')
    if(n==='practice')train.innerHTML=tip('Training ground',names[s[69]]+' · practice moves',moveIcon)
    if(show!=='travel')return
    land.dataset.do='go'+n
    if(n===10)land.innerHTML=tip(placeNames[0],s[64]>=4&&!s[68]?'Leave this run':'Go home',glyph('return'))
    else if(n<14)land.innerHTML=tip(placeNames[n-10],work[n-10]+' · '+finds(s,n-11)+'/3 stars')
    else if(n<20){
      const mode=n<17?4:5,tier=(n-14)%3
      land.innerHTML=tip(stages[mode-4][tier],placeNames[mode]+' · '+(tier+1)+'/3',art(s[mode+71]&(1<<tier)?'flag':mode===4?'basket':'arrow'))
    }else land.innerHTML=tip(rituals[n-46],'Together at the bend',art('glow'))
  }
  function rotate(amount){
    if(!stops.length||bar.hidden)return
    at=(at+amount+stops.length)%stops.length
    confirmUntil=0
    paint()
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)
      plank.animate?.([{transform:'translateX('+(amount*9)+'px)',opacity:.54},{transform:'none',opacity:1}],{duration:135})
  }
  bar.querySelector('#turnLeft').onclick=()=>rotate(-1)
  bar.querySelector('#turnRight').onclick=()=>rotate(1)
  sign.onkeydown=e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
    e.preventDefault()
    e.stopPropagation()
    rotate(e.key==='ArrowLeft'?-1:1)
  }
  let drag,skip=false
  sign.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0){drag=null;skip=true;return}
    skip=false
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
    const target=e.target.closest('button')||sign
    target.setPointerCapture(e.pointerId)
  }
  sign.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag=null
    skip=Math.hypot(dx,dy)>12
    if(Math.abs(dx)>28&&Math.abs(dx)>Math.abs(dy))rotate(dx<0?1:-1)
  }
  sign.onlostpointercapture=sign.onpointercancel=e=>{
    if(e.pointerId===drag?.id){skip=true;drag=null}
  }
  sign.addEventListener('click',e=>{if(e.detail&&skip){e.stopPropagation();e.preventDefault()}},true)
  function update(next,paused){
    const previous=s
    s=next
    const mode=s[64]
    bar.hidden=paused||!!s[115]||!!s[120]||!!s[449]||!s[112]
    if(bar.hidden){
      key=''
      miles.show(false)
      drag=null
      return
    }
    const state=[mode,s[65],s[68],s[69],s[75],s[76],s[114],s[118]].join()
    if(state===key)return
    key=state
    const n=stops[at]
    stops=mode?[10]:s[118]?['farm']:[]
    for(let i=1;i<=3;i++)if(i!==mode)stops.push(10+i)
    for(let i=4;i<=5;i++)for(let tier=0;tier<3;tier++){
      if(tier&&!(s[i+71]&(1<<(tier-1))))break
      stops.push(14+(i-4)*3+tier)
    }
    if(!mode){
      for(let i=0;i<3;i++)if(finds(s,i)===3)stops.push(46+i)
      if(s[118])stops.push('county','practice')
    }
    if(!previous||previous[64]!==mode||previous[120]||previous[115]||previous[449]||previous[68]!==s[68]){
      at=0
      confirmUntil=0
    }else at=Math.max(0,stops.indexOf(n))
    paint()
  }
  return {update,survey:miles.receive}
}
