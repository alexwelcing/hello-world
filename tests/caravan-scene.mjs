import {offerKey} from '../src/switch.js'
// make -C engine build/garden.wasm && node --test tests/caravan-scene.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,MeshBasicMaterial,PerspectiveCamera,Vector3} from 'three'
import {instantiate} from '../engine/host.mjs'
import {landform,SIZE} from '../src/plains/landform.js'
import {marketStreet} from '../src/plains/market-street.js'
import {road} from '../src/plains/lines.js'
import {parcels} from '../src/plains/settlement.js'
import {footprint} from '../src/homestead.js'
import {daylight} from '../src/plains/sky-light.js'
import {farmstead} from '../src/roam/sites.js'
import {worldToLocal} from '../src/buildings/plan.js'
import {gate} from '../src/camera/director.js'
import {followShot,journeys,position,Y,Z} from '../src/traders/road.js'

const world=landform(42)
const engine=await instantiate(readFileSync(new URL('../engine/build/garden.wasm',import.meta.url)))
const states=[]
engine.garden_init(42,0)
for(let n=0;n<7200;n++){
  engine.garden_step(n?0:90)
  if(n%6)continue
  const s=new Int32Array(848)
  s[0]=engine.garden_get(0)
  s[1]=engine.garden_get(1)
  for(let j=718;j<816;j++)s[j]=engine.garden_get(j)
  states.push(s)
}

test('Native journeys walk the counter, county road and surveyed yard in both directions',()=>{
  const locate=journeys()
  for(let id=0;id<3;id++){
    const base=720+id*32
    const places=[]
    let prior,open=0,offers=0
    for(const s of states){
      const p=locate(world,s,id,s[1]/60)
      if(prior?.place!==p.place)places.push(p.place)
      else assert.ok(Math.hypot(p.x-prior.x,p.z-prior.z)<.45,'teleport inside a travelling shot')
      prior=p
      assert.equal(p.load*6+p.offered,s[base+7])
      assert.equal(p.hunger,s[base+8]/1000)
      assert.equal(p.fatigue,s[base+9]/1000)
      if(p.place==='switch'){
        if(!p.walking){
          assert.deepEqual([p.x,p.y,p.z,p.gate],[position(id),Y,Z-.46,0])
          if(s[base+23])break
        }else if(Math.abs(p.z-Z-.61)<.34){
          assert.equal(p.gate,1)
          open++
        }
      }else if(p.place==='road'){
        assert.ok(Math.abs(road(world,p.x,p.z))<=.54)
        assert.equal(p.y,world.surface(p.x,p.z))
      }else{
        const address=s[base+5]
        assert.deepEqual([p.i,p.j],[((address>>>15)&32767)-16384,(address&32767)-16384])
        assert.equal(p.forecast,s[base+11])
        if(!p.walking){
          const {frame}=farmstead(world,4,p.i,p.j)
          const [x,,z]=worldToLocal(frame,p.x,p.y,p.z)
          assert.ok(Math.abs(x)<2&&z>2&&z<9)
          if(p.offered)offers++
        }
      }
    }
    assert.deepEqual(places,['switch','road','farm','road','switch'])
    assert.ok(open&&offers)
  }
})

test('Following stays in the phone gate after origin shifts, backward seeks and reloads',()=>{
  const street=marketStreet(),camera=new PerspectiveCamera(),v=new Vector3()
  const locate=journeys()
  for(let n=states.length-1;n>=0;n-=23){
    const s=states[n],id=n%3,p=locate(world,s,id,s[1]/60)
    street.follow(id)
    street.prepare(world,s)
    const story=street.track(.013,false,s[0])
    assert.deepEqual(story,followShot(world,journeys()(world,s,id,s[1]/60)))
    const {eye,aim,span,height}=story.shot
    const ox=Math.round(p.x/SIZE)*SIZE,oz=Math.round(p.z/SIZE)*SIZE
    for(const aspect of [320/568,390/844,844/390]){
      camera.aspect=aspect
      camera.fov=gate(eye,aim,span,height,aspect).fov
      camera.updateProjectionMatrix()
      camera.position.set(eye[0]-ox,eye[1],eye[2]-oz)
      camera.lookAt(aim[0]-ox,aim[1],aim[2]-oz)
      camera.updateMatrixWorld()
      for(const height of [0,2.43]){
        v.set(p.x-ox,p.y+height,p.z-oz).project(camera)
        assert.ok(v.z<1&&Math.abs(v.x)<.8&&Math.abs(v.y)<.8)
      }
    }
    street.unfollow()
    assert.equal(street.track(.05,false,s[0]).shot.name,'switch')
    street.project((point,x,y,z)=>Object.assign(point,{x,y,z}),ox,oz)
    if(p.place!=='switch')assert.equal(street.points.trader.y,-10000)
    else if(!p.walking)assert.ok(street.points.trader.y>Y)
  }
  street.exit()
  assert.ok(!street.following&&!street.active)
})

test('A player visiting the same farm encounters the very same trader and offer',()=>{
  const stage=new Group(),street=marketStreet(stage,new MeshBasicMaterial(),{})
  const state=states.find(s=>s[720]===2&&s[721]>54)
  const {x,z,i,j}=journeys()(world,state,0)
  const draw=(s,x,z)=>{
    street.prepare(world,s,!!s[120])
    street.display(s,x,z,i*SIZE,j*SIZE,42,daylight(s[0]/20),.7,false,.05)
  }
  street.follow(0)
  draw(state,x,z)
  const ada=stage.getObjectByName('Ada Pike')
  assert.ok(ada.visible)
  const first=ada.position.clone(),count=stage.children.length
  street.exit()
  draw(state,0,0)
  assert.ok(!ada.visible)
  const visit=state.slice()
  visit[120]=4;visit[137]=i;visit[138]=j
  const site=farmstead(world,4,i,j)
  draw(visit,site.x,site.z)
  assert.equal(ada,stage.getObjectByName('Ada Pike'))
  assert.ok(ada.visible&&ada.position.equals(first))
  assert.equal(stage.children.length,count)
})

test('The surveyed wagon on a rotated lot diverts the trader and exchange box',()=>{
  const s=new Int32Array(848),locate=journeys()
  const address=engine.garden_farm(96,33)
  const i=((address>>>15)&32767)-16384,j=(address&32767)-16384
  const [,x,z]=parcels(world,i,j).find(plot=>plot[0]==='wagon')
  const k=752
  s[k]=1;s[k+2]=460;s[k+5]=address
  for(let age=403;age<460;age++){
    s[k+1]=age
    const p=locate(world,s,1)
    assert.equal(p.place,'farm')
    for(const point of [p,p.stand])assert.ok(Math.hypot(point.x-x,point.z-z)>2.2)
  }
})

// CARAVAN_SWEEP=1 node --test tests/caravan-scene.mjs exercises all
// counties. Place the camera at synthetic phases on real Wasm addresses.
test('Sampled shoulders and trading yards retain sight of the traveller',t=>{
  const locate=journeys(),s=new Int32Array(848),stride=process.env.CARAVAN_SWEEP?1:50
  let poses=0
  for(let county=1;county<=1000;county+=stride){
    const address=engine.garden_farm(county,1+(county*683)%4096)
    const plots=parcels(world,((address>>>15)&32767)-16384,(address&32767)-16384)
    for(let id=0;id<3;id++){
      const k=720+id*32
      s[k+2]=520;s[k+5]=address
      for(const [phase,age,place] of [[2,80,'farm'],[1,490,'farm'],[1,475,'farm'],[1,360,'road'],[3,260,'road']]){
        s[k]=phase;s[k+1]=age
        const p=locate(world,s,id)
        assert.equal(p.place,place)
        assert.ok(p.y>=0)
        const {shot:{eye,aim}}=followShot(world,p)
        for(let n=1;n<10;n++){
          const f=n/10,x=eye[0]+(aim[0]-eye[0])*f,z=eye[2]+(aim[2]-eye[2])*f
          assert.ok(eye[1]+(aim[1]-eye[1])*f>world.surface(x,z)+.1)
        }
        if(p.stand)for(const [type,x,z,,size] of plots){
          if(type==='house'||type==='fence')continue
          const {width,depth}=footprint(type),r=Math.hypot(width,depth)*size*.5+.48
          for(const a of [p,p.stand])assert.ok(Math.hypot(a.x-x,a.z-z)>=r,'County '+county+' overlaps '+type)
        }
        poses++
      }
    }
  }
  t.diagnostic(poses+' road and yard samples across '+1000/stride+' counties')
})

test('Only the touched offer changes when an unrelated shelf sells out',()=>{
  const s=new Int32Array(848)
  s[592]=1;s[816]=379
  const before=s.slice()
  s[612]++;s[656+15]=3
  assert.equal(offerKey(s,117),offerKey(before,117))
  assert.notEqual(offerKey(s,115),offerKey(before,115))
  assert.equal(offerKey(s,135),offerKey(before,135))
  s[826]=2
  assert.notEqual(offerKey(s,135),offerKey(before,135))
  s[816]=460
  assert.notEqual(offerKey(s,130),offerKey(before,130))
  s[592]++
  assert.notEqual(offerKey(s,117),offerKey(before,117))
})
