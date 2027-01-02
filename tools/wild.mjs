// Data-only author packs. Resolve references after reading every shard.
// Numeric tables stay in FTLC. Names and pigment recipes stay in the renderer.
import {generateWildShapes,checkWildShapes} from './wild-shapes.mjs'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const source=resolve(root,'world/wild')
function need(ok,why){if(!ok)throw Error(why)}
function shape(value,keys,at,optional=''){
  need(value&&typeof value==='object'&&!Array.isArray(value),at+' must be an object')
  const fields=keys.split(' ')
  for(const key of fields)need(Object.hasOwn(value,key),at+' missing '+key)
  const allowed=fields.concat(optional?optional.split(' '):[])
  for(const key of Object.keys(value))need(allowed.includes(key),at+' unknown field '+key)
}
function number(n,min,max,at){
  need(Number.isInteger(n)&&n>=min&&n<=max,at+' must be an integer between '+min+' and '+max)
  return n
}
function word(value,n,at){
  need(typeof value==='string'&&value.length&&value.length<=n&&value.trim()===value&&!/[\x00-\x1f<>]/.test(value),at+' must be 1–'+n+' printable characters')
  return value
}
function choose(keys,value,at){
  need(keys.includes(value),at+' expected one of '+keys.join(', '))
  return keys.indexOf(value)
}
function slug(value,at){
  need(typeof value==='string'&&value.length<=40&&/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value),at+' invalid slug')
  return value
}
const bodies='hound boar bird hare stag badger heron ram fox tortoise owl lynx bison bat armadillo mantis gator crane porcupine skunk'.split(' ')
const ranges=['Open country','Chalk Bluffs','Shortgrass','Black Loam','Oxbow','Salt Fork','Windmill Belt',
  'Elevator Country','Coal Creek','Red Earth','Blowouts','Osage Breaks','Cypress Bottom']
const maxId=4095
const models=JSON.parse(readFileSync(resolve(root,'world/wild-goals/roles.json'),'utf8'))
need(Array.isArray(models)&&models.length<=64&&new Set(models).size===models.length&&
  ['pilferer','sentinel','scavenger','hunter'].every((role,i)=>role===models[i]),'Invalid wildlife role order')
for(const role of models)need(slug(role,'role')!=='roles'&&role.length<=32,'Invalid role '+role)
const attacks='rush pounce stomp spit hook shriek wheel burrow buffet ricochet siphon rally ram quake snare fan roll feint howl dive'.split(' ')
const habitats=['orchard','washhouse','wheelwright','barn','kitchen','survey','general']
const native='id model attack speed reach power wind cool nerve appetite habitat weight range'.split(' ')
function pigment(hex,at){
  need(typeof hex==='string'&&/^[a-fA-F0-9]{6}$/.test(hex),at+' must be six RGB hex digits')
  return parseInt(hex,16)
}
function packs(){
  const names=readdirSync(source).filter(name=>name.endsWith('.json')).sort()
  return names.map(file=>{
    slug(file.slice(0,-5),file)
    const pack=JSON.parse(readFileSync(resolve(source,file),'utf8'))
    shape(pack,'schema moves species',file,'range note')
    if('range' in pack)number(pack.range,0,12,file+' range')
    if('note' in pack)word(pack.note,160,file+' note')
    need(pack.schema===1&&Array.isArray(pack.moves)&&Array.isArray(pack.species),file+' needs schema 1, moves[] and species[]')
    need(pack.moves.length+pack.species.length>0,file+' empty pack')
    return {...pack,file}
  })
}

export function collect(){
  const input=packs(),moves=new Map(),ids=new Map(),names=new Set(),used=new Set(),cards=[]
  for(const {file,moves:list} of input)for(const [index,m] of list.entries()){
    const at=file+' moves['+index+'] '
    shape(m,'id name attack reach power wind cool',at)
    const key=slug(m.id,at)
    need(!moves.has(key),at+'duplicate move '+key)
    moves.set(key,{
      move:word(m.name,21,at+'name'),
      attack:choose(attacks,m.attack,at+'attack'),
      reach:number(m.reach,1500,5000,at+'reach'),
      power:number(m.power,5,25,at+'power'),
      wind:number(m.wind,9,30,at+'wind'),
      cool:number(m.cool,30,130,at+'cool')
    })
  }
  for(const {file,species,range=0,note=''} of input)for(const [index,v] of species.entries()){
    const at=file+' species['+index+'] '
    shape(v,'id name move body coat accent horn scale crest model speed nerve appetite habitat weight',at,'pattern')
    const id=number(v.id,1,maxId,at+'id')
    need(!ids.has(id),at+'species '+id+' also in '+ids.get(id))
    ids.set(id,file)
    const name=word(v.name,21,at+'name')
    need(!names.has(name.toLowerCase()),at+'duplicate species '+name)
    names.add(name.toLowerCase())
    const move=moves.get(slug(v.move,at+'move'))
    need(move,at+'missing move '+v.move)
    used.add(v.move)
    need(Number.isFinite(v.scale)&&v.scale>=.75&&v.scale<=1.35,at+'scale outside 0.75 to 1.35')
    cards.push({id,name,...move,range,note,pattern:number('pattern' in v?v.pattern:0,0,7,at+'pattern'),
      body:choose(bodies,v.body,at+'body'),
      coat:pigment(v.coat,at+'coat'),accent:pigment(v.accent,at+'accent'),horn:pigment(v.horn,at+'horn'),
      scale:v.scale,crest:number(v.crest,0,3,at+'crest'),
      model:choose(models,v.model,at+'model'),
      speed:number(v.speed,60,180,at+'speed'),
      nerve:number(v.nerve,10,90,at+'nerve'),
      appetite:number(v.appetite,10,90,at+'appetite'),
      habitat:choose(habitats,v.habitat,at+'habitat'),
      weight:number(v.weight,1,20,at+'weight')
    })
  }
  need(cards.length>0,'No wildlife packs')
  cards.sort((a,b)=>a.id-b.id)
  return {cards,files:input.length,moves:used.size,paths:new Set(input.map(p=>p.file)),keys:[...moves.keys()]}
}

function compile(cards){
  const banner='// Generated by node tools/wild.mjs from world/wild/*.json\n'
  const rows=cards.map(c=>'    {'+native.map(field=>c[field]).join(',')+'}')
  const inc=banner+'#define WILD_COUNT '+rows.length+'\nstatic const WildCard wild_cards[WILD_COUNT]={\n'+rows.join(',\n')+'\n};\n'
  const keyed=cards.map(c=>'  '+c.id+':'+JSON.stringify(c))
  const js=banner+'export const ranges='+JSON.stringify(ranges)+'\nexport const cards={\n'+keyed.join(',\n')+'\n}\n'
  return [['engine/wild_cards.inc',inc],['src/wild/cards.js',js]]
}
export function checkWild(){
  const data=collect()
  const network=readFileSync(resolve(root,'engine/wild_weights.inc'),'utf8')
  need(network.startsWith('// Role order: '+JSON.stringify(models)+'\n'),
    'Role index and trained policies disagree. Run python3 tools/wild-train.py and rebuild FTLC.')
  for(const [file,output] of compile(data.cards))
    need(readFileSync(resolve(root,file),'utf8')===output,file+' out of date. Run node tools/wild.mjs and rebuild FTLC.')
  return data
}

// Allocate one isolated card per author. Greedily fill gaps in the published
// population, reserving each assignment before scoring the next one.
function briefs({cards,paths,keys},n){
  const taken=new Set(cards.map(c=>c.id))
  need(n<=maxId-taken.size,'Not enough unused wildlife IDs')
  // Direct counts keep the search small even with 64 custom policy roles.
  const H=habitats.length,B=bodies.length,M=models.length,A=attacks.length
  const counter=n=>new Uint16Array(n)
  const sites=counter(H),forms=counter(B),roles=counter(M),moves=counter(A)
  const ma=counter(M*A),hb=counter(H*B),hm=counter(H*M),ab=counter(A*B),bm=counter(B*M),exact=counter(H*B*M*A)
  function add({habitat:h,body:b,model:m,attack:a}){
    sites[h]++;forms[b]++;roles[m]++;moves[a]++
    ma[m*A+a]++;hb[h*B+b]++;hm[h*M+m]++;ab[a*B+b]++;bm[b*M+m]++
    exact[((h*B+b)*M+m)*A+a]++
  }
  cards.forEach(add)
  const population=counter(ranges.length)
  for(const c of cards)population[c.range]++
  const result=[]
  for(let id=1;result.length<n;id++){
    if(taken.has(id))continue
    let best,low=Infinity
    for(let h=0;h<H;h++)for(let b=0;b<B;b++)for(let m=0;m<M;m++)for(let a=0;a<A;a++){
      const cost=4*sites[h]+roles[m]+moves[a]+forms[b]+12*ma[m*A+a]+
        10*hb[h*B+b]+9*hm[h*M+m]+6*ab[a*B+b]+6*bm[b*M+m]+50*exact[((h*B+b)*M+m)*A+a]
      if(cost<low){low=cost;best={id,habitat:h,body:b,model:m,attack:a}}
    }
    add(best)
    let stem='range-'+String(id).padStart(3,'0')
    while(paths.has(stem+'.json')||keys.some(k=>k.startsWith(stem+'-')))stem+='x'
    let range=1
    for(let r=2;r<ranges.length;r++)if(population[r]<population[range])range=r
    population[range]++
    result.push({file:'world/wild/'+stem+'.json',id,range,country:ranges[range],habitat:habitats[best.habitat],
      body:bodies[best.body],model:models[best.model],attack:attacks[best.attack],movePrefix:stem+'-'})
  }
  return {task:'Read world/wild/README.md. Author one original local monster and move in your assigned file only. Write a short local field observation as the pack note. Use range on the pack and choose a pattern for the species. Run node tools/wild.mjs --validate. Leave both shared tables for the integrator.',assignments:result}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const [mode,count]=process.argv.slice(2)
  if(mode==='--brief'){
    const n=number(Number(count||'15'),1,maxId,'author count')
    console.log(JSON.stringify(briefs(collect(),n),null,2))
  }else{
    need(!mode||['--check','--validate'].includes(mode),'Usage: node tools/wild.mjs [--check | --validate | --brief N]')
    const {cards,files,moves}=mode==='--check'?checkWild():collect()
    if(!mode)for(const [file,body] of compile(cards))writeFileSync(resolve(root,file),body)
    if(!mode)writeFileSync(resolve(root,'engine/wild_shapes.inc'),generateWildShapes())
    else if(mode==='--check')checkWildShapes()
    console.log(files+' wildlife packs, '+cards.length+' species, '+moves+' moves, '+new Set(cards.map(c=>c.attack)).size+' attack families')
  }
}
