// A fast courier, using only real simulation inputs. No editing saves, stock,
// courses or story flags. This is a reachability test, not a playtime estimate.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {chapters} from '../tools/roads.mjs'

const core=await instantiate(readFileSync('engine/build/garden.wasm'))
const {garden_get:g,garden_farm:farm}=core
const all=chapters(),books=['main','side'].map(k=>all.flatMap(c=>c[k]))
const local=all.flatMap(c=>c.rounds.map(([title,farm,...jobs])=>({
  title,steps:jobs.map(([code,beat])=>{
    const at=c.county+'.'+farm
    return [code.includes('.')?'drop.'+at+'.'+code:['greet','give','pip','brin'].includes(code)?code+'.'+at:code,beat]
  })
})))
const long=process.argv.includes('--long'),calendar=process.argv.includes('--calendar')
const conditional=process.argv.includes('--conditional')
let forks=0,right=0
const rounds=long||calendar||process.argv.includes('--rounds')
const shifts=all.flatMap(c=>c.shifts)
const reverse=process.argv.includes('--reverse')
const seed=reverse?43:42
core.garden_init(seed,0)
const trace=[],echoes=[]
let chunk,offset=0,quiet=0,motors=0
function word(value){
  if(!chunk||offset===chunk.length){trace.push(chunk=Buffer.allocUnsafe(65536));offset=0}
  chunk.writeInt32LE(value,offset)
  offset+=4
}
word(seed)
function dawn(){
  if(!calendar)return act(91)
  const d=g(592),start=g(0)
  wait(()=>g(592)>d)
  quiet+=g(0)-start
}
function step(intent){
  const events=core.garden_step(intent)
  word(intent);word(core.garden_record());motors++
  return events
}
let restores=0,actions=0,stages=0,storyTicks=0
const types=new Set(),counties=new Set()
const ask=n=>{actions++;return !!(step(n)&4)}
const act=n=>assert.ok(ask(n),'Rejected '+n+' at '+[g(64),g(115),g(120),g(449),g(344),g(78)])
function wait(until){
  let n=0
  while(!until()){
    assert.ok(n++<36000,'Stalled at '+[g(64),g(115),g(120),g(449),g(78)])
    step(0)
  }
}
function reload(){
  const n=core.garden_save(),start=core.garden_buffer()
  const bytes=()=>Buffer.from(new Uint8Array(core.memory.buffer,start,n))
  const a=bytes()
  assert.equal(core.garden_load(n),1,'reload failed')
  assert.equal(core.garden_save(),n)
  assert.ok(a.equals(bytes()))
  restores++
}
function home(){
  if(g(449)){act(69);wait(()=>!g(449))}
  if(g(120))act(55)
  if(g(115)){act(52);wait(()=>!g(115))}
  if(g(64))act(10)
}
function gather(mode){
  if(mode===13&&!g(71))gather(11)
  home();act(mode);act(mode+14);wait(()=>!g(78))
}
function perform(code,arm){
  const [task,c,f,item,n]=code.split('.')
  types.add(task)
  home()
  if(c){
    counties.add(+c)
    const a=farm(+c,+f)
    assert.ok(a&&a===g(967+arm))
    const good=['fruit','reeds','oil','fiber'].indexOf(item)
    if(task==='give'&&!g(70))gather(11)
    if(task==='drop')while(g(70+good)<+n)gather([11,11,12,13][good])
    home()
    act(a)
    assert.equal(g(849),a)
    if(task==='visit')return
    if(task==='drop'){
      const q=g(70+good),counter=g(969)
      act(155+arm)
      assert.equal(g(70+good),q-n)
      assert.equal(g(969),counter+Number(n))
      return
    }
    const intent={greet:140,pip:140,brin:143,give:141}[task]
    wait(()=>ask(intent)||ask(intent+6))
    return
  }
  switch(task){
    case 'orchard':return gather(11)
    case 'shoals':return gather(12)
    case 'weave':return gather(13)
    case 'play':case 'rest':act(task==='rest'?24:23);wait(()=>!g(78));return
    case 'pet':return act(3)
    case 'together':return act(68)
    case 'basket':case 'crossing':act(task==='basket'?14:17);wait(()=>g(68));return
    case 'walk':return act(54)
    case 'trail':act(54);act(56);wait(()=>g(141)>0);return
    case 'sweep':case 'jump':act(67);wait(()=>ask(task==='jump'?60:61));return
    case 'den':act(49);wait(()=>g(115)===2);act(50);wait(()=>g(115)===4);act(51);wait(()=>g(115)===6);return
    case 'dawn':return dawn()
    default:throw Error(code)
  }
}
// Deliberately finish standing jobs after the fourth local call. They
// may already have earned credit from the same actions on the road.
const ordinary={make:'weave',find:'shoals',gather:'orchard',hop:'jump',join:'together'}
function job(code,i){
  home()
  types.add(code)
  if(['race','perfect'].includes(code)){
    act(14)
    for(const [t,lane] of [[0,31],[62,33],[107,32]]){
      wait(()=>g(66)>=t);act(lane)
    }
    wait(()=>g(68));assert.equal(g(110),3);return
  }
  if(code==='gates'){
    if(g(106)<6){for(let n=0;n<3;n++)gather(12);home()}
    act(17);wait(()=>g(68));assert.equal(g(68),1);return
  }
  if(code==='bout'||code==='teach'){
    act(68);act(code==='teach'?74:75)
    wait(()=>g(450)===1||g(450)===7)
    return
  }
  if(code==='feed'){
    if(!g(70))gather(11)
    home()
    wait(()=>g(38)>=300||g(54)>=300)
    const who=g(38)>=300?0:1
    if(g(69)!==who)act(20+who)
    act(22);wait(()=>!g(78));return
  }
  if(code==='freight'){
    if(g(613)&2)dawn()
    act(103);assert.ok(g(610))
    act(g(610));wait(()=>g(608));home();act(103);return
  }
  if(['kitchen','well','lamp'].includes(code)){
    if(code==='kitchen'&&g(70)<2)gather(11)
    if(code==='well'){
      if(!g(73))gather(13)
      while(g(71)<2)gather(11)
    }
    if(code==='lamp'&&!g(72))gather(12)
    home()
    const command={kitchen:102,well:112,lamp:122}[code]
    for(let n=0;n<25;n++){if(ask(command))return;dawn()}
    throw Error('work counter closed')
  }
  if(['sale','exchange','shop','pip','brin','apple'].includes(code)){
    if(code==='apple'&&!g(70))gather(11)
    if(['shop','exchange'].includes(code))while(g(74)<10)gather(12)
    if(code==='sale')gather(11)
    home()
    const c=all[Math.floor(i/10)],farmNo=c.rounds[i%10][1]
    for(let n=0;n<8;n++){
      act(farm(n?(c.county+i+n)%1000+1:c.county,(farmNo+n-1)%4096+1))
      wait(()=>g(136)===4)
      if(code==='sale'||code==='exchange'){
        for(let k=0;k<4;k++)if(ask((code==='sale'?134:130)+k))return
      }else{
        const cmd={shop:142,pip:140,brin:143,apple:141}[code]
        if(ask(cmd)||ask(cmd+6))return
      }
      home()
    }
    throw Error('no local trade')
  }
  perform(ordinary[code]||code,0)
}
function finishWork(i){
  const [title,,...stops]=shifts[i]
  assert.equal(g(976),i+1)
  while(g(977)<4){
    const k=g(977)
    try{
      job(stops[k],i)
      assert.ok(g(977)>k)
    }catch(e){console.error(i,title,k,stops[k],g(0),g(960),g(976),g(977));throw e}
  }
  stages+=4
  reload()
  act(158)
  assert.equal(g(976),0)
}
function episode(row,i){
  const ep=books[row][i]
  assert.equal(g(960),row+1);assert.equal(g(961+row),i)
  for(const [k,step] of ep.steps.entries()){
    // Returning from the last rural errand advances the calendar while
    // the main letter is pinned. A request to see dawn is already fulfilled.
    if(rounds&&!row&&!k&&step[0]==='dawn'&&g(963)===1){stages++;continue}
    const arms=step[0].split('|')
    const idx=arms.map((a,i)=>i).filter(j=>!['buy','meal','pump','lamp','haul','winbasket','wincrossing'].includes(arms[j].split('.')[0]))
    const arm=conditional?0:reverse?idx.at(-1):idx[0]
    try{
      assert.equal(g(963+row),k)
      const code=arms[arm], [cmd,county,f]=code.split('.')
      const hard={meal:'kitchen',pump:'well',lamp:'lamp',haul:'freight',winbasket:'race',wincrossing:'gates'}
      if(hard[cmd])job(hard[cmd],i)
      else if(cmd==='buy'){
        while(g(74)<6)gather(12)
        home()
        act(farm(+county,+f))
        let attempts=0
        while(!ask(142)&&!ask(148)){
          home();dawn();act(farm(+county,+f));assert.ok(++attempts<=20,'unsold')
        }
      }else perform(code,arm)
      assert.equal(g(963+row),k+1)
      assert.equal(g(966)>>k&1,arm)
      if(arms.length===2){forks++;right+=arm}
      stages++
    }catch(e){console.error('Episode',row,i,k,step[0],ep.title);throw e}
  }
  const chapter=Math.floor(i/10)
  if(!row&&i%10+1===all[chapter].echo[0])echoes[chapter]=Number(!!g(966))
  reload()
  act(154)
  if(!row&&i%10===9)assert.equal(g(975),echoes.reduce((bits,v,k)=>bits|(v<<k),0))
  assert.equal(g(961+row),i+1)
}
act(152)
for(let i=0;i<150;i++){
  const from=g(0)
  if(rounds){
    act(157)
    assert.equal(g(972),i+1)
    for(const [k,[code]] of local[i].steps.entries()){
      home()
      if(k)dawn()
      assert.equal(g(973),k)
      perform(code,0)
      assert.equal(g(973),k+1,local[i].title)
      stages++
    }
    reload()
    assert.ok(!ask(155))
    if(long)finishWork(i)
    act(157)
    home();dawn()
  }
  episode(0,i)
  storyTicks+=g(0)-from
  if(i%2){
    act(153)
    episode(1,(i-1)/2)
  }
  if(i%10===9)console.log('Chapter',(i+1)/10,'cleared',g(962),'side letters',g(969),'lots',g(0),'ticks')
}
reload()
assert.equal(g(961),150);assert.equal(g(962),75)
if(rounds){
  assert.ok(!ask(157))
  assert.ok(g(974)>0)
}
assert.ok(!ask(154)&&!ask(153)&&!ask(152))
assert.equal(forks,152)
if(conditional||reverse)assert.equal(right,conditional?0:152)
trace[trace.length-1]=chunk.subarray(0,offset)
const input=Buffer.concat(trace)
const expected=execFileSync('engine/build/letters-test',['--replay'],{input,maxBuffer:16*1024*1024})
const actual=Buffer.from(core.memory.buffer,core.garden_buffer(),core.garden_save())
assert.ok(actual.equals(expected),'native replay differs from Wasm')
console.log(JSON.stringify({reverse,conditional,rounds,long,calendar,forks,right,hours:g(0)/72000,quietHours:quiet/72000,nativeReplay:motors,bytes:expected.length,days:g(592),aid:g(974),actions,stages,restores,counties:[...counties],types:[...types],storyTicks,totalTicks:g(0),delivered:g(969),used:g(970),memory:core.memory.buffer.byteLength}))
