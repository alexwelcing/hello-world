// A small illustrated chart, built from the same island, tree and water motifs
// at different scales. The actual destinations are native HTML buttons.
const drawings={
  chart:'<path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17"/><path d="m5 12 1-2m5 0 1 2m6-1 2-3"/>',
  pack:'<path d="M8 7V5a4 4 0 0 1 8 0v2M3 12a9 7 0 0 1 18 0v8l-2 2H5l-2-2z"/><path d="M7 20v-5h10v5M9 10h6"/>',
  home:'<path d="M2 12 12 3l10 9m-17-1v10h5v-7h4v7h5V11"/>',
  fruit:'<path fill="#f97943" stroke="#b44920" d="M12 7C4 2-1 12 7 21c2 2 3 0 5 0s3 2 5 0c8-9 3-19-5-14Z"/><path d="M12 7Q13 2 19 2" stroke="#53913f" stroke-width="3"/><path d="M7 10 6 12" stroke="#fff4bf"/>',
  stalk:'<path d="M4 22 17 6" stroke="#b47226" stroke-width="3"/><path d="M15 8 20 2" stroke="#903d21" stroke-width="5"/><path d="M8 16Q9 9 4 6Q4 14 8 16L20 12Q17 17 8 16" fill="#90c149" stroke="#659138"/>',
  glow:'<path fill="#ffd84f" stroke="#db9420" d="m12 1 3 7 7 4-7 3-3 8-3-8-7-3 7-4z"/><path d="m12 8-2 3" stroke="#fff"/>',
  fiber:'<path d="M5 20Q1 6 20 3Q22 20 5 20Z" fill="#8fd9ad" stroke="#308964"/><path d="M3 22 16 7m-6 7 6-1" stroke="#308964"/>',
  shell:'<path d="M9 21 3 14C-2 2 11 0 16 3c7 1 8 9 5 12l-6 6Z" fill="#ffbf80" stroke="#b55b3c"/><path d="M10 17 6 8m7 9 4-9m-5 7V5" stroke="#fff4c0"/><path d="M8 21h8" stroke="#b55b3c"/>',
  heart:'<path d="M12 21C-8 8 7-2 12 7c5-9 20 1 0 14Z" fill="#f88877" stroke="#be514a"/>',
  moon:'<path d="M19 17A9 9 0 0 1 8 3a10 10 0 1 0 11 14Z" fill="#b4abfc" stroke="#7669bf"/><path d="M17 3v7m-3-4h6" stroke="#f1b32f"/>',
  ball:'<circle cx="12" cy="12" r="10" fill="#ffbf6a" stroke="#d57640"/><path d="M3 11q12 4 15-6M7 20Q8 7 21 10" stroke="#fff"/>',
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

export function portrait(i){
  const coat=i?'#74cade':'#fda02e',mid=i?'#b7f9fb':'#ffdb6a',edge=i?'#5969b9':'#ce6128'
  return `<svg class="portrait" viewBox="0 0 70 62" aria-hidden="true" stroke="none">
  ${[1,-1].map(k=>`<g transform="translate(35 0) scale(${k} 1)"><path fill="${edge}" d="M15 35Q28 14 34 24Q39 38 18 43Z"/><path fill="${coat}" d="M12 19Q25 ${i?-7:1} 30 11Q32 25 22 26Z"/><path fill="${i?'#f89eca':'#ffce56'}" d="M17 19Q28 4 27 15L22 23Z"/></g>`).join('')}
  <ellipse fill="${coat}" cx="35" cy="34" rx="26" ry="23"/>
  <path fill="${mid}" d="M12 26q15-23 38-9-12-3-20 6-9-4-18 3Z"/>
  <path fill="${i?'#62b5e9':'#69a93c'}" d="M35 14Q25 14 23 4Q32 2 35 11Q35 1 46 1Q46 10 35 14"/>
  <ellipse fill="#fff9e5" cx="35" cy="38" rx="22" ry="18"/>
  ${[25,45].map(x=>`<ellipse fill="#432827" cx="${x}" cy="35" rx="3.7" ry="5"/><circle fill="white" cx="${x-1}" cy="33" r="1.65"/><ellipse fill="#ffb193" cx="${x+(x<35?-4:4)}" cy="42" rx="4.2" ry="2.2"/>`).join('')}
  <path d="M32 42q3 4 6 0" stroke="#693548" stroke-width="1.8"/></svg>`
}
const isles=[[85,61],[255,82],[88,207],[256,228],[85,356],[259,373]]
function grove(n,x,y,k){
  const shade=['#338454','#b37425','#1d8b72','#5357af','#128a70','#336680'][n]
  const top=['#a4d544','#ffc544','#6fd467','#b99aff','#71be45','#8cc7cd'][n]
  return `<g transform="translate(${x} ${y}) scale(${k})">
    <ellipse cy="1" rx="14" ry="5" fill="#275549" opacity=".24"/>
    <path d="M-3 2L-2 -25H3L4 2" fill="#905239"/>
    <path d="M-12-12Q-21-16-11-31Q-5-43 2-40Q12-38 15-23Q18-7 0-9Z" fill="${shade}"/>
    <path d="M-13-19Q-17-40 2-40Q14-38 11-28Q8-26 4-28Q-4-18-13-19Z" fill="${top}"/>
    ${n===1?'<g fill="#ef6033"><circle cx="-5" cy="-18" r="4"/><circle cx="6" cy="-25" r="4"/><circle cx="-6" cy="-34" r="3"/></g>':''}</g>`
}
const details=[
  '<path fill="#5fc9e6" d="M-9-26h16q-6 30 17 47L-8 23Q-1 12-9-26"/><path stroke="white" stroke-width="3" d="m-5-24 4 22m4-19 3 15"/><path fill="#be7a46" d="m-25 0 44-7 1 11-45 5Z"/><path stroke="#935339" stroke-width="2" d="m-15 0 2 8m7-9 1 8m9-10 1 8m8-11 1 8"/>',
  '<path fill="#fff2bd" d="M-12 4l5-38H7l6 38"/><path fill="#c85e2e" d="M-16-26 0-42l16 16ZM-3 4v-11h6V4"/><path stroke="#8d5636" stroke-width="6" d="M-15-40 15-10M-14-10l28-30"/><path stroke="#fff5d4" stroke-width="4" d="M-15-40 15-10M-14-10l28-30"/>',
  '<path fill="#58ddce" d="M-26 6Q-16-10 20-8Q50 0 25 16Q-13 22-26 6Z"/><path d="M0 4 8-32" stroke="#7d5433" stroke-width="5"/><path fill="#2aa374" d="M7-31Q-19-52-25-25L0-31Q-13-24-8-11L7-27Q23-26 27-15Q27-39 14-33Q22-48 32-41Q12-51 7-31"/><path fill="#ffdb64" d="m-24-6 6 6-6 6-6-6Zm40 10 5 5-5 5-5-5Z"/>',
  '<path fill="#fddfb0" d="M-12 5-8-19H9L14 5Z"/><path fill="#b44292" d="M-24-14Q-23-44 4-44Q23-43 26-14Z"/><path fill="#fc8cbd" d="M-23-20Q-16-52 10-41Q-6-40-9-21Z"/><path fill="#744174" d="M-5 6V-3Q0-13 5-3V6Z"/><g fill="#fff4be"><circle cx="3" cy="-29" r="4"/><circle cx="-13" cy="-28" r="3"/><circle cx="14" cy="-35" r="3"/></g>',
  '<path fill="#f0a549" stroke="#ae6632" stroke-width="3" d="M-23-13Q-20 19 19 6L23-14Q0-20-23-13Z"/><path stroke="#ffe091" stroke-width="3" d="M-20-6H20M-10-12l3 18M9-12 7 5"/><path stroke="#ad6235" stroke-width="5" d="M-15-13Q0-45 17-13"/><g fill="#e96543"><circle cx="-6" cy="-15" r="7"/><circle cx="8" cy="-15" r="6"/></g>',
  '<path stroke="#a65132" stroke-width="5" d="M-19 7v-36M19 7v-36M-26-27Q0-23 26-27"/><path stroke="#ffcf59" stroke-width="2" d="M-28-31Q0-26 28-31"/><g fill="#ff924f"><ellipse cx="-16" cy="-13" rx="7" ry="9"/><ellipse cx="16" cy="-13" rx="7" ry="9"/></g><path fill="#ffdf77" d="m0 1-16 6 16 6 16-6Z"/>'
]
function isle(n,[x,y]){
  const sand=['#dcea7c','#ffd571','#ffdf93','#8874bf','#8bdbad','#b3a5ed'][n]
  return `<g transform="translate(${x},${y})">
  <ellipse cy="8" rx="73" ry="27" fill="#baf7e0" opacity=".45"/>
  <path d="M-68 3Q-58-23-14-14Q19-31 40-13Q72-8 66 12Q48 31 0 27Q-66 31-68 3" fill="#ab7853" stroke="#fff9cd" stroke-width="3"/>
  <path d="M-66 1Q-58-24-14-17Q22-35 41-15Q77-6 63 10Q48 23 1 21Q-65 24-66 1" fill="${sand}"/>
  <ellipse cy="-6" rx="48" ry="19" fill="${['#7ec657','#c0d65a','#fff2af','#6364a8','#4abd93','#7266ad'][n]}"/>
  ${grove(n,-34,-5,.93)}${grove(n,22,-14,.75)}${grove(n,37,-4,1.14)}${grove(n,-45,4,.61)}${details[n]}
  <g fill="#ffede0"><circle cx="-33" cy="9" r="3"/><circle cx="34" cy="7" r="3"/><circle cx="40" cy="9" r="2"/></g>
  </g>`
}
export function chart(s){
  return `<div class="chart"><svg viewBox="0 0 346 448" aria-hidden="true" stroke="none">
    <path d="M85 77Q189 55 255 81Q331 147 220 147Q12 125 88 207Q139 263 256 228Q349 247 260 292Q162 324 85 356Q179 316 259 373" fill="none" stroke="#fffbcc" stroke-width="3.5" stroke-dasharray="3 8"/>
    ${Array.from({length:55},(_,i)=>`<path d="M${(i*67)%335} ${(i*127)%440}q4 4 8 0t8 0" stroke="#f3fff3" opacity=".48" fill="none" stroke-width="2"/>`).join('')}
    ${isles.map((p,i)=>isle(i,p)).join('')}
    <g transform="translate(180 208)"><path d="M-12 0H9L4 6H-6Z" fill="#ab6038"/><path fill="#fffbda" d="M-1-19V-2H-12Z"/><path fill="#eb8350" d="M1-14V-2H10Z"/></g>
  </svg>${isles.map(([x,y],i)=>`<button style="left:${100*x/346}%;top:${100*(y+33)/448}%" data-do="${i<4?'go'+(10+i):'list'+i}" aria-current="${s[64]===i}" aria-label="${placeNames[i]}"><span>${placeNames[i]}${s[64]===i?' •':''}</span></button>`).join('')}</div>`
}
