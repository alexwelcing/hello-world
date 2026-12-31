import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rail,edit,gate,attention,compose} from '../src/camera/director.js'
import {stageDen} from '../src/den/storyboard.js'
import {worldToLocal} from '../src/buildings/plan.js'
import {landform,site,clamp} from '../src/plains/landform.js'
import {doorstep} from '../src/plains/settlement.js'
import {joinery} from '../src/den/room-mesh.js'
import {furnish} from '../src/den/room-furniture.js'

const world=landform(42),house=doorstep(world)
const obstacles=furnish(joinery(42))
const take=(phase,time,reduced=false)=>{
  const s=new Int32Array(120)
  s[32]=-1310;s[48]=1270;s[115]=phase
  return stageDen(world,house,s,time,reduced)
}
test('camera rails honour stops, support scrubbing and stay between neighbouring keys',()=>{
  const keys=[[0,3,7],[1,3,1],[1.1,-10,2],[5,-5,1]]
  const f=rail(...keys)
  for(const [t,...p] of keys)assert.deepEqual(f(t),p)
  assert.deepEqual(f(-1),[3,7])
  assert.deepEqual(f(60),[-5,1])
  assert.ok(Math.abs(f(.00001)[1]-7)<1e-8)
  for(let i=1;i<keys.length;i++){
    const [t,...a]=keys[i-1],[end,...b]=keys[i]
    for(let k=99;k>=1;k--)f(t+(end-t)*k/100).forEach((v,j)=>{
      assert.ok(v>=Math.min(a[j],b[j])-1e-10&&v<=Math.max(a[j],b[j])+1e-10)
    })
  }
  assert.throws(()=>rail([0,1],[0,2]))
  assert.throws(()=>rail([0,1],[1,1,2]))
  assert.throws(()=>edit({at:1}))
})
test('focal plane fits both dimensions on portrait and landscape displays',()=>{
  for(const aspect of [.45,1,2.26]){
    const {span,fov}=gate([0,1,4],[0,1,0],3.2,3.4,aspect)
    assert.ok(span>=3.2-1e-8&&span/aspect>=3.4-1e-8)
    assert.ok(fov>=23&&fov<=103)
  }
  const wide=compose('wide',[0,1,4],[0,1,0],4,3),face=compose('close',[1,1,2],[1,1,0],1,1)
  assert.equal(attention(wide,face,0,3),wide)
  assert.deepEqual(attention(wide,face,1.5,3).eye,face.eye)
  assert.equal(attention(wide,face,3,3),wide)
})
test('cuts are seekable and reduced motion uses one static camera per take',()=>{
  const times=[[1,0],[1,3],[1,7],[2,0],[3,0],[4,0],[5,0],[5,3],[6,0],[7,0],[7,3]]
  const before=times.map(args=>take(...args))
  assert.deepEqual(before.map(x=>x.shot.name),['discovery','bridge','porch','sill','latch','sill','reverse','through','hearth','return','steps'])
  for(let i=times.length-1;i>=0;i--){
    assert.deepEqual(take(...times[i]),before[i])
    const [p,t]=times[i],shot=take(p,t,true).shot
    assert.equal(shot.moving,false)
    assert.deepEqual(shot,take(p,t+.72,true).shot)
  }
})
test('both actors and lens clear the opening, swinging door and furniture throughout each crossing',()=>{
  for(const reduced of [false,true])for(const [phase,duration] of [[1,9],[3,2.3],[5,6.9],[7,4.5]]){
    let crossing=false
    for(let step=0;step<=duration*60;step++){
      const t=step/60,{cast,shot,open}=take(phase,t,reduced)
      if(shot.name==='discovery')continue
      const eye=worldToLocal(house,...shot.eye)
      assert.ok([...eye,...shot.aim,shot.span,shot.height].every(Number.isFinite))
      const angle=open*94*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
      for(const [index,[x,y,z]] of [eye,...cast.map(a=>a.pos)].entries()){
        const mark=phase+' at '+t+' for '+(index?('actor '+index):'lens')
        const r=index?.28:.1
        if(Math.abs(z)<r){
          crossing=true
          assert.ok(open>.98&&Math.abs(x)+r<site.width/2&&y+r<site.height,mark+' clear sill')
        }
        const u=x+site.width/2-.007,v=z+.168
        const d=clamp(u*c-v*s,0,site.width-.014)
        assert.ok(Math.hypot(u-d*c,v+d*s)>.07+r,mark+' door swing')
        for(const b of obstacles){
          const dx=Math.max(0,Math.abs(x-b.x)-b.width/2),dz=Math.max(0,Math.abs(z-b.z)-b.depth/2)
          assert.ok(Math.hypot(dx,dz)>r,mark+' furniture')
        }
      }
    }
    assert.equal(crossing,phase===5||phase===7)
  }
})
