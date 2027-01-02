import {atYard} from './yard-shot.js'
import {art} from '../atlas.js'
import {strokeMove} from '../den/practice.js'
import {helping} from '../den/support.js'

const get=id=>document.getElementById(id)
const put=(node,value)=>{if(node.textContent!==value)node.textContent=value}
const cue=['','','The striker falls quiet.','The plowshare rang. Here they come!',
  'Fruit lands beyond the tree.','Deliver to the trail · Swipe sideways to brace',
  'They lost the load. Get it back!','Fruit for Farm 4. Both made it out.',
  'The crew ate the fruit.','Lost footing!','There’s no fruit to throw.',
  'Back on the trail.','The hauler has the load!','Set the crate down before a move.',
  'Keep practising to unlock that move.','Both shaken. They’re turning back.',
  'Braced for a hit','Blocked the charge!']

function direction(s){
  if(s[978]===3)return s[986]===3?cue[7]:s[986]===4?cue[8]:'Returning to the trail'
  if(s[986]===1){
    const effort=helping(s)
    if(effort)return effort
    if(s[996])return s[991]===17?cue[17]:cue[16]
    if(s[997])return 'Catching their breath…'
    if(s[989]===3||s[989]===5)return 'Swipe sideways to brace against a charge'
    return cue[5]
  }
  if(s[991]&&s[982]-s[992]<36&&cue[s[991]])return cue[s[991]]
  if(s[986]===3||s[986]===4)return s[986]===3?cue[7]:cue[8]
  if(s[978]===1)return 'Get the fruit crate to the trail. The chain wakes the burrows.'
  if(s[986]===2)return 'Stop the hauler before the crate reaches the wagon.'
  if(s[989]===1)return 'Get to the chain before the lookout.'
  if(s[989]===2)return 'Tap to jump · Swipe sideways to sweep'
  if(s[989]===5)return 'Taking the long way around.'
  return 'Hold the ground to move · Tap to jump · Swipe to sweep'
}

export function yardOutcome(s){
  if(s[978]!==4||s[982]-s[992]>=78)return ''
  return s[986]===3?cue[7]:s[986]===4?cue[8]:''
}

// Project the choices onto the physical load, alarm and path. A single
// capture owns each gesture. Stale touches cannot spend a new fruit or
// drop a crate that was picked up after pointer-down.
export function yardControls({view,send,watch,message}){
  const deck=get('denControls'),canvas=get('garden'),hud=get('hud')
  const root=document.createElement('div')
  root.id='clatterYard';root.hidden=true
  root.innerHTML=`
    <button id="yardRoad"><svg><use href="#return"/></svg><span></span></button>
    <button id="yardEye" aria-label="Watch without controls"><svg><use href="#eye"/></svg></button>
    <button id="yardIron" class="yardMark" hidden><span>Cut chain</span></button>
    <button id="yardLoad" class="yardMark" hidden><span></span></button>
    <button id="yardSouth" class="yardMark" hidden><span>Go around</span></button>
    <button id="yardFruit" hidden>${art('fruit')}<span></span></button>
    <div id="yardHint" role="status"></div>
    <div id="yardDanger" hidden aria-hidden="true">!</div>`
  deck.append(root)
  const iron=get('yardIron'),load=get('yardLoad'),south=get('yardSouth')
  const fruit=get('yardFruit'),road=get('yardRoad'),eye=get('yardEye'),hint=get('yardHint')
  const danger=get('yardDanger')
  let s,contact
  const live=()=>!root.hidden&&!hud.hidden&&!document.hidden
  const stamp=()=>[s[981],s[978],s[979],s[980]].join()
  function act(intent){
    if(!live())return
    if(intent===-1)return watch(true)
    send('input',{intent,yardSerial:s[981]})
  }
  const actions=new Map([[iron,161],[load,162],[south,168],[fruit,164],[road,163],[eye,-1]])
  function action(target){return target===load&&s[986]===1?169:actions.get(target)}
  function down(e){
    if(!live()||!e.isPrimary||e.button!==0)return
    const x=e.clientX,y=e.clientY
    const el=e.currentTarget
    const stage=view().den.yard
    let target=el
    if(el===canvas){
      let best=26
      for(const [key,marker] of [['iron',iron],['load',load],['south',south]]){
        const p=stage.points[key]
        const d=Math.hypot(x-p.x,y-p.y)
        if(!marker.hidden&&p.visible&&d<best){target=marker;best=d}
      }
    }
    contact={id:e.pointerId,when:e.timeStamp,x,y,target,intent:action(target),stamp:stamp(),
      location:target===canvas?stage.pick(x,y):0}
    el.setPointerCapture(e.pointerId)
  }
  function up(e){
    if(e.pointerId!==contact?.id)return
    const {stamp:key,x,y,when,intent,target,location}=contact
    contact=null
    if(!live()||stamp()!==key||intent!==action(target))return
    const dx=e.clientX-x,dy=e.clientY-y
    const motion=strokeMove(dx,dy)
    if(motion===3&&s[978]===2&&(target===canvas||target.classList.contains('yardMark')))return act(165)
    if(target!==canvas){
      if(target.hidden)return
      if(target===fruit||Math.hypot(dx,dy)<18)act(intent)
      return
    }
    if(s[978]===1)return act(160)
    if(s[978]!==2)return
    if(Math.hypot(dx,dy)<20&&e.timeStamp-when>=315&&location)return act(location)
    act(motion===4?167:166)
  }
  const clear=()=>{contact=null}
  window.addEventListener('pointerdown',e=>{if(contact&&e.pointerId!==contact.id)clear()},true)
  for(const el of [canvas,...actions.keys()]){
    el.addEventListener('pointerdown',down)
    el.addEventListener('pointerup',up)
    for(const event of ['pointercancel','lostpointercapture'])el.addEventListener(event,e=>{
      if(contact?.id===e.pointerId)clear()
    })
    if(el!==canvas)el.onclick=e=>{if(!e.detail)act(action(el))}
  }
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  window.addEventListener('keydown',e=>{
    if(!live()||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return
    const intent=({ArrowUp:166,ArrowDown:167,ArrowLeft:165,ArrowRight:165,Escape:163})[e.key]
    if(intent){e.preventDefault();act(intent)}
  })
  function update(next,locked){
    const before=s
    s=next
    const live=atYard(s)
    deck.classList.toggle('atYard',live)
    root.hidden=!live||locked
    if(root.hidden){
      // Narrow landscape hides the regular walking caption. Everywhere
      // else use that caption so a notice never covers Stop at next farm.
      if(atYard(before)&&!live&&s[978]===4&&(!yardOutcome(s)||innerHeight<=520&&innerWidth<=720)){
        message(s[986]===3?cue[7]:s[986]===4?cue[8]:cue[11],3100)
      }
      clear()
      return
    }
    if(contact&&contact.stamp!==stamp())clear()
    const carrying=s[986]===1
    put(road.querySelector('span'),s[978]===1?'Walk on':carrying?'Deliver':'Trail')
    road.disabled=s[978]===3
    put(load.firstChild,carrying?'Set down':s[986]===2?'Take back':'Lift crate')
    fruit.hidden=s[978]===3||s[990]<1||!!s[985]||s[986]>=3||carrying
    put(fruit.lastChild,'Lure · '+s[990])
    fruit.setAttribute('aria-label','Throw one fruit as a lure. '+s[990]+' left')
    put(hint,direction(s))
    hint.classList.toggle('braced',!!s[996])
  }
  function draw(w,h){
    if(!live())return
    const pts=view().den.yard.points
    const top=h<510?76:94,bottom=h-(h<510?65:95)
    function place(el,x,y){
      const pos=Math.round(x)+'px '+Math.round(y)+'px'
      if(el.style.translate!==pos)el.style.translate=pos
    }
    const positions=[]
    function marker(el,p,show,offset){
      el.hidden=!show||p.x==null
      if(el.hidden)return
      let x=Math.min(w-53,Math.max(53,p.x+offset))
      let y=Math.min(bottom,Math.max(top,p.y-33))
      for(const q of positions)if(Math.abs(y-q.y)<50&&Math.abs(x-q.x)<105){
        if(q.x>w*.5)x=q.x-105
        else x=q.x+105
      }
      x=Math.max(53,Math.min(w-53,x))
      const deltaX=p.x-x,deltaY=p.y-y
      const len=Math.hypot(deltaX,deltaY)
      el.classList.toggle('beyond',!p.visible||len>140)
      el.style.setProperty('--pin',(p.visible&&len<=140?len:49)+'px')
      el.style.setProperty('--turn',Math.atan2(-deltaX,deltaY)+'rad')
      place(el,x,y);positions.push({x,y})
    }
    const available=s[978]!==3&&s[986]<3
    marker(load,pts.load,available,s[986]===1?95:66)
    marker(iron,pts.iron,available&&s[983]&&!s[984]&&s[986]!==1,-62)
    // Once committed, the inside bend passes directly behind the
    // carriers. Retire its pin so their catch stays visible.
    marker(south,pts.south,available&&s[986]===1&&s[989]!==5,-27)
    danger.hidden=!pts.warning.visible
    if(!danger.hidden)place(danger,pts.warning.x,pts.warning.y-12)
  }
  return {update,draw}
}
