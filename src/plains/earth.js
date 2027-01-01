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
function reed(m,x,y,z,h,rnd){
  const w=.008+h*.006,bend=h*(.027+rnd()*.125)
  const a=[x-w,y-.03,z],b=[x+w,y-.03,z]
  const left=[x+bend-w*.5,y+h,z],right=[x+bend+w*.5,y+h,z]
  m.quad(a,b,right,left,0x89713e)
  if(rnd()<.52){
    for(let i=0;i<4;i++){
      const o=i*.012,r=.016+rnd()*.011
      m.quad([x+bend-r,y+h-o,z],[x+bend+r,y+h-o,z],[x+bend+r,y+h+.088-o,z],[x+bend-r,y+h+.094-o,z],i?0x583526:0x9e6f35)
    }
  }
  for(let s=-1;s<=1;s+=2){
    const d=s*(.05+.1*rnd())
    m.tri(a,[x+w*2,y,z],[x+d+bend,y+h*(.45+rnd()*.49),z+d*.4],s<0?0x715f36:0x867839)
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
}
