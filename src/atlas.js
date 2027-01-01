// Resident profiles, hand-painted signs and field goods.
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
