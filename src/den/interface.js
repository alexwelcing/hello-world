const get=id=>document.getElementById(id)
const actions={2:['Open door',50],4:['Move in',51],6:['Step outside',52]}

// The simulation acknowledges every change. A tap does not assume the
// write succeeded, and a reload can resume any of the waiting frames.
export function denInterface({view,send,watch,message,pet,resume}){
  const hud=get('hud'),marker=get('shelter'),cancel=get('denBack'),go=get('denAction')
  const look=get('denLook'),tour=get('doorTour'),deck=get('denControls')
  const house=get('denTitle'),trail=get('farmWalk'),panel=get('walkPanel')
  const choices=[...panel.querySelectorAll('[data-follow]')],caption=get('walkCaption')
  const activity=['','Approaching the house','Exploring the main room','Exploring the west room',
    'Exploring the east room','Looking around','Resting','Heading outside','Exploring the yard']
  let subject=0
  function follow(i){
    subject=i
    view()?.den.follow(i)
    choices.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)))
  }
  choices.forEach((btn,i)=>{btn.onclick=()=>follow(i)})
  get('walkHide').onclick=()=>watch(true)
  trail.onclick=()=>{if(s?.[118])command(54)}
  let s,paused=false,last=-1,owned=-1
  function command(intent){
    if(!paused&&s&&!s[64])send('input',{intent})
  }
  marker.onclick=()=>{if(s?.[118])command(49)}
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
  get('garden').addEventListener('click',e=>{
    if(!s?.[115]||paused||get('hud').hidden)return
    if(s[115]===2||s[115]===4){
      const p=view().doorPoint
      if(Math.abs(e.clientX-p.x)<=p.r&&Math.abs(e.clientY-p.y)<=1.38*p.r)go.click()
    }else if(s[115]===6){
      const pts=view().points
      const hits=[pts.pip,pts.brin].map(p=>Math.hypot(e.clientX-p.x,e.clientY-p.y)/p.r)
      if(Math.min(...hits)<=1.15)pet(hits[0]<hits[1]?0:1)
    }
  })
  function update(state,locked){
    const changed=paused!==locked
    s=state;paused=locked
    const walking=!!s[120],phase=walking?8:s[115]
    marker.hidden=!!s[64]||!s[118]||paused
    trail.hidden=marker.hidden
    panel.hidden=!walking||paused
    if(walking){
      if(last!==8)follow(0)
      const mask=s[132+subject],goal=s[126+subject]
      const count=(mask&1)+((mask>>1)&1)+((mask>>2)&1)
      const recall=count===1?'Remembers one room':'Remembers '+count+' rooms'
      const text=(subject?'Brin':'Pip')+' · '+(count&&(s[135]<86||goal===5)?recall:activity[goal])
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
    cancel.disabled=look.disabled=paused
  }
  function draw(width,height){
    const v=view(),p=v.doorPoint
    tour.hidden=get('wake').hidden||!!s?.[64]||!!s?.[115]||!!s?.[120]||!v.plains.houses.near
    if(marker.hidden||hud.hidden)return
    const x=Math.round(Math.min(width-72,Math.max(72,p.x)))
    const y=Math.round(Math.max(height<521?142:157,Math.min(height-88,p.y-20)))
    const anchor=x+'px '+y+'px'
    if(marker.style.translate!==anchor)marker.style.translate=anchor
  }
  return {draw,update}
}
