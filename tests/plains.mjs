// Run independently with node --test tests/plains.mjs. Exercise the buffers
// handed to WebGL, including quantization and the tile-local origin.
import test from 'node:test'
import assert from 'node:assert/strict'
import {RepeatWrapping} from 'three'
import {landform,stream,SIZE} from '../src/plains/landform.js'
import {pigment} from '../src/plains/paint.js'
import {seedHeads} from '../src/plains/brome.js'
import {lane} from '../src/plains/lines.js'
import {batch,partitions,vertexBytes} from '../src/plains/mesh.js'
import {land,soil,flora,roadCode} from '../src/plains/earth.js'
import {farm} from '../src/plains/settlement.js'
import {streamGrid,cell,key} from '../src/plains/stream.js'
import {homestead,footprint} from '../src/homestead.js'

const levels=[0,1,2,3]
const world=landform(42)
function sameGeometry(a,b){
  const bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength)
  for(const prop of ['position','pigment']){
    assert.ok(bytes(a.attributes[prop].array).equals(bytes(b.attributes[prop].array)),prop)
  }
  assert.ok(bytes(a.index.array).equals(bytes(b.index.array)),'index')
}

function checkGeometry(g,terrain=false){
  const p=g.attributes.position.array,c=g.attributes.pigment.array,I=g.index.array
  assert.ok(p instanceof Float32Array && c instanceof Uint8Array)
  assert.equal(c.length*3,p.length*4)
  assert.equal(I.length%3,0)
  assert.ok(I.length>0)
  assert.ok(p.every(Number.isFinite))
  assert.ok(Number.isFinite(g.boundingSphere.radius))
  let area=0
  for(let k=0;k<I.length;k+=3){
    const a=3*I[k],b=3*I[k+1],d=3*I[k+2]
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
    const u=p[d]-p[a],v=p[d+1]-p[a+1],w=p[d+2]-p[a+2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    if(!(nx*nx+ny*ny+nz*nz>0))assert.fail('Invalid or collapsed triangle '+k/3)
    if(terrain){
      if(!(ny>0))assert.fail('Downward or vertical land triangle '+k/3)
      area+=ny
    }
  }
  if(terrain)assert.equal(area,2*SIZE*SIZE)
}

test('Watersheds and cell random streams reproduce independently of visit and layer order',()=>{
  const samples=(w,i,j,l)=>Array.from({length:64},w.random(i,j,l))
  const a=samples(world,-317,22,7),b=samples(world,-317,22,8)
  assert.ok(a.every(u=>u>=0&&u<1))
  assert.notDeepEqual(a,b)
  assert.notDeepEqual(a,samples(world,-316,22,7))
  assert.notDeepEqual(a,samples(landform(41),-317,22,7))
  const again=landform(42)
  assert.deepEqual(b,samples(again,-317,22,8))
  assert.deepEqual(a,samples(again,-317,22,7))
  for(const net of [-402,-1,0,1,611])for(const z of [-39995.4,-1,0,3.75,621405.5]){
    const [x,radius]=world.channel(z,net)
    assert.ok(radius>0)
    assert.deepEqual(again.row(x,z),[x,radius])
    assert.ok(world.surface(x,z)<0)
    assert.ok(world.surface(x+radius+2,z)>0)
    assert.equal(again.surface(x+4,z),world.surface(x+4,z,world.row(x+4,z)))
    const [next,width]=world.channel(z,net+1)
    assert.ok(x+radius<next-width)
  }
})

// Read perimeter segments through actual indices. A vertex present in a
// buffer but skipped by a triangle would leave a T-junction at grazing angles.
function edges(i,j,lod){
  const m=batch(i*SIZE,j*SIZE)
  land(m,world,i,j,lod)
  const g=m.finish()
  checkGeometry(g,true)
  const p=g.attributes.position.array,c=g.attributes.pigment.array,I=g.index.array
  const half=SIZE/2,out={west:[],east:[],north:[],south:[]}
  function interval(side,a,b,axis){
    if(p[3*a+axis]>p[3*b+axis])[a,b]=[b,a]
    assert.equal(p[3*b+axis]-p[3*a+axis],SIZE/128)
    side.push([a,b])
  }
  for(let k=0;k<I.length;k+=3)for(let t=0;t<3;t++){
    const a=I[k+t],b=I[k+(t+1)%3]
    const x=p[a*3],z=p[a*3+2]
    if(Math.abs(x)===half&&p[b*3]===x)interval(x<0?out.west:out.east,a,b,2)
    if(Math.abs(z)===half&&p[b*3+2]===z)interval(z<0?out.north:out.south,a,b,0)
  }
  for(const [name,segments] of Object.entries(out)){
    const axis=name==='west'||name==='east'?2:0
    assert.equal(segments.length,128)
    segments.sort(([a],[b])=>p[a*3+axis]-p[b*3+axis])
    out[name]=segments.map(([a,b],k)=>{
      assert.equal(p[a*3+axis],-half+k*SIZE/128)
      return [a,b].map(t=>{
        const x=i*SIZE+p[3*t],z=j*SIZE+p[3*t+2],row=world.row(x,z)
        const y=world.surface(x,z,row),rgb=soil(world,x,z,row,y)
        const point=[x,p[3*t+1],z,c[4*t],c[4*t+1],c[4*t+2],c[4*t+3]]
        assert.deepEqual(point,[x,Math.fround(y),z,rgb>>>16,(rgb>>>8)&255,rgb&255,roadCode(world,x,z)])
        return point
      })
    })
  }
  g.dispose()
  return out
}

for(const [i,j] of [[0,0],[-4,-1],[524287,-1048583]]){
  test('Adjacent land shares height, colour and topology at every LOD pairing from '+key(i,j),()=>{
    const center=levels.map(l=>edges(i,j,l))
    const east=levels.map(l=>edges(i+1,j,l)),south=levels.map(l=>edges(i,j+1,l))
    for(const a of levels)for(const b of levels){
      assert.deepEqual(center[a].east,east[b].west)
      assert.deepEqual(center[a].south,south[b].north)
    }
  })
}

function detailedTile(){
  const m=batch(0,0)
  land(m,world,0,0,0)
  flora(m,world,0,0,0)
  const fans=farm(m,world,0,0,0)
  return [m.finish(),...fans.map(f=>f.g)]
}

test('The first tile and its wind wheels rebuild byte for byte after a distant visit',()=>{
  const home=detailedTile()
  assert.ok(home[0].attributes.position.count>65535)
  assert.ok(home[0].index.array instanceof Uint32Array)
  const m=batch(-512,608)
  land(m,world,-16,19,1)
  flora(m,world,-16,19,1)
  const fans=farm(m,world,-16,19,1)
  for(const g of [m.finish(),...fans.map(f=>f.g)]){
    checkGeometry(g)
    g.dispose()
  }
  const returned=detailedTile()
  assert.equal(home.length,returned.length)
  home.forEach((g,k)=>{
    checkGeometry(g)
    sameGeometry(g,returned[k])
    g.dispose()
    returned[k].dispose()
  })
})

test('Homesteads stay grounded and nondegenerate with independently sampled detail',()=>{
  for(const type of ['house','barn','mill','tree','fence','wagon']){
    const {width,depth}=footprint(type)
    assert.ok(width>0&&depth>0)
    for(const seed of [0,13,42,317,0xffffffff]){
      const x=17781344.57,z=-20791485.17,rotation=seed*.37,scale=.87
      let near
      for(const far of [false,true]){
        const mesh=batch(x,z),random=world.random(3,seed,8)
        homestead({mesh,type,random,x,z,ground:world.surface,rotation,scale,far})
        const reference=world.random(3,seed,8)
        reference()
        assert.equal(random(),reference())
        const g=mesh.finish()
        checkGeometry(g)
        g.computeBoundingBox()
        assert.ok(g.boundingBox.min.y<world.surface(x,z)+.15)
        if(far)assert.ok(g.index.count<near/2)
        else{
          near=g.index.count
          assert.ok(near<8000*3)
        }
        g.dispose()
      }
    }
  }
})

test('Animated pump wheel origin, scale and yaw reconstruct the static geometry',()=>{
  const x=68966.414,z=-445663.78,rotation=-1.236,scale=.711
  const config={type:'mill',x,z,ground:world.surface,seed:812,rotation,scale}
  const all=batch(x,z),tower=batch(x,z),fanMesh=batch(0,0)
  homestead({...config,mesh:all})
  const pose=homestead({...config,mesh:tower,fanMesh})
  const a=all.finish(),b=tower.finish(),c=fanMesh.finish()
  checkGeometry(c)
  assert.equal(a.index.count,b.index.count+c.index.count)
  const full=a.attributes.position.array,wheel=c.attributes.position.array
  assert.equal(full.length,b.attributes.position.array.length+wheel.length)
  const [X,Y,Z]=pose.hub,cos=Math.cos(pose.rotation)*pose.scale,sin=Math.sin(pose.rotation)*pose.scale
  for(let k=0;k<wheel.length;k+=3){
    const p=full.length-wheel.length+k
    assert.ok(Math.abs(full[p]-(X-x+wheel[k]*cos+wheel[k+2]*sin))<.000002)
    assert.ok(Math.abs(full[p+1]-(Y+wheel[k+1]*pose.scale))<.000002)
    assert.ok(Math.abs(full[p+2]-(Z-z+wheel[k+2]*cos-wheel[k]*sin))<.000002)
  }
  for(const g of [a,b,c])g.dispose()
})

test('Survey grid bounds work and reclaims every resource during reversals and teleports',()=>{
  const active=new Set(),reach=4,limit=(reach*2+1)**2
  let created=0,relocated=0,retired=0
  function build(i,j,lod){
    const value={i,j,lod}
    created++
    active.add(value)
    // A replacement is made before the current tile is retired.
    assert.ok(active.size<=limit+1)
    return value
  }
  function retire(value){
    assert.ok(active.delete(value),'retire a live resource exactly once')
    retired++
  }
  function relocate(value,x,z){
    assert.ok(active.has(value))
    value.x=x
    value.z=z
    relocated++
  }
  const grid=streamGrid({build,retire,relocate,reach})
  assert.equal(cell(-SIZE/2),0)
  assert.equal(cell(-SIZE/2-.001),-1)
  assert.equal(cell(SIZE/2),1)
  function move(i,j,full=false){
    const before=grid.stats(),count=relocated
    const survivors=[...active].filter(t=>Math.max(Math.abs(t.i-i),Math.abs(t.j-j))<=reach)
    assert.equal(grid.focus(i*SIZE,j*SIZE),true)
    assert.equal(grid.x,i*SIZE)
    assert.equal(grid.z,j*SIZE)
    assert.equal(relocated-count,survivors.length)
    assert.equal(active.size,survivors.length)
    assert.equal(grid.focus(i*SIZE-.1,j*SIZE+.1),false)
    assert.equal(relocated-count,survivors.length)
    const n=grid.pump(full?Infinity:0)
    const stats=grid.stats()
    assert.equal(created-before.builds,n)
    assert.equal(relocated-count,survivors.length+n)
    assert.equal(created,stats.builds)
    assert.equal(retired,stats.evictions)
    assert.equal(created-retired,stats.live)
    assert.equal(active.size,stats.live)
    assert.equal(stats.limit,limit)
    assert.ok(stats.live<=limit&&stats.pending<=limit)
    if(full){
      assert.equal(stats.pending,0)
      assert.equal(stats.live,limit)
      assert.equal(grid.pump(),0)
    }
    for(const [id,{i:a,j:b,lod,value}] of grid.live){
      assert.equal(id,key(a,b))
      assert.ok(active.has(value))
      assert.equal(value.i,a)
      assert.equal(value.j,b)
      assert.equal(value.lod,lod)
      assert.equal(value.x,(a-i)*SIZE)
      assert.equal(value.z,(b-j)*SIZE)
      assert.ok(Math.max(Math.abs(a-i),Math.abs(b-j))<=reach)
      const d=(a-i)**2+(b-j)**2
      if(full||d<=2)assert.equal(lod,d===0?0:d<=2?1:d<=8?2:3)
    }
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      assert.ok(grid.live.has(key(i+u,j+v)),'nearest cells ready in first pump')
    }
  }
  move(0,0,true)
  const initial=[...grid.live].map(([id,t])=>[id,t.lod])
  move(1,0,true)
  move(-1,1,true)
  for(let k=0;k<=20;k++)move(2*k,0-k)
  for(let k=19;k>=0;k--)move(2*k,0-k)
  move(-1093456,507609)
  move(903226,-1093872,true)
  move(0,0,true)
  assert.deepEqual([...grid.live].map(([id,t])=>[id,t.lod]),initial)
  move(1111,-888)
  assert.ok(grid.stats().pending>0)
  grid.dispose()
  grid.dispose()
  assert.equal(grid.pump(),0)
  assert.equal(grid.live.size,0)
  assert.equal(active.size,0)
  assert.equal(retired,created)
})

test('The closer index bins retain every oriented triangle without cloning vertex data',()=>{
  const m=batch(0,0)
  land(m,world,0,0,0)
  const g=m.finish(),set=partitions(g,null,true)
  assert.equal(set.children.length,16)
  const expected=new Set()
  const visit=(I,cb)=>{
    for(let i=0;i<I.length;i+=3)cb(I[i]+','+I[i+1]+','+I[i+2])
  }
  visit(g.index.array,s=>expected.add(s))
  for(const {geometry:part} of set.children){
    assert.equal(part.attributes.position,g.attributes.position)
    assert.equal(part.attributes.pigment,g.attributes.pigment)
    visit(part.index.array,s=>assert.ok(expected.delete(s)))
  }
  assert.equal(expected.size,0)
  assert.equal(vertexBytes([set]),g.index.array.byteLength+16*g.attributes.position.count)
})

test('A watershed has two parallel tracks per lane and no spurious lane at a divide',()=>{
  for(const z of [-12345,-615,0,177,98451]){
    for(let x=-460;x<460;x+=4){
      const a=roadCode(world,x,z)-132,b=roadCode(world,x+4,z)-132
      if(a*b<=0){
        const net=Math.round(x/228)
        assert.ok([-1,1].some(dir=>Math.abs(lane(world,net,dir,z)-x-2)<2.05))
      }
    }
  }
})

test('Wind-blown grain is reconstructible and carries root and tip weights',()=>{
  const g=seedHeads(world,0,0)
  sameGeometry(g,seedHeads(landform(42),0,0))
  checkGeometry(g)
  const h=g.attributes.pigment
  assert.ok(h.array.some((v,i)=>i%4===3&&v===0))
  assert.ok(h.array.some((v,i)=>i%4===3&&v>70))
})

test('The drying clay plate wraps continuously and preserves the seeded RGB field',()=>{
  const tile=pigment(42),{data,width,height}=tile.image,rng=stream(42)
  assert.equal(width,256)
  assert.equal(height,width)
  assert.equal(tile.wrapS,RepeatWrapping)
  assert.equal(tile.wrapT,RepeatWrapping)
  const seam=(x,y)=>data[4*((y%height)*width+x%width)+3]
  let jumps=0,fissures=0
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    // Alpha replaces the fourth sample, preserving all subsequent RGB.
    const k=4*(y*width+x)
    for(let j=0;j<3;j++)assert.equal(data[k+j],Math.floor(rng()*256))
    rng()
    const d=seam(x,y)
    if(d<53)fissures++
    jumps=Math.max(jumps,Math.abs(d-seam(x+1,y)),Math.abs(d-seam(x,y+1)))
  }
  // Each distance changes by at most one pixel. Their difference,
  // scaled by 485 per 16 pixels, is bounded even across the wrap.
  assert.ok(jumps<=Math.ceil(2*485/16))
  assert.ok(fissures>0&&fissures<width*height/2)
  tile.dispose()
})
