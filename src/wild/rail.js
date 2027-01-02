import {ranges} from './cards.js'

// Two direct travel gestures. The native survey chooses the destination
// and remembers the first band found on this save.
export function railway(deck,send,canvas){
  const post=document.createElement('div')
  post.id='railPost'
  post.hidden=true
  post.innerHTML=`
    <div class="station"><b></b><small></small></div>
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
  let site,serial,locked=0
  function board(back){
    if(post.hidden||performance.now()<locked)return
    locked=performance.now()+640
    send('rail',{site,serial,back})
  }
  first.onclick=()=>board(true)
  ride.onclick=()=>board(false)
  return function update(s,active){
    post.hidden=!active||!s[1520]
    if(post.hidden)return
    serial=s[1398]
    if(site===s[849])return
    if(site&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      canvas.animate(
        [{filter:'brightness(.28) sepia(.7)'},{filter:'brightness(1) sepia(0)'}],
        {duration:510,easing:'ease-out'})
    }
    site=s[849]
    first.hidden=!s[1526]||s[1526]===site
    place.textContent=ranges[s[1520]]
    distance.textContent=s[1524]+' / '+s[1525]+' species seen'
    next.textContent=ranges[s[1521]]
  }
}
