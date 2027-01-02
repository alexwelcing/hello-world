// Bake contact geometry from the same rigid-link skins the game draws.
// The renderer uses metres in a +Z forward bind pose. FTLC uses integer mm.
// Colour, facial expression, and the travelling kerchief never add mass.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {Vector3} from 'three'
import {collect} from './wild.mjs'
import {skin} from '../src/wild/skin.js'

const output=new URL('../engine/wild_shapes.inc',import.meta.url)
const maxBalls=56
const mm=x=>Math.round(x*1000)
const point=v=>new Vector3().fromArray(v).multiplyScalar(1000)

// Every call to loft/oval/rod in forge.js makes an indexed closed solid.
// The first ribbon triangle spans one ring. Each end has its own cap
// centre. Reject open decorations such as eyelashes, hair and cloth.
function solids(geometry){
  const {position,link}=geometry.attributes,index=geometry.index.array
  const roots=Array.from({length:position.count},(_,i)=>i)
  const root=i=>roots[i]===i?i:roots[i]=root(roots[i])
  for(let k=0;k<index.length;k+=3){
    const a=root(index[k]),b=root(index[k+1]),c=root(index[k+2])
    roots[a]=roots[b]=roots[c]=Math.min(a,b,c)
  }
  const triangles=new Map()
  for(let k=0;k<index.length;k+=3){
    const first=root(index[k])
    if(!triangles.has(first))triangles.set(first,[])
    triangles.get(first).push(index[k],index[k+1],index[k+2])
  }
  const out=[]
  for(const [first,faces] of triangles){
    const count=Math.max(...faces)-first+1,n=faces[2]-first
    if(n<3||count<2*n+2||(count-2)%n||faces.length!==6*(count-2))continue
    const vertices=Array.from({length:count},(_,i)=>new Vector3().fromBufferAttribute(position,first+i).multiplyScalar(1000))
    const a=vertices.at(-2),b=vertices.at(-1)
    const r=a.distanceTo(vertices[0]),s=b.distanceTo(vertices[count-2-n])
    // Two-row horizontal lofts (e.g. a beak) can be elliptical.
    const rod=count===2*n+2&&vertices.slice(0,n).every(v=>Math.abs(v.distanceTo(a)-r)<.01)
    out.push({link:link.getX(first),vertices,faces:faces.map(i=>i-first),rod,a,b,r,s})
  }
  return out
}

// Interior sampling on the shell's own half spaces. Keep the actual
// sloping facets so a long muzzle does not become a head-sized sphere.
function fill({vertices,faces,link},put){
  const lo=vertices[0].clone(),hi=lo.clone()
  for(const v of vertices){lo.min(v);hi.max(v)}
  const size=hi.clone().sub(lo)
  if(Math.min(size.x,size.y,size.z)<35)return
  const planes=[]
  for(let k=0;k<faces.length;k+=3){
    const a=vertices[faces[k]],b=vertices[faces[k+1]],c=vertices[faces[k+2]]
    const u=b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    if(!u.lengthSq())continue
    const bottom=Math.min(a.y,b.y,c.y),top=Math.max(a.y,b.y,c.y)
    if(top-bottom<.01)continue
    planes.push({u,d:u.dot(a),bottom,top,inv:1/Math.hypot(u.x,u.z)})
  }
  const axis=d=>d>480?11:d>250?7:3
  const nx=axis(size.x),ny=axis(size.y),nz=axis(size.z)
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
    const p=new Vector3(lo.x+(i+.5)*size.x/nx,lo.y+(j+.5)*size.y/ny,lo.z+(k+.5)*size.z/nz)
    let r=Math.min(p.y-lo.y,hi.y-p.y)
    for(const {u,d,bottom,top,inv} of planes){
      if(r<15)break
      if(p.y+r<bottom||p.y-r>top)continue
      const gap=d-u.dot(p)
      if(gap>=r)continue
      // A facet only constrains its own strip of the loft. Clip to
      // that strip where the profile curves inward (e.g. an owl).
      const y=p.y+u.y*gap
      const dy=Math.min(top,Math.max(bottom,y))-p.y
      r=Math.min(r,gap<0&&bottom<=p.y&&p.y<=top?0:
        y>=bottom&&y<=top?gap:Math.hypot(dy,Math.max(0,(gap-u.y*dy)*inv)))
    }
    if(r>=15)put(link,p,Math.min(r+12,r*1.13))
  }
}

// Mirror paired anatomy so a nearly tied fit cannot favour one side.
function reflected(link){
  if(link===4||link===5||link>=6&&link<=17)return link^1
  if(link>=21)return ((link-1)^1)+1
  return link
}
function fit(card){
  const {m,geometry,legs}=skin(card,500)
  const pieces=solids(geometry),pool=[],balls=[]
  function put(link,p,r,weight=1){
    if(p.x<-.01)return
    if(p.x<.01)p.x=0
    pool.push({link,p,r,weight,gap:Infinity})
  }
  // Score new centres against uncovered space. Different links may
  // separate during a pose, so allow a little overlap at their seams.
  function keep({link,p,r}){
    balls.push({link,p,r})
    for(const q of pool){
      const depth=q.p.distanceTo(p)-r+(link===q.link?0:5)
      q.gap=Math.min(q.gap,depth)
    }
  }
  function take(q){
    if(q.chosen)return
    q.chosen=true
    keep(q)
    if(q.p.x>0)keep({link:reflected(q.link),p:new Vector3(-q.p.x,q.p.y,q.p.z),r:q.r})
  }
  // In a folded bird wing and tail the short shafts carry layers of
  // feather blades. Sample their centre lines, leaving the tips soft.
  const {link:joints,position}=geometry.attributes
  function vertices(link){
    const v=[]
    for(let i=0;i<position.count;i++)if(joints.getX(i)===link)
      v.push(new Vector3().fromBufferAttribute(position,i).multiplyScalar(1000))
    return v
  }
  if(m.bird&&!m.bat){
    for(const link of [18,24]){
      const pts=vertices(link)
      const axis=link===18?'z':'x'
      const lo=Math.min(...pts.map(v=>v[axis])),hi=Math.max(...pts.map(v=>v[axis]))
      for(let i=1;i<5;i++){
        const at=lo+(hi-lo)*i/6
        const near=pts.filter(v=>Math.abs(v[axis]-at)<(hi-lo)/8)
        if(!near.length)continue
        const p=near.reduce((a,b)=>a.add(b),new Vector3()).divideScalar(near.length)
        if(link===18)p.x=0
        put(link,p,link===18?28:27,1.09)
      }
    }
  }
  if(m.armadillo||m.tortoise||m.boar){
    // Closed muscle lies underneath open overlapping armour plates.
    const pts=vertices(0).filter(p=>Math.abs(p.x)<100&&p.y>mm(m.hip)+205)
    for(let z=-260;z<=260;z+=130){
      const band=pts.filter(p=>Math.abs(p.z-z)<90).map(p=>p.y).sort((a,b)=>a-b)
      if(band.length<3)continue
      const top=band[Math.floor(band.length*.51)]-8
      const r=Math.min(160,(top-mm(m.hip))*.48)
      put(0,new Vector3(0,top-r,z),r,1.1)
    }
  }
  for(const solid of pieces){
    const {link,a,b,r,s,rod}=solid
    if(link>=6&&link<18)continue
    if(!rod){fill(solid,put);continue}
    if(Math.max(r,s)<24)continue
    const length=a.distanceTo(b)
    // Links carry many small decorative rods. Keep actual shafts rather
    // than a single solid mass in the empty space between them.
    const horn=link===2&&a.x>1&&Math.max(a.y,b.y)>mm(m.eye)+135
    const tusk=m.boar&&link===2&&a.x>0&&a.z>mm(m.head)+180
    const claw=m.mantis&&link>=21
    const beak=m.bird&&(link===2||link===3)&&a.x===0
    const extra=tusk||horn||claw||beak
    const weight=tusk?1.9:extra?1.3:link===1?1.15:1
    const quill=m.porcupine&&link>=21
    const n=Math.max(1,Math.ceil(length/Math.max(25,(r+s)*.46)))
    for(let i=0;i<n;i++){
      const t=(i+.5)/n
      const rad=Math.max(extra?12:10,(1-t)*r+t*s)
      const p=a.clone().lerp(b,t)
      const radius=quill?rad+3:extra?rad+2:m.skunk&&link===18?rad*.86:rad
      put(link,p,radius,quill?(1+.67*t):weight)
    }
  }
  // The upper and lower sockets also provide the axes for the IK bones.
  // Keep actual bone thickness, and favour a mid-shin over the toe tips.
  for(const [i,leg] of legs.entries()){
    const a=point(leg.top),b=point(leg.knee),c=point(leg.foot)
    const upper=pieces.find(p=>p.link===6+i&&p.rod)
    const shin=pieces.find(p=>p.link===10+i&&p.rod)
    const pad=pieces.find(p=>p.link===14+i&&!p.rod)
    const root=mm(leg.upper),lower=mm(leg.lower)
    const n=Math.min(3,Math.ceil(root/(2.1*upper.r)))
    for(let j=0;j<n;j++){
      const t=(j+.16)/n
      keep({link:6+i,p:a.clone().lerp(b,t),r:j===0?upper.r*1.10:upper.r*(1-t)+upper.s*t+4})
    }
    const count=Math.min(m.bird?7:3,Math.ceil(lower/(shin.r+shin.s+12)))
    for(let j=0;j<count;j++){
      const t=j/count
      keep({link:10+i,p:b.clone().lerp(c,t),r:shin.r*(1-t)+shin.s*t+2})
    }
    keep({link:14+i,p:pad.a.clone().lerp(pad.b,.5),r:Math.min(63,upper.r*.82+6)})
    if(upper.r<70||m.hare||m.badger||m.armadillo)put(14+i,c.clone().add(new Vector3(0,-20,105)),31)
  }
  // Reserve the torso chain, jaw and tail before selecting smaller
  // pieces. A jaw can sit entirely inside the head when closed.
  // Round scores before tie breaks to avoid platform dependent choices.
  function choose(link,score){
    let best,high=0
    for(const q of pool)if(q.link===link){
      const v=Math.round(score(q)*10000)
      if(v>high){best=q;high=v}
    }
    if(best)take(best)
    return best
  }
  const trunk=choose(0,q=>!q.p.x?q.r-Math.abs(q.p.z)*.22:0)
  for(const dir of [1,-1])choose(0,q=>{
    const z=dir*(q.p.z-trunk.p.z)
    return !q.p.x&&z>trunk.r*.77?q.r-0.23*Math.abs(z-trunk.r*1.14):0
  })
  for(const link of [1,2,3,18,19,20])choose(link,q=>q.r)
  choose(2,q=>q.p.x||q.p.z<mm(m.head)+130?0:q.r+q.p.z*.24)
  if(m.heron||m.crane||m.mantis)choose(1,q=>q.p.y>mm(m.eye)-220?q.r:0)
  if(m.crane||m.heron||m.stag||m.hare||m.ram||m.lynx||m.fox||m.boar)
    choose(2,q=>!q.p.x?q.p.z:0)
  if(m.bison)choose(18,q=>-q.p.z)
  if(m.gator||m.armadillo||m.fox)choose(20,q=>-q.p.z)
  if(m.stag||m.ram||m.bison||m.crest===1||m.crest===2){
    choose(2,q=>q.p.y>mm(m.eye)+182&&q.p.x>130?q.p.y+q.r:0)
  }
  if(m.boar){
    // Large upward hooks flank the snout, small points project down.
    choose(2,q=>q.p.x>185&&q.p.z>mm(m.head)+238?q.p.y+q.r:0)
    choose(2,q=>q.p.x>50&&q.p.y<mm(m.eye)-145?q.p.z:0)
  }
  if(m.bird||m.mantis)choose(22,q=>q.r+q.p.x*.13)
  if(m.mantis){
    choose(24,q=>q.r+q.p.z*.25)
    choose(24,q=>mm(m.eye)-q.p.y)
  }
  if(m.bird&&!m.bat)choose(24,q=>q.r)

  // Greedy coverage favours a large solid with little overlap. An
  // isolated ordinary fragment below ~29 mm is usually a tooth or claw.
  while(balls.length<maxBalls){
    let best,high=0
    for(const q of pool){
      if(q.chosen||(q.p.x&&balls.length+1>=maxBalls))continue
      const score=Math.round(10000*q.weight*Math.min(1,.58+q.gap/q.r)*Math.sqrt(q.r))/10000
      if(score>high){best=q;high=score}
    }
    if(!best||high<5.4)break
    take(best)
  }
  geometry.dispose()
  if(balls.length>maxBalls||balls.some(({p,r})=>!Number.isFinite(p.x+p.y+p.z+r)||r<1))
    throw Error('Invalid contact fit for '+card.name)
  balls.sort((a,b)=>a.link-b.link)
  return {dimensions:[m.hip,m.length,m.eye,m.head,m.width,m.cheek].map(mm),
    balls:balls.map(({p,r,link})=>[...p.toArray(),r,link].map(Math.round))}
}

export function generateWildShapes(){
  const rigs=[],specs=[],lookup=new Map()
  // ID, range, markings, colour, role and attack do not alter the bind
  // mesh. Crest does. Collapse identical fits as well as repeated skins.
  for(const card of collect().cards){
    const key=card.body*4+card.crest
    if(!lookup.has(key)){
      const {dimensions,balls}=fit(card)
      const row='    {'+[balls.length,...dimensions].join(',')+',{\n        '+
        balls.map(b=>'{'+b.join(',')+'}').join(',\n        ')+'\n    }}'
      let i=rigs.indexOf(row)
      if(i<0){i=rigs.length;rigs.push(row)}
      lookup.set(key,i)
    }
    specs.push('    {'+[lookup.get(key),mm(card.scale),card.body].join(',')+'}')
  }
  return [
    '// Generated by node tools/wild-shapes.mjs. Bind pose in mm, variant 500.',
    'typedef struct {int16_t x,y,z,r,link;} ContactBall;',
    'typedef struct {int count,hip,length,eye,head,width,cheek; ContactBall ball['+maxBalls+'];} ContactRig;',
    'typedef struct {int rig,scale,body;} ContactSpec;',
    'static const ContactRig contact_rigs[]={',rigs.join(',\n'),'};',
    'static const ContactSpec contact_specs[]={',specs.join(',\n'),'};',''
  ].join('\n')
}
export function checkWildShapes(){
  if(readFileSync(output,'utf8')!==generateWildShapes())throw Error('Run node tools/wild-shapes.mjs and rebuild FTLC.')
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  if(process.argv[2]==='--check')checkWildShapes()
  else if(!process.argv[2])writeFileSync(output,generateWildShapes())
  else throw Error('Usage: node tools/wild-shapes.mjs [--check]')
}
