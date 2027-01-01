// Compare the FTLC address probe with the actual streaming and building code.
// Run after make -C engine build/check-survey. For the larger sweep use
// SURVEY_EXTENDED=1 node --test tests/survey-match.mjs
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {parcels} from '../src/plains/settlement.js'
import {lane} from '../src/plains/lines.js'
import {hash,landform,SIZE} from '../src/plains/landform.js'
import {floorPlan} from '../src/buildings/plan.js'
import {footprint} from '../src/homestead.js'
import {surveys} from '../src/roam/sites.js'

const probe=fileURLToPath(new URL('../engine/build/check-survey',import.meta.url))
function expectedBars(plan){
  const boxes=['west','east'].map(side=>{
    const p=plan.portals.find(p=>p.b===side)
    if(!p)return [0,0,0,0]
    const wall=plan.walls.find(w=>w.partition&&w.x===p.x)
    return [p.x,p.z,wall.width,p.width]
  })
  for(const b of plan.furniture)if(b.height>.12)boxes.push([b.x,b.z,b.width,b.depth])
  while(boxes.length<10)boxes.push([0,0,0,0])
  // A table just west of the centreline can round to JS negative zero.
  return boxes.flat().map(x=>Math.round(x*1000)+0)
}
function compare(cells){
  const world=landform(42)
  const input=cells.map(c=>c.join(' ')).join('\n')+'\n'
  const records=execFileSync(probe,[],{input,encoding:'utf8',maxBuffer:8*1024*1024}).trimEnd().split('\n')
  assert.equal(records.length,cells.length)
  let houses=0,marks=0,excluded=0
  const layouts=new Set()
  for(const [index,[i,j]] of cells.entries()){
    const row=records[index].split(' ').map(Number)
    const id='cell '+i+','+j
    let k=0
    function next(expected,tolerance=1e-7){
      const actual=row[k++]
      assert.ok(Math.abs(actual-expected)<=tolerance,id+' field '+k+' got '+actual+', expected '+expected)
    }
    next(i);next(j)
    const net=Math.round(i*SIZE/228),z=j*SIZE+.375
    const [channel,width]=world.channel(z,net)
    next(channel);next(width)
    next(lane(world,net,-1,z));next(lane(world,net,1,z))
    const plots=parcels(world,i,j)
    if(Math.abs(i)<=1&&j>=-1&&j<=0){
      // Reed Bend has its own directed den. All six cells are reserved.
      assert.deepEqual(row.slice(k),[0,i*SIZE,j*SIZE,0,SIZE,SIZE],id)
      excluded++
      continue
    }
    const house=plots.find(p=>p[0]==='house')
    assert.equal(row[k++],Number(!!house),id+' house eligibility')
    if(house){
      houses++
      const [,x,z,yaw,scale]=house
      next(x);next(z);next(yaw);next(scale);next(world.surface(x,z))
      const plan=floorPlan(hash(i,j,world.seed+4131))
      layouts.add(plan.rooms.length)
      assert.deepEqual(row.slice(k,k+40),expectedBars(plan),id+' openings and solid furnishings in mm')
      k+=40
    }
    for(const [type,x,z,yaw,scale] of plots){
      const {width,depth}=footprint(type)
      marks++
      next(x);next(z);next(yaw);next(width*scale)
      // The native obstacle pass rounds fence thickness up to a centimetre.
      next(type==='fence'?Math.ceil(depth*scale*100)/100:depth*scale)
    }
    assert.equal(row.length,k,id+' unexpected obstacle data')
  }
  return {cells:cells.length,houses,other:cells.length-excluded-houses,excluded,marks,layouts}
}
test('the three saved farms still match their original native millimetre tables',()=>{
  assert.deepEqual(surveys,[[3,11],[-3,-5],[-9,-1]])
  assert.equal(compare(surveys).houses,3)
})
function grid(x,z,r){
  const cells=[]
  for(let j=z-r;j<=z+r;j++)for(let i=x-r;i<=x+r;i++)cells.push([i,j])
  return cells
}

test('native route maps agree with rendered lots, obstacles, banks, lanes and room geometry',()=>{
  // Include both hemispheres, the edge of the player-selected address
  // space, and far stations well beyond the camera rebase distance.
  const cells=[[-1693,-2699],...grid(0,0,30),...grid(16367,-16368,15),...grid(-7999985,7999985,15)]
  const stats=compare(cells)
  assert.equal(stats.excluded,6)
  assert.ok(stats.houses>100&&stats.other>5000&&stats.marks>1000)
  assert.deepEqual(stats.layouts,new Set([2,3]))
  console.log(stats)
})

if(process.env.SURVEY_EXTENDED==='1')test('large cross-country survey',()=>{
  const totals={cells:0,houses:0,marks:0}
  // Limit the native text buffer and JS heap to one district at a time.
  for(const [x,z] of [[0,0],[7980000,-7980000],[19000,5000000],[-1735,-2729],
    [16350,16350],[3,650],[100000,-251],[639,-16350]]){
    const stats=compare(grid(x,z,60))
    assert.ok(stats.houses>100&&stats.other>10000)
    for(const key of Object.keys(totals))totals[key]+=stats[key]
  }
  console.log(totals)
})
