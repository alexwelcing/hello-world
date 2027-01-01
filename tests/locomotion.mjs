import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {instantiate} from '../engine/host.mjs'
import {landform,site,clamp} from '../src/plains/landform.js'
import {worldToLocal} from '../src/buildings/plan.js'
import {tracker} from '../src/roam/tracking.js'
import {gait} from '../src/locomotion.js'
import {measurements} from '../src/resident-geometry.js'
import {createResident} from '../src/residents.js'

test('stance anchors hold while climbing and reversing on a cross slope',()=>{
  const hill=(x,z)=>.12*x+.29*z
  for(const i of [0,1]){
    const m=measurements(i),g=gait(m)
    let prior,held=0,high=0
    for(let k=0;k<400;k++){
      const z=3*Math.sin(.011*k),x=z*.24
      const pose=g.solve({x,y:hill(x,z),z},.24,hill,1/60)
      assert.ok(pose.slope<-.2&&pose.bank>0)
      for(const [j,f] of pose.pads.entries()){
        const last=prior?.[j]
        if(f.planted&&last?.planted){
          assert.equal(f.wx,last.wx)
          assert.equal(f.wz,last.wz)
          held++
        }
        if(f.planted)assert.ok(Math.abs(f.y+hill(x,z)-m.pad-hill(f.wx,f.wz))<1e-8)
        high=Math.max(high,f.clearance)
      }
      prior=pose.pads.map(p=>({...p}))
    }
    assert.ok(held>650&&high>.075)
    const still=g.solve({x:5,y:2,z:3},0,()=>2,.05,0)
    assert.ok(still.pads.every(p=>p.planted&&Math.abs(p.y-m.pad)<1e-8))
  }
})

test('native walks keep the sightline clear and actual IK endpoints on their supports',async()=>{
  const c=await instantiate(readFileSync('engine/build/garden.wasm')),w=landform(42)
  const step=cmd=>{c.garden_step(cmd);c.garden_step(0);c.garden_step(0)}
  let frames=0,planted=0,maxError=0,jump=0,clearance=Infinity
  for(const seed of [42,8,17,115]){
    c.garden_init(seed,0)
    const residents=[0,1].map(i=>createResident(i,Int32Array.from({length:30},(_,j)=>c.garden_morph(i,j))))
    for(let id=1;id<=3;id++){
      const prev=[],lenses=residents.map((r,i)=>{const t=tracker();t.follow(i);return t})
      for(let n=0;n<2000;n++){
        step(n?0:54)
        const s=Int32Array.from({length:136},(_,i)=>c.garden_get(i))
        for(const [i,r] of residents.entries()){
          const st=lenses[i].track(w,s,.05,seed===115)
          const {cast,shot,open,ground}=st
          const eye=worldToLocal(st.site.frame,...shot.eye),[x,y,z]=eye,[a,b,d]=cast[i].pos
          assert.equal(st.site.id,id)
          assert.ok(Math.hypot(x-a,y-b-.7,z-d)>1.48)
          if(prev[i])jump=Math.max(jump,Math.hypot(x-prev[i][0],z-prev[i][2]))
          prev[i]=eye
          frames++
          const angle=open*94*Math.PI/180,m=Math.cos(angle),h=Math.sin(angle)
          for(let j=0;j<=24;j++){
            const t=j/24,u=x*(1-t)+t*a,v=z*(1-t)+t*d
            const hx=u+site.width/2-.007,hz=v+.168,q=clamp(hx*m-hz*h,0,site.width-.014)
            clearance=Math.min(clearance,Math.hypot(hx-q*m,hz+q*h)-.07)
            for(const wall of st.site.plan.walls){
              const dx=Math.max(0,Math.abs(u-wall.x)-wall.width/2)
              const dz=Math.max(0,Math.abs(v-wall.z)-wall.depth/2)
              clearance=Math.min(clearance,Math.hypot(dx,dz))
            }
          }
          r.root.position.fromArray(cast[i].pos)
          r.root.rotation.y=cast[i].yaw
          r.animate({ground,dt:.05,t:n*.05,walk:cast[i].walk,reduced:seed===115})
          for(const [j,p] of r.support.pose.pads.entries()){
            if(!p.planted)continue
            const tip=r.occluders[[0,1,4,5][j]]
            planted++
            maxError=Math.max(maxError,Math.hypot(tip.x-p.x,tip.y-p.y,tip.z-p.z))
          }
        }
      }
      step(55)
    }
    for(const r of residents)r.dispose()
  }
  console.log({frames,planted,maxError,jump,clearance})
  assert.ok(clearance>.05&&jump<.32)
  assert.ok(maxError<.001)
})
