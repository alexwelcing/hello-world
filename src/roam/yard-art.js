// Bodies and goods are read-only samples from the same road as the pair.
// Everything here stays in survey metres, including on the reverse leg.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {createHost} from '../households/actors.js'
import {tailor,J,sides,ink,linen,brass} from '../traders/forge.js'
import {colony} from './rattleback.js'
import {yardSite,freightCrate,striker,looseFruit} from './yard-fittings.js'
import {yardPrints,turnout,grit} from './yard-prints.js'

const {sin,cos,atan2,hypot,min,max,exp}=Math
const clamp=x=>min(1,max(0,x))
const blend=(a,b,t)=>a+(b-a)*t

// Fit the same work clothes and articulated hands as the farm workers.
// Sew job-specific pieces into the original skin, keeping one draw each.
function guard(id){
  const seed=[92102,92105,92104][id]
  const actor=createHost({seed,role:[2,1,0][id]})
  const g=tailor(seed),original=actor.mesh.geometry
  const w=original.attributes.position,links=original.attributes.link
  let shoulder=0
  for(let k=0;k<w.count;k++)if(links.getX(k)===J.hand+1)shoulder=max(shoulder,w.getX(k))
  shoulder-=.1
  if(id===0){
    g.set(J.cuff+1)
    g.loft(brass,[[.711,.105,.101,0,shoulder],[.799,.108,.111,0,shoulder]],10)
    g.loft(ink,[[.752,.11,.114,0,shoulder],[.767,.11,.114,0,shoulder]],10)
    g.rod(linen,[shoulder-.036,.766,.1],[shoulder+.013,.792,.1],.011,.005,4)
    g.set(J.head)
    for(const s of sides)g.rod(0xa54026,[.06*s,1.806,.203],[s*.296,1.772,.122],.053,.035,6)
  }else if(id===1){
    // Torn sacking, two lengths of faded red selvedge and a patch.
    for(const s of sides){
      g.set(J.sleeve+(s>0?1:0))
      g.loft(0xcaa26c,[[1.024,.163,.173,0,s*shoulder],[1.227,.18,.184,0,s*shoulder],
        [1.315,.128,.136,0,s*(shoulder-.043)]],8)
      g.loft(0x99412c,[[1.048,.165,.177,0,s*shoulder],[1.083,.17,.18,0,s*shoulder]],8)
      g.set(J.body)
      g.poly(0xd8af73,[s*.203,1.238,.181],[s*.404,1.209,.081],[s*.273,.688,.199],[s*.052,.625,.294])
      g.rod(0x903728,[s*.183,1.146,.242],[s*.087,.657,.297],.018,.025,4)
    }
  }else{
    g.set(J.body)
    for(const s of sides){
      g.rod(0xa57045,[.224,1.243,s*.172],[-.295,.79,s*.225],.076,.06,6)
      g.rod(linen,[.204,1.227,s*.223],[-.268,.814,s*.27],.019,.021,4)
      g.box(brass,-.067,.998,s*.281,.144,.077,.028,.69)
      g.set(J.cuff+(s>0?1:0))
      g.loft(linen,[[.757,.098,.109,0,s*shoulder],[.826,.101,.109,0,s*shoulder]],7)
      g.set(J.body)
    }
  }
  const gear=g.finish(),combined=mergeGeometries([original,gear])
  combined.boundingSphere=original.boundingSphere.clone()
  actor.mesh.geometry=combined
  original.dispose();gear.dispose()
  actor.root.name=['Watch · brass cuff','Brace · split sack','Hauler · tow strap'][id]
  actor.mesh.scale.x*=[.95,1.32,1.08][id]
  actor.mesh.scale.z*=[1,1.15,1][id]
  return actor
}

function work(actor,b,time,dt,reduced,light,seek){
  const alert=b.phase===2||b.phase===3,charge=b.phase===4,haul=b.phase===5
  const lift=alert?clamp((b.age+1)/6):0
  const recoil=b.recoil
  actor.root.position.set(b.x,b.y,b.z)
  actor.root.rotation.set(-.063*lift+.212*charge-.347*recoil,b.yaw,.124*b.twist*recoil,'YXZ')
  actor.pose({time,dt,reduced,light,speed:b.speed,walking:b.speed>.1,
    action:haul?8:alert?6:charge?2:0,seek})
  // Cock the arm, lean into the shove, or reach for the crate. These are
  // presentation-only hinges. Only the native charge can break a grip.
  const bones=actor.uniforms.palette.value
  const angle=haul?.98:charge?1.34:b.phase===3?1.27*lift:.68*recoil
  if(angle)for(const side of [0,1]){
    armRotation.makeRotationX(-angle*(1+(side?1:-1)*recoil*.34)).setPosition(0,1.185,0).multiply(offset.makeTranslation(0,-1.185,0))
    for(const j of [J.sleeve,J.cuff,J.hand])bones[j+side].premultiply(armRotation)
  }
}
const armRotation=new T.Matrix4(),offset=new T.Matrix4()

export function yardArt(ground,plains){
  const root=new T.Group()
  root.name='Clatter Yard'
  function prop(name,geometry){
    const mesh=new T.Mesh(geometry,plains.propMaterial)
    mesh.name=name
    root.add(mesh)
    return mesh
  }
  const herd=colony(),workers=[0,1,2].map(guard)
  const chain=prop('Striker',striker()),crate=prop('Disputed crate',freightCrate()),lure=prop('Lure',looseFruit())
  const prints=yardPrints(plains.backplate),tracks=grit()
  root.add(herd.troop,prints.root,tracks.dust,turnout(plains),...workers.map(a=>a.root))
  const bodies=Array.from({length:27},(_,i)=>({stride:i*2.41,yaw:0}))
  let old,previous,sub=0
  function draw(s,clock,dt,reduced){
    // The caller sets the local origin before this first ground query.
    if(!old){
      prop('Hurdles, plowshare, dray and canvas',yardSite(ground))
      lure.position.set(16,ground(16,23.5)+.006,23.5)
    }
    const seek=!old||old[0]>s[0]||old[0]+1<s[0]||old[979]!==s[979]
    if(seek||s[0]!==old[0]){
      previous=seek?s:old
      sub=seek||reduced?1:0
    }else sub=min(1,sub+dt*20)
    old=s
    const sample=k=>blend(previous[k],s[k],sub)*.001
    // A seized lot has fed the crew. Slide the boards between the dray's
    // wheels, inside its existing 14..18 by 6..9 contact footprint.
    // The same draw loses the fruit and remains untargetable on retrace.
    const spent=s[986]===4
    const x=spent?15.91:sample(987),z=spent?8.43:sample(988)
    crate.visible=s[986]<3||spent
    crate.geometry.setDrawRange(0,spent?crate.geometry.userData.empty:crate.geometry.index.count)
    crate.position.set(x,ground(x,z)+.01+(spent?0:sample(993)),z)
    if(spent||s[986]===0){
      // Settle the slats on the local grade once support is restored.
      crate.rotation.set(ground(x,z-.5)-ground(x,z+.5),0,ground(x+.5,z)-ground(x-.5,z))
    }else crate.rotation.set(0,0,0)
    lure.visible=s[985]>0
    const alarm=s[984]>0&&!reduced?.71*exp(-s[984]*.066)*sin(s[984]*.72):0
    if(s[983]){
      chain.position.set(10.071,ground(10.25,18.55)+1.46,18.77)
      chain.rotation.set(0,0,alarm)
    }else{
      chain.position.set(9.78,ground(9.78,18.75)+.066,18.75)
      chain.rotation.set(0,.84,-Math.PI*.5)
    }
    const light=plains.light
    prints.begin(light)
    for(let j=0;j<bodies.length;j++){
      const i=j+2,k=1000+10*i,b=bodies[j],vx=s[k+2],vz=s[k+3]
      b.x=sample(k);b.z=sample(k+1);b.y=ground(b.x,b.z)
      const wasReeling=b.phase===6
      b.phase=s[k+4];b.age=s[k+5];b.hit=min(s[k+8],11)
      // The stored aim faces the source throughout recoil. The first
      // compression and weaker rebound decay on the simulation clock.
      const reel=b.phase===6,age=max(0,b.age-1+sub)
      b.speed=reel?0:hypot(vx,vz)*.02
      b.recoil=reel?(reduced?.22:1)*(b.hit?1:.54)*exp(-age*.19)*(1+.4*sin(age*.77)):0
      const aim=b.phase===3||b.phase===4||reel
      const ax=s[1290+2*i],az=s[1291+2*i]
      const turn=atan2(ax||0,az||0)
      if(seek||!wasReeling)b.twist=sin(turn-b.yaw)>=0?1:-1
      if(seek||aim||reduced)b.yaw=turn
      else b.yaw+=atan2(sin(turn-b.yaw),cos(turn-b.yaw))*(1-exp(-dt*13))
      if(seek||reduced)b.stride=j*2.41
      else b.stride=(b.stride+dt*(2.13+min(20,b.speed*10)))%(2*Math.PI)
      if(j<3)work(workers[j],b,clock,dt,reduced,light,seek)
      else herd.set(j-3,b,reduced)
      prints.body(b,j<3)
    }
    prints.finish(s,ground,crate)
    tracks.update(bodies,s,sub,ground,light,reduced)
    herd.paint(light)
  }
  function dispose(){
    root.removeFromParent()
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose()
      o.geometry?.dispose()
      if(o.material&&o.material!==plains.propMaterial)o.material.dispose()
    })
  }
  return {root,draw,dispose}
}
