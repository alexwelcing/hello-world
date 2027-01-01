// Indexing is owned by FTLC. This sheet keeps a single section on paper
// and sends the same address intent as a walk picked in the landscape.
import {district,districts} from '../plains/district.js'
import {landform,SIZE} from '../plains/landform.js'
import {steads,stead} from '../plains/stead.js'
import {print,labels} from './implements.js'
import {woodcut} from './woodcut.js'

const $=id=>document.getElementById(id)
const cell=a=>[((a>>15)&32767)-16384,(a&32767)-16384]
const field=(id,label,max)=>`<label>${label}<small>1 – ${max}</small>
  <input id="${id}" type="number" inputmode="numeric" min="1" max="${max}" required></label>`
const objects={7:'Stool',8:'Bench',9:'Forked branch'}
export const kits=[
  ['crate','trunk','broom'],['tub','trunk','broom'],['crate','sawhorse','mallet'],
  ['bale','sawhorse','broom'],['tub','desk','pin'],['crate','desk','mallet']
]
const terrain=landform(42)

function plot(canvas,addresses,index,saved,choose){
  // 3.072 km square. Show actual channel centrelines, sampled at half a
  // survey cell. The whole sheet belongs to the nearest selectable pin.
  const [i,j]=cell(addresses[index])
  const west=Math.floor(i/96)*96,north=Math.floor(j/96)*96
  const points=addresses.map(a=>{
    const [i,j]=cell(a)
    return [8+4*(i-west+.5),8+4*(j-north+.5)]
  })
  const c=canvas.getContext('2d')
  c.clearRect(0,0,400,400)
  c.save()
  c.beginPath();c.rect(8,8,384,384);c.clip()
  c.lineWidth=2;c.strokeStyle='#75593933'
  for(let i=8;i<=392;i+=48){
    c.beginPath();c.moveTo(8,i);c.lineTo(392,i)
    c.moveTo(i,8);c.lineTo(i,392);c.stroke()
  }
  c.strokeStyle='#36687685';c.lineWidth=2.6
  for(let net=Math.floor(west*SIZE/228);net<=Math.ceil((west+96)*SIZE/228);net++){
    c.beginPath()
    for(let v=0;v<=96;v+=.5){
      const [x]=terrain.channel((north+v)*SIZE,net)
      c.lineTo(8+4*(x/SIZE-west),8+4*v)
    }
    c.stroke()
  }
  c.restore()
  points.forEach(([x,y],n)=>{
    const known=saved.has(addresses[n])
    c.fillStyle=known?'#9a3620':'#393024'
    const r=known?7:4
    c.fillRect(x-r,y-r,2*r,2*r)
  })
  const [x,y]=points[index]
  c.beginPath();c.arc(x,y,15,0,2*Math.PI)
  c.fillStyle='#ffecbb';c.fill();c.strokeStyle='#942c14';c.lineWidth=4;c.stroke()
  c.fillStyle='#942c14';c.fillRect(x-6,y-6,12,12)
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect()
    let best=Infinity,winner=0
    points.forEach(([x,y],n)=>{
      const d=Math.hypot(x-400*(e.clientX-r.left)/r.width,y-400*(e.clientY-r.top)/r.height)
      if(d<best){best=d;winner=n}
    })
    choose(winner)
  }
}

export function countyAtlas(send,intent,modal){
  let ticket=0,county=1,number=1,selected=0,saved
  let filter=-1
  function browse(){
    const rows=steads.map((name,k)=>{
      const kit=kits[k]
      return `<button class="workType" value="${k}">
        <span class="device">${print(kit[[0,0,2,0,2,1][k]])}</span>
        <span>${name}<small>${kit.map(n=>labels[n]).join(' · ')}</small></span>
        <span class="turn" aria-hidden="true">›</span></button>`
    }).join('')
    modal('Working farms',`<div class="workList">
      <div class="workStamp">FIELD GUIDE &nbsp; / &nbsp; 1,000 YARDS</div>${rows}
      <div class="row"><button data-do="atlas">Back to map</button></div></div>`,'counties')
    for(const b of document.querySelectorAll('.workType'))b.onclick=()=>{
      county=WORK_DIRECTORY.indexOf(b.value)+1
      number=2
      open(+b.value)
    }
  }
  function open(type=-1){
    filter=type
    saved=null
    modal('County atlas',`<canvas id="countyPrint" aria-hidden="true"></canvas>
      <div class="register">
        <div id="countyTitle" aria-live="polite"></div>
        <div id="countyNote"></div>
        <div id="tools"></div>
        <div class="plots">
          <canvas id="sectionMap" width="400" height="400" role="img" aria-label="Tap a farm on the map, or enter its number"></canvas>
          <div>${field('countyNo','County',1000)}${field('farmNo','Farm',4096)}
            <button id="nextCounty">Next county ›</button>
          </div>
        </div>
        <div id="mapLegend"></div>
        <div class="row"><button data-do="${filter<0?'atlas':'work'}">Back</button>
          <button id="countyWalk" class="main" disabled>Walk here</button></div>
        <select id="revisit" aria-label="Revisit a saved farm" hidden></select>
      </div>`,'counties')
    const region=$('countyNo'),farm=$('farmNo')
    region.value=county;farm.value=number
    region.oninput=farm.oninput=()=>{filter=-1;query()}
    $('nextCounty').onclick=()=>{
      if(filter>=0){
        const next=WORK_DIRECTORY.indexOf(String(filter),county)
        region.value=(next<0?WORK_DIRECTORY.indexOf(String(filter)):next)+1
      }else region.value=county%1000+1
      farm.value=number===2?2:1
      query()
    }
    $('countyWalk').onclick=()=>{if(selected)intent(selected)}
    $('revisit').onchange=e=>{if(e.target.value)intent(+e.target.value)}
    query()
  }
  function query(){
    const region=$('countyNo'),farm=$('farmNo')
    ticket++
    selected=0
    $('countyWalk').disabled=true
    $('sectionMap').onclick=null
    $('nextCounty').textContent=filter<0?'Next county ›':'Another farm ›'
    $('tools').replaceChildren()
    if(!region.validity.valid||!farm.validity.valid){
      $('countyNote').textContent='Enter a county from 1 to 1,000 and a farm from 1 to 4,096.'
      return
    }
    county=region.valueAsNumber;number=farm.valueAsNumber
    send('survey',{ticket,county,number,includeSaved:!saved})
  }
  function receive(data){
    if(data.ticket!==ticket||!$('sheet').open||!$('sectionMap'))return
    const {addresses,slot}=data
    if(!saved){
      saved=new Set(data.saved)
      const list=$('revisit')
      list.add(new Option('Revisit a farm · '+saved.size+' saved',''))
      for(const a of data.saved.reverse()){
        const [i,j]=cell(a)
        list.add(new Option(districts[district(i,j)]+' · '+i+', '+j,a))
      }
      list.hidden=!saved.size
    }
    const index=(number-1)%64,section=Math.floor((number-1)/64)
    selected=addresses[index]
    const [i,j]=cell(selected),id=district(i,j)
    woodcut($('countyPrint'),id,i,j)
    plot($('sectionMap'),addresses,index,saved,n=>{
      filter=-1
      $('farmNo').value=section*64+1+n
      query()
    })
    const full=data.count>=4096&&!saved.has(selected)
    const work=number===2?stead(i,j):-1
    $('countyTitle').textContent=work<0?districts[id]:steads[work]
    if(work>=0)$('tools').innerHTML=kits[work].map(k=>'<span>'+print(k)+labels[k]+'</span>').join('')
    $('countyNote').textContent=full?'Journal full. Choose a saved farm.':
      [saved.has(selected)?'Visited':'Survey '+i+', '+j,work>=0?districts[id]:slot&&objects[slot]&&objects[slot]+' site'].filter(Boolean).join('  ·  ')
    $('mapLegend').textContent='Section '+(section+1)+' of 64    ·    Tap a dot to choose a farm'
    $('countyWalk').disabled=full||!selected
  }
  return {open,browse,receive}
}
