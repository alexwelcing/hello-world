// Field journal plates and a survey chart. The destinations are native HTML buttons.
const drawings={
  chart:'<path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17"/><path d="m5 12 1-2m5 0 1 2m6-1 2-3"/>',
  pack:'<path d="M8 7V5a4 4 0 0 1 8 0v2M3 12a9 7 0 0 1 18 0v8l-2 2H5l-2-2z"/><path d="M7 20v-5h10v5M9 10h6"/>',
  home:'<path d="M2 12 12 3l10 9m-17-1v10h5v-7h4v7h5V11"/>',
  fruit:'<path fill="#bd5d32" stroke="#623019" d="M12 7C4 2-1 12 7 21c2 2 3 0 5 0s3 2 5 0c8-9 3-19-5-14Z"/><path d="M12 7Q13 2 19 2" stroke="#5a5d32" stroke-width="3"/><path d="M7 10 6 12" stroke="#fce8be"/>',
  stalk:'<path d="M4 22 17 6" stroke="#9b6831" stroke-width="3"/><path d="M15 8 20 2" stroke="#6a4023" stroke-width="5"/><path d="M8 16Q9 9 4 6Q4 14 8 16L20 12Q17 17 8 16" fill="#8c884e" stroke="#514c27"/>',
  glow:'<path fill="#dbb968" stroke="#855326" d="m12 1 3 7 7 4-7 3-3 8-3-8-7-3 7-4z"/><path d="m12 8-2 3" stroke="#fff"/>',
  fiber:'<path d="M5 20Q1 6 20 3Q22 20 5 20Z" fill="#9ca17b" stroke="#40512d"/><path d="M3 22 16 7m-6 7 6-1" stroke="#40512d"/>',
  shell:'<path d="M9 21 3 14C-2 2 11 0 16 3c7 1 8 9 5 12l-6 6Z" fill="#dbad72" stroke="#764027"/><path d="M10 17 6 8m7 9 4-9m-5 7V5" stroke="#f6e6c3"/><path d="M8 21h8" stroke="#764027"/>',
  heart:'<path d="M12 21C-8 8 7-2 12 7c5-9 20 1 0 14Z" fill="#b45e40" stroke="#71341f"/>',
  moon:'<path d="M19 17A9 9 0 0 1 8 3a10 10 0 1 0 11 14Z" fill="#a4a79f" stroke="#4d5b67"/><path d="M17 3v7m-3-4h6" stroke="#ce9c49"/>',
  ball:'<circle cx="12" cy="12" r="10" fill="#c3945c" stroke="#764021"/><path d="M3 11q12 4 15-6M7 20Q8 7 21 10" stroke="#fff"/>',
  target:'<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  flag:'<path d="M5 22V3q4-2 7 0t8 0v11q-4 2-8 0t-7 0"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  check:'<path d="m4 13 5 5L20 6" stroke-width="3"/>',
  basket:'<path d="M2 10h20l-3 11H5ZM6 10l5-8m7 8-5-8M9 14v3m6-3v3"/>',
  sounder:'<path d="m3 11 14-7v16L3 14Zm4 5 2 5h3l-2-4m11-8q3 3 0 6"/>'
}
export const art=id=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+drawings[id]+'</svg>'
export const placeNames=['Reed Bend','Honey Orchard','Lantern Shoals','Moonwood','Basket Run','Dusk Crossing']
export const stages=[['Willow Run','Coral Narrows','Sunset Reach'],['Lantern Bend','Starfall Pass','Aurora Gate']]
export const tokens=['fruit','stalk','glow','fiber','shell']
export const inventory=s=>'<div class="inventory">'+tokens.map((id,i)=>'<div>'+art(id)+'<strong>'+s[70+i]+'</strong><small>'+['Fruit','Reeds','Glow','Fiber','Shells'][i]+'</small></div>').join('')+'</div>'

const ink='#37291e',paper='#f5dfb0',rust='#99482b',brass='#c9863b',sage='#737864'
const repeat=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('')

// One profile to a plate. Use local fills and strokes so the journal and
// command bar can print the same specimen concurrently without SVG ID clashes.
export function portrait(i){
  const hide=i?'#52616a':'#a34c28',light=i?'#9ca596':'#df934d'
  const ivory='#ffe6ad',dark='#261f1a'
  const crown=i?`
    <path fill="${light}" d="M37 24 42 15 40 8 45 12 48 3 49 14 43 23"/>
    <path fill="${ivory}" d="M28 24 25 16 16 13 9 5 19 10 23 11 19 2 25 5 30 14 31 6 35 1 34 13 40 9 38 15 34 19 35 25Z"/>
    <path stroke-width="1" d="m24 12 6 7 1 5m2-7-1 4M17 11l3 1m5-4 3 5"/>`:`
    <path fill="${dark}" d="M34 25Q33 4 10 4Q36-2 44 20Z"/>
    <path fill="#856042" d="M26 25Q24 12 2 11Q30-5 40 21L36 27Z"/>
    <path fill="${ivory}" stroke="none" d="M5 10Q25-1 37 18Q21 5 5 10"/>
    <path d="M15 12Q14 9 16 7M20 13Q19 9 22 6M25 16Q24 10 28 8M28 20Q29 13 33 12M30 23Q33 17 36 17"/>`
  return `<svg class="portrait" viewBox="0 0 70 62" aria-hidden="true"><g transform="${i?'translate(70 0) scale(-1 1)':'translate(0 0)'}" stroke="${dark}" stroke-width="1.8">
    <path fill="${hide}" d="M36 17 17 24 6 21 12 30 1 29 12 39 3 41 11 46 1 53 19 51 14 58 32 54 29 61 42 56 52 45 60 45 67 39 54 30 49 22Z"/>
    <path fill="${light}" stroke="none" d="M33 39 9 49 21 41 11 41 29 34 16 32 27 31 11 20 26 25 42 18 49 23 52 30 66 40 57 41Z"/>
    <path fill="${ivory}" d="M30 38 44 34 55 39 65 39 60 45 51 45 38 56 40 49 29 54 36 44 19 46Z"/>
    <path fill="${hide}" d="M32 30Q18 31 7 13L27 20Z"/>
    <path fill="${dark}" d="M27 27 14 18 24 22Z"/>
    ${crown}
    <path fill="${dark}" d="m32 27 16 2-5 5-7-2Zm27 9 9 1-3 5-5-1ZM23 32l11-2-4 3ZM29 36l-11 3 13-1Z"/>
    <path fill="${i?'#d6f0df':'#ffbd49'}" stroke="none" d="m37 29 8 1-3 3-4-1Z"/>
    <path d="m41 30 .3 2M38 37l14 5 12-1M9 50l18-7M17 53l12-5M25 55l9-6M38 47l6-4M26 30l-8-2" stroke-width="1.4"/>
    <path fill="${ivory}" stroke-width="1.2" d="M51 40 56 41 54 49Z"/>
    <path stroke="${dark}" opacity=".78" stroke-width=".63" d="M38 50l9-8m-7 9 9-8m-5 7 7-6M14 23l4 1m-2 1 6 1M31 42l4-3m9-5 2-2m0 3 3-3m0 4 2-2M9 33l10 1m-6 1 6 1"/>
    <path stroke="${ivory}" opacity=".68" stroke-width=".68" d="M23 47l9-4M14 52l6-2M35 28l9-1M51 31l4 3m-3-1 5 4"/>
    <path fill="${ivory}" stroke="none" d="${i?'M42 23 45 20 49 24 46 27Z':'M37 23l4-2 1 3-4 1Zm7 1 2-1 1 2-2 1Z'}"/>
  </g></svg>`
}
const sites=[[85,61],[255,82],[88,207],[256,228],[85,356],[259,373]]
const compass=`<g transform="translate(168 48)" stroke="${ink}" stroke-width=".8">
  <circle r="16"/><circle r="14"/><path d="M-10-10 10 10M-10 10 10-10"/>
  <path fill="${paper}" d="M0-23 4-4 22 0 4 4 0 22-4 4-22 0-4-4Z"/>
  <path fill="${ink}" d="M0 0V-23L4-4ZM0 0H22L4 4ZM0 0V22L-4 4ZM0 0H-22L-4-4Z"/>
  <path stroke-width="1.4" d="M-3-26v-7l6 7v-7"/></g>`
function tree(x,y,k){
  return `<g transform="translate(${x} ${y}) scale(${k})">
    <path fill="${sage}" d="M-8-12Q-16-12-12-20L-13-24-10-29-6-29-3-34 6-32 7-28 12-26 11-21 14-18 10-13 4-14Z"/>
    <path stroke="${paper}" stroke-width="1" d="M-10-24l5-4m-5 8 7-5m-5 8 6-5m0-7 4-2"/>
    <path stroke-width="2.1" d="M0 1-1-16 4-23M-1-12-7-21M0-8 9-18"/></g>`
}
const reeds=repeat(8,i=>`<path d="M${3*i} 0q0-7 ${i%2?-5:4}-${12+i%3*4}m-4 14-4-6"/>`)
const vignettes=[
  `<g transform="translate(-15 -35) scale(.88)"><path d="M-11 43 0 0 11 43M-8 36 6 21H-5L8 36H-8L8 43M0 0 27-3v7Z"/>
    ${repeat(12,i=>`<path transform="rotate(${30*i})" fill="${rust}" d="M0-5 1-14 6-13 2-5Z"/>`)}
    <circle r="3" fill="${brass}"/></g>
    <path fill="${sage}" d="M-56 6Q-24-4-5 2T51 0Q18 11-2 8T-56 6Z"/>
    <g transform="translate(21 1)">${reeds}</g><path stroke="${paper}" d="M-27 4h19m5 2 14-1"/>`,
  `${tree(-34,2,.98)}${tree(40,-1,1.12)}
    <path fill="${paper}" d="M-14 4V-21L1-41 18-23V4Z"/>
    <path fill="${rust}" d="M-17-21 1-43 19-36 31-19 30 2 16 4 15-21 1-35-10-20Z"/>
    <path fill="${ink}" d="M-4 4v-17H7V4Zm2-28h5v7h-5Z"/>
    <path d="M20-18V1m4-18V1m4-17V0M-8-18V2M11-18V2"/>
    <path stroke="${paper}" d="m-3-11 9 14M6-11-3 3M2-38l14 18 13 1"/>`,
  `<path fill="${sage}" d="M-54 6Q-36-3-3 2Q24-5 51 3L22 9H-30Z"/>
    <path d="M-28-7 3-4 21-9 14 1H-19Z" fill="${rust}"/>
    <path stroke-width="3" d="M-20 4V-43L7-47M-20-28-5-45"/>
    <path fill="${brass}" d="M-7-32 1-38 8-32 5-17H-5ZM1-38V-46"/>
    <path fill="${paper}" d="M-7-30H8L5-20H-5Z"/>
    <path d="M-2-29v8m5-8v8M26-1l4-23m1 18 8-12"/>
    <path stroke="${paper}" d="M-14 5H5M13 4h17"/>`,
  `<path fill="${paper}" d="M-12-53A17 17 0 1 0 7-31Q-15-31-12-53Z"/>
    ${tree(33,2,.9)}${tree(12,4,1.36)}${tree(-36,3,.94)}${tree(-16,4,.74)}
    <path d="M-15 6-3-7 7 5M-27 6-16 0M21 4l7-6"/>`,
  `<path fill="${brass}" d="M-34-22-7-16 20-20 14-6-23-4Z"/>
    <path d="M-31-16 18-13M-22-18l6 13M5-17 3-5M15-5 47-17" stroke-width="2.3"/>
    ${[-17,12].map(x=>`<g transform="translate(${x} -4)"><circle r="10" fill="${paper}"/><path d="M0-10V10M-10 0H10M-7-7 7 7M-7 7 7-7"/></g>`).join('')}
    <path fill="${rust}" d="M-31-22Q-28-34-18-29Q-14-39-4-30Q3-41 8-29Q17-31 19-21L-7-18Z"/>
    <path stroke="${paper}" d="m-26-24 4-3m7 2 6-4m3 3 8-5m2 7 5-4"/>`,
  `<circle cy="-24" r="19" fill="${rust}" stroke="none"/>
    <path stroke="${paper}" d="M-17-29h26m-10 3h21m-35 6H8"/>
    <path fill="${ink}" d="M-51-12Q0-22 51-12V-8Q0-16-51-8Z"/>
    <path d="M-41 5v-28l20 18-1-20L0-6v-22L23-6v-19L41-7v-15l-40-5-42 4M-20-16V5M22-16V5M41-8V6"/>
    <path d="M-27 7H9M-3 4H29M-16 1H1" stroke="${sage}"/>`
]
function landmark([x,y],n,current){
  return `<g transform="translate(${x} ${y})" stroke="${ink}" stroke-width="1.6">
    <path stroke="${paper}" stroke-width="9" d="M-49 4Q0-1 49 4"/>
    <path d="M-56 5Q-9 0 55 4M-43 9H-2M11 8H35"/>
    ${vignettes[n]}
    ${current?`<path fill="${rust}" stroke="${paper}" stroke-width="2" d="M-52-42l4 9 10 2-10 4-4 10-4-10-10-4 10-2Z"/>`:''}
  </g>`
}

// Survey ink follows a single meandering drainage. Broken contour loops,
// seed rows and section lines are identical across visits and screen sizes.
function survey(){
  const water='M63-10Q105 24 75 54T104 109C142 136 103 164 58 190S42 251 85 252Q174 262 150 312T225 362Q295 374 264 399T298 469'
  const road='M85 63Q149 96 255 77T213 144L124 145Q69 145 88 202L169 229 256 226Q302 241 273 284L104 298Q55 309 85 356Q167 337 259 370'
  const fields=repeat(5,i=>`<g transform="translate(${[234,8,291,30,177][i]} ${[30,123,163,299,410][i]}) rotate(${i%2?9:-9})">
      <path stroke="${ink}" fill="${i%2?brass:sage}" opacity=".26" d="M0 0h59v27H0Z"/>
      <path d="${repeat(13,k=>`M${4*k} 27l11-26`)}"/></g>`)
  const contours=repeat(12,i=>`<g transform="translate(${(i*149+54)%345} ${(i*101+9)%448}) rotate(${i*53%100-50})">
    ${repeat(5,k=>`<path transform="scale(${.5+k*.19})" d="M-51 4Q-58-16-15-14T28-7Q61 7 43 12T6 15Q-8 25-34 19Z"/>`)}</g>`)
  return `<g stroke="${ink}" stroke-width=".66" opacity=".34">
    <path stroke-dasharray="6 2 1 2" d="${repeat(10,i=>`M${10+i*45} 0v448M0 ${19+i*45}h346`)}"/>
    ${fields}${contours}
    <path d="${repeat(245,i=>`M${i*181%345} ${i*i*83%447}l3-5m-2 5 6-3`)}"/>
  </g>
  <path d="${water}" stroke="${ink}" stroke-width="11" opacity=".53"/>
  <path d="${water}" stroke="${sage}" stroke-width="9"/>
  <path d="${water}" stroke="${paper}" stroke-width="1.4" stroke-dasharray="26 3 6 2"/>
  <path d="${road}" stroke="${paper}" stroke-width="5"/>
  <path d="${road}" stroke="${rust}" stroke-width="2.5" stroke-dasharray="5 4"/>
  ${compass}
  <path stroke="${ink}" stroke-width="1" fill="none" d="M6 6H340V442H6ZM9 9H337V439H9Z"/>
  <path stroke="${ink}" d="${repeat(29,i=>`M${16+11*i} 6v3M${16+11*i} 439v3`)}${repeat(38,i=>`M6 ${16+i*11}h3M337 ${16+i*11}h3`)}"/>`
}
export function chart(s){
  return `<div class="chart"><svg viewBox="0 0 346 448" aria-hidden="true" stroke="none">
    ${survey()}${sites.map((p,i)=>landmark(p,i,s[64]===i)).join('')}
  </svg>${sites.map(([x,y],i)=>`<button style="left:${100*x/346}%;top:${100*(y+33)/448}%" data-do="${i<4?'go'+(10+i):'list'+i}" aria-current="${s[64]===i}" aria-label="${placeNames[i]}"><span>${placeNames[i]}${s[64]===i?' •':''}</span></button>`).join('')}</div>`
}
