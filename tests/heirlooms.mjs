// Verify the native and visible bodies agree. Render a WebGL proof with
// the production day lighting, grain, wear and oriented shadow passes.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import * as T from 'three'
import {pieces,heights} from '../src/den/profiles.js'
import {movableObjects,foothold} from '../src/den/movable.js'
import {roomPlay,pickDistance} from '../src/den/playfield.js'

const profile=readFileSync('engine/compound.c','utf8').split('static const Profile furniture[]=').at(-1).split('};')[0]
const rows=profile.split(/\[[A-Z_]+\]=\{/).slice(1)
assert.equal(rows.length,12)
rows.forEach((s,i)=>{
  const [n,,height]=s.split(',').slice(0,3).map(Number)
  assert.equal(heights[i+1]*1000,height)
  assert.equal(pieces[i+1].length,n)
  assert.deepEqual(pieces[i+1],Array.from(s.matchAll(/\{((?:-?\d+,){7}-?\d+)\}/g),m=>m[1].split(',').map(Number)))
})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
const body=kind=>({kind,x:0,y:0,z:0,q:new T.Quaternion(),floor:0})
const support=foothold()
// No invisible ceiling on the open containers. Both the floor and rim
// can meet a pad. Check the diagonal end of the zinc tub too.
for(const [kind,inside,edge] of [[4,.036,.205],[7,.024,.238]]){
  close(support(body(kind),inside)(0,0),inside)
  close(support(body(kind),heights[kind])(0,edge),heights[kind])
}
close(support(body(7),.33)(.241,-.182),.33)
const horse=body(8)
horse.q.setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
close(support(horse,.18)(.392,.22),.125+(.264-.22)*Math.tan(.304)+.04/Math.cos(.304))

const set=movableObjects()
const [mesh,shade]=set.root.children
const sizes=[[.3,.22],[.51,.28],[.45,.17],[.33,.25],[.55,.25],[.31,.13],[.35,.24],[.55,.275],[.32,.055]]
const totals=[]
for(let start=4;start<=10;start+=3){
  const poses=[0,1,2].map(i=>body(start+i))
  let disposed=0
  for(const child of [mesh,shade])child.geometry.addEventListener('dispose',()=>disposed++)
  set.update(poses)
  assert.equal(disposed,2)
  const geo=mesh.geometry,shadow=shade.geometry
  assert.equal(shadow.instanceCount,poses.reduce((n,p)=>n+pieces[p.kind].length,0))
  const triangles=geo.index.count/3
  assert.ok(triangles<4000)
  totals.push(triangles)
  const {position,body:slot}=geo.attributes
  for(const [i,p] of poses.entries()){
    const [x,z]=sizes[p.kind-4]
    const box=new T.Box3(),v=new T.Vector3()
    for(let j=0;j<slot.count;j++)if(slot.getX(j)===i)box.expandByPoint(v.fromBufferAttribute(position,j))
    // Small overhangs of straw, catches and folded handles beyond the shell.
    assert.ok(box.min.distanceTo(new T.Vector3(-x,0,-z))<.043)
    assert.ok(box.max.distanceTo(new T.Vector3(x,heights[p.kind],z))<.043)
    p.id=1000003+i;p.q.setFromAxisAngle(new T.Vector3(1,0,0),1.42)
  }
  set.update(poses)
  assert.equal(mesh.geometry,geo)
  assert.equal(shade.geometry,shadow)
  close(mesh.material.uniforms.pose.value[1].elements[5],Math.cos(1.42))
}
set.dispose()

// Repurposing the same slot should select its new tip immediately, even
// while the previous simulation tick is still available for blending.
const room=roomPlay(new T.Group()),camera=new T.PerspectiveCamera(58,390/844,.065,480)
camera.position.set(0,1.6,3)
camera.lookAt(0,.3,0)
camera.updateMatrixWorld()
for(let i=0;i<3;i++){
  const s=new Int32Array(336)
  s[144]=s[208]=2;s[326]=1<<5;s[0]=i
  s[230]=6+i*3;s[231]=120*i;s[327+5]=1000000+i
  s[293+12]=707107;s[291+12]=707107
  const cast=[0,1].map(()=>({pos:[0,0,0],yaw:0,look:[0,1,0]}))
  room.pose(s,{cast,site:{i:1,j:2,outdoors:true},ground:()=>0},0,false)
  room.project(camera,390,844)
  const h=room.hits[5]
  assert.ok(h.shown&&Math.abs(h.segment.x)<Math.abs(h.segment.y))
  close(h.local.x,i*.12)
  close(h.local.y+.04,heights[s[230]]/2)
  close(pickDistance(h,h.x+h.segment.x,h.y+h.segment.y),0)
}
room.dispose()

const entry=`
import * as T from 'three'
import {movableObjects} from './src/den/movable.js'
import {threshingDeck} from './src/den/deck.js'
import {daylight} from './src/plains/sky-light.js'

const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(1800,1200)
const scene=new T.Scene()
const groups=[0,1,2].map(()=>movableObjects())
for(const g of groups)scene.add(g.root)
const deck=threshingDeck()
deck.position.set(8.1,0,1.92)
scene.add(deck)
scene.background=new T.Color(.564,.472,.358)
const forms=[
  [-1.10,-1.17,-.32],[.04,-1.29,.26],[1.205,-1.37,-.56],
  [-1.04,.10,.18],[.07,.148,-.124],[1.19,-.21,.51],
  [-1.18,1.37,-.23],[.02,1.765,.145],[1.15,1.05,-.51]
]
export function plate(time){
  const camera=new T.OrthographicCamera(-2.16,2.16,1.44,-1.44,.1,50)
  camera.position.set(0,4.25,5.8)
  camera.lookAt(0,.10,0)
  const day=daylight(time)
  groups.forEach((g,j)=>{
    g.update(forms.slice(j*3,j*3+3).map(([x,z,yaw,y=0],i)=>({
      kind:4+j*3+i,x,y,z,yaw,floor:0,outdoors:true,id:1000041+j*3+i
    })))
    g.relight(day,.95,null)
  })
  renderer.render(scene,camera)
  const {calls,triangles}=renderer.info.render
  return {calls,triangles,geometries:renderer.info.memory.geometries,
    jpg:renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]}
}
`
const out='test-results/heirlooms'
mkdirSync(out,{recursive:true})
const bundle=await build({stdin:{contents:entry,resolveDir:process.cwd()},format:'iife',globalName:'probe',bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.type()==='error'||/shader error|GL_INVALID|VALIDATE_STATUS false/i.test(m.text()))errors.push(m.text().slice(0,1500))
  })
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const {jpg,...report}=await page.evaluate(()=>probe.plate(143))
  assert.deepEqual(errors,[])
  assert.equal(report.calls,7)
  const {jpg:second,...later}=await page.evaluate(()=>probe.plate(593))
  assert.deepEqual(errors,[])
  assert.notEqual(jpg,second)
  assert.deepEqual(report,later)
  writeFileSync(out+'/Implements.jpg',Buffer.from(jpg,'base64'))
  writeFileSync(out+'/report.json',JSON.stringify({chrome:browser.version(),...report,totals},null,2)+'\n')
  console.log('Nine heirlooms with deck',report,'opaque triangles per trio',totals)
}finally{await browser.close()}
