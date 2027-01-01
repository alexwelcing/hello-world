// Node-only checks of the plans, their rendered openings and the walk solver.
// Run with node --test tests/buildings.mjs. No canvas or deployment required.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {shell,outside,floorPlan,roomAt,route,walk,localToWorld,worldToLocal} from '../src/buildings/plan.js'
import {fittings} from '../src/buildings/fittings.js'
import {buildings} from '../src/buildings/runtime.js'
import {aperture,facadeFills} from '../src/buildings/aperture.js'
import {landform,stream,SIZE} from '../src/plains/landform.js'
import {parcels,threshold} from '../src/plains/settlement.js'

const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b)
const eachPair=(items,check)=>{
  for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)check(items[i],items[j])
}

test('Plans reproduce their layout and partition the shell with no gaps or overlaps',()=>{
  const sizes=new Set()
  for(const home of [false,true])for(let seed=0;seed<(home?4:512);seed++){
    const plan=floorPlan(seed,home)
    assert.deepEqual(floorPlan(seed,home),plan)
    const {rooms,portals}=plan
    assert.equal(new Set(rooms.map(r=>r.id)).size,rooms.length)
    assert.equal(rooms.length,portals.length)
    sizes.add(rooms.length)
    if(home)assert.equal(rooms.length,1)
    else assert.ok(rooms.length>=2&&rooms.length<=3)
    let area=0
    for(const {id,minX,maxX,minZ,maxZ} of rooms){
      assert.ok(minX>=-shell.half&&maxX<=shell.half&&maxX>minX)
      assert.ok(minZ>=-shell.depth&&maxZ<=0&&maxZ>minZ)
      area+=(maxX-minX)*(maxZ-minZ)
      assert.equal(roomAt(plan,(minX+maxX)/2,(minZ+maxZ)/2),id)
    }
    eachPair(rooms,(a,b)=>{
      assert.ok(a.maxX<=b.minX||b.maxX<=a.minX||a.maxZ<=b.minZ||b.maxZ<=a.minZ)
    })
    near(area,2*shell.half*shell.depth)
    assert.equal(roomAt(plan,0,.2),outside)
    assert.equal(roomAt(plan,0,-.48),'main')
    assert.equal(roomAt(plan,0,-shell.depth-.05),outside)
    assert.equal(roomAt(plan,-shell.half-.05,-2),outside)
  }
  assert.deepEqual(sizes,new Set([1,2,3]))
})

test('Every room connects through the advertised portals in both directions',()=>{
  for(let seed=0;seed<256;seed++){
    const plan=floorPlan(seed),ids=[outside,...plan.rooms.map(r=>r.id)]
    assert.equal(route(plan,'main','missing'),null)
    for(const p of plan.portals){
      assert.ok(p.width>.8&&p.height>1.93)
      const dx=p.axis==='x'?.16:0,dz=p.axis==='z'?.16:0
      const sides=new Set([roomAt(plan,p.x-dx,p.z-dz),roomAt(plan,p.x+dx,p.z+dz)])
      assert.deepEqual(sides,new Set([p.a,p.b]))
    }
    for(const from of ids)for(const to of ids){
      const path=route(plan,from,to)
      assert.ok(path)
      assert.equal(path.length,from===to?0:from==='main'||to==='main'?1:2)
      assert.deepEqual(route(plan,to,from),[...path].reverse())
      let here=from
      for(const p of path){
        assert.ok(plan.portals.includes(p)&&[p.a,p.b].includes(here))
        here=p.a===here?p.b:p.a
      }
      assert.equal(here,to)
    }
  }
})

test('Solid furnishing footprints fit a single room and do not intersect',()=>{
  const kinds=new Set()
  for(let seed=0;seed<4096;seed++){
    const plan=floorPlan(seed)
    for(const {x,z,width,depth,height,kind} of plan.furniture){
      kinds.add(kind)
      assert.ok([x,z,width,depth,height].every(Number.isFinite))
      assert.ok(width>0&&depth>0&&height>0&&height<=shell.height)
      const id=roomAt(plan,x,z)
      assert.notEqual(id,outside)
      for(const a of [-1,1])for(const b of [-1,1]){
        assert.equal(roomAt(plan,x+a*width/2,z+b*depth/2),id)
      }
    }
    eachPair(plan.furniture.filter(f=>f.height>=.12),(a,b)=>{
      const w=(a.width+b.width)*.5-Math.abs(a.x-b.x)
      const d=(a.depth+b.depth)*.5-Math.abs(a.z-b.z)
      if(w>1e-8&&d>1e-8)assert.fail('Seed '+seed+' overlaps '+a.kind+' with '+b.kind)
    })
  }
  for(const kind of ['shelves','stove','table','runner','crate','cot','workbench'])assert.ok(kinds.has(kind))
})

function clear(plan,p,obstacles,radius){
  assert.ok(Math.abs(p.x)<=shell.half-radius+1e-9)
  assert.ok(p.z>=-shell.depth+radius-1e-9&&p.z<=-radius+1e-9)
  for(const box of [...plan.walls,...plan.furniture,...obstacles]){
    if(box.height<.12)continue
    const x=Math.max(box.x-box.width*.5,Math.min(p.x,box.x+box.width*.5))
    const z=Math.max(box.z-box.depth*.5,Math.min(p.z,box.z+box.depth*.5))
    assert.ok(Math.hypot(x-p.x,z-p.z)>=radius-1e-9)
  }
}

test('Long sweeps stop at partitions and pass through every interior opening',()=>{
  for(let seed=0;seed<128;seed++){
    const plan=floorPlan(seed)
    for(const portal of plan.portals.filter(p=>p.axis==='x')){
      const sign=Math.sign(portal.x),radius=.19
      const p={x:0,z:-.97}
      walk(plan,p,sign*25,0)
      const gap=Math.abs(portal.x-p.x)-.125/2
      assert.ok(gap>=radius&&gap<radius*1.61)
      clear(plan,p,[],radius)
      // Walk down the main passage, cross, and return along the same path.
      const q={x:0,z:-.48}
      walk(plan,q,0,portal.z-q.z)
      const run=portal.x+sign*.76
      walk(plan,q,run,0)
      near(q.x,run);near(q.z,portal.z)
      assert.equal(roomAt(plan,q.x,q.z),portal.b)
      walk(plan,q,-run,0)
      near(q.x,0)
      assert.equal(roomAt(plan,q.x,q.z),'main')
    }
    const r=stream(seed),p={x:0,z:-.48}
    for(let j=0;j<24;j++){
      walk(plan,p,(r()-.5)*17,(r()-.5)*17)
      clear(plan,p,[],.19)
    }
  }
})

test('Thin obstacles block a fast walker while low rugs permit walking and walls permit sliding',()=>{
  const plan=floorPlan(42,true)
  const rail={x:0,z:-2,width:1.38,depth:.015,height:1.12}
  for(const radius of [.13,.19,.29]){
    const p={x:0,z:-.48}
    walk(plan,p,0,-21,[rail],radius)
    clear(plan,p,[rail],radius)
    assert.ok(p.z>rail.z+radius&&p.z<rail.z+radius*1.7)
    const before=p.z
    walk(plan,p,.44,-.73,[rail],radius)
    near(p.x,.44);near(p.z,before)
    walk(plan,p,0,-21,[{...rail,height:.04}],radius)
    assert.ok(p.z< -5.52)
    clear(plan,p,[],radius)
    walk(plan,p,17,17,[],radius)
    assert.ok(p.x>3.72&&p.z>-.52)
    clear(plan,p,[],radius)
  }
})

function checkBuffer(g){
  const p=g.attributes.position.array,I=g.index.array
  assert.ok(g.attributes.pigment.count===p.length/3&&I.length>0&&I.length%3===0)
  assert.ok(p.every(Number.isFinite))
  assert.ok(I.every(i=>3*i<p.length))
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  assert.ok(min.x>=-shell.half-.00001&&max.x<=shell.half+.00001)
  assert.ok(min.y>=-.00001&&max.y<=shell.height+.00001)
  assert.ok(min.z>=-shell.depth-.00001&&max.z<=.00001)
  assert.ok(Number.isFinite(g.boundingSphere.radius))
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let k=0;k<I.length;k+=3){
    a.fromArray(p,3*I[k]);b.fromArray(p,3*I[k+1]);c.fromArray(p,3*I[k+2])
    assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>0)
  }
}

test('Partition and furnishing geometry is finite, bounded, reproducible and clear at the jambs',()=>{
  for(const seed of [0,1,2,7,11,42,1099,57109,-130,0xffffffff]){
    const plan=floorPlan(seed)
    const mesh=new T.Mesh(fittings(plan),new T.MeshBasicMaterial({side:T.DoubleSide}))
    const g=mesh.geometry,again=fittings(floorPlan(seed))
    checkBuffer(g)
    assert.deepEqual(g.attributes.position.array,again.attributes.position.array)
    assert.deepEqual(g.attributes.pigment.array,again.attributes.pigment.array)
    assert.deepEqual(g.index.array,again.index.array)
    for(const p of plan.portals.filter(p=>p.axis==='x')){
      function hit(offset,height){
        const ray=new T.Raycaster(new T.Vector3(p.x-.19,height,p.z+offset),new T.Vector3(1,0,0),0,.38)
        return ray.intersectObject(mesh).length>0
      }
      for(const side of [-1,1]){
        for(const y of [.21,1.5,p.height-.006])assert.ok(!hit(side*(p.width/2-.006),y))
        assert.ok(hit(side*(p.width/2+.006),1.3))
      }
      assert.ok(hit(0,p.height+.006))
    }
    mesh.material.dispose();g.dispose();again.dispose()
  }
})

test('Large and negative coordinates preserve orientation, scale, and the player’s eye position',()=>{
  const samples=[[0,0,0],[-.78,2.12,0],[4.24,.34,-6.08],[.3,1.27,-.48],[1.3,-1.2,13.7]]
  for(const [x,z] of [[-17,11],[33554433.125,-67108641.62],[-86922219.78,140800002.61]]){
    for(const rotation of [-2.74,-.36,0,.943,Math.PI/2])for(const scale of [.76,.96,1.12]){
      const f={x,y:7.315,z,rotation,scale}
      const reference=new T.Matrix4().makeRotationY(rotation)
      reference.scale(new T.Vector3().setScalar(scale)).setPosition(x,f.y,z)
      for(const local of samples){
        const global=localToWorld(f,...local)
        const expected=new T.Vector3(...local).applyMatrix4(reference).toArray()
        const restored=worldToLocal(f,...global)
        for(let i=0;i<3;i++){
          near(global[i],expected[i],1e-7)
          near(restored[i],local[i],1e-7)
        }
      }
    }
  }
})

test('Entering and retiring an outlying house preserves the local camera and releases its meshes',()=>{
  // Find a genuine generated plot at a distance where absolute Float32
  // coordinates would erase the opening. Exercise both near tiers on return.
  const world=landform(42),stage=new T.Scene(),runtime=buildings(stage)
  const j=120001
  let i=-990000,plot
  for(;i< -989800;i++){
    plot=parcels(world,i,j).find(p=>p[0]==='house')
    if(plot)break
  }
  assert.ok(plot)
  const f=threshold(world,plot)
  const wide=new T.PerspectiveCamera(82,390/844,.065,240)
  const view={roaming:true,x:f.x,z:f.z,wide}
  const inputs={speed:0,bearing:0,sidestep:0,lift:0}
  assert.equal(runtime.register(world,i,j,3).length,0)
  assert.equal(runtime.inspect(false),false)
  let previous
  for(const lod of [1,0]){
    const handles=runtime.register(world,i,j,lod)
    assert.equal(handles.length,1)
    runtime.draw(view,i*SIZE,j*SIZE,0,true)
    assert.deepEqual(runtime.stats().nearby,f)
    assert.equal(runtime.address,0) // Outside the packed direct-start range.
    assert.equal(runtime.stats().loaded,0)
    assert.equal(runtime.inspect(false),true)
    const camera=runtime.explore(inputs,.1,true)
    const stats=runtime.stats()
    assert.equal(stats.loaded,1)
    assert.equal(stats.room,'main')
    assert.equal(stats.rooms,floorPlan(stats.interiorSeed).rooms.length)
    const [x,y,z]=worldToLocal(f,...camera.eye)
    near(x,stats.x,1e-7);near(z,stats.z,1e-7)
    assert.ok(y>0&&y<shell.height)
    const pose=[stats.interiorSeed,stats.rooms,...camera.eye,...camera.aim]
    if(previous)assert.deepEqual(pose,previous)
    previous=pose
    const origin=new T.Vector3((i+1)*SIZE,0,j*SIZE)
    wide.position.fromArray(camera.eye).sub(origin)
    wide.lookAt(new T.Vector3(...camera.aim).sub(origin))
    wide.updateMatrixWorld()
    const portal=runtime.draw(view,origin.x,origin.z,1,true)
    assert.equal(portal.inside,true)
    assert.equal(portal.visible,false)
    // A native walk can look back through the same door. Reversing the
    // lens must restore the exterior, clipped to the projected aperture.
    const lookOut={site:{i,j,seed:stats.interiorSeed},open:1,shot:{name:'walk'}}
    wide.lookAt(new T.Vector3(...localToWorld(f,0,1,0)).sub(origin))
    wide.updateMatrixWorld()
    const gate=runtime.draw(view,origin.x,origin.z,1,true,lookOut,true)
    assert.equal(gate.inside,true)
    assert.equal(gate.visible,true)
    const rect=gate.rect.toArray()
    assert.ok(rect.every(v=>v>=0&&v<=1))
    assert.ok(rect[0]<rect[2]&&rect[1]<rect[3])
    assert.equal(handles[0].leaf.root.parent,gate.backdrop)
    const at=(x,y,z)=>new T.Vector3(...localToWorld(f,x,y,z)).sub(origin)
    const bound=(x,z)=>new T.Box3().setFromCenterAndSize(at(x,1,z),new T.Vector3(.8,.8,.8))
    assert.equal(runtime.obscures(bound(0,-16)),false)
    wide.position.copy(at(0,1,5))
    wide.lookAt(at(0,1,0))
    wide.updateMatrixWorld()
    runtime.draw(view,origin.x,origin.z,1,true,lookOut,false)
    assert.equal(runtime.obscures(bound(0,-16)),true)
    assert.equal(runtime.obscures(bound(0,2)),false)
    assert.equal(runtime.obscures(bound(88,-16)),false)
    const group=stage.children[0]
    near(group.position.x,f.x-(i+1)*SIZE,1e-7)
    near(group.position.z,f.z-j*SIZE,1e-7)
    if(lod===1){
      runtime.stop()
      assert.equal(handles[0].leaf.root.parent,group)
      assert.equal(runtime.stats().loaded,0)
      assert.equal(runtime.stats().room,'outside')
      runtime.draw(view,(i+1)*SIZE,j*SIZE,1,true)
      assert.ok(runtime.inspect(false))
    }
    const released=new Map()
    const track=o=>{
      if(!o.isMesh&&!o.isPoints)return
      for(const resource of [o.geometry,o.material]){
        if(released.has(resource))continue
        released.set(resource,0)
        resource.addEventListener('dispose',()=>released.set(resource,released.get(resource)+1))
      }
      for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
    }
    stage.traverse(track)
    // While crossing, the opaque pass borrows the hinged leaf.
    handles[0].leaf.root.traverse(track)
    assert.ok(released.size>=4)
    runtime.retire(handles)
    for(const n of released.values())assert.equal(n,1)
    assert.equal(stage.children.length,0)
    assert.equal(runtime.stats().doors,0)
    assert.equal(runtime.stats().loaded,0)
    assert.equal(runtime.explore(inputs,.1,false),null)
  }
})

test('A turned doorway bounds every visible ray on both sides and rejects an empty view',()=>{
  const frame=new T.Matrix4().makeRotationY(-.813).scale(new T.Vector3(.91,.91,.91)).setPosition(8.5,2,-9)
  const inverse=frame.clone().invert(),rect=new T.Vector4(),point=new T.Vector3()
  const camera=new T.PerspectiveCamera(76,390/844,.02,200)
  function project(eye,bearing){
    camera.position.copy(eye).applyMatrix4(frame)
    camera.lookAt(point.set(Math.sin(bearing),0,-Math.cos(bearing)).add(eye).applyMatrix4(frame))
    camera.updateMatrixWorld()
    return aperture(camera,frame,eye,rect)
  }
  const close=new T.Vector3(.1,1.37,.86)
  assert.equal(project(close,0),true)
  assert.equal(facadeFills(camera,inverse,close),true)
  assert.equal(project(close,Math.PI),false)
  assert.equal(facadeFills(camera,inverse,close),false)
  assert.equal(project(new T.Vector3(0,1.23,-.049),Math.PI),true)
  assert.deepEqual(rect.toArray(),[0,0,1,1])
  let visible=0,culled=0,partial=0
  for(const z of [-4,-.57,-.09,.17,1,5])for(let i=0;i<25;i++){
    const eye=new T.Vector3(.68,1.2,z)
    const ok=project(eye,.25*i)
    if(!ok)culled++
    else if(rect.z-rect.x<.85)partial++
    for(let j=0;j<=12;j++)for(let k=0;k<=8;k++){
      point.set((j/12-.5)*shell.entry,k/8*shell.lintel,-.049).applyMatrix4(frame).project(camera)
      if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>1)continue
      const x=.5+.5*point.x,y=.5+.5*point.y
      assert.ok(ok&&x>=rect.x&&x<=rect.z&&y>=rect.y&&y<=rect.w,'Portal clipped a visible sample')
      visible++
    }
  }
  assert.ok(visible>200&&culled>20&&partial>5)
})
