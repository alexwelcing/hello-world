// A matching pair of oilcloth panniers, one draw for the loaded courier.
// The flaps carry the same three strokes as a witnessed delivery.
import {Mesh} from 'three'
import {batch,blend} from '../plains/mesh.js'
import {bench} from '../plains/merchandise.js'
import {J,SCALE} from '../resident-geometry.js'

function bags(){
  const m=batch(0,0),{box}=bench(m,0,0,0)
  const canvas=0xb6814d,leather=0x572d1b,ink=0x311f16,cream=0xffe5a3
  for(const s of [-1,1]){
    // Tapered, slightly bulging sides. The buckle falls below the flap.
    const P=(x,y,z)=>[x*s,y,z-.095]
    const edge=(h,r)=>[P(.125,h,-r),P(.316,h,-r),P(.336,h,-r+.052),
      P(.343,h,0),P(.336,h,r-.052),P(.316,h,r),P(.125,h,r)]
    const bottom=edge(.433,.126),top=edge(.702,.151)
    for(let i=0;i<6;i++){
      m.quad(bottom[i],bottom[i+1],top[i+1],top[i],blend(canvas,ink,[.37,.14,.06,.16,.21,.29][i]))
      m.tri(bottom[i],bottom[i+1],P(.23,.427,0),leather)
      m.tri(top[i],top[i+1],P(.225,.742,0),canvas)
    }
    m.quad(P(.117,.78,-.147),P(.117,.78,.147),P(.352,.703,.161),P(.352,.703,-.161),0xcd9c62)
    const strip=(z,h,w,d,c,x)=>m.quad(P(x,h,z),P(x,h,z+d),P(x,h+w,z+d),P(x,h+w,z),c)
    strip(-.161,.565,.138,.322,0x9f5b38,.352)
    strip(-.161,.566,.016,.322,leather,.354)
    strip(-.027,.478,.14,.054,leather,.355)
    strip(-.039,.508,.056,.078,0xdeb76a,.358)
    strip(-.027,.519,.034,.054,ink,.36)
    strip(-.094,.588,.106,.188,0x9d3926,.357)
    for(let j=0;j<3;j++){
      const z=-.074+.052*j
      m.quad(P(.36,.603,z),P(.36,.603,z+.018),P(.36,.676,z+.055),P(.36,.676,z+.037),cream)
    }
  }
  for(const z of [-.199,.013]){
    box(0,.781,z,.3,.046,.037,leather)
    for(const s of [-1,1])m.quad([s*.141,.828,z-.019],[s*.141,.828,z+.019],
      [s*.342,.716,z+.019],[s*.342,.716,z-.019],leather)
  }
  return m.finish()
}

// Decode the same dual quaternion as the skinned coat. Attaching to the
// spine instead of the scene root keeps straps seated through a jump or
// crouch, even when Pip and Brin change size, turn or cross a threshold.
export function freightPack(material){
  let bag
  function hide(){if(bag)bag.removeFromParent()}
  function fit(resident){
    if(!bag){
      bag=new Mesh(bags(),material)
      bag.name='Courier panniers'
    }
    if(bag.parent!==resident.root)resident.root.add(bag)
    const {qr,qd}=resident.mesh.material.uniforms
    const q=qr.value[J.body],d=qd.value[J.body]
    bag.scale.setScalar(SCALE*resident.measurements.size)
    bag.quaternion.copy(q)
    bag.position.set(q.w*d.x-d.w*q.x+q.y*d.z-q.z*d.y,
      q.w*d.y-d.w*q.y+q.z*d.x-q.x*d.z,
      q.w*d.z-d.w*q.z+q.x*d.y-q.y*d.x).multiplyScalar(2*SCALE)
  }
  return {fit,hide}
}
