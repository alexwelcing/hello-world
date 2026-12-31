// County lanes and open-wire telephone plant. A district's outside shoulders
// are beyond the full meander of its river. Centre lines are in metres.
import {SIZE,hash,stream} from './landform.js'

const {abs,min,max,round,floor,sin,cos,PI}=Math
const district=228,half=SIZE/2

// One-dimensional value noise. Slowly varying station offsets avoid sharp
// elbows in the road and keep both wheel tracks the same width.
function drift(z,id,key){
  const k=floor(z),f=z-k,t=f*f*(3-2*f)
  return ((1-t)*hash(k,id,key)+t*hash(k+1,id,key))/2147483648-1
}
export function lane(world,net,side,z){
  const id=net*2+(side>0?1:0)
  return net*district+side*(67+9*drift(z/128,id,world.seed+451)+3*drift(z/64,id,world.seed+617))
}

// Signed lateral metres, positive to the east of the closest lane.
// Only a 12 m band either side of a divide can have a closer neighbour.
export function road(world,x,z){
  const net=round(x/district),local=x-net*district,side=local<0?-1:1
  const d=x-lane(world,net,side,z)
  if(abs(local)>=12&&abs(local)<=district*.5-12)return d
  const adjacent=abs(local)<12?net:net+side
  const other=x-lane(world,adjacent,-side,z)
  return abs(d)<=abs(other)?d:other
}

// The station record is shared by both adjacent spans. Its pins and height
// are decided before rendering detail so a coarser neighbour still joins.
const pins=[-1.139,-.519,.519,1.139]
function station(world,net,side,j){
  const id=net*2+(side>0?1:0)
  const rnd=stream(hash(j,id,world.seed+715))
  const z=j*SIZE+(rnd()-.5)*8
  const x=lane(world,net,side,z)+side*(3.82+.18*rnd())
  const y=world.surface(x,z)
  // Use longer poles at the foot of a grade so a dip in the wire does
  // not meet the next ridge. Both neighbours sample the same two crests.
  const shoulder=v=>world.surface(lane(world,net,side,v)+side*3.91,v)
  const rise=max(shoulder(z-half),shoulder(z+half))-y
  const h=6.98+rnd()*.91+min(2.9,max(0,.61*(rise-1.36)))
  const dx=(rnd()-.46)*.56,dz=(rnd()-.5)*.41
  const skew=(rnd()-.5)*.088,drop=.77+.71*rnd()
  const at=u=>[x+dx+u,y+h+skew*u,z+dz]
  return {x,y,z,h,at,drop,rnd}
}

function shift(p,x,y,z){return [p[0]+x,p[1]+y,p[2]+z]}

// Cedar poles taper towards their sawn ends. Rings also describe the
// smaller concentric skirts of the glass insulators.
function timber(m,a,b,r,s,n,c,alternate=c){
  let p,q
  for(let k=0;k<=n;k++){
    const angle=(k%n)*2*PI/n,dx=cos(angle),dz=sin(angle)
    const u=shift(a,r*dx,0,r*dz),v=shift(b,s*dx,0,s*dz)
    if(k){
      m.quad(p,u,v,q,k%2?c:alternate)
      m.tri(q,v,b,alternate)
    }
    p=u;q=v
  }
}

// Sawn beams along a crossarm or a fence run. Small changes in pitch
// remain visible at a distance, even when bolts and checks drop out.
function beam(m,a,b,h,d,c,rail=false){
  const p=(v,k,l)=>shift(v,rail?l*d:0,k*h,rail?0:l*d)
  const A=p(a,-1,-1),B=p(a,1,-1),C=p(a,1,1),D=p(a,-1,1)
  const E=p(b,-1,-1),F=p(b,1,-1),G=p(b,1,1),H=p(b,-1,1)
  m.quad(A,B,F,E,c);m.quad(D,C,G,H,c)
  m.quad(B,C,G,F,0x877259);m.quad(A,D,H,E,0x473b30)
  m.quad(A,B,C,D,c);m.quad(E,F,G,H,c)
}

function pole(m,p,lod){
  const {x,y,z,h,at,rnd}=p
  const near=lod<2,base=[x,y-.54,z],top=shift(at(0),0,.158,-.108)
  timber(m,base,top,.177,.099,near?9:5,0x594433,0x6d5540)
  const arm=u=>shift(at(u),0,-.244,0)
  beam(m,arm(-1.39),arm(1.39),.077,.064,0x66503a)
  for(const s of [-1,1]){
    const a=shift(at(0),0,-.934,0),b=arm(s*.961)
    m.quad(a,shift(a,.051*s,0,0),shift(b,.051*s,0,0),b,0x392f28)
    if(near){
      const t=shift(a,0,0,-.207),u=shift(b,0,0,-.082)
      m.quad(t,shift(t,.041*s,0,0),shift(u,.041*s,0,0),u,0x483832)
    }
  }
  for(const u of pins){
    const pin=at(u),a=shift(pin,0,-.195,0),b=shift(pin,0,.048,0)
    if(!near){
      timber(m,a,b,.056,.058,4,0x657267)
      continue
    }
    timber(m,a,b,.033,.038,5,0x40392e)
    timber(m,shift(pin,0,-.107,0),b,.083,.046,7,0x51675c,0x708174)
    timber(m,shift(pin,0,-.082,0),shift(pin,0,-.048,0),.087,.068,7,0x98a592,0x7a9489)
    timber(m,shift(pin,0,.019,0),b,.062,.036,7,0x96a398)
  }
  if(!near)return
  // Split surfaces, bleaching on the grain, and iron climbing steps.
  const edge=(t,angle,r=.006)=>{
    const rad=.177+(.099-.177)*t+r
    return [x+(top[0]-x)*t+rad*cos(angle),base[1]+(top[1]-base[1])*t,
      z+(top[2]-z)*t+rad*sin(angle)]
  }
  for(let i=0;i<25;i++){
    const a=rnd()*2*PI,t=.081+rnd()*.78
    m.tri(edge(t,a),edge(t+.016,a+.25),edge(t+.036+rnd()*.093,a+.076),
      i%3?0x423226:0x927456)
  }
  for(let i=0;i<9;i++){
    const s=i%2?-1:1,point=edge(.466+i*.049,s<0?PI:0)
    beam(m,shift(point,-s*.026,0,0),shift(point,s*.139,0,0),.013,.014,0x3e3528)
  }
  for(const u of [-1.256,0,1.256]){
    const b=shift(arm(u),0,0,.068)
    m.quad(shift(b,-.028,-.028,0),shift(b,.028,-.028,0),
      shift(b,.028,.028,0),shift(b,-.028,.028,0),0x322c28)
  }
}

// Intersect in world coordinates, including spans entering from either side.
// Snap the resulting joints to the same fine binary grid before converting
// to tile-local floats. Both buffers meet exactly across changes in LOD.
const snap=x=>round(x*65536)/65536
function segment(m,a,b,X,Z){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  let lo=max(0,(Z-half-a[2])/dz),hi=min(1,(Z+half-a[2])/dz)
  if(dx){
    const p=(X-half-a[0])/dx,q=(X+half-a[0])/dx
    lo=max(lo,min(p,q));hi=min(hi,max(p,q))
  }else if(a[0]<X-half||a[0]>=X+half)return
  if(hi<=lo)return
  const v=t=>[snap(a[0]+dx*t),snap(a[1]+dy*t),snap(a[2]+dz*t)]
  const start=v(lo),end=v(hi)
  if(start[2]===end[2])return
  // Crossed ribbons keep the fine lines visible from above and below.
  const r=1/64
  m.quad(shift(start,0,-r,0),shift(start,0,r,0),shift(end,0,r,0),shift(end,0,-r,0),0x302924)
  m.quad(shift(start,-r,0,0),shift(start,r,0,0),shift(end,r,0,0),shift(end,-r,0,0),0x473c34)
}

function wires(m,a,b,X,Z){
  if(max(a.x,b.x)<X-half-2||min(a.x,b.x)>X+half+2)return
  for(const offset of pins){
    const p=a.at(offset),q=b.at(offset)
    const drop=a.drop*(1+offset*.074)*(q[2]-p[2])/SIZE
    let prev=p
    for(let k=1;k<=10;k++){
      const t=k*.1
      const end=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-4*drop*t*(1-t),p[2]+(q[2]-p[2])*t]
      segment(m,prev,end,X,Z)
      prev=end
    }
  }
}

// Remnants on the opposite shoulder. A whole short run belongs to the tile
// containing its midpoint. Missing rails and leaning posts survive LOD swaps.
function rails(m,world,net,side,j,lod,X){
  const rnd=world.random(net*2+(side>0?1:0),j,819)
  if(rnd()>.43)return
  const Z=j*SIZE+rnd()*9-4.5,x=lane(world,net,side,Z)-side*3.19
  if(x<X-half||x>=X+half)return
  const n=2+floor(rnd()*4)
  let last
  for(let i=0;i<=n;i++){
    const z=Z+(i-n*.5)*2.74
    const x=lane(world,net,side,z)-side*(3.07+.26*rnd()),y=world.surface(x,z)
    const h=1.071+rnd()*.31,dx=.29*(rnd()-.5),dz=.44*(rnd()-.5)
    timber(m,[x,y-.35,z],[x+dx,y+h,z+dz],.109,.078,lod<2?6:4,0x70543b,0x5c4836)
    const at=t=>[x+dx*t+.084*side,y+h*t,z+dz*t]
    if(last)for(const t of [.44,.837]){
      if(rnd()<.286)continue
      beam(m,last(t),at(rnd()<.123?.073:t),.062,.027,0x68503d,true)
    }
    last=at
  }
}

export function lines(mesh,world,i,j,lod){
  const X=i*SIZE,Z=j*SIZE,net=round(X/district),local=X-net*district
  // The full footprint lies in the 50–86 metre band, including poles,
  // crossheads and fencing. Neighbouring districts cannot reach this tile.
  if(abs(local)<50-half||abs(local)>86+half)return
  const side=local<0?-1:1
  const p=station(world,net,side,j)
  mesh.kind=1
  if(p.x>=X-half&&p.x<X+half)pole(mesh,p,lod)
  wires(mesh,station(world,net,side,j-1),p,X,Z)
  wires(mesh,p,station(world,net,side,j+1),X,Z)
  rails(mesh,world,net,side,j,lod,X)
}
