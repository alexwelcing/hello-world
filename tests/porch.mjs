import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {door} from '../src/den/door.js'
import {site,landform,SIZE} from '../src/plains/landform.js'
import {doorstep,threshold,footing,farm,parcels} from '../src/plains/settlement.js'
import {flora} from '../src/plains/earth.js'
import {seedHeads} from '../src/plains/brome.js'
import {batch} from '../src/plains/mesh.js'
import {homestead} from '../src/homestead.js'
import {worldToLocal,localToWorld,shell} from '../src/buildings/plan.js'

function close(a,b,eps=.00001){
  assert.ok(Math.abs(a-b)<eps,a+' differs from '+b)
}

function meshOf(world,i,j,lod,frame){
  const batcher=batch(0,0)
  for(const {g} of farm(batcher,world,i,j,lod))g.dispose()
  const geo=batcher.finish()
  geo.translate(-frame.x,-frame.y,-frame.z).rotateY(-frame.rotation)
  geo.scale(1/frame.scale,1/frame.scale,1/frame.scale)
  return new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}))
}

function release(o){
  o.traverse(t=>{t.material?.dispose();t.geometry?.dispose()})
}

function through(m,x,y){
  const ray=new T.Raycaster(new T.Vector3(x,y,.24),new T.Vector3(0,0,-1),0,.58)
  return ray.intersectObject(m,true).length
}

function model(type,seed,far,ground=()=>0){
  const mesh=batch(0,0)
  homestead({mesh,type,seed,ground,x:0,z:0,far})
  const g=mesh.finish()
  g.computeBoundingBox()
  return g
}

test('All farmhouse roof styles keep their profile and a clear central porch passage',()=>{
  for(let seed=0;seed<11;seed++){
    const near=model('house',seed,false),far=model('house',seed,true)
    close(near.boundingBox.max.y,far.boundingBox.max.y,.025)
    assert.ok(near.index.count/3<6000)
    assert.ok(far.index.count/3<600)
    const house=new T.Mesh(near,new T.MeshBasicMaterial({side:T.DoubleSide}))
    for(const x of [-.72,0,.72])for(const h of [.05,.37,.91,1.45]){
      const origin=new T.Vector3(x,site.floor+h,site.front+site.porch+.07)
      const ray=new T.Raycaster(origin,new T.Vector3(0,0,-1),0,site.porch+.42)
      assert.equal(ray.intersectObject(house).length,0)
    }
    release(house)
    far.dispose()
  }
})

test('Both pickup detail tiers seat all four tyres on uneven ground and rebuild identically',()=>{
  const ground=(x,z)=>.09*x-.053*z+.052*x*z
  const truck=far=>model('wagon',953452223,far,ground)
  const near=truck(false),far=truck(true),again=truck(false)
  assert.deepEqual(near.attributes.position.array,again.attributes.position.array)
  assert.deepEqual(near.attributes.pigment.array,again.attributes.pigment.array)
  for(const g of [near,far]){
    assert.ok(g.index.count/3<(g===far?600:2100))
    const points=g.attributes.position
    for(const x of [-.721,.721])for(const z of [-1.094,1.094]){
      let bottom=Infinity
      for(let i=0;i<points.count;i++){
        if(Math.abs(points.getX(i)-x)<.1&&Math.abs(points.getZ(i)-z)<.1)
          bottom=Math.min(bottom,points.getY(i))
      }
      // Slight tyre compression at the soil contact.
      close(bottom,ground(x,z)-.021)
    }
  }
  for(const g of [near,far,again])g.dispose()
})

function* houses(world,count){
  for(let i=-19;i<20;i++)for(let j=4;j<35;j++){
    const plot=parcels(world,i,j).find(([type])=>type==='house')
    if(plot){
      yield {i,j,plot}
      if(!--count)return
    }
  }
  assert.fail('Missing generated frame houses')
}

test('The sill is the same local origin for the rooms, porch and camera',()=>{
  const world=landform(42)
  const plot=parcels(world,0,-1).find(([type])=>type==='house')
  assert.equal(site.width,shell.entry)
  assert.equal(site.height,shell.lintel)
  const f=doorstep(world)
  assert.deepEqual(f,threshold(world,[...plot]))
  const [x,y,z]=localToWorld(f,0,-.444,-2.23)
  close(x,4.61);close(z,-22.3);close(y,world.surface(x,z))
  for(const seed of [0,1,42,567,0x7fffffff]){
    const w=landform(seed),frame=doorstep(w)
    for(let x=-4.3;x<4.31;x+=.25)for(let z=-6.14;z<.01;z+=.25){
      const [u,y,v]=localToWorld(frame,x,0,z)
      assert.ok(w.surface(u,v)<y-.4)
      close(footing(w,x,z),0)
    }
  }
})

test('Near siding, shadow paint and trim leave the full opening clear. Distant doors are closed',()=>{
  const w=landform(42),plot=parcels(w,0,-1).find(([type])=>type==='house')
  for(const p of [{i:0,j:-1,plot},...houses(w,4)]){
    const f=threshold(w,p.plot)
    for(const lod of [0,1,2,3]){
      const m=meshOf(w,p.i,p.j,lod,f)
      for(const x of [-.778,-.53,0,.53,.778])for(const y of [.003,.189,.59,1.67,2.118]){
        assert.equal(through(m,x,y)>0,lod>1)
      }
      assert.ok(through(m,.793,1))
      assert.ok(through(m,-.793,1))
      assert.ok(through(m,0,2.132))
      release(m)
    }
  }
})

test('Hinged leaf rotates about the left jamb and occupies the negative Z side',()=>{
  const leaf=door(42),same=door(42),other=door(7)
  const mesh=leaf.root.children[0],g=mesh.geometry
  assert.equal(leaf.root.children.length,1)
  assert.ok(mesh.isMesh)
  assert.ok(g.index.count/3<3600)
  assert.deepEqual(g.attributes.pigment.array,same.root.children[0].geometry.attributes.pigment.array)
  assert.notDeepEqual(g.attributes.pigment.array,other.root.children[0].geometry.attributes.pigment.array)
  const hinge=mesh.position.clone()
  assert.ok(hinge.x<-.76&&hinge.x>-.78&&hinge.z<0)
  for(const t of [-1,0,.1,.25,.5,.75,.95,1,2]){
    leaf.pose(t)
    leaf.root.updateMatrixWorld()
    assert.deepEqual(mesh.position,hinge)
    if(t<=0){
      assert.ok(through(leaf.root,0,1.43))
      close(mesh.rotation.y,0)
    }else{
      const point=mesh.localToWorld(new T.Vector3(1.53,1,0))
      assert.ok(point.z<hinge.z)
      close(Math.hypot(point.x-hinge.x,point.z-hinge.z),1.53)
      if(t>=1){
        close(mesh.rotation.y,94*Math.PI/180)
        assert.ok(new T.Box3().setFromObject(leaf.root,true).max.x<-.64)
      }
    }
  }
  for(const obj of [leaf,same,other])release(obj.root)
})

test('Three treads and the bridge match the route across the creek for different seeds',()=>{
  for(const seed of [0,42,12345]){
    const w=landform(seed),f=doorstep(w),m=meshOf(w,0,-1,0,f)
    for(const x of [-.59,0,.59]){
      let last=0
      for(let k=0;k<=1050;k++){
        const z=k*.01,y=footing(w,x,z)
        assert.ok(Math.abs(y-last)<.016)
        last=y
      }
    }
    for(const z of [.24,1.08,1.995,2.345,2.695,5.83,6.44,7.53,8.2,9.13]){
      const down=new T.Raycaster(new T.Vector3(0,.35,z),new T.Vector3(0,-1,0),0,3)
      const [hit]=down.intersectObject(m)
      assert.ok(hit)
      close(hit.point.y,footing(w,0,z),.006)
    }
    for(const x of [-1.5,-.58,0,.58,1.5]){
      const [a,y,b]=localToWorld(f,x,footing(w,x,7.5),7.5)
      assert.ok(w.surface(a,b)<0)
      close(y,site.deck)
      for(let z=2.85;z<=10;z+=.05){
        const h=footing(w,x,z)
        const [u,Y,v]=localToWorld(f,x,h,z)
        assert.ok(w.surface(u,v)<=Y+.008)
        const ray=new T.Raycaster(new T.Vector3(x,h+.099,z),new T.Vector3(0,1,0),0,1.93)
        assert.equal(ray.intersectObject(m).length,0)
      }
    }
    release(m)
  }
})

test('Floor pads clear the soil and both grass passes respect the house and approach',()=>{
  const world=landform(42)
  for(const {i,j,plot} of houses(world,18)){
    const f=threshold(world,plot)
    for(let x=-4.3;x<=4.3;x+=.22)for(let z=-6.14;z<=1.82;z+=.22){
      const [u,y,v]=localToWorld(f,x,0,z)
      assert.ok(world.surface(u,v)<y)
    }
  }
  for(const {i,j,plot} of [{i:0,j:-1},{i:0,j:0},...houses(world,2)]){
    const f=plot?threshold(world,plot):doorstep(world)
    const m=batch(i*SIZE,j*SIZE)
    flora(m,world,i,j,0)
    for(const geo of [m.finish(),seedHeads(world,i,j)]){
      const p=geo.attributes.position.array
      for(let k=0;k<p.length;k+=3){
        const [x,,z]=worldToLocal(f,p[k]+i*SIZE,0,p[k+2]+j*SIZE)
        if(z>=-6.14&&z<=1.82)assert.ok(Math.abs(x)>4.3)
        if(z>1.82&&z<=(plot?4:10))assert.ok(Math.abs(x)>1.5)
      }
      geo.dispose()
    }
  }
})
