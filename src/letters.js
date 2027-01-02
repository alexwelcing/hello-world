// One letter pinned to the landscape. Read it, fold it or follow its
// postmark. Only the motor can stamp a line or move goods between owners.
const crops=['fruit','reeds','oil','fiber']
const sites={visit:'Visit',greet:'Greet a worker',pip:'Greet as Pip',brin:'Greet as Brin',buy:'Buy from a worker',give:'Share fruit'}
const routes={
  orchard:['Honey Orchard','Pick fruit at the mill',11],shoals:['Lantern Shoals','Gather light by the palms',12],
  weave:['Moonwood','Weave shelter with a reed',13],den:['Our den','Step inside the house',49],
  walk:['Farm walk','Go to a farmyard',54],trail:['Follow trail','Reach the next farm',54],
  together:['Together','Bring the two close',68],jump:['Training ground','Tap to jump',67],sweep:['Training ground','Swipe sideways to sweep',67],
  pet:['Reed Bend','Greet Pip or Brin'],rest:['Reed Bend','Hold a name to rest'],play:['Reed Bend','Toss the ball'],
  basket:['Basket Run','Finish a run',14],crossing:['Dusk Crossing','Finish a crossing',17],
  winbasket:['Basket Run','Win a run',14],wincrossing:['Dusk Crossing','Win a crossing',17],
  meal:['Ada Pike','Feed two at Mercy Switch'],lamp:['Moth Bell','Light rail at Mercy Switch'],
  pump:['Orris Vane','Fix pump at Mercy Switch'],haul:['Waybill','Return a load to the Switch'],dawn:['Tomorrow','Hold the sun at the Switch']
}
const shiftTips={
  freight:'At Mercy Switch take a waybill, collect its load and return it.',
  kitchen:'Work at Ada’s hatch with two fruit.',well:'Bring Orris two reeds and one fiber for his pump.',
  lamp:'Bring Moth one oil to light the signal.',race:'Win a Basket Run.',gates:'Clear all three gates at Dusk Crossing.',
  perfect:'Catch three parcels in a single Basket Run.',trail:'Follow a trail all the way to another yard.',
  teach:'Bring the pair together. Drag up on a monster to offer a lesson.',
  bout:'Bring the pair together. Drag up and away from the other to offer a bout.',
  sale:'Sell one lot at a county price tag.',shop:'Buy a specialty from a farm worker.',
  exchange:'Buy one lot at a county price tag.',make:'Weave in Moonwood.',find:'Gather light at Lantern Shoals.',
  gather:'Pick fruit at Honey Orchard.',pip:'Greet a farm worker as Pip.',brin:'Greet a farm worker as Brin.',
  apple:'Share a fruit with any farm worker.',den:'Enter the den.',feed:'Feed a hungry monster at the Bend.',
  rest:'Hold a name to rest.',hop:'Jump on the training ground.',sweep:'Sweep sideways on the training ground.',
  play:'Toss the ball at the Bend.',join:'Bring the pair together at the Bend.'
}
const icon='<svg viewBox="0 0 62 44" aria-hidden="true"><path fill="#b8915a" d="M1 1h60v42H1z"/><path fill="#ecd5a5" d="m1 42 26-25h8l26 25z"/><path fill="#f8e4bd" d="M1 1h60L31 27z"/><circle cx="31" cy="25" r="8" fill="#963820"/><path d="m29 29 5-9m-4 7-1-5m3 3 4-1" stroke="#f0c990" stroke-width="1.6"/></svg>'
export function postbag({send,message,market}){
  const bag=document.createElement('div')
  bag.id='postbag'
  bag.innerHTML='<button id="postmark" aria-label="Mail from Mercy Switch" aria-expanded="false">'+icon+'<small>Mail</small></button>'+
    '<article id="letter" hidden><button id="fold" aria-label="Fold letter">×</button><div id="postHead"></div><h2 id="postTitle"></h2>'+
    '<div aria-live="polite"><div id="reply"></div><div id="dispatch"></div></div><div id="ink"></div><div id="threads"></div><div id="kitchen"></div><div id="shift"></div><div id="margins"></div></article>'
  document.getElementById('hud').append(bag)
  const el=id=>bag.querySelector('#'+id)
  const flap=el('postmark'),sheet=el('letter'),ink=el('ink'),threads=el('threads')
  let s,open=false,last='',pending=false,receipt='',stamp=0,previous=false
  const script=FTLC_POST
  const main=script.flatMap(ch=>ch.main),side=script.flatMap(ch=>ch.side)
  const rounds=script.flatMap(ch=>ch.rounds.map(([title,farm,...stops])=>{
    const at=ch.county+'.'+farm
    return {title,steps:stops.map(([code,line])=>[code.includes('.')?'drop.'+at+'.'+code:sites[code]?code+'.'+at:code,line]),
      end:'The wagon knows this address. When there is fruit to spare, this house can send a lot to the kitchen.'}
  }))
  const work=script.flatMap(ch=>ch.shifts)
  function workSlip(){
    const paper=el('shift')
    const entry=work[s[976]-1],step=s[977]
    paper.replaceChildren()
    if(!entry)return
    const heading=document.createElement('b'),tip=document.createElement('p')
    heading.textContent='The long way · '+entry[0]+' · '+step+'/4'
    if(step===4){
      paper.append(heading,entry[6])
      sign(paper,'postFile','Sign the slip','Close this job',()=>post(158))
    }else{
      tip.textContent=shiftTips[entry[2+step]]
      paper.append(heading,tip,entry[1])
    }
  }
  function fold(value){
    open=value
    flap.hidden=value
    sheet.hidden=!value
    flap.setAttribute('aria-expanded',String(value))
    if(value){last='';paint();sheet.scrollTop=0;flap.classList.remove('unread')}
  }
  function post(intent){
    if(pending)return
    pending=true
    send('post',{intent,serial:s[965]||0,site:s[849]||0})
  }
  function sign(container,id,name,hint,fn){
    const btn=document.createElement('button')
    btn.id=id
    btn.textContent=name
    if(hint){
      const small=document.createElement('small')
      small.textContent=hint
      btn.append(small)
    }
    btn.onclick=fn
    container.append(btn)
  }
  function road(cmd,hint){
    fold(false)
    if(!cmd)return message(hint,4100)
    if(s[120]||s[115]||s[449]||s[64]||!s[112]){
      return message(s[78]?'Let them finish what they’re doing.':'Return to Reed Bend, then follow the postmark.',4100)
    }
    send('input',{intent:cmd})
    message(hint,3400)
  }
  function destination(code,k){
    const [name,county,farm,good,count]=code.split('.')
    const id='stamp'+k
    if(!county){
      const [place,action,cmd]=routes[name]
      let tip=action
      if(['meal','pump','lamp','haul','dawn'].includes(name))tip+=' · Touch the grain elevator.'
      if(name==='trail')tip='Take Follow trail in a farmyard and reach the next farm.'
      return sign(ink,id,place,action,()=>road(cmd,tip))
    }
    const where='County '+county+' · Farm '+farm
    const address=s[967+k],here=address&&s[849]===address
    const drop=name==='drop'
    const stock=s[70+crops.indexOf(good)]
    if(drop&&here){
      const need=stock<Number(count)
      const label=(need?'Need ':'Deliver ')+count+' '+good
      const supply={fruit:'Pick fruit at Honey Orchard.',fiber:'Weave in Moonwood.',oil:'Gather light at Lantern Shoals.',reeds:'Pick fruit at Honey Orchard for reeds.'}
      return sign(ink,id,label,stock+' carried · Farm '+farm,()=>need?road(0,supply[good]):post(155+k))
    }
    const task=drop?'Bring '+count+' '+good:sites[name]
    const target=here&&name!=='visit'
    sign(ink,id,task,where,()=>{
      if(target)return road(0,task+' · Tap a worker’s name in the yard.')
      if(here)return road(0,'Leave the yard and come back to the same address.')
      road(address,where+' · '+task)
    })
  }
  // Regular post is a rhythm, never a deadline. The morning bell follows
  // the market clock. Every assignment can also be taken straight away.
  function schedule(){
    if(!s[960])return ''
    const day=s[592],due=s[971]+4
    const rural=s[972]===s[961]+1&&s[973]<4?s[971]+s[973]:0
    if(s[960]===3&&rural)return rural>day?'Early copy · Day '+rural:'Day '+rural
    if(s[961]>=main.length)return ''
    return day>=due?'Post due':'Day '+day+' · Next post '+due
  }
  function margins(m,first){
    const notes=el('margins')
    notes.replaceChildren()
    const write=i=>{
      const node=document.createElement('p')
      const heading=document.createElement('b')
      heading.textContent='From County '+script[i].county
      node.append(heading,script[i].echo[1+((s[975]>>i)&1)])
      notes.append(node)
    }
    if(m===main.length)script.forEach((_,i)=>write(i))
    else if(first&&m>=12&&m%10===2)write(Math.floor(m/10)-1)
  }
  function paint(){
    if(!open||bag.hidden)return
    const track=s[960]||0,m=s[961]||0,b=s[962]||0,idx=(s[972]||0)-1
    const key=[track,s[975],s[965],s[849],s[592],s[70],s[71],s[72],s[73],s[974],receipt].join('/')
    if(key===last)return
    last=key
    const local=track===3,other=track===2
    const i=local?idx:other?b:m
    const ch=script[Math.min(14,Math.floor(i/(other?5:10)))]
    const ep=(local?rounds:other?side:main)[i]
    const pos=local?s[973]:s[other?964:963]||0
    const step=ep?.steps[pos]
    const heading=local?'Rural post':other?'A letter from home':ch.title
    el('postHead').textContent=!track?'Mercy Switch  ·  1935':ep?heading+'  /  '+Math.min(pos+1,ep.steps.length)+' of '+ep.steps.length:'Reed Bend  ·  Spring'
    el('postTitle').textContent=!track?'A letter for two':ep?.title||'The hatch stays open'
    el('dispatch').textContent=!track?'Pip and Brin, I have two bowls and a kitchen behind a locked door. I could use four paws.  — Ada':
      step?.[1]||ep?.end||'The last letter is home. The wagon has carried '+s[974]+' spare lots to the kitchen. The road is still yours.'
    const prior=ep?.steps[pos-1]
    el('reply').textContent=prior?.length===4?prior[2+((s[966]>>(pos-1))&1)]:receipt
    ink.replaceChildren();threads.replaceChildren()
    const ledger=track&&(local||s[974])?'Wagon to Ada · '+s[974]+(s[974]===1?' lot':' lots'):''
    el('kitchen').textContent=[schedule(),ledger].filter(Boolean).join('   /   ')
    workSlip()
    margins(!track||local||other?-1:m,pos===0)
    if(!track){
      sign(ink,'postBegin','Break the seal','Follow the road from Mercy Switch',()=>post(152))
      return
    }
    if(step)step[0].split('|').forEach(destination)
    else if(ep&&!local){
      const early=!other&&s[592]<s[971]+4&&m<149
      sign(ink,'postNext',other?'Send word back':m===149?'Bring it home':early?'Collect early':'Next letter',
        early?'Regular post on day '+(s[971]+4):'Seal this reply',()=>post(154))
    }
    const pickup=idx===m&&s[971]+s[973]>s[592]?'Pick up early':'Rural post'
    if(!other&&(local||idx>=0))sign(threads,'postLocal',local?'Main road':rounds[idx].title,
      local?'Return to the letter':pickup+' · '+s[973]+'/4',()=>post(157))
    if(!local&&(other||b<Math.floor(m/2)))sign(threads,'postSide',other?'Main road':side[b].title,
      other?'Return to the letter':'Side letter',()=>post(153))
  }
  flap.onclick=()=>fold(true)
  el('fold').onclick=()=>fold(false)
  bag.onkeydown=e=>{if(e.key==='Escape'){fold(false);flap.focus()}}
  return {done(ok){
    pending=false
    if(!ok)message('That offer has changed. Check the address and supplies.',3400)
  },update(next,enabled){
    const prev=s
    s=next
    bag.hidden=!enabled||(s[978]>0&&s[978]<4)||market.active||(!s[960]&&!s[118])||!!s[449]||!!s[344]||s[64]>=4&&!s[68]
    bag.classList.toggle('inYard',!!s[120])
    if(!s[960]&&previous){fold(false);receipt='';pending=false}
    if(s[960]&&s[965]!==stamp){
      const didDeliver=prev&&s[969]>(prev[969]||0)
      const used=didDeliver?s[970]-prev[970]:0
      receipt=didDeliver?(s[969]-prev[969])+' delivered'+(used?' · '+used+' used on the job':''):''
      if(!open)flap.classList.add('unread')
      stamp=s[965]
      sheet.scrollTop=0
    }
    if(!open&&prev?.[960]&&s[960]&&s[592]>prev[592]){
      const localDue=s[972]===s[961]+1&&s[592]===s[971]+s[973]
      if(localDue||s[592]===s[971]+4||s[974]>prev[974])flap.classList.add('unread')
    }
    if(!s[960])stamp=0
    previous=!!s[960]
    paint()
  }}
}
