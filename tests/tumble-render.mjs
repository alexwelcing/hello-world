// No renderer or worker is needed for these tests. Exercise the exact
// transforms consumed by opaque geometry, contact shadows, touch and IK.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {interpolatePose,roomPlay,impulse,pickDistance} from '../src/den/playfield.js'
import {landform} from '../src/plains/landform.js'
import {tracker} from '../src/roam/tracking.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
function snapshot(){
  const s=new Int32Array(336)
  s[120]=1;s[144]=s[208]=2;s[326]=511
  for(let i=0;i<9;i++){
    s[327+i]=100+i
    if(i<3)s[193+i]=s[146+10*i]=110
    else s[212+(i-3)*9]=(i-3)%3+1
  }
  return s
}
function stage(t){
  const group=new T.Group(),play=roomPlay(group)
  const camera=new T.PerspectiveCamera(58,390/844,.065,480)
  t.after(()=>play.dispose())
  function draw(s,{site={i:1,j:2},ground=()=>0,dt=0,x=0,z=0,reduced=false}={}){
    const cast=[0,1].map(i=>{
      const altitude=s[266+i*11]*.001
      return {altitude,pos:[x,ground(x,z)+altitude,z],look:[x,1,z],walk:0,yaw:0}
    })
    play.pose(s,{cast,ground,site},dt,reduced)
    camera.position.set(x,ground(x,z)+2,z+5)
    camera.lookAt(x,ground(x,z)+.3,z)
    camera.updateMatrixWorld(true)
    play.project(camera,390,844)
    return cast
  }
  return {draw,play,group}
}

test('a tipped stool rotates the touch point and pad support, including across an antipodal encoding',t=>{
  const {draw,play}=stage(t)
  const a=snapshot()
  draw(a)
  const b=a.slice()
  b[0]++;b[214]=300;b[292]=b[293]=707107
  draw(b)
  draw(b,{dt:.025})
  const hit=play.hits[3]
  assert.ok(hit.shown)
  const lever=.36*.93
  close(hit.local.x,-lever/Math.SQRT2)
  close(hit.local.y+.04,.15+lever/Math.SQRT2)
  const c=b.slice()
  c[0]++;c[292]=c[293]=-707107;c[268]=1;c[266]=600
  draw(c)
  const [pip]=draw(c,{dt:.025})
  close(hit.local.x,-lever)
  close(hit.local.y+.04,.30)
  // The outer edge of the board is now the uppermost part of the seat.
  close(pip.surface(-.322,0),.6)
  close(pip.surface(-.115,.162),.565) // upper foot of a tipped leg
  close(pip.surface(-.115,0),.505) // no wood under this pad
  assert.ok(impulse(0,0,hit,48,-90,80)>0)
})

test('a new traveler in a slot snaps to its own location and a missing load leaves no hit',t=>{
  const {draw,play,group}=stage(t)
  const a=snapshot()
  draw(a)
  assert.ok(play.hits.every(h=>h.shown))
  const b=a.slice()
  b[0]++;b[326]&=~(1<<5);b[326]&=~1
  draw(b)
  assert.equal(play.hits[5].shown,false)
  assert.equal(play.hits[0].shown,false)
  const c=a.slice()
  c[0]+=2;c[327]=700;c[145]=560
  draw(c)
  close(play.hits[0].local.x,.56)
  const d=c.slice()
  d[0]++;d[327]=701;d[145]=-410
  draw(d)
  close(play.hits[0].local.x,-.41)
  const empty=d.slice()
  empty[0]++;empty[326]=0
  draw(empty)
  assert.ok(play.hits.every(h=>!h.shown))
  assert.ok(group.children.every(g=>!g.visible))
  play.hide()
  assert.ok(play.hits.every(h=>!h.shown))
  assert.ok(group.children.every(g=>!g.visible))
})

test('a carried fork and a rolling toy follow a rebased trail datum instead of an interior floor',t=>{
  const {draw,play}=stage(t)
  const s=snapshot()
  const x=371,z=-213
  const ground=(a,b)=>5+.1*(a-x)+.2*(b-z)
  const site={i:22,j:5,ni:35,nj:6,outdoors:true}
  s[145]=s[231]=x*1000;s[147]=s[233]=z*1000
  s[269]=6;s[232]=481
  const [pip]=draw(s,{ground,site,x,z})
  const ball=play.hits[0],fork=play.hits[5]
  assert.ok(fork.shown&&ball.shown&&ball.local.outdoors)
  close(ball.local.y+.04,5.110)
  close(fork.local.y+.04,5.481+.05/Math.sqrt(1.05))
  close(fork.local.x,pip.grasp[0])
  close(fork.local.y+.04,pip.grasp[1])
  close(fork.local.z,pip.grasp[2])
  assert.equal(pip.reach,1)
  assert.ok(fork.segment.x>fork.r)
  close(pickDistance(fork,fork.x+fork.segment.x,fork.y+fork.segment.y),0)
  assert.ok(pickDistance(fork,fork.x,fork.y+3*fork.segment.r)>1)
})

test('vertical movement is interpolated above the local farm floor and seeks on a cut',()=>{
  const follow=tracker(),world=landform(42),a=snapshot()
  a[122]=-2500;a[124]=-3500
  const first=follow.track(world,a,.05,false)
  const floor=first.ground(0,-2.5)
  const b=a.slice()
  b[135]++;b[266]=220
  follow.track(world,b,0,false)
  const half=follow.track(world,b,.025,false)
  close(half.cast[0].pos[1],floor+.11)
  const end=follow.track(world,b,.025,false)
  close(end.cast[0].pos[1],floor+.22)
  const c=b.slice()
  c[135]+=4;c[266]=580
  close(follow.track(world,c,0,false).cast[0].pos[1],floor+.58)
})

test('a legacy den without quaternions or mask preserves yaw and keeps all pieces',t=>{
  const {draw,play,group}=stage(t)
  const s=snapshot().slice(0,290)
  s[120]=0;s[144]=s[208]=1;s[219]=1338
  draw(s,{site:null})
  assert.ok(play.hits.every(h=>h.shown))
  const uniforms=group.children[1].children[0].material.uniforms
  const [m]=uniforms.pose.value
  close(m.elements[0],Math.cos(1.338))
  close(m.elements[2],-Math.sin(1.338))
})

test('dropped den frames snap body poses without discarding the cached camera',t=>{
  const play=roomPlay(new T.Group())
  t.after(()=>play.dispose())
  const frame={x:0,y:0,z:0,rotation:0,scale:1}
  const sample=age=>{
    const s=snapshot()
    s[0]=s[116]=age
    s[115]=6;s[120]=0;s[208]=s[144]=1
    s[175]=1850+age;s[176]=-1490
    s[184]=2200;s[185]=-2310
    const cast=[0,1].map(()=>({pos:[0,0,0],look:[0,1,0],walk:0,yaw:0}))
    const story={cast}
    play.pose(s,story,.1,false,null,frame)
    close(cast[0].pos[0],s[175]*.001)
    return story.shot
  }
  const first=sample(60)
  assert.equal(first.name,'hearth')
  for(const age of [64,68,72]){
    const shot=sample(age)
    assert.deepEqual(shot.eye,first.eye)
    assert.deepEqual(shot.aim,first.aim)
  }
  assert.notDeepEqual(sample(52).aim,first.aim,'rewinding must clear stale framing')
})

test('a courier can interpolate limbs on a farm after bonding or trading',()=>{
  for(const length of [448,592,718,848,960]){
    const state=new Int32Array(length),out=new Float32Array(448)
    state[0]=35
    state[336]=state[392]=1
    const prior=state.slice()
    state[0]++
    state[368]=300
    state[447]=200
    state[length-1]=length>448?99:200
    assert.equal(interpolatePose(state,prior,.5,out),out)
    assert.equal(out[368],150)
    assert.equal(out[447],100)
    assert.equal(state[length-1],length>448?99:200)
  }
})
