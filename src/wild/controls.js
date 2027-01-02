import {railway} from './rail.js'
import {cards} from './cards.js'

const get=id=>document.getElementById(id)
// The first six bodies retain the original wire offsets and input codes.
const key=i=>i===6?1540:1400+20*i
const gesture=(move,who,i)=>i===6?240+2*move+who:180+12*move+6*who+i
const write=(n,t)=>{if(n.textContent!==t)n.textContent=t}
const names=['Pip','Brin']
export function tracks({view,send,canvas,deck}){
  const track=document.createElement('button'),guard=document.createElement('button')
  track.id='wildTrack';guard.id='wildGuard'
  track.hidden=guard.hidden=true
  track.innerHTML='<svg aria-hidden="true"><use href="#paw"/></svg><span></span>'
  const mark=document.createElement('div')
  mark.id='wildSign'
  mark.innerHTML='<b></b><small></small>'
  mark.hidden=true
  deck.append(track,mark)
  const rail=railway(deck,send,canvas,key,value=>view()?.den.wild.watch(value))
  get('walkHide').before(guard)
  let s,who=0,down,focus=-1,active=false,until=0,hot=-1
  const post=(intent,serial=s[1398])=>send('wild',{intent,site:s[849],serial})
  track.onclick=()=>{if(!track.hidden)post(active?172:171)}
  guard.onclick=()=>{if(active&&!guard.disabled)post(gesture(2,who,Math.max(0,hot)))}
  const legal=()=>active&&!get('hud').hidden&&!deck.classList.contains('withHost')
  function pick(e){
    const points=view().den.wild.points
    let best=-1,d=1
    for(let i=0;i<s[1382];i++){
      const p=points[i]
      if(!p?.shown)continue
      const r=Math.max(26,1.5*p.r)
      const u=Math.hypot(p.x-e.clientX,p.y-e.clientY)/r
      if(u<d){d=u;best=i}
    }
    return best
  }
  // Target the body on contact. A moving target can leave the finger
  // before release. A new band or a lost pointer cancels the gesture.
  canvas.addEventListener('pointerdown',e=>{
    down=null
    if(!legal()||!e.isPrimary||e.button!==0)return
    const i=pick(e)
    if(i<0)return
    e.stopImmediatePropagation()
    focus=i;until=s[1383]+64
    down={i,who,p:e.pointerId,t:e.timeStamp,x:e.clientX,y:e.clientY,site:s[849],serial:s[1398]}
    canvas.setPointerCapture(e.pointerId)
  },true)
  canvas.addEventListener('pointerup',e=>{
    if(!down||e.pointerId!==down.p)return
    e.stopImmediatePropagation()
    const a=down
    down=null
    if(!legal()||s[849]!==a.site||a.serial!==s[1398])return
    const x=e.clientX-a.x,y=e.clientY-a.y
    const move=Math.hypot(x,y)>24?(y< -Math.abs(x)?1:y>Math.abs(x)?4:0):e.timeStamp-a.t>360?2:3
    const part=move===2&&e.timeStamp-a.t>=1000&&a.i===s[1527]-1
    post(part?175:gesture(move,a.who,a.i),a.serial)
  },true)
  for(const type of ['lostpointercapture','pointercancel'])canvas.addEventListener(type,()=>{down=null})
  function update(state,subject,paused){
    if(state[849]!==s?.[849]||state[1383]<s?.[1383]){focus=-1;until=0;down=null}
    s=state;who=subject
    const farm=!!s[848]&&[0,1,4].includes(s[136])&&!paused&&!s[344]
    active=farm&&!!s[1382]&&!!s[1399]
    track.hidden=!farm
    write(track.lastChild,active?'Stand down':'Tracks')
    deck.classList.toggle('tracking',active)
    rail(s,active)
    guard.hidden=!active
    if(!active){down=null;mark.hidden=true;return ''}
    let alert=-1,friendly=-1
    for(let i=0;i<s[1382];i++){
      if(s[key(i)+5]===2){alert=i;break}
      if(!s[1527]&&s[key(i)+11]>=30&&(friendly<0||s[key(i)+11]>s[key(friendly)+11]))friendly=i
    }
    hot=alert>=0?alert:focus>=0&&s[1383]<until?focus:s[1393]>1&&s[1395]<28?s[1394]:friendly>=0&&s[1383]%140<90?friendly:!s[1527]&&s[70]&&s[1383]<120?0:-1
    const i=s[1394],name=cards[s[key(i)]]?.name
    guard.disabled=!!(s[1396]||s[1397]||s[1391+who])
    write(guard,s[1391+who]?'Stunned':s[1387]&&s[1388]===who&&s[1389]===3?'Braced':'Guard')
    if(s[1397])return names[s[1388]]+' closes in'
    const response=1602+16*who
    if(s[response+4]<10&&s[response+3]===8)return names[who]+'’s sweep was stopped'
    if(hot===0&&!s[1527]&&friendly<0&&!s[1384]&&s[70]&&s[1383]<120&&alert<0)
      return 'Tap '+cards[s[1400]].name+' to offer fruit'
    if(s[1395]<32&&s[1393]>1){
      const a=s[key(i)+7]
      // The struck partner can differ from the one the animal targeted.
      const victim=s[1614]===i+2&&s[1606]===s[1395]?0:
        s[1630]===i+2&&s[1622]===s[1395]?1:a
      return ['','','Fruit on the ground',name+(!s[1527]&&s[key(i)+11]>=30?' ate · Swipe down to invite':' took the fruit'),name+' raided the pantry',
        names[victim]+' blocked '+name,name+' hit '+names[victim],
        names[s[1388]]+' drove off '+name,name+' steadied '+names[a],'Sweep stopped','Missed!','Out of fruit','Out of reach',name+' is at the bins',
        name+' helped a packmate',name+' found chaff',name+' rallied the band',name+' fed on the bite',
        name+' eased up',name+' shied away',
        name+' broke the charge',name+' shared a morsel',name+' made peace',
        name+' joins '+names[s[1531]],name+' needs more time',name+' will stay behind',
        names[victim]+' caught in a snare',name+' stunned the trail',
        name+' came along',name+' is heading home',name+' stumbled'][s[1393]]
    }
    if(friendly>=0&&hot===friendly)return 'Swipe down on '+cards[s[key(friendly)]].name
    if(s[1532])return 'Hold your companion to call back'
    if(s[1534+who])return names[who]+' is snared'
    if(s[1527]&&s[1383]%320<98)return 'Tap the kerchief to change view'
    if(s[1527]&&s[1383]%320>224)return 'Hold your companion to part ways'
    const k=336+who*56
    if(s[k+20]&&s[k+21]<140)return names[who]+' · '+s[k+10]+' XP'+(s[k+10]>=6?' · Vault ready':' · Vault at 6')
    if(s[1383]%336>=224)return 'Swipe down to offer a paw'
    if(!s[70])return 'Swipe to sweep · Hold to guard'
    if(s[1383]%224<112)return 'Tap to feed · Swipe to sweep'
    return (s[346+56*who]>=6?'Swipe up to slam':'Hold to guard')+' · '+s[70]+' fruit'
  }
  function draw(w,h){
    if(!legal()||hot<0||!view().den.wild.points[hot]?.shown){mark.hidden=true;return}
    const p=view().den.wild.points[hot],k=key(hot),c=cards[s[k]]
    const danger=s[k+5]===2
    const contact=1602+16*(hot+2)
    const response=s[contact+4]<9?s[contact+3]:0
    mark.hidden=false
    mark.classList.toggle('danger',danger)
    write(mark.firstChild,c.name)
    write(mark.lastChild,danger?c.move:response===3?'Blocked':response===6?'Stunned':response===7?'Stumbling':response===11?'Intercepting':s[k+5]===9?'Scratching':s[k+5]===6?'Eating':
      !s[1527]&&s[k+11]>=30?'↓ Invite':s[k+18]<9&&hot===s[1527]-1?names[s[1531]]+'’s companion':
      s[k+10]>=48?'Spooked':s[k+11]>=35&&s[k+18]<9?'Friendly':
      ['Watching','Closing in','After the bins','Fleeing','Curious','After fruit','Helping','Circling','Foraging','Shielding','Sharing','Making peace'][s[k+18]])
    const x=Math.max(74,Math.min(w-74,p.x)),y=Math.max(h>520?170:86,Math.min(h-130,p.y-Math.max(30,p.r*1.75)))
    mark.style.translate=Math.round(x)+'px '+Math.round(y)+'px'
  }
  return {update,draw}
}
