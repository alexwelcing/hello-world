// Generate one self-contained offline team editor. Keep its Wasm survey,
// authoring catalogue and fonts in sync with the build being reviewed.
import {execFileSync} from 'node:child_process'
import {icon,labels,print} from '../src/roam/implements.js'
import {steads} from '../src/plains/stead.js'
import {dirname} from 'node:path'
import {mkdirSync,readFileSync as read,writeFileSync as write,readdirSync as ls} from 'node:fs'
const out=process.argv[2]||'test-results/workshop/Yard-Workshop.html'
execFileSync('python3',['-B','tools/catalog.py','check'],{stdio:'inherit'})
if(!read('dist/garden.wasm').equals(read('engine/build/garden.wasm')))
  throw Error('Rebuild the web bundle with npm run build before generating the editor.')
const b64=file=>read('dist/'+file).toString('base64')
const defs=ls('world/objects').filter(n=>n.endsWith('.json')).sort().map(n=>JSON.parse(read('world/objects/'+n)))
for(const f of ls('world/objects/editions').filter(n=>n.endsWith('.json')).sort())
  defs.push(...JSON.parse(read('world/objects/editions/'+f)).objects)
const host=read('engine/host.mjs','utf8').replace('export async','async')
function app(){
  const $=id=>document.getElementById(id)
  const on=(id,event,fn)=>$(id).addEventListener(event,fn)
  const family=k=>names.indexOf(k)%3
  let core,site,props=[],members=[],selected='bench'
  const angle=()=>+$('yaw').value*180/Math.PI/1000
  const slot=()=>+$('slot').value
  const num=k=>$(k).valueAsNumber
  const valid=k=>Number.isInteger(num(k))&&$(k).validity.valid
  const model=()=>({schema:1,id:$('name').value,site,slot:slot(),kind:selected,x:num('x'),z:num('z'),yaw:num('yaw')})
  const colors=['#46534a','#b07a30','#ad4328']
  function symbol(k,x,z,yaw,style){
    const ink=colors[style],a=-yaw*180/Math.PI/1000
    return '<g transform="translate('+x+' '+z+')"><g transform="rotate('+a+')" color="'+ink+'"><use href="#'+k+'" transform="translate(76 92)" opacity=".26" color="#684823"/><use href="#'+k+'"/></g></g>'
  }
  function choices(){
    const available=n=>!members.some(o=>o.slot===n)
    for(const k of names){
      const base=4+family(k)
      $(k+'Btn').disabled=!available(base)&&!available(base+3)
    }
    if($(selected+'Btn').disabled)selected=names.find(k=>!$(k+'Btn').disabled)||'bench'
    const old=slot(),base=4+family(selected)
    $('slot').replaceChildren()
    for(const n of [base+3,base]){
      const opt=new Option('No. '+n+(available(n)?'':'  ·  Taken'),n)
      opt.disabled=!available(n)
      $('slot').append(opt)
    }
    if((old===base||old===base+3)&&available(old))$('slot').value=old
    for(const k of names)$(k+'Btn').setAttribute('aria-pressed',String(k===selected))
    render()
  }
  function render(){
    const o=model(),xy=valid('x')&&valid('z')
    const near=members.find(p=>Math.hypot(p.x-o.x,p.z-o.z)<1350)
    const same=definitions.find(p=>p.id===o.id)
    const obstacle=props.find(p=>p.slot!==o.slot&&!p.authored&&Math.hypot(p.x-o.x,p.z-o.z)<1150)
    const issue=!site?'Choose a surveyed house to begin.':!slot()?'All six slots on this farm are taken.':
      !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(o.id)||o.id.length>48?'Use a short ID with lowercase letters, digits and single hyphens.':
      same?'This ID is already in the catalogue. Choose a new one.':
      !xy?'Set X from −3450 to 3450 and Z from 5200 to 10500 mm.':
      near?'Leave 1350 mm around '+near.id+'.':definitions.length>=8192?'The catalogue is full.':''
    $('board').classList.toggle('inactive',!site)
    $('current').textContent=site?'LOT  '+site[0]+' / '+site[1]:'NO HOUSE'
    $('angle').textContent=angle().toFixed(1)+'°'
    $('export').disabled=!!issue
    $('note').className=issue?'error':''
    $('note').textContent=issue||(obstacle?'Close to a farm object. They may touch.':'Ready to export a local definition.')
    $('pieces').innerHTML=site?props.filter(p=>p.slot!==o.slot&&p.z>=3900).map(p=>(
      p.authored?'<circle cx="'+p.x+'" cy="'+p.z+'" r="1350" stroke="#a17530" stroke-width="20" stroke-dasharray="44 70" fill="#cd973f" fill-opacity=".055"/>':''
    )+symbol(p.kind,p.x,p.z,p.yaw,p.authored?1:0)).join(''):''
    $('pilot').innerHTML=site&&xy&&slot()?'<g transform="translate('+o.x+' '+o.z+')" stroke="#aa3825" stroke-width="27" fill="none"><circle r="790" stroke-dasharray="100 50"/><path d="M-960 0h280M680 0h280M0 -960v280M0 680v280"/><circle r="88" cx="790" fill="#fbefd5" transform="rotate('+(-angle())+')"/></g>'+symbol(selected,o.x,o.z,o.yaw,2):''
    const prior=props.find(p=>p.slot===o.slot)
    $('where').textContent=site&&prior?'Replaces the '+(prior.z<0?'indoor':'yard')+' ' +labels[prior.kind].toLowerCase()+' in slot '+o.slot+'.':''
  }
  function survey(){
    props=[];site=null;members=[];$('setting').textContent=''
    let msg=''
    if(!valid('i')||!valid('j'))msg='Use whole numbers from −16384 to 16383.'
    else if(core){
      const i=num('i'),j=num('j')
      core.garden_init(42,0)
      const result=core.garden_step(0x40000000|((i+16384)<<15)|(j+16384))
      const g=core.garden_get
      if((result&4)&&g(120)===4&&g(144)===2){
        $('setting').textContent=steads[core.garden_stead(i,j)]
        site=[i,j];members=definitions.filter(p=>p.site[0]===i&&p.site[1]===j)
        for(let n=0;n<6;n++)if(g(326)&(1<<(n+3))){
          const k=212+9*n
          props.push({slot:n+4,kind:names[g(k)-1],x:g(k+1),z:g(k+3),yaw:g(k+7),authored:members.some(p=>p.slot===n+4)})
        }
      }else msg='No farmhouse here. Try a preset or change the coordinates.'
    }else msg='Starting the survey…'
    $('alert').textContent=msg
    $('preset').value=['3,11','-3,-5','-9,-1'].includes(String(site))?String(site):''
    choices()
  }
  for(const id of ['county','number'])on(id,'input',()=>{
    $('find').disabled=!valid('county')||!valid('number')
  })
  on('find','click',()=>{
    if(!core||!valid('county')||!valid('number'))return
    const a=core.garden_farm(num('county'),num('number'))
    if(!a)return
    $('i').value=((a>>15)&32767)-16384
    $('j').value=(a&32767)-16384
    survey()
  })
  on('preset','change',()=>{
    if(!$('preset').value){$('i').focus();$('i').select();return}
    ;[$('i').value,$('j').value]=$('preset').value.split(',')
    survey()
  })
  for(const id of ['i','j'])on(id,'input',survey)
  for(const id of ['slot','x','z','name','yaw'])on(id,'input',render)
  for(const k of names)on(k+'Btn','click',()=>{
    const auto=($('name').value==='field-'+selected)
    selected=k
    if(auto)$('name').value='field-'+k
    choices()
  })
  const map=$('map')
  const set=(k,n)=>{$(k).value=Math.round(Math.min(+$(k).max,Math.max(+$(k).min,n)))}
  function move(e){
    if(!site||!map.hasPointerCapture(e.pointerId))return
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse())
    set('x',p.x);set('z',p.y);render()
  }
  map.addEventListener('pointerdown',e=>{
    if(!site||!e.isPrimary||e.button!==0)return
    map.setPointerCapture(e.pointerId)
    move(e)
  })
  map.addEventListener('pointermove',move)
  map.addEventListener('keydown',e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(!d||!site)return
    e.preventDefault()
    set('x',num('x')+d[0]*(e.shiftKey?10:100));set('z',num('z')+d[1]*(e.shiftKey?10:100));render()
  })
  on('export','click',()=>{
    if($('export').disabled)return
    const file=model(),a=document.createElement('a')
    a.download=file.id+'.json'
    a.href=URL.createObjectURL(new Blob([JSON.stringify(file)+'\n'],{type:'application/json'}))
    document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
    $('note').textContent='Requested '+a.download+' · Stage it with tools/catalog.py.'
  })
  instantiate(Uint8Array.from(atob(wasm),ch=>ch.charCodeAt(0))).then(c=>{core=c;survey()})
    .catch(()=>{$('alert').textContent='This browser could not start the offline survey. Open in a current browser.'})
}
const wheat='<svg viewBox="0 0 52 60" width="42" height="48" fill="currentColor"><path d="M27 58V22h-3v36M26 24Q17 16 26 1q9 15 0 23"/>'+[0,1,2].map(i=>'<path transform="translate(0 '+i*10+')" d="M24 31Q10 30 7 13q16 6 17 18m4 0q14-1 17-18q-16 6-17 18"/>').join('')+'</svg>'
let seed=74
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function repeat(n,f){return Array.from({length:n},(_,i)=>f(i)).join('')}
const grass=repeat(98,i=>{
  const x=(i%2?1:-1)*(3570+rand()*1040),z=2800+rand()*8900
  return 'M'+Math.round(x)+' '+Math.round(z)+'l-87 -146m87 146l20 -196m-20 196l101 -95'
})
const dust=repeat(690,i=>'M'+Math.round(-4600+rand()*9200)+' '+Math.round(2200+rand()*9200)+'l'+Math.round(10+rand()*73)+' -8')

const file=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';font-src data:;script-src 'unsafe-inline' 'wasm-unsafe-eval';img-src data:">
<title>Yard Workshop · FTLC Garden</title>
<style>
@font-face{font-family:Fraunces;src:url(data:font/woff2;base64,${b64('fraunces.woff2')})}
@font-face{font-family:Nunito;src:url(data:font/woff2;base64,${b64('nunito.woff2')})}
*{box-sizing:border-box}
:root{--ink:#293f36;--red:#9e3f2b;--paper:#f4ebd6;--rule:#a99875}
body{margin:0;color:var(--ink);background:radial-gradient(ellipse at 50% 35%,#fbf4e1,#ede2c8 87%);font:15px Nunito,sans-serif;min-height:100vh}
body:after{position:fixed;content:"";inset:0;opacity:.095;pointer-events:none;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.56' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath filter='url(%23n)' d='M0 0h160v160H0z'/%3E%3C/svg%3E")}
main{width:min(970px,94%);margin:auto;padding:26px 0}
header,.bar,.row,.legend{display:flex;align-items:center;gap:12px}
header{border-bottom:4px double; padding:0 0 15px;margin-bottom:22px}
header>svg{color:var(--red)}
h1{font:40px/1.15 Fraunces,Georgia,serif;margin:1px 0 0;letter-spacing:-1.5px}
small,.bar,b,label,summary{display:block;text-transform:uppercase;font:700 11px/1.4 Nunito,sans-serif;letter-spacing:1.6px}
small{color:var(--red);letter-spacing:3px}
.stamp{margin-left:auto;text-align:right;font:14px monospace}
.stamp b{color:var(--red)}
.grid{display:grid;grid-template-columns:1.28fr 1fr;gap:34px}
.bar{display:flex;justify-content:space-between;border-bottom:1px solid var(--ink);padding:0 0 8px;font-size:12px;letter-spacing:1.2px}
.bar span{color:var(--red)}
#board{margin:12px 0 0;border:1px solid var(--ink);outline:1px solid #76694e;outline-offset:-5px;padding:7px;background:#e6d5af}
#board.inactive #map{opacity:.35}
#map{display:block;width:100%;touch-action:none;cursor:crosshair}
.legend{font-size:13px;justify-content:center;gap:20px;margin-top:10px}
.legend span:before{content:"";display:inline-block;width:9px;height:9px;background:var(--c);margin-right:6px;border-radius:50%}
input,select,button{font:16px Nunito,sans-serif;color:var(--ink);width:100%;min-width:0;border:1px solid var(--rule);background:#fff9ebaa;border-radius:3px;padding:9px 11px;height:43px}
button,select,summary{cursor:pointer}
button:disabled,select:disabled{opacity:.5;cursor:default}
button:not(:disabled):hover{border-color:var(--ink);filter:brightness(.95)}
button:focus-visible,input:focus-visible,#map:focus-visible,select:focus-visible{outline:3px solid #b67e36;outline-offset:2px}
.row{margin:12px 0;align-items:flex-end}
.row>div{flex:1;min-width:0}
.row>div:first-child.wide{flex:1.95}
label{margin-bottom:5px;font-size:11px;letter-spacing:1.4px}
#kinds{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:12px 0}
#kinds button{height:72px;padding:1px;display:grid;justify-items:center;align-content:center;gap:1px;font:14px Fraunces}
#kinds svg{height:43px}
#kinds [aria-pressed=true]{border:2px solid var(--red);color:var(--red);background:#ecd3b4}
.group{margin-bottom:19px}
#where,#alert,#note{font-size:13px;line-height:1.32;margin:5px 0}
#alert,.error{color:#9d3019}
#angle{margin-left:auto;font:16px monospace}
#yaw{height:27px;accent-color:var(--red);padding:0;margin:0;cursor:ew-resize}
#export{background:var(--ink);color:#fff5dc;border:1px solid var(--ink);height:52px;font:19px Fraunces;display:flex;align-items:center;justify-content:center;gap:13px;margin:12px 0 8px}
#note{text-align:center}
details{border-top:1px solid var(--rule);margin-top:18px;padding-top:13px}
summary{display:list-item}
@media(max-width:730px){
 main{width:min(94%,490px);padding:15px 0}
 header{gap:5px;padding-bottom:11px;margin-bottom:13px}
 header>svg{width:35px;height:42px}
 h1{font-size:clamp(25px,7.8vw,33px)}
 small{font-size:10px;letter-spacing:2px}
 .stamp,.stamp b{font-size:10px}
 .grid{display:flex;flex-direction:column;gap:0}
 section{display:contents}
 #farm{order:-2;margin-bottom:11px}
 figure{order:-1;margin:0 0 13px}
 .bar{font-size:11px;padding-bottom:5px}
 #board{margin-top:7px}
 .row{gap:7px;margin:8px 0}
 input,select{padding:7px}
 .legend{margin-top:6px;gap:14px;font-size:12px}
 .group{margin-bottom:10px}
 #kinds{margin:8px 0;grid-template-columns:repeat(3,minmax(0,1fr))}
 #kinds button{height:73px}
}
</style>
<main>
<header>${wheat}<div><small>FTLC Garden</small><h1>Yard Workshop</h1></div><div class="stamp"><b>Field edition</b>Offline · 02</div></header>
<div class="grid"><figure style="margin:0">
<div class="bar">Yard plan<span>Tap or drag to place</span></div>
<div id="board"><svg id="map" viewBox="-4550 2110 9100 9270" tabindex="0" aria-label="Yard plan. Tap or drag the red object, or use the arrow keys.">
<defs>
<pattern id="hatch" width="58" height="58" patternUnits="userSpaceOnUse" patternTransform="rotate(29)"><path stroke="#735f44" stroke-width="19" d="M0 0V58"/></pattern>
<pattern id="grid" width="1000" height="1000" patternUnits="userSpaceOnUse"><path fill="none" stroke="#7d714f" stroke-width="23" opacity=".53" stroke-dasharray="30 51" d="M1000 0H0V1000"/></pattern>
<pattern id="boards" width="377" height="610" patternUnits="userSpaceOnUse"><path fill="#d8ba85" stroke="#59432c" stroke-width="18" d="M0 -20H377V630H0z"/><path fill="none" stroke="#816443" stroke-width="13" d="M50 0q62 355 0 610M311 200q28 121 1 315M161 176q45 115 0 130q-46-113 0-130"/></pattern>
<g id="stool" fill="currentColor" stroke="currentColor" stroke-width="47"><rect x="-304" y="-240" width="608" height="480" rx="60"/><path stroke="#f2dfb9" stroke-width="23" d="M-294 -80h588M-293 80h586M-205 -187v64M203 -187v64M-205 118v61M203 118v61"/></g>
<g id="bench" fill="currentColor" stroke="currentColor" stroke-width="40"><rect x="-551" y="-250" width="1102" height="500" rx="20"/><path stroke="#f1d5a5" stroke-width="23" d="M-551 -84h1102M-551 84h1102M-445 -205v72M445 -205v72M445 142v62M-445 142v62M-240 -15q220 21 314 3M-320 165h390"/></g>
<g id="fork" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="116"><path d="M-360 0H0L381 -174M0 0l370 174"/></g>
<g id="crate" fill="currentColor"><rect x="-300" y="-220" width="600" height="440"/><path d="M-250 -170H250V170H-250ZM-160 -170V170M0 -170V170M160 -170V170" stroke="#f1d5a5" stroke-width="24"/></g>
<g id="trunk" fill="currentColor"><rect x="-510" y="-280" width="1020" height="560" rx="35"/><path d="M-330 -280V280M330 -280V280M-50 225h100v45h-100z" stroke="#f1d5a5" stroke-width="44"/></g>
<g id="broom" fill="currentColor"><path d="M-450 -21H140V21H-450ZM130 -60 450 -175V175L130 60Z"/><path d="M204 -80V80M265 -84l146 -39M265 84l146 39M255 0H430" stroke="#f1d5a5" stroke-width="24"/></g>
<g id="tub" fill="currentColor"><path d="M-156 -250H156L330 -125V125L156 250H-156L-330 125V-125Z"/><ellipse rx="265" ry="184" stroke="#f1d5a5" stroke-width="30"/></g>
<g id="sawhorse" fill="currentColor"><rect x="-550" y="-65" width="1100" height="130"/><path d="M-392 -234V234M392 -234V234" stroke="currentColor" stroke-width="80"/><path d="M-526 0H526" stroke="#f1d5a5" stroke-width="22"/></g>
<g id="mallet" fill="currentColor"><path d="M-310 -27H166V-130H310V130H166V27H-310Z"/></g>
<g id="bale" fill="currentColor"><rect x="-350" y="-240" width="700" height="480" rx="46"/><path d="M-224 -240V240M224 -240V240M-137 -140l224 -5M-46 7H87M-126 137H151" stroke="#f1d5a5" stroke-width="27"/></g>
<g id="desk" fill="currentColor"><rect x="-550" y="-275" width="1100" height="550"/><path d="M-490 -210H490V210H-490ZM-120 205H130" stroke="#f1d5a5" stroke-width="30"/></g>
<g id="pin" fill="currentColor"><path d="M-320 -22H-200V-55H200V-22H320V22H200V55H-200V22H-320Z"/></g>
</defs>
<rect x="-4550" y="2110" width="9100" height="9270" fill="#dfca9f"/>
<path fill="#cfb787" d="M-4300 2100H4300V3500l-1100 259 -660 994-1980 349-2511 -550-1662-110Z"/>
<path fill="url(#hatch)" opacity=".59" d="M-4250 2300H4350V3380L-3960 4110Z"/>
<path fill="url(#boards)" stroke="#5f4730" stroke-width="42" d="M-4420 1800H4420V2940H-4420Z"/>
<path stroke="#453b2b" stroke-width="69" fill="#8d6841" d="M-4420 2940H4420V3090H-4420Z"/>
<path stroke="#554730" stroke-width="41" fill="#ceb48a" d="M-1130 2240H1130V4020H-1130Z"/>
<path fill="none" stroke="#59432c" stroke-width="43" d="M-1130 2640H1130M-1130 2970H1130M-1130 3330H1130M-1130 3660H1130"/>
<path fill="#7e613e" stroke="#56452b" stroke-width="38" d="M-1290 2100h170v1970h-170Zm2410 0h170v1970h-170Z"/>
<path stroke="#6c693d" stroke-width="27" fill="none" opacity=".74" d="${grass}"/>
<path fill="#f2e0b8" stroke="#705b37" stroke-width="31" stroke-dasharray="94 70" d="M-3450 5200H3450V10500H-3450Z"/>
<path fill="url(#grid)" d="M-3450 5200H3450V10500H-3450Z"/>
<path d="${dust}" stroke="#8d724d" stroke-width="17" opacity=".46"/>
<g font-family="Nunito" font-size="210" letter-spacing="29" fill="#574b32"><text x="-3410" y="4860" id="current">SURVEY</text><text x="3400" y="4860" text-anchor="end">YARD LIMIT</text><text x="-3440" y="11045">1 M</text><text x="3400" y="11045" text-anchor="end">+ X →</text></g>
<path fill="none" stroke="#413c29" stroke-width="26" d="M-2780 10810v260m0-130h1000m0-130v260m-500-170v90"/>
<g id="pieces"/><g id="pilot"/></svg></div>
<figcaption class="legend"><span style="--c:#ad4328">Your object</span><span style="--c:#a17530">Team</span><span style="--c:#46534a">Farm</span></figcaption></figure>
<section>
<div class="group" id="farm"><div class="bar">01 &nbsp; Farmstead<span id="setting"></span></div>
<div class="row"><div class="wide"><label for="preset">Survey lot</label><select id="preset"><option value="3,11">Orchard</option><option value="-3,-5">West farm</option><option value="-9,-1">Far west</option><option value="">Custom</option></select></div>
${['i','j'].map((n,i)=>'<div><label for="'+n+'">Cell '+n+'</label><input required type="number" min="-16384" max="16383" id="'+n+'" value="'+[3,11][i]+'"></div>').join('')}</div>
<details><summary>Find a farm in the county atlas</summary>
<div class="row"><div><label for="county">County</label><input id="county" type="number" inputmode="numeric" value="1" min="1" max="1000" required></div>
<div><label for="number">Farm</label><input id="number" type="number" inputmode="numeric" value="1" min="1" max="4096" required></div>
<div><button id="find">Locate</button></div></div></details>
<p id="alert" role="alert"></p></div>
<div class="group"><div class="bar">02 &nbsp; Object</div>
<div id="kinds">${Object.keys(icon).map(k=>'<button id="'+k+'Btn" aria-pressed="'+(k==='bench')+'">'+print(k)+labels[k]+'</button>').join('')}</div>
<div class="row"><div class="wide"><label for="name">Object ID</label><input id="name" required spellcheck="false" autocapitalize="none" maxlength="48" value="field-bench"></div><div><label for="slot">Slot</label><select id="slot"></select></div></div>
<div id="where"></div></div>
<div><div class="bar">03 &nbsp; Placement<span>millimetres</span></div>
<div class="row"><div><label for="x">X · Across</label><input required type="number" id="x" min="-3450" max="3450" value="1880"></div><div><label for="z">Z · Outward</label><input required type="number" id="z" min="5200" max="10500" value="8380"></div></div>
<div class="row"><label for="yaw">Rotation</label><output id="angle"></output></div>
<input id="yaw" type="range" min="0" max="6282" value="520" aria-label="Rotation">
<button id="export" disabled><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2V16M6 10l6 6 6-6M3 16v5h18v-5"/></svg>Download JSON</button>
<p id="note" role="status"></p></div>
</section></div>
<details><summary>Field notes &amp; handoff</summary><p>The dashed area marks the yard. Each grid square spans one metre. The porch is a schematic landmark. The native simulation supplies the starting poses of the yard objects. Tap on the plan to place yours. Arrow keys move by 100 mm, or 10 mm with Shift. The dial converts degrees to integer milliradians.</p>
<p>Give your object a unique lowercase ID and leave 1,350 mm between its centre and any team object. The amber rings mark this spacing. A slot replaces its original prop on a first visit. Already visited sites keep their saved poses.</p>
<p>This sheet includes a snapshot of the team catalogue. It works offline. Share the downloaded file with the team for validation and staging using <code>tools/catalog.py</code>. A maintainer must review the current catalogue before publishing.</p></details>
</main>
<script type="module">
${host}
const names=${JSON.stringify(Object.keys(icon))},steads=${JSON.stringify(steads)},labels=${JSON.stringify(labels)};
const wasm='${b64('garden.wasm')}',definitions=${JSON.stringify(defs)};
(${app.toString()})();
</script>
<!-- ${read('dist/fraunces.txt','utf8')+'\n'+read('dist/nunito.txt','utf8')} -->
</html>`
mkdirSync(dirname(out),{recursive:true})
write(out,file)
console.log('Yard Workshop ready at',out)
