// Course scenery is baked in small, independently culled strips. The vertex
// palette is authored in display space, including sun, bounce and occlusion.
import * as T from 'three'
import {weatheredSurface,shade} from './habitat-paint.js'
import {snag,straw,wireSpan} from './habitat-prairie.js'
import {TAU as tau,blend,clamp,smooth,randomStream as random} from './habitat-shapes.js'
export {smooth,random}
const {sin,cos,PI,sqrt,hypot,floor}=Math
export const mix=(a,b,k)=>a+(b-a)*k

export function paints(p,time){
  return new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{clock:time,fog:shade(p.fog)},
    vertexShader:`
      attribute vec4 tint;
      varying vec3 local,pigment;
      varying float distanceFade;
      uniform vec3 fog;
      uniform float clock;
      void main(){
        local=position;
        vec3 point=position;
        float bend=sin(point.z*1.3+clock*1.83+.45*point.x)*.7+.3*sin(point.x*3.3+clock*2.76);
        point.x+=bend*tint.w*.16;
        vec4 eye=modelViewMatrix*vec4(point,1.);
        distanceFade=smoothstep(7.,33.,-eye.z)*(.854+.146*smoothstep(29.,38.,-eye.z));
        pigment=mix(tint.rgb*(1.+tint.w*.12*bend),fog,distanceFade);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:weatheredSurface
  })
}

const circles=[],curves=[]
function grow(a,Type=a.constructor){
  const b=new Type(a.length*2)
  b.set(a)
  return b
}
export class Brush {
  count=0; indexCount=0
  constructor(capacity=256){
    this.p=new Float32Array(3*capacity)
    this.c=new Uint8Array(4*capacity)
    this.ix=new Uint16Array(6*capacity)
  }
  v(x,y,z,c,k=1,wind=0){
    const id=this.count++,i=3*id,j=4*id
    if(i===this.p.length){
      this.p=grow(this.p)
      this.c=grow(this.c)
    }
    if(id===65535&&this.ix instanceof Uint16Array)this.ix=grow(this.ix,Uint32Array)
    this.p[i]=x;this.p[i+1]=y;this.p[i+2]=z
    this.c[j]=Math.min(255,(c>>16)*k)
    this.c[j+1]=Math.min(255,((c>>8)&255)*k)
    this.c[j+2]=Math.min(255,(c&255)*k)
    this.c[j+3]=wind*255
    return id
  }
  tri(a,b,c){
    const i=this.indexCount
    if(i===this.ix.length)this.ix=grow(this.ix)
    this.ix[i]=a;this.ix[i+1]=b;this.ix[i+2]=c
    this.indexCount+=3
  }
  quad(a,b,c,d){this.tri(a,b,c);this.tri(c,d,a)}
  object(mat) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(this.p.slice(0,this.count*3),3))
    g.setAttribute('tint',new T.BufferAttribute(this.c.slice(0,this.count*4),4,true))
    g.setIndex(new T.BufferAttribute(this.ix.slice(0,this.indexCount),1))
    return new T.Mesh(g,mat)
  }
  band(a,b,n,wrap=true){
    for(let j=0;j<n-(wrap?0:1);j++){
      const m=(j+1)%n
      this.quad(a+j,a+m,b+m,b+j)
    }
  }
  // Faceted stones and the much smoother hero props
  // use the same shaded ellipsoid with different tessellation and silhouette.
  bulb(x,y,z,rx,ry,rz,hue,n=7,wobble=.07,rings=4,shine=.04){
    const seed=x*8+z*11+y
    const bottom=this.v(x,y-ry,z,hue,.56)
    let prev
    for(let j=1;j<rings;j++){
      const v=sin(PI*(j/rings-.5)),w=sqrt(1-v*v)
      const start=this.count
      for(let i=0;i<n;i++){
        const a=i*tau/n+seed*.1
        const r=wobble?w*(1+wobble*(sin(a*3+seed)+.4*cos(5*a-seed+j))):w
        const u=cos(a)*r,f=sin(a)*r
        const exposure=clamp(.46+.38*v-.22*u+.11*f)
        const tint=blend(hue,0xfff3b7,shine*exposure**3)
        this.v(x+rx*u,y+ry*(v+wobble*(.58*u+.26*f)),z+rz*f,tint,.51+.57*exposure)
      }
      if(j>1)this.band(prev,start,n)
      else for(let i=0;i<n;i++)this.tri(bottom,start+i,start+(i+1)%n)
      prev=start
    }
    const top=this.v(x,y+ry,z,blend(hue,0xfff3b7,shine*.61),1.003)
    for(let i=0;i<n;i++)this.tri(top,prev+(i+1)%n,prev+i)
  }
  pole(a,b,r,c,tip=r,n=6){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z
    const length=hypot(dx,dy,dz)||1,xz=hypot(dx,dz)
    const ux=xz?dz/xz:1,uz=xz?-dx/xz:0
    const vx=dy*uz/length,vy=(dz*ux-dx*uz)/length,vz=-dy*ux/length
    const offset=this.count
    const ring=circles[n]??=Array.from({length:n},(_,i)=>({u:cos(tau*i/n),v:sin(tau*i/n)}))
    for(let j=0;j<2;j++){
      for(let i=0;i<n;i++){
        const {u,v}=ring[i]
        const nx=ux*u+vx*v,ny=vy*v,nz=uz*u+vz*v,R=j?tip:r
        this.v(x+j*dx+nx*R,y+j*dy+ny*R,z+j*dz+nz*R,c,.81-.18*nx+.18*ny+.11*nz)
      }
    }
    this.band(offset,offset+n,n)
    for(let i=1;i<n-1;i++){
      this.tri(offset,offset+i,offset+i+1)
      this.tri(offset+n,offset+n+i,offset+n+i+1)
    }
  }
  // Convex folded foliage.
  blade(x,y,z,a,length,up,width,color,bow=.08,wind=.1,n=3){
    const s=sin(a),c=cos(a)
    const curve=curves[n]??=Array.from({length:n+1},(_,i)=>{
      const t=i/n,arc=sin(PI*t)
      return {t,arc,span:.048+arc**.77}
    })
    for(let j=0;j<=n;j++){
      const {t,arc,span}=curve[j],w=width*span
      const h=y+t*up+bow*arc
      for(let k=-1;k<2;k++){
        const v=this.v(x+s*t*length+c*k*w,h+(k===0?.28:-.09)*w,z+c*t*length-s*k*w,
          color,(.65+.38*t)*(k===0?1.14:.94+k*.12),wind*t)
        if(j&&k>-1)this.quad(v-4,v-3,v,v-1)
      }
    }
  }
  // Weathered boards, railway ties and square steel lintels. Dimensions
  // are half extents so the same coordinates can be used for braces.
  board(x,y,z,w,h,d,c,roll=0){
    const start=this.count,cs=cos(roll),sn=sin(roll)
    for(const dz of [-d,d])for(const [u,v] of [[-w,-h],[w,-h],[w,h],[-w,h]]){
      this.v(x+cs*u-sn*v,y+sn*u+cs*v,z+dz,c,.81+(dz>0?.1:0)+(v>0?.119:-.128)-(u>0?.067:0))
    }
    this.band(start,start+4,4)
    this.quad(start,start+1,start+2,start+3)
    this.quad(start+4,start+5,start+6,start+7)
  }
}

// The long corrugated bin and vent retain their silhouettes through dust.
// Adjacent wall panels are pegged to circular ribs using the same radius.
function elevator(b,x,y,z,p){
  const h=5.36
  for(const i of [-1,1]){
    const Z=z+i*1.17,Y=y+h+.27*i
    b.pole([x,y,Z],[x,Y,Z],1.1,0x8d816c,1.1,16)
    b.pole([x,Y,Z],[x,Y+.83,Z],1.19,0x604b3e,.173,16)
    b.pole([x,Y+.81,Z],[x,Y+1.04,Z],.18,p.deep,.18,8)
    for(let j=0;j<4;j++){
      const H=y+1.22*(j+1)
      b.pole([x,H,Z],[x,H+.064,Z],1.113,p.wood,1.113,16)
    }
    for(let j=0;j<20;j++){
      const a=j*tau/20,X=x+1.091*sin(a),V=Z+1.091*cos(a)
      b.pole([X,y,V],[X,Y,V],.029,p.stones[2],.027,4)
    }
  }
  b.board(x,y+3.91,z-2.74,.69,3.91,.69,p.stones[0])
  b.board(x,y+7.23,z-.54,.48,.51,2.91,p.wood)
  b.board(x,y+7.81,z-.54,.71,.092,3.04,p.deep)
  for(let j=-1;j<=1;j++)b.board(x+.252*j,y+7.34,z+2.38,.085,.14,.041,0x272621)
  b.pole([x,y+7.29,z-1.2],[x-2.31,y+.24,z+2.1],.132,p.wood,.104)
}

// Seeded strips retain their endpoints at every detail setting.
export function banks(world){
  const {scene,p,centre,width,length,material,random:r,level}=world
  const between=(a,b)=>mix(a,b,r()),pick=arr=>arr[floor(r()*arr.length)]
  const section=7,strips=[]
  // Pinch a creek into the red beds with unequal scarps on either side.
  const bluff=(d,side)=>level===1?1.18+.76*sin(d*.53+side)+.69*cos(d*.27-side)+.19*sin(d*1.94):0
  const top=(d,o)=>.15+.18*smooth(o/.72)+.075*sin(1.7*d+o*3)*clamp(o)+.15*Math.max(o-.66,0)
  // Reuse the build buffers for every strip. Each mesh gets an exact-size
  // copy, so no unused capacity follows it onto the GPU.
  const batch=3,broad=new Brush(5400*batch),fine=new Brush(6400)
  const spans=[]
  let group=[]
  for(let from=-section;from<length+36;from+=section){
    const start=broad.indexCount
    fine.count=fine.indexCount=0
    for(const side of [-1,1]){
      let b=broad
      const xAt=(d,o)=>centre(d)+side*(width(d)+o)
      let row
      for(let i=0;i<=35;i++){
        const d=from+i*.2
        const c=centre(d),w=width(d),first=b.count
        const light=.92+.06*sin(d*1.67)+.09*sin(d*4.31+.4*side)
        for(const [o,y,hue,l] of [
          [-.12,-.35,p.sand,.47],[-.06,.04,p.sand,.78],[.04,.12,p.sand,1.1],
          [.18,.14,p.sand,.91],[.22,.19,p.light,1],[.39,top(d,.39),p.light,.96],
          [.81,top(d,.81),p.grass,1.07],[1.32,top(d,1.32),p.grass,.90],
          [1.85,top(d,1.85)+bluff(d,side)*.13,p.deep,.85],
          [2.44,top(d,2.44)+bluff(d,side)*.81,p.stones[0],.91],
          [7.5,top(d,7.5)+bluff(d,side),p.grass,.93],[14,2.8,p.deep,.84],[32,2.2,p.deep,.84]
        ])b.v(c+side*(w+o),y,-d,hue,light*l)
        if(i)b.band(row,first,13,false)
        row=first
      }
      b=fine
      const stone=(x,y,z,size)=>{
        const h=size*between(.5,.92)
        b.bulb(x,y,z,size,h,size*.91,pick(p.stones),size>.16?7:5,.125,size>.16?4:3,.14)
        if(size>.3&&r()>.33)b.bulb(x-.01,y+h*.72,z,size*.82,.38*h,size*.72,p.light,7,.15,3)
      }
      for(let j=0;j<24;j++){
        const d=from+section*r(),o=between(-.14,.25)
        stone(xAt(d,o),o>.04?.12:0,-d,j<9?between(.19,.44):between(.05,.14))
      }
      for(let j=0;j<63;j++){
        const d=from+section*r(),o=between(.18,1.89),x=xAt(d,o),y=top(d,o)-.025
        const h=between(.16,.57)*(.83+.29*sin(d))
        straw(b,x,y,-d,h,pick([p.leaf,p.light,p.grass]),r,7,.019)
      }
      for(let j=0;j<7;j++){
        const d=from+section*r(),x=xAt(d,between(-.12,.045)),z=-d
        const h=between(.39,1.03)
        straw(b,x,.021,z,h*.87,p.leaf,r,10,.017)
        for(const angle of [-.13,.13]){
          const tip=x+.08+angle
          b.pole([x,0,z],[tip,h,z],.015,p.light,.009,4)
          b.pole([tip,h,z],[tip+angle*.22,h+.14,z],.031,p.wood,.029,5)
        }
      }
      // Sparse clumps on the higher, drier ground. Sample the same
      // profile as the bank so the red-bed courses keep exposed scarps.
      const scrub=random(from*931+side*309+level*51)
      for(let j=0;j<33;j++){
        const d=from+section*scrub(),o=2.44+5.06*scrub()
        const cliff=bluff(d,side)
        const y=mix(top(d,2.44)+.81*cliff,top(d,7.5)+cliff,(o-2.44)/5.06)
        straw(b,xAt(d,o),y-.067,-d,.31+.45*scrub(),j%3?p.grass:p.leaf,scrub,5,.029)
      }
      // Timber rail on alternating stretches. Missing rails expose wire.
      if((from/section+level)%3!==0&&side<0){
        for(let j=0;j<4;j++){
          const d=from+1.75*j,x=xAt(d,1.18),X=xAt(d+1.75,1.18)
          b.pole([x,.17,-d],[x,1.26+.01*j,-d],.081,p.wood,.067,5)
          for(const y of [.72,1.079]){
            const radius=(j+level)%4?.052:.013
            b.pole([x,y,-d],[X,y,-d-1.75],radius,p.wood,radius,4)
          }
        }
      }
      b=broad
      if(side>0&&level!==1)wireSpan(b,5.47,.22,-from,5.47,.22,-from-section,5.62)
      if(level===2&&Math.abs((from/section)%4)===1&&side<0)elevator(b,-7.8,.53,-from-2,p)
      for(let j=0;j<(level===2?1:2);j++){
        const d=from+section*(j+r())*.5,o=j?between(2.91,6.1):between(1.12,1.69)
        const x=xAt(d,o),z=-d,h=between(2.41,5.33)
        const y=top(d,o)+(j?.78:0)*bluff(d,side)
        snag(b,x,y,z,h,p.wood,pick(p.canopy),{twigs:5,leaves:world.crossing?2:7,lean:between(.036,.23)})
      }
    }
    // Only the near-bank detail needs its own vertical fade. The tree
    // line can share draws over several bends without moving any vertices.
    group.push({from,start,end:broad.indexCount})
    if(group.length===batch||from+section>=length+36){
      const terrain=broad.object(material)
      scene.add(terrain)
      spans.push({terrain,group})
      broad.count=broad.indexCount=0
      group=[]
    }
    const details=fine.object(material)
    scene.add(details)
    strips.push({from,details})
  }
  return d=>{
    for(const {terrain,group} of spans){
      let first=Infinity,last=0
      for(const {from,start,end} of group)if(from+section>d-8&&from<d+36){
        first=Math.min(first,start)
        last=end
      }
      terrain.visible=last>first
      if(terrain.visible)terrain.geometry.setDrawRange(first,last-first)
    }
    for(const {from,details} of strips){
      details.visible=from+section>d-6&&from<d+16
      if(details.visible)details.position.y=-1.56*smooth((from-d-10)/6)
    }
  }
}
