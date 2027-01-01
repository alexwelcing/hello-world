// The two extra surface charts share the existing bind-coordinate attribute.
// A triangle crossing their boundary would switch materials mid-facet.
import assert from 'node:assert/strict'
import {J,measurements,buildResidentGeometry} from '../src/resident-geometry.js'

for(const who of [0,1])for(const low of [false,true]){
  const g=buildResidentGeometry(measurements(who),low)
  const {chart,skin,kind}=g.attributes,tri=g.index.array
  const ends=new Set(),ears=new Set()
  for(let k=0;k<chart.count;k++){
    const x=chart.getX(k),y=chart.getY(k),z=chart.getZ(k)
    if(z<1.5)continue
    const bone=skin.getX(k)
    if(kind.getX(k)===1){
      assert.equal(bone,J.head)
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
