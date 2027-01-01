// A quadruped in metres of garden space, +Z forward. All parts are authored
// in joint space except the tail, whose root blends against the pelvis.
import {BufferGeometry, Float32BufferAttribute, Vector3} from 'three'
import {beastForms} from './monster-forms.js'

export const J = {
  body:0, head:1, neck:2, tail:3, arm:[4,7], leg:[10,13], ear:[16,17],
  jaw:18, crest:19, tailMid:20, tailTip:21, claws:[22,23,24,25], count:26
}
export const SCALE=1
const {cos,sin,min,max,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>max(0,min(1,x))

// The same dimensions drive the surface, gait and contact solver. Coat type
// changes the ruff and guard hairs, never the inherited muzzle or tail tip.
export function measurements(index,raw){
  const pip=index===0
  const z=raw ? Array.from(raw.slice(0,24),n=>n/1000)
    : [pip?.82:.68,.3,pip?.24:.90,pip?.94:.22,0,0,1,1,1,1,1,1,0,1,
      .5,.5,pip?.3:.9,pip?.3:.9,.5,pip?.3:.9,.5,.5,.5,pip?.3:.9]
  if(z.length!==24||!z.every(Number.isFinite))throw Error('Missing morphology')
  const sockets=raw?Array.from(raw.slice(24,30)):(pip?[1,1,1,1,1,1]:[2,2,2,1,1,2])
  const age=clamp(z[1]), size=(pip?1:.904)*(.928+age*.24)
  const reach=(.632+.033*(z[21]-.5))*size
  const trunk=(.64+.028*(z[20]-.5))*size
  const face=size*(1.026-.087*age)*(pip?1:1.09)
  const girth=.183+.032*(z[14]-.5)
  const mantle=(.93+age*.22)*(.945+.11*z[23])
  const shoulder=(.093+.037*(z[15]-.5))*size
  return {
    pip,z,sockets,age,size,face,trunk,reach,upper:.443*reach,lower:.557*reach,
    neck:trunk+.101*size,pad:(.046+(z[22]-.5)*.023)*size,shoulder,girth,
    tail:(.945+.11*z[18])*(pip?1:.94),ear:(pip?1:1.12)*(.965+.06*z[17]),
    cheek:.168*face,split:sockets[2]===3,fan:sockets[2]===2,mantle
  }
}

// The 16 × 16 control net sweeps the rump, hollow flank, rib cage and brisket.
// The circular cross-section is fuller below the spine than at the withers.
export function cageFor(m){
  const g=m.girth
  const profile=[
    [-.569,.636,.018,.030],[-.551,.639,.093,.121],[-.484,.620,.162,.192],
    [-.415,.603,.178,.211],[-.296,.611,.179,.191],[-.207,.625,g,.162],
    [-.095,.627,g*.92,.176],[-.010,.612,g,.182],[.101,.599,g*1.06,.205],
    [.187,.597,g*1.07,.221],[.274,.599,g,.227],[.318,.622,g,.212],
    [.389,.604,g*.85,.191],[.437,.603,.134,.156],[.455,.586,.073,.104],
    [.472,.581,.018,.029]
  ]
  return profile.flatMap(([z,y,w,h])=>Array.from({length:16},(_,i)=>{
    const a=i*PI/8
    return new Vector3(w*sin(a)*(1+.095*cos(a)),y-h*cos(a),z).multiplyScalar(m.size)
  }))
}
function spline(t){
  const p=1-t
  return [p*p*p/6,(4-6*t*t+3*t*t*t)/6,(4-6*p*p+3*p*p*p)/6,t*t*t/6]
}

export function buildResidentGeometry(m,low=false) {
  const xyz=[],tints=[],charts=[],skins=[],indices=[],pads=[],kinds=[]
  const tuftNormals=[]
  const colors=new Map()
  let seed=m.pip?5018:9782
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function rgb(code){
    if(typeof code!=='number')return code
    if(!colors.has(code))colors.set(code,[(code>>16)/255,(code>>8&255)/255,(code&255)/255])
    return colors.get(code)
  }
  function paint(a,b,t=0,gain=1){
    t=clamp(t);a=rgb(a);b=rgb(b)
    return [mix(a[0],b[0],t)*gain,mix(a[1],b[1],t)*gain,mix(a[2],b[2],t)*gain]
  }
  function vertex(x,y,z,color,bone,chart,kind=0){
    const id=xyz.length/3,c=rgb(color)
    xyz.push(x,y,z);tints.push(c[0],c[1],c[2]);kinds.push(kind)
    if(typeof bone==='number')skins.push(bone,bone,0)
    else skins.push(...bone)
    if(chart)charts.push(...chart)
    else {
      // Continuous bind coordinates. Orient the long axis of the painted
      // coat down the legs and brisket, aft across the saddle and cheeks.
      const j=typeof bone==='number'?bone:bone[1]
      const inv=1/(j===J.head||j===J.jaw||J.ear.includes(j)?m.face:m.size)
      const u=x*inv,v=y*inv,w=z*inv
      // The brush follows the anatomy in bind space. Normalize by the
      // socket scale so a stripe or a stroke grows with its owner.
      if(j===J.neck||J.claws.includes(j)||(j>=J.arm[0]&&j<J.ear[0]))charts.push(u,v,w+.29*v*v)
      else if(j===J.tail||j===J.tailMid||j===J.tailTip)charts.push(u,w,v-.081*cos(w*5.3)-.38*w)
      else if(j===J.body||j===J.crest)charts.push(u,w,v-.077*cos(w*5.3)-.28*w*w)
      else charts.push(u,w,v+.30*u+.32*w*w)
    }
    return id
  }
  function tube(n,l,add) {
    const start=xyz.length/3
    for(let j=0;j<=l;j++)for(let i=0;i<n;i++){
      add(i*2*PI/n,j/l)
      if(j<l){
        const a=start+j*n+i,b=start+j*n+(i+1)%n
        indices.push(a,b,a+n,b,b+n,a+n)
      }
    }
    const end=start+l*n
    for(let i=1;i<n-1;i++)indices.push(start,start+i+1,start+i,end,end+i,end+i+1)
    return [start,end+n]
  }
  // Small tapered wisps extend past the outside contour. Give them the
  // shell's normal rather than a paper-thin triangle's lighting response.
  function guardHair(range,bone,count,length,direction){
    if(low)count=Math.ceil(count*.33)
    const [first,last]=range
    for(let i=0;i<count;i++){
      const base=first+Math.floor(rand()*(last-first)),k=base*3
      const x=xyz[k],y=xyz[k+1],z=xyz[k+2]
      const d=direction(x,y,z)
      if(!d)continue
      const [u,v,w,nx,ny,nz]=d
      const r=length*(.43+.57*rand()),a=r*(.047+rand()*.107)
      const dx=v*nz-w*ny,dy=w*nx-u*nz,dz=u*ny-v*nx
      if(dx*dx+dy*dy+dz*dz<.0001)continue
      const tint=[tints[k],tints[k+1],tints[k+2]]
      const h=typeof bone==='number'?bone:[skins[k],skins[k+1],skins[k+2]]
      const tone=.92+.25*rand(),tip=paint(tint,cream,.09,tone)
      const pos=vertex(x-dx*a,y-dy*a,z-dz*a,tint,h)
      vertex(x+dx*a,y+dy*a,z+dz*a,tint,h)
      const sweep=(rand()-.5)*1.9
      vertex(x+u*r+dx*a*sweep,y+v*r+dy*a*sweep,z+w*r+dz*a*sweep,tip,h)
      indices.push(pos,pos+1,pos+2,pos,pos+2,pos+1)
      tuftNormals.push([pos,nx,ny,nz])
    }
  }
  // Dry ochre and iron oxide against a cooler, verdigris-grey coat.
  // Both pick up the same unbleached wheat colour from the ground.
  const coat=m.pip?0xa45b36:0x485f63,cream=m.pip?0xf5ddb0:0xe5ddba
  const mid=m.pip?0x633529:0x2b3b42,dark=m.pip?0x352624:0x262731
  const tawny=m.pip?0xce8446:0x8a9e90
  const cage=cageFor(m)
  const body=tube(low?16:24,low?16:28,(a,t)=>{
    const p=new Vector3(),u=a*8/PI,v=t*15,i=Math.floor(u),j=Math.floor(v)
    const h=spline(u-i),k=spline(v-j)
    for(let y=0;y<4;y++)for(let x=0;x<4;x++)
      p.addScaledVector(cage[16*max(0,min(15,j+y-1))+((i+x+15)%16)],h[x]*k[y])
    const spine=clamp(-cos(a)*1.1),belly=clamp((cos(a)-.47)*2)
    const z=p.z/m.size,y=p.y/m.size,side=p.x<0?-1:1
    const saddle=clamp((.32-z)*4)*spine
    const mantle=m.split?.22+.32*clamp((-z-.1)*8):m.fan?.58:.42
    let tint=paint(coat,mid,saddle*mantle)
    tint=paint(tint,tawny,cos(a)*.72)
    tint=paint(tint,cream,belly,.92+.07*spine)
    // A curving saddle and broken arc mark the otherwise exposed flank.
    // Follow the rise of the ribcage. Pip's ripples go against the lay
    // of the guard hairs. Brin carries a single pale meander on each side.
    const height=y-.60+.065*cos(z*8+side*.41)-.19*z*z
    const rib=clamp(1.27-Math.abs(z+.105)*5.2)*clamp(1.8-Math.abs(height)*8)
    const arc=z+.12*sin(y*9+z*5)+side*.021
    if(m.pip){
      const bars=sin(44*arc)
      tint=paint(tint,dark,clamp(.52+bars)*rib*.78)
      tint=paint(tint,tawny,clamp(-bars*.8)*rib*.94)
    }else{
      tint=paint(tint,dark,clamp(1-Math.abs(height-.062)*11)*.75)
      tint=paint(tint,cream,clamp(1-Math.abs(height)*20)*rib*.87)
    }
    vertex(p.x,p.y,p.z,tint,J.body)
  })
  guardHair(body,J.body,244,.077*m.size,(x,y,z)=>{
    const s=x<0?-1:1,d=(y/m.size-.61)*5
    return [x*.68,-.32+d*.26,-.89,s*(1-Math.abs(d)),d,0]
  })
  beastForms(m,{low,J,coat,tawny,mid,cream,dark,paint,vertex,tube,guardHair,
    pad(draw){
      const start=xyz.length/3
      draw()
      pads.push([start,xyz.length/3])
    }
  })
  const g=new BufferGeometry()
  for (const [key,data] of Object.entries({position:xyz,tint:tints,chart:charts,skin:skins}))
    g.setAttribute(key,new Float32BufferAttribute(data,3))
  g.setAttribute('kind',new Float32BufferAttribute(kinds,1))
  g.userData.pads=pads
  g.setIndex(indices)
  g.computeVertexNormals()
  for(const [j,x,y,z] of tuftNormals)for(let i=j;i<=j+2;i++)g.attributes.normal.setXYZ(i,x,y,z)
  return g
}
