// A single corpus supplies both the printed directions and the native matcher.
// Text and typography need never enter the fixed Wasm heap.
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const actions='visit greet pip brin give buy drop orchard shoals weave den walk trail together jump sweep pet rest play basket crossing winbasket wincrossing meal pump lamp haul dawn perfect teach bout sale exchange feed'.split(' ')
const conditional=new Set('buy winbasket wincrossing meal pump lamp haul'.split(' '))
const goods=['fruit','reeds','oil','fiber']
function num(s,max){
  assert.match(s??'',/^[1-9]\d*$/)
  assert.ok(+s<=max,s)
  return +s
}
function leg(code){
  const [name,...args]=code.split('.'),id=actions.indexOf(name)+1
  assert.ok(id&&id<=actions.indexOf('dawn')+1,'Unknown leg '+code)
  assert.equal(args.length,id===7?4:id<7?2:0,code)
  const [county,farm,good,count]=args
  if(id===7)assert.ok(goods.includes(good),code)
  return '{'+[id,county?num(county,1000):0,farm?num(farm,4096):0,good?goods.indexOf(good):0,count?num(count,9):0].join(',')+'}'
}
function prose(s,max){
  assert.ok(typeof s==='string'&&s.trim()===s&&s.length&&s.length<=max,'Check text length '+s)
}
export function compile(chapters){
  assert.equal(chapters.length,15)
  const verbs={
    freight:'haul',kitchen:'meal',well:'pump',lamp:'lamp',race:'winbasket',gates:'wincrossing',
    perfect:'perfect',trail:'trail',teach:'teach',bout:'bout',sale:'sale',shop:'buy',exchange:'exchange',
    make:'weave',find:'shoals',gather:'orchard',pip:'pip',brin:'brin',apple:'give',den:'den',
    feed:'feed',rest:'rest',hop:'jump',sweep:'sweep',play:'play',join:'together'
  }
  const shifts=[],sequences=new Set()
  const echoes=[]
  const calls=[],sites=new Set(),requests=new Set()
  const main=[],side=[],titles=new Set()
  for(const c of chapters){
    assert.equal(c.shifts.length,10)
    for(const row of c.shifts){
      assert.equal(row.length,7,row[0])
      const [title,story,...work]=row
      prose(title,28);prose(story,145);prose(work.pop(),108)
      assert.equal(new Set(work).size,4,title)
      assert.ok(work.some(item=>Object.keys(verbs).slice(0,13).includes(item)),title)
      const steps=work.map(key=>{
        assert.ok(Object.hasOwn(verbs,key),key)
        return 'DO_'+verbs[key].toUpperCase()
      }).join(',')
      assert.ok(!sequences.has(steps),'Repeated shift '+title)
      sequences.add(steps)
      shifts.push('{'+steps+'}')
    }
    const [n,left,right]=c.echo
    assert.equal(c.echo.length,3)
    assert.ok(Number.isInteger(n)&&n>=1&&n<=10)
    assert.notEqual(left,right)
    prose(left,105);prose(right,105)
    echoes.push(main.length+n-1)
    prose(c.title,55);num(String(c.county),1000)
    assert.equal(c.rounds.length,10,c.title)
    for(const [title,farm,...notes] of c.rounds){
      prose(title,30)
      const site=c.county+'.'+farm
      assert.ok(!sites.has(site),'Repeated correspondence site '+site);sites.add(site)
      assert.equal(notes.length,4,title)
      assert.ok(notes.some(([code])=>code.includes('.')),title)
      const steps=notes.map(([code,line],i)=>{
        prose(line,110)
        assert.ok(!requests.has(line),'Duplicate note '+line);requests.add(line)
        assert.ok(!i||notes[i-1][0]!==code,title)
        const local=['greet','give','pip','brin'].includes(code)
        assert.ok(local||code.includes('.')||actions.slice(7,21).includes(code),code)
        return leg(local?code+'.'+site:code.includes('.')?'drop.'+site+'.'+code:code)
      })
      calls.push('{'+c.county+','+farm+',{'+steps.join(',')+'}}')
    }
    for(const [key,dest,min] of [['main',main,5],['side',side,3]]){
      assert.equal(c[key].length,key==='side'?5:10,c.title)
      for(const ep of c[key]){
        prose(ep.title,32);prose(ep.end,150)
        assert.ok(!titles.has(ep.title.toLowerCase()),'Duplicate '+ep.title)
        titles.add(ep.title.toLowerCase())
        assert.ok(ep.steps.length>=min&&ep.steps.length<=min+2,ep.title)
        let forks=0,visits=0
        const steps=ep.steps.map(([code,beat,...branches],i)=>{
          prose(beat,130)
          const arms=code.split('|')
          assert.notEqual(i?ep.steps[i-1][0]:null,code,ep.title)
          assert.ok(arms.length<=2 && new Set(arms).size===arms.length,code)
          if(code.includes('.'))visits++
          // Strong crews eventually win even the hardest crossing on
          // every attempt. A loss must never be the sole alternative.
          assert.ok(!arms.includes('wincrossing')||!arms.includes('crossing'),code)
          if(arms.length===2){
            assert.ok(i>0,ep.title)
            assert.equal(branches.length,2,ep.title)
            branches.forEach(t=>prose(t,112));forks++
          }else assert.equal(branches.length,0)
          assert.ok(arms.some(a=>!conditional.has(a.split('.')[0])),ep.title+' has no reliable route at '+code)
          return '{'+arms.map(leg).join(',')+'}'
        })
        assert.ok(visits>0,ep.title)
        if(key==='main')assert.equal(forks,1,ep.title)
        dest.push('{'+steps.length+',{'+steps.join(',')+'}}')
      }
    }
  }
  return '// Generated by node tools/roads.mjs. Edit world/roads instead.\n'+
    'static const unsigned char echoes[15] = {'+echoes.join(',')+'};\n'+
    'enum MailAction { '+actions.map((s,i)=>'DO_'+s.toUpperCase()+'='+(i+1)).join(', ')+' };\n'+
    'static const unsigned char shifts[150][4] = {\n'+shifts.join(',\n')+'\n};\n'+
    'static const Letter letters[] = {\n'+[...main,...side].join(',\n')+'\n};\nstatic const Round rounds[] = {\n'+calls.join(',\n')+'\n};\n'
}
export function chapters(){
  const echoes=JSON.parse(readFileSync(resolve(root,'world/echoes.json')))
  assert.equal(echoes.length,15)
  return Array.from({length:15},(_,i)=>{
    const load=k=>JSON.parse(readFileSync(resolve(root,'world/'+k+'/'+String(i+1).padStart(2,'0')+'.json')))
    return {...load('roads'),shifts:load('shifts'),rounds:load('rounds'),echo:echoes[i]}
  })
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const c=chapters(),data=compile(c),file=resolve(root,'engine/letters.inc')
  if(process.argv.includes('--check'))assert.ok(readFileSync(file,'utf8')===data,'Recompile the letter routes and rebuild the engine')
  else writeFileSync(file,data)
  for(const k of ['main','side']){
    const a=c.flatMap(v=>v[k]),s=a.flatMap(e=>e.steps)
    console.log(k,a.length,'episodes',s.length,'steps',s.filter(v=>v.length===4).length,'forks')
  }
}
