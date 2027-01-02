import {cards,ranges} from './cards.js'

// Two direct travel gestures. The native survey chooses the destination
// and remembers the first band found on this save.
export function railway(deck,send,canvas,key,watch){
  const post=document.createElement('div')
  post.id='railPost'
  post.hidden=true
  post.innerHTML=`
    <div class="station"><b></b><small></small></div>
    <button class="traveller" hidden aria-pressed="false">
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <path fill="#af4b30" stroke="#ffb073" d="M4 10 Q18 17 30 8 L25 17 L16 28 Z M24 15 Q26 20 32 25 L31 18 L35 15 L28 12 Z"/>
        <path fill="none" stroke="#ffcc8d" stroke-dasharray="2 2" d="M9 14 L16 24 L24 16"/>
      </svg>
      <span><b></b><small></small></span>
    </button>
    <button id="firstStop" aria-label="Return to first tracks"><svg><use href="#return"/></svg><span>First stop</span></button>
    <button id="takeRail">
      <svg viewBox="0 0 48 32" aria-hidden="true" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
        <path d="M2 22h37l6 6h-7M6 21V9h13v12M3 8h19m-12 5h5v4h-5zm11 0h15l4 7H21zm8-1-2-8h9l-2 8M3 30h42"/>
        <circle cx="12" cy="25" r="4"/><circle cx="26" cy="25" r="3"/><path d="M13 25h13"/>
      </svg>
      <span><small>Ride to</small><b></b></span>
    </button>`
  const [place,distance,first,ride,next]=['.station b','.station small','#firstStop','#takeRail','#takeRail b'].map(k=>post.querySelector(k))
  deck.append(post)
  const badge=post.querySelector('.traveller')
  const label=badge.querySelector('b'),record=badge.querySelector('small')
  const line=document.createElement('aside')
  line.id='fieldNote'
  line.hidden=true
  deck.append(line)
  const count=(n,noun)=>n+' '+noun+(n===1?'':'s')
  let site,serial,locked=0,home=false,last='',close=false,timeout
  function portrait(value){
    close=value
    badge.setAttribute('aria-pressed',String(value))
    watch(value)
    clearTimeout(timeout)
    line.hidden=!value||!line.textContent
    if(!line.hidden)timeout=setTimeout(()=>{line.hidden=true},7800)
  }
  badge.onclick=()=>{if(!post.hidden&&!badge.hidden)portrait(!close)}
  function board(back){
    if(post.hidden||performance.now()<locked)return
    locked=performance.now()+640
    send('rail',{site,serial,back,home:back&&home})
  }
  first.onclick=()=>board(true)
  ride.onclick=()=>board(false)
  return function update(s,active){
    post.hidden=!active||!s[1520]
    if(close&&(post.hidden||!s[1527]))portrait(false)
    if(post.hidden)return
    serial=s[1398]
    const detail=[s[849],s[1527],s[1528],s[1529],s[1530],s[1532],s[1533]].join('/')
    if(detail!==last){
      last=detail
      badge.hidden=!s[1527]
      if(!badge.hidden){
        const card=cards[s[key(s[1527]-1)]]
        label.textContent=card.name
        line.textContent=card.note
        badge.setAttribute('aria-label','Follow '+card.name+' with the camera')
        record.textContent=s[1532]?'Parting at the gate':count(s[1529],'ride')+' · '+count(s[1530],'assist')+(s[1533]?' · Food':'')
      }
      home=!!s[1528]&&s[1528]!==s[849]
      first.hidden=!home&&(!s[1526]||s[1526]===s[849])
      first.querySelector('span').textContent=home?'Take home':'First stop'
      first.setAttribute('aria-label',home?'Return to '+label.textContent+'’s farm':'Return to first tracks')
    }
    if(site===s[849])return
    if(site&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      canvas.animate(
        [{filter:'brightness(.28) sepia(.7)'},{filter:'brightness(1) sepia(0)'}],
        {duration:510,easing:'ease-out'})
    }
    site=s[849]
    place.textContent=ranges[s[1520]]
    distance.textContent=s[1524]+' / '+s[1525]+' species seen'
    next.textContent=ranges[s[1521]]
  }
}
