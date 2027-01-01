// The two extra surface charts share the existing bind-coordinate attribute.
// A triangle crossing their boundary would switch materials mid-facet.
import assert from 'node:assert/strict'
import {createResident} from '../src/residents.js'
import {J,measurements,buildResidentGeometry} from '../src/resident-geometry.js'

for(const who of [0,1])for(const low of [false,true]){
  const g=buildResidentGeometry(measurements(who),low)
  const {chart,skin,kind}=g.attributes,tri=g.index.array
  const ends=new Set(),ears=new Set(),beams=new Set()
  for(let k=0;k<chart.count;k++){
    const x=chart.getX(k),y=chart.getY(k),z=chart.getZ(k)
    if(z<1.5)continue
    const bone=skin.getX(k)
    if(Math.round(kind.getX(k))===1){
      assert.equal(bone,J.head)
      if(kind.getX(k)>1)beams.add(kind.getX(k))
      assert.ok(Math.abs(x*x+y*y-1)<1e-6,'continuous circular horn coordinates')
      assert.ok(z>=2&&z<=3)
      if(z===2||z===3)ends.add(z)
    }else{
      assert.equal(kind.getX(k),2)
      assert.equal(z,2)
      assert.ok(y>=0&&y<=1&&Math.abs(x)<=1)
      ears.add(bone)
    }
  }
  assert.deepEqual(ends,new Set([2,3]))
  assert.deepEqual(ears,new Set(J.ear))
  assert.deepEqual(beams,new Set([1.125,1.25]))
  for(let k=0;k<tri.length;k+=3){
    for(const corner of [1,2]){
      const a=tri[k],b=tri[k+corner]
      assert.equal(kind.getX(a),kind.getX(b))
      assert.equal(chart.getZ(a)>=1.5,chart.getZ(b)>=1.5)
    }
  }
  console.log('PASS coat charts',who?'Brin':'Pip',low?'low':'high',tri.length/3,'triangles')
  g.dispose()
}


// A late habit, a detail-tier change and loading an earlier history must
// all preserve the underlying body. Check every subset of the eight bits.
for(const who of [0,1]){
  const m=measurements(who)
  const raw=[...m.z.map(n=>n*1000),...m.sockets]
  const plain=createResident(who,raw),marked=createResident(who,[...raw,255])
  const cuffs=r=>r.mesh.material.uniforms.cuffs.value.toArray()
  assert.deepEqual(cuffs(marked),[2,2,2,2])
  for(const low of [false,true]){
    for(const r of [plain,marked])r.setLowDetail(low)
    for(let mask=0;mask<256;mask++){
      marked.setHabits(mask)
      const n=mask.toString(2).replaceAll('0','').length
      assert.deepEqual(cuffs(marked),[0,2,4,6].map(i=>Math.min(2,Math.max(0,n-i))))
      assert.deepEqual(cuffs(plain),[0,0,0,0])
      assert.equal(plain.mesh.geometry,marked.mesh.geometry)
    }
  }
  marked.setHabits()
  assert.deepEqual(cuffs(marked),cuffs(plain))
  plain.dispose();marked.dispose()
}
