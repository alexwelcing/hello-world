// The two painted mile numbers are the only mutable address fields. The
// engine still surveys the ground, validates the site and owns its history.
import {district,districts} from '../plains/district.js'
import {steads,stead} from '../plains/stead.js'
import {labels,print} from './implements.js'

export const kits=[
  ['crate','trunk','broom'],['tub','trunk','broom'],['crate','sawhorse','mallet'],
  ['bale','sawhorse','broom'],['tub','desk','pin'],['crate','desk','mallet']
]
const cell=a=>[((a>>15)&32767)-16384,(a&32767)-16384]
const field=(id,label,max)=>`<label>${label}<input id="${id}" type="number" inputmode="numeric" min="1" max="${max}" required value="1" aria-label="${label} from 1 to ${max}"></label>`

export function milepost(bar,send,intent,message){
  const post=document.createElement('div')
  post.id='milepost'
  post.hidden=true
  post.innerHTML=`<div id="mileDigits">
    <button id="nextTrade" aria-label="Next working farm trade"></button>
    ${field('countyNo','County',1000)}${field('farmNo','Farm',4096)}
    <button id="nextCounty" aria-label="Another county"><svg><use href="#path"/></svg><small>Next</small></button>
    <button id="retracing" aria-label="Follow old tracks" hidden><svg><use href="#paw"/></svg><small>Tracks</small></button>
  </div>`
  bar.append(post)
  const find=selector=>bar.querySelector(selector)
  const county=find('#countyNo'),farm=find('#farmNo'),another=find('#nextCounty')
  const trail=find('#retracing'),trade=find('#nextTrade'),go=find('#countyWalk')
  let ticket=0,address=0,saved,filter=-1,track=-1
  function mark(title,note,enabled){
    find('#countyTitle').textContent=title
    find('#countyHint').textContent=note
    go.disabled=!enabled
  }
  function query(){
    track=-1
    ticket++
    address=0
    if(!county.validity.valid||!farm.validity.valid){
      mark('County road','County 1–1000 · Farm 1–4096',false)
      return
    }
    mark('County road','Finding the trail…',false)
    send('survey',{ticket,county:county.valueAsNumber,number:farm.valueAsNumber,includeSaved:!saved})
  }
  function receive(data){
    if(post.hidden||data.ticket!==ticket)return
    if(data.saved){
      saved=new Set(data.saved)
      trail.hidden=!saved.size
    }
    address=data.addresses[(farm.valueAsNumber-1)%64]
    const [i,j]=cell(address)
    const districtName=districts[district(i,j)],work=farm.valueAsNumber===2?stead(i,j):-1
    const known=saved.has(address),full=data.count>=4096&&!known
    const kit=work>=0?kits[work]:null
    const title=kit?steads[work]:districtName
    const note=kit?kit.map(k=>labels[k]).join(' · '):(known?'Return to':'Walk to')+' farm '+farm.value
    mark(title,full?'All tracks full · Revisit a farm':note,!full&&!!address)
    const kind=kit?kit[[0,0,2,0,2,1][work]]:'mallet'
    trade.innerHTML=print(kind)+'<small>Trade</small>'
    trade.title=kit?'Next working farm':'Find a working farm'
    filter=work
  }
  county.oninput=farm.oninput=()=>{filter=-1;query()}
  county.onfocus=farm.onfocus=e=>e.target.select()
  county.onkeydown=farm.onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
  function findTrade(which,start){
    const index=WORK_DIRECTORY.indexOf(String(which),start)
    county.value=1+(index<0?WORK_DIRECTORY.indexOf(String(which)):index)
    farm.value=2
    query()
  }
  another.onclick=()=>{
    if(filter>=0)findTrade(filter,county.valueAsNumber)
    else{county.value=(+county.value||0)%1000+1;query()}
  }
  trade.onclick=()=>findTrade((filter+1)%kits.length,0)
  trail.onclick=()=>{
    if(!saved?.size)return
    ticket++
    track=(track+1)%saved.size
    address=Array.from(saved)[saved.size-1-track]
    const [i,j]=cell(address)
    mark(districts[district(i,j)],'Old tracks '+(track+1)+'/'+saved.size+' · '+i+', '+j,true)
    message('Tap the sign to revisit, or the paw for older tracks.')
  }
  go.onclick=()=>{if(!go.disabled&&address)intent(address)}
  return {receive,show(visible){
    if(post.hidden===!visible)return
    post.hidden=!visible
    if(visible){
      saved=null
      trail.hidden=true
      query()
    }else{
      ticket++
      address=0
    }
  }}
}
