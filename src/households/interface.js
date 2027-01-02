// Projection, language and keeper gestures only. Native FTLC owns all
// choices, movement, names' identity keys, account balances and affinities.
import {art} from '../atlas.js'

const forenames='Abel Alma Amos Annie August Bea Bert Bess Boone Cal Clara Cora Della Dewey Dot Etta Ezra Fern Floyd Frances Gale Gus Hank Hazel Ida Ira June Kit Lark Leon Lou Mae Merle Millie Ned Nell Oren Otis Pearl Ray Ruth Saul Sybil Tate Verna Walt Will Wren'.split(' ')
const family='Avery Bellows Birch Bogle Carver Crow Crouse Danner Dell Doyle Dunn Finch Ford Granger Hale Hays Holt Keel Lacy Lowe McGill Moore Moss Nash North Oaks Palmer Parr Reed Rusk Shaw Sloan Stone Taylor Webb Wells West Whitlow Wood Young'.split(' ')
const titles=['Orchard hand','Reed cutter','Lamp tender','Spinner']
const activity=['Watching the yard','On the move','Working','Eating','Sleeping','Trading','Saying hello','Sharing','Helping','Talking','Accepting fruit']
const chores=['Packing fruit','Cutting reeds','Filling oil cans','Spinning fiber']
const goods=['fruit','reed','oil','fiber'],icons=['fruit','stalk','glow','fiber']
const guests=['Pip','Brin'],traders=['Ada','Orris','Moth']
const get=id=>document.getElementById(id)
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const host=i=>864+32*i
const name=seed=>forenames[seed%forenames.length]
const relation=n=>n<0?'Wary':n<2?'New face':n<6?'Familiar':n<14?'Trusted':'Old friend'
const shell=n=>n+(n===1?' shell':' shells')
export function householdName(s,i){
  return name(s[host(i)])+' '+family[(s[864]>>>5)%family.length]
}

// The entry drive can begin halfway through a long walk. Use the actual
// doorway approach as well as walk age. The latest matching stub belongs
// to this household, even after a restore from a different farm.
export function receiptLine(s,worker=-1){
  if(!s[848]||!s[1370]||!s[1378])return ''
  if(s[135]>107&&s[126]!==1&&s[127]!==1)return ''
  const state=s[1371],good=goods[s[1375]],courier=guests[s[1374]]
  const owner=state===4&&s[1381]>=0?s[1381]:s[1373]
  if(worker!==-1&&worker!==owner)return ''
  const who=name(s[host(owner)])
  if(state===2)return who+' stored the '+good
  if(state===3)return 'The crew ate the fruit'
  if(state===4)return who+' ate the fruit'
  if(state===5)return 'The '+good+' went on'
  if(state===6)return courier+' delivered the freight'
  if(state===7)return 'The freight was lost'
  return ''
}
function story(s,i){
  const k=host(i),act=s[k+2],target=s[k+11],who=target<0?'':target<2?name(s[host(target)]):guests[target-2]
  const other=name(s[host(1-i)])
  if(s[858]&&s[859]===i&&s[0]-s[863]<78){
    const n=s[860],peer=n<2?other:n<4?guests[n-2]:traders[n-4],lot=goods[s[861]],q=s[862]
    return ['',q?'Put '+q+' '+lot+' away':'Lost the crop to drought','Ate from the pantry','Woke up',
      'Sold '+lot+' for '+shell(q),'Bought '+lot+' for '+shell(q),'Greeted '+peer,
      'Caught up with '+peer,'Shared '+lot+' with '+peer,'Lent '+peer+' a hand',
      peer+' brought fruit',peer+' paid '+shell(q)+' for '+lot,'Waved to '+peer,
      'Needed some quiet','Remembered '+peer,'Supplied '+peer+' with '+lot,peer+' helped with the work'][s[858]]
  }
  const receipt=receiptLine(s,i)
  if(receipt)return receipt
  if(act===1){
    if(who)return 'Going to see '+who
    return ({2:'Heading to work',3:'Looking for a meal',4:'Finding a place to rest',5:'Heading to trade'})[s[k+27]]||'Crossing the yard'
  }
  if(act===2)return s[k+12]===0&&s[k+1]!==0?'Sorting windfalls':chores[s[k+12]]
  if(act===5)return (s[k+13]?'Selling ':'Buying ')+goods[s[k+12]]
  if(act>=6&&act<=9&&who)return ['Greeting ','Sharing with ','Helping ','Talking with '][act-6]+who
  return activity[act]
}

export function households({view,canvas,send,message,watch}){
  const deck=get('denControls'),group=document.createElement('div')
  group.id='farmFamily';group.hidden=true
  group.innerHTML='<button class="farmName" id="host0"></button><button class="farmName" id="host1"></button>'+
    '<div id="hostView"><button id="hostLeave">'+icon('return')+' Yard</button>'+
      '<button id="hostEye" aria-label="Watch this farm worker">'+icon('eye')+'</button>'+
      '<div id="hostNotes"><div id="hostWho"></div><div id="hostActivity" aria-live="polite"></div></div>'+
      '<div id="gestures"><button id="hostGuest"></button><button id="hostWave">'+icon('paw')+'Greet</button>'+
      '<button id="hostFruit">'+art('fruit')+'Share</button><button id="hostBuy"></button></div></div>'
  deck.append(group)
  const tags=[get('host0'),get('host1')]
  let s,selected=0,focused=-1,pending=null,contact=null,old='',last=-1,pressed
  const lens=()=>view()?.den
  const focus=i=>{
    if(group.hidden&&i>=0)return
    lens()?.watchHost(i)
    focused=i;old=''
    deck.classList.toggle('withHost',i>=0)
    get('hostView').hidden=i<0
    for(const btn of tags)btn.hidden=i>=0
    paint()
  }
  tags.forEach((btn,i)=>{btn.onclick=()=>{
    if(focused!==-1||group.hidden)return
    selected=Number(document.querySelector('#walkLens [data-follow][aria-pressed="true"]')?.dataset.follow||0)
    focus(i)
  }})
  get('hostGuest').onclick=()=>{selected=1-selected;paint()}
  get('hostLeave').onclick=()=>focus(-1)
  get('hostEye').onclick=()=>watch(true)
  const key=action=>{
    const k=host(focused)
    return [s[849],focused,selected,action,action===2?s[k+25+selected]:0].join()
  }
  function order(action,retry=false){
    if(group.hidden||focused<0||pending||document.hidden)return
    const k=host(focused)
    if(contact&&contact!==key(action))return message('The offer changed. Check again.')
    if(s[k+30])return message('Give '+name(s[k])+' a moment.')
    if(action===1&&!s[70])return message('No fruit left to share.')
    if(action===2){
      const reason=s[k+25+selected]>>8
      if(reason)return message(['','Keeping the last supplies','Short on shells','No room for a trade'][reason])
    }
    pending={action,key:key(action),retry,site:s[849]}
    send('household',{intent:140+6*focused+3*selected+action,site:s[849],serial:s[953]})
  }
  for(const [action,id] of ['hostWave','hostFruit','hostBuy'].entries()){
    const btn=get(id)
    btn.onpointerdown=()=>{contact=key(action)}
    btn.onkeydown=()=>{contact=null}
    btn.onclick=()=>{order(action);contact=null}
  }
  function paint(){
    if(!s||group.hidden||focused<0)return
    const k=host(focused),j=s[k+1],offer=s[k+25+selected],line=story(s,focused)
    const bond=s[k+17+selected],resident=guests[selected]
    const signature=[k,line,bond,selected,offer,s[70],s[74],s[958],s[959],s[857],s[k+16],s[k+14]>680,s[k+15]>680,
      Math.floor(s[0]/112)%4].join()
    if(old===signature)return
    old=signature
    const cycle=Math.floor(s[0]/112)%4
    let detail=titles[j]
    if(cycle===1)detail=relation(s[k+16])+' · '+name(s[host(1-focused)])
    if(cycle===2)detail=relation(bond)+' · '+resident
    if(cycle===3)detail=s[958]?'Trades with '+name(s[958]):s[857]+' trades · '+shell(s[856])
    if(s[k+14]>680)detail='Hungry'
    else if(s[k+15]>680)detail='Worn out'
    get('hostWho').textContent=householdName(s,focused)+' · '+detail
    get('hostActivity').textContent=line
    get('hostGuest').innerHTML='<b>'+resident+' ⇄</b><small>'+relation(bond)+'</small>'
    get('hostGuest').setAttribute('aria-label',resident+' · '+relation(bond)+'. Let '+guests[1-selected]+' approach')
    get('hostBuy').innerHTML=art(icons[j])+'<span>Buy '+goods[j]+'<small>'+((offer>>8)===1?'In reserve':shell(offer&255))+'</small></span>'
    get('hostBuy').classList.toggle('short',!!(offer>>8))
  }
  // A face tap has priority over a throw. Drags elsewhere keep the
  // existing physics controls, including while watching a worker.
  canvas.addEventListener('pointerdown',e=>{
    if(group.hidden||get('hud').hidden||focused>=0||!e.isPrimary)return
    const i=lens().hosts.findIndex(p=>p.shown&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=Math.max(24,p.r))
    if(i<0)return
    pressed={i,site:s[849],id:e.pointerId,x:e.clientX,y:e.clientY}
    canvas.setPointerCapture(e.pointerId)
    e.stopImmediatePropagation()
  },true)
  canvas.addEventListener('pointerup',e=>{
    if(pressed?.id!==e.pointerId)return
    const p=pressed;pressed=null
    if(p.site===s[849]&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<10)tags[p.i].click()
  },true)
  canvas.addEventListener('pointercancel',()=>{pressed=null})
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focused>=0)focus(-1)})
  return {
    update(next,enabled){
      s=next
      const hide=!enabled||!!s[1399]||!s[848]||!!s[344]||s[136]===2||s[136]===6
      if(last!==s[849]||hide&&focused>=0){
        last=s[849];contact=null;pressed=null
        focus(-1)
        if(s[848])tags.forEach((btn,i)=>{
          btn.innerHTML='<span>'+name(s[host(i)])+'</span>'
          btn.setAttribute('aria-label','Follow '+householdName(s,i))
        })
      }
      group.hidden=hide
      if(!hide&&focused!==lens()?.hostFocus)focus(-1)
      paint()
    },
    draw(){
      if(group.hidden||focused>=0||!lens())return
      const w=canvas.clientWidth,h=canvas.clientHeight,wide=h<480
      const max=h-(wide?113:163),min=wide?148:Math.min(244,max-40)
      const placed=[]
      for(let i=0;i<2;i++){
        const p=lens().hosts[i],btn=tags[i]
        const near=p.shown&&p.y>min&&p.y<max+64
        let x=near?p.x:(i?w-56:56),y=near?p.y-Math.max(38,p.r*1.1):max
        x=Math.max(51,Math.min(w-51,x))
        y=Math.max(min,Math.min(max,y))
        if(i&&Math.abs(x-placed[0])<99&&Math.abs(y-placed[1])<52)x=placed[0]>w/2?placed[0]-100:placed[0]+100
        if(!i)placed.push(x,y)
        btn.classList.toggle('distant',!near)
        btn.style.translate=Math.round(x)+'px '+Math.round(y)+'px'
      }
    },
    done({accepted,stale}){
      const request=pending
      pending=null
      if(!request||group.hidden||request.site!==s[849])return
      if(stale&&!request.retry&&focused>=0&&request.key===key(request.action))return order(request.action,true)
      if(!accepted)message('The moment passed. Try again.')
    },
    reset(){pending=contact=pressed=null;focus(-1)}
  }
}
