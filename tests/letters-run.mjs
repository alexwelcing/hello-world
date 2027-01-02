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
const rounds=process.argv.includes('--rounds')
const reverse=process.argv.includes('--reverse')
const seed=reverse?43:42
core.garden_init(seed,0)
const trace=[seed],echoes=[]
function step(intent){
  const events=core.garden_step(intent)
  trace.push(intent,core.garden_record())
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
    case 'dawn':return act(91)
    default:throw Error(code)
  }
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
    const arm=reverse?idx.at(-1):idx[0]
    try{
      assert.equal(g(963+row),k)
      perform(arms[arm],arm)
      assert.equal(g(963+row),k+1)
      const won=g(68)===1&&arms[0]==='win'+arms[arm]
      assert.equal(g(966)>>k&1,won?0:arm)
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
      if(k)act(91)
      assert.equal(g(973),k)
      perform(code,0)
      assert.equal(g(973),k+1,local[i].title)
      stages++
    }
    reload()
    assert.ok(!ask(155))
    act(157)
    home();act(91)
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
const input=Buffer.alloc(trace.length*4)
trace.forEach((value,i)=>input.writeInt32LE(value,i*4))
const expected=execFileSync('engine/build/letters-test',['--replay'],{input,maxBuffer:16*1024*1024})
const actual=Buffer.from(core.memory.buffer,core.garden_buffer(),core.garden_save())
assert.ok(actual.equals(expected),'native replay differs from Wasm')
console.log(JSON.stringify({reverse,rounds,nativeReplay:(trace.length-1)/2,bytes:expected.length,days:g(592),aid:g(974),actions,stages,restores,counties:[...counties],types:[...types],storyTicks,totalTicks:g(0),delivered:g(969),used:g(970),memory:core.memory.buffer.byteLength}))
