import {noise,clamp,ramp,SIZE} from './landform.js'
import {blend} from './mesh.js'
import {district,pigments} from './district.js'
import {underpaint,brush} from './district-ground.js'
import {road} from './lines.js'
import {clearings} from './settlement.js'
import {retention,encode} from './ecology.js'

export function soil(world,x,z,row,h,survey=world.drainageAt(x,z,row)){
  const bank=Math.abs(x-row[0])-row[1],s=world.seed
  const broad=noise(x*.097,z*.08,s+21),dust=noise(x*.82,z*.48,s+4)
  const clay=blend(0x502d25,0xcb8860,clamp(.51+.31*dust+.31*broad))
  const wheat=blend(0x625234,0xe7b453,clamp(.58+broad*.56+.21*dust))
  const fallow=.5+.5*noise(x*.016,z*.016,s+31)
  const scoured=world.exposure(x,z)
  const shale=blend(0x64352d,0xd58050,clamp(.45+.3*dust+.2*broad+.16*Math.cos(3.55*h)))
  const stubble=blend(0x514f39,wheat,ramp(.04,.82,fallow-.17*scoured+.39*broad))
  const pale=blend(stubble,clay,ramp(.41,1,fallow*.82+broad*.49))
  const flat=blend(pale,shale,ramp(.47,.94,scoured)*.88)
  const sand=blend(0x543328,0xe9ae71,clamp(1.18*h+.36+.23*dust))
  const strand=ramp(-.1,.49,bank+.11*dust)
  const bankColor=blend(0x301e19,sand,strand)
  const plain=blend(bankColor,flat,ramp(.18,1.87,bank+dust*.47))
  // Freshly cut draws expose red clay. Dark silt and silver-green
  // switchgrass settle on the shallower alluvial fans.
  const eroded=blend(plain,0xac4a25,ramp(.09,.76,-survey.change)*.68)
  const silt=blend(0x483329,0x687856,clamp(.4+.39*dust+.23*broad))
  const col=blend(eroded,silt,ramp(.27,.93,survey.flow)*.68)
  const layer=blend(col,underpaint(x,z),ramp(.69,4.5,bank)*(.31+.087*broad+.047*dust))
  return encode(layer,retention(survey,scoured))
}

// Fold the sign around the centre of a watershed. Left and right lanes
// now agree on the sign of the distance on both sides of every divide.
// Quantize this scalar into the fourth byte. Values 1–2 are reserved
// for non-terrain primitives. Interpolation preserves even narrow wheel ruts.
export function roadCode(world,x,z){
  const d=road(world,x,z),lane=x-d
  const side=lane<Math.round(lane/228)*228?-1:1
  return Math.round(132+16*clamp(side*d,-7.5,7.5))
}

// Every side has the same 128 segments at every tier. Only perimeter
// triangles get the extra edge vertices. No vertical skirts or T junctions.
export function land(mesh,world,i,j,lod){
  const n=[128,32,16,8][lod],step=SIZE/n
  const ox=(i-.5)*SIZE,oz=(j-.5)*SIZE
  const grid=new Uint32Array((n+1)**2),stride=n+1
  function sample(u,v,row){
    const x=ox+u*step,z=oz+v*step,r=row||world.row(x,z)
    const survey=world.drainageAt(x,z,r),h=world.surface(x,z,r,survey)
    return mesh.point([x,h,z],soil(world,x,z,r,h,survey),roadCode(world,x,z))
  }
  for(let v=0;v<=n;v++){
    const row=world.row(ox,oz+v*step)
    for(let u=0;u<=n;u++){
      const x=ox+u*step
      grid[v*stride+u]=sample(u,v,Math.round(x/228)===Math.round(ox/228)?row:null)
    }
  }
  const index=mesh.indices
  for(let v=0;v<n;v++)for(let u=0;u<n;u++){
    const k=v*stride+u,a=grid[k],b=grid[k+1],c=grid[k+stride+1],d=grid[k+stride]
    if(!lod||(u>0&&v>0&&u<n-1&&v<n-1)){
      index.push(a,d,b,b,d,c)
      continue
    }
    const center=sample(u+.5,v+.5)
    function edge(a,b,x,z,dx,dz,outer){
      const count=outer?128/n:1
      for(let q=1;q<count;q++){
        const next=sample(x+dx*q/count,z+dz*q/count)
        index.push(center,a,next)
        a=next
      }
      index.push(center,a,b)
    }
    edge(a,d,u,v,0,1,u===0)
    edge(d,c,u,v+1,1,0,v===n-1)
    edge(c,b,u+1,v+1,0,-1,u===n-1)
    edge(b,a,u+1,v,-1,0,v===0)
  }
}

const {sin,cos,abs}=Math
function stone(m,x,y,z,r,c,rnd){
  m.kind=2
  // Five buried corners share a broken ridge. Rotate the long axis and
  // chip the silhouette independently at each deposit.
  const a=rnd()*Math.PI*2,dx=r*cos(a),dz=r*sin(a)
  const base=blend(c,0x241c1e,.51)
  function corner(u,h,v,col){
    return m.point([x+u*dx+v*dz,y+h*r,z+v*dx-u*dz],col)
  }
  const i=m.count
  for(let k=0;k<5;k++){
    const b=k*1.256637,run=.73+.31*rnd()
    corner(run*cos(b),-.27,.72*run*sin(b),base)
  }
  corner(.56,.22+.16*sin(a),.04,blend(c,0xddd2ad,.22))
  corner(-.35,.32+.19*cos(a),-.11,c)
  m.indices.push(i,i+1,i+5,i+1,i+2,i+6,i+2,i+3,i+6,i+3,i+4,i+6,i+4,i,i+5,
    i+1,i+6,i+5,i+4,i+5,i+6)
}

// A broken seam of sedimentary rock, exposed where the creek has cut
// into the bank. Each section follows the surveyed waterline. The dark
// foot sinks below the water, a pale lip overhangs it, and the back of
// the plate runs under the clay. Keep these in the static stone batch.
function outcrops(m,world,i,j,cleared){
  const X=i*SIZE,Z=j*SIZE,rnd=world.random(i,j,704)
  m.kind=2
  for(const side of [-1,1])for(let n=0;n<48;n++){
    const z=Z+SIZE*((n+.16+.68*rnd())/48-.5)
    const [c,w]=world.row(X,z),x=c+side*w
    if(abs(x-X)>=SIZE/2||cleared(x,z))continue
    const bed=noise(x*.68,z*.81,world.seed+746)
    if(bed<-.23||rnd()<.17)continue
    const size=.47+.5*rnd()+.25*bed
    const length=(.24+.53*rnd())*size,lip=.041+.105*size
    const offset=.045-.144*rnd(),rise=(rnd()-.5)*.065
    const shale=blend(0x705954,0xc18455,.5+.38*bed),chalk=blend(shale,0xe9cb94,.53)
    let previous
    for(let k=0;k<4;k++){
      const t=k/3-.5,v=z+length*t,[a,b]=world.row(x,v)
      const bank=a+side*b
      const d=offset+.064*rnd()+.36*t*t
      const y=lip+rise*t-.18*t*t+.02*rnd()
      const at=(u,h,col)=>m.point([bank+side*u,h,v],col)
      const foot=at(d+.017,-.062,0x251d1e)
      const seam=at(d+.032,y-.039,blend(shale,0x372324,.69))
      const rim=at(d,y-.019,shale),cap=at(d+.026,y,k===1?chalk:shale)
      const back=at(.37,y-.116,blend(shale,0x5d3a31,.31))
      if(k===0||k===3)m.indices.push(foot,seam,back,seam,rim,cap,seam,cap,back)
      if(k)for(let r=0;r<4;r++){
        const p=previous+r,q=foot+r
        m.indices.push(p,q,p+1,q,q+1,p+1)
      }
      previous=foot
    }
    // Thin chips shed from the shelf collect in a fan downstream.
    for(let k=0;k<3;k++){
      const v=z+length*.42+.17*rnd(),[a,b]=world.row(x,v)
      const d=.1-.24*rnd(),u=a+side*(b+d)
      const r=.045+.077*rnd()
      stone(m,u,.002+.19*Math.max(0,d),v,r,blend(shale,chalk,rnd()),rnd)
    }
  }
}

function tuft(m,x,y,z,h,c,rnd,near){
  const w=h*(.21+.24*rnd()),bend=h*(.12+rnd()*.38)
  const count=near?7:3,root=blend(c,0x332524,.57)
  for(let j=0;j<count;j++){
    const dx=(2*rnd()-1)*w,dz=(2*rnd()-1)*w
    const l=h*(.38+.8*rnd()),r=Math.max(.006,h*(near?.034:.082))
    const col=blend(c,0xffdc8f,.16+rnd()*.39)
    const u=x+dx*.23,v=z+dz*.23
    const X=x+dx+bend,Y=y+l,Z=z+dz
    // Group stalks under one warm stroke. Keep the root dark enough
    // for the nearest dry clumps to sit in the ground.
    const left=m.point([u-r,y-.036,v],root)
    const right=m.point([u+r,y-.036,v+r*.37],root)
    const tip=m.point([X,Y,Z],col)
    if(near&&j===0&&h>.21){
      const a=u+.31*(X-u),b=Y-.39*l,d=v+.41*(Z-v)
      const dark=m.point([a-r*.72,b,d],c)
      const light=m.point([a+r*.72,b,d+r*.18],col)
      m.indices.push(left,right,light,left,light,dark,dark,light,tip)
      m.tri([X-r*1.19,Y,Z],[X+r,Y,Z],[X+r*2.5,Y+l*.16,Z],0xe1bb72)
    }else m.indices.push(left,right,tip)
  }
}
function reed(m,x,y,z,h,rnd,mature=false){
  const w=.007+h*.006,bend=h*(.027+rnd()*.125)
  const root=m.point([x-w,y-.04,z],0x352e23)
  const base=m.point([x+w,y-.04,z+.005],0x635132)
  const left=m.point([x+bend-w*.5,y+h,z],0x99783a)
  const right=m.point([x+bend+w*.5,y+h,z],0xeac973)
  m.indices.push(root,base,right,root,right,left)
  if(mature||rnd()<.52){
    // The spent spike is a three-sided cylinder with a bare rachis
    // sticking out of the broken top, visible from the side as well.
    const radius=.016+rnd()*.01,length=.083+rnd()*.069
    const axis=x+bend,tilt=.005+rnd()*.021,tip=.041+.065*rnd()
    const low=m.point([axis-.005,y+h-.047,z],0x4e321e)
    const high=m.point([axis+tilt,y+h+length,z],0xe2ae60)
    for(let k=0;k<3;k++){
      const a=k*Math.PI*2/3,u=radius*sin(a),v=radius*cos(a)
      m.point([axis+u,y+h-.024,z+v],k===1?0x986226:0x381e18)
      m.point([axis+tilt+u*.92,y+h+length-.019,z+v*.94],k===1?0xc68839:0x683521)
      const l=high+1+k*2,r=high+1+((k+1)%3)*2
      m.indices.push(low,r,l,l,r,r+1,l,r+1,l+1,l+1,r+1,high)
    }
    m.tri([axis+tilt-.007,y+h+length-.014,z],[axis+tilt+.008,y+h+length-.014,z],
      [axis+tilt*1.64,y+h+length+tip,z+.01],0xd4ad64)
  }
  for(let s=-1;s<=1;s+=2){
    const d=s*(.05+.16*rnd()),l=h*(.45+rnd()*.49)
    // Folded leaves are dark at the root and bleached along the spine.
    const a=x+.29*d+.34*bend,b=y+.69*l
    const edge=m.point([a-w*1.61,b,z+d*.11],0x766234)
    const ridge=m.point([a+w*1.34,b,z+d*.18],0xc2a250)
    const tip=m.point([x+d+bend,y+l,z+d*.61],0xe0b765)
    m.indices.push(root,base,ridge,root,ridge,edge,edge,ridge,tip)
  }
}

// Sparse stands share a root crown just above the gravel. Keep the
// shallows free for the residents and the reach of the player's reed.
function rushes(m,world,i,j,cleared){
  const X=i*SIZE,Z=j*SIZE,rnd=world.random(i,j,705)
  for(const side of [-1,1])for(let n=0;n<20;n++){
    const z=Z+SIZE*((n+rnd())/20-.5)
    const [c,w]=world.row(X,z),x=c+side*(w+.221)
    if(abs(x-X)>=SIZE/2||cleared(x,z)||abs(z)<1.96&&abs(x)<2.46)continue
    if(noise(x,z*.85,world.seed+96)<-.08)continue
    const size=.37+.41*rnd()
    for(let k=0;k<5;k++){
      const v=z+.235*(rnd()-.5),row=world.row(x,v)
      const u=row[0]+side*(row[1]+.15+.162*rnd())
      if(cleared(u,v))continue
      const survey=world.drainageAt(u,v,row),y=world.surface(u,v,row,survey)
      m.kind=3+retention(survey,world.exposure(u,v))
      reed(m,u,y,v,size*(k?.39+.42*rnd():1),rnd,!k)
    }
  }
}

export function flora(m,world,i,j,lod){
  if(lod>2)return
  const cleared=clearings(world,i,j)
  const X=i*SIZE,Z=j*SIZE
  const rnd=world.random(i,j,3),count=[3640,760,107,0][lod]
  const rng=world.random(i,j,105),pick=world.random(i,j,308)
  const region=district(i,j),tint=pigments[region]
  m.kind=2
  for(let n=0;n<count;n++){
    // Lower densities draw a prefix of the same planting plan.
    const x=X+(rng()-.5)*SIZE,z=Z+(rng()-.5)*SIZE
    if(cleared(x,z))continue
    const row=world.row(x,z)
    const d=abs(x-row[0])-row[1]
    if(d<0||abs(road(world,x,z))<1.9||abs(x)<2.22&&abs(z)<1.74)continue
    const survey=world.drainageAt(x,z,row),h=world.surface(x,z,row,survey)
    const exposure=world.exposure(x,z)
    const cover=noise(x*.32,z*.32,world.seed+44)+.34-.61*exposure+.33*survey.flow
    if(cover<-.5||rnd()<.072){
      if(lod<2&&rnd()<.6)stone(m,x,h,z,.06+rnd()*.22,blend(0x80644e,tint.soil,.42),rnd)
      continue
    }
    const dry=rnd()>.5*cover
    const c=dry?blend(tint.root,tint.tip,rnd()):blend(0x403d2c,blend(0x908543,tint.tip,.46),rnd())
    const size=(.087+.31*rnd())*(.77+cover*.63)
    m.kind=3+retention(survey,exposure)
    tuft(m,x,h,z,size,c,rnd,!lod)
    if(lod<2&&pick()<.026&&cover>.13&&d>1.2&&Math.hypot(x,z)>5)
      brush(m,region,x,h,z,pick())
  }
  if(lod<2){
    // At arm's length pick out the eroded edges, gravel, rushes and
    // clumps of dry brome. The clearing belongs to the same heightfield.
    const samples=lod?540:3100
    for(let n=0;n<samples;n++){
      const z=Z+SIZE*(rnd()-.5),row=world.row(X,z),s=rnd()>.5?1:-1
      const d=rnd()**2*3.6-.09,x=row[0]+s*(row[1]+d)
      if(abs(x-X)>15.95||cleared(x,z))continue
      const survey=world.drainageAt(x,z,row),y=world.surface(x,z,row,survey)
      m.kind=3+retention(survey,world.exposure(x,z))
      const open=abs(x)<2.12&&abs(z)<1.48
      if(d<.24||rnd()<.26){
        const size=.019+rnd()**3*(open?.085:.164)
        stone(m,x,y,z,size,blend(0x614833,0xb79e80,rnd()),rnd)
      }else if(!open&&d<.67&&noise(x*1.6,z,63)>.1&&!(z>1.5&&z<5.3&&abs(x)<1.39)){
        reed(m,x,y,z,.23+rnd()**1.3*.78,rnd)
      }else if(d>.38&&!open&&!(z>1.5&&z<4.5&&abs(x)<1.18))tuft(m,x,y,z,.094+rnd()**2*.38,blend(0x654b2b,0xd6a552,rnd()),rnd,true)
    }
  }
  if(!lod){
    outcrops(m,world,i,j,cleared)
    rushes(m,world,i,j,cleared)
  }
}
