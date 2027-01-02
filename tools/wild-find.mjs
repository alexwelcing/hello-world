// Ask the shipping simulator for actual locations. This deliberately does
// not reimplement the county survey, spawning weights or save mutations.
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {cards,ranges} from '../src/wild/cards.js'
import {steads} from '../src/plains/stead.js'

const {garden_init:init,garden_get:get,garden_step:step,garden_farm:farm,garden_stead:stead}=
  await instantiate(readFileSync('engine/build/garden.wasm'))
const ids=process.argv.slice(2).map(Number)
if(ids.some(i=>!cards[i]))throw Error('Supply species IDs or omit them to survey the entire catalog.')
const remaining=new Set(ids.length?ids:Object.values(cards).map(c=>c.id))
const species=Object.keys(cards).length
const locations=[]
const found={}
let visits=0
// Interleave the twelve ranges, sample each section in farm order.
for(let page=0;page<64&&remaining.size;page++){
  for(let k=0;k<64&&remaining.size;k++)for(let i=0;i<12&&remaining.size;i++){
    const county=1+(i%4)*10+(page*7+3)%10+(Math.floor(i/4)*8+1+page%8)*40
    const number=page*64+k+1
    const address=farm(county,number)
    init(42,0)
    for(const action of [90,address,171])if(!(step(action)&4))throw Error('Cannot survey '+county+'-'+number)
    const region=get(1520)
    if(get(1525)!==species||region!==i+1)throw Error('Rebuild FTLC and the browser tables together.')
    visits++
    const pack=Array.from({length:get(1382)},(_,j)=>get(1400+20*j))
    const novel=pack.filter(id=>remaining.delete(id))
    if(!novel.length)continue
    const url='/company.html?wild='+county+'-'+number
    const habitat=steads[stead(get(137),get(138))]
    locations.push({region:ranges[region],habitat,url,pack})
    for(const id of novel)found[id]={name:cards[id].name,url}
  }
}
console.log(JSON.stringify({seed:42,visits,found,locations,missing:[...remaining]},null,2))
if(remaining.size)process.exitCode=1
