// Course scenery is baked in small, independently culled strips. The vertex
// palette is authored in display space, including sun, bounce and occlusion.
import * as T from 'three'
const {sin,cos,PI,sqrt,hypot,floor}=Math, tau=PI*2
export const mix=(a,b,k)=>a+(b-a)*k
export const clamp=x=>Math.min(1,Math.max(0,x))
export const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export const rgb=c=>[c>>16,(c>>8)&255,c&255]
export function blend(a,b,t){
  return (mix(a>>16,b>>16,t)<<16)|(mix(a>>8&255,b>>8&255,t)<<8)|mix(a&255,b&255,t)
}
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

export function paints(p,time){
  return new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{clock:time,fog:{value:new T.Vector3(...rgb(p.fog)).multiplyScalar(1/255)}},
    vertexShader:`
      attribute vec4 tint;
      varying vec3 pigment;
      uniform vec3 fog;
      uniform float clock;
      void main(){
        vec3 point=position;
        float bend=sin(point.z*1.3+clock*1.83+.45*point.x)*.7+.3*sin(point.x*3.3+clock*2.76);
        point.x+=bend*tint.w*.16;
        vec4 eye=modelViewMatrix*vec4(point,1.);
        float distant=smoothstep(8.,39.,-eye.z);
        pigment=mix(tint.rgb*(1.+tint.w*.12*bend),fog,distant);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying vec3 pigment;void main(){gl_FragColor=vec4(pigment,1.);}`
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
  // Broad irregular crowns, faceted stones and the much smoother hero props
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
  // Convex folded foliage, petals, paddles and pointed rushes.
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
  flower(x,y,z,r,c,n=6){
    for(let i=0;i<n;i++){
      const a=tau*i/n+z
      this.blade(x,y,z,a,r,r*(.34-.46*cos(a)),r*.43,c,r*.21,.03,2)
    }
    this.bulb(x,y+.15*r,z,r*.41,r*.36,r*.41,0xffd44a,5,0,3)
  }
}

// The tree line changes as the river deepens. Small props use the geometry
// hash of the tree itself, so adding a tassel never re-rolls the next bend.
function trimTree(b,world,crown,x,h,z,size,side) {
  const {p,crossing,level}=world
  const outer=x-.98*size*side
  if(!level&&!crossing){
    // Trailing willow ribbons
    for(let j=0;j<11;j++){
      const u=sin(j*1.3+z),v=cos(j*1.3+z)
      b.blade(x+size*1.29*u,h+.21*size,z+size*1.21*v,j*1.3+z,
        .24,-size*(.99+.26*sin(j*7+x)),.095,j%3?p.leaf:p.light,.03,.96)
    }
  }else if(!level){
    const y=h-.96*size
    b.pole([x,h,z],[outer,h,z],.044,p.wood,.027)
    b.pole([outer,h,z],[outer,y,z],.013,p.gold,.01,4)
    b.bulb(outer,y,z,.196,.25,.196,0xff7b26,8,.01,4,.37)
    b.bulb(outer,y,z,.207,.16,.207,0xffed85,8,.01,4,.69)
    b.blade(outer,y-.22,z,.32,.07,-.31,.049,0xff6346,.04,.64)
  }else if(level===1&&!crossing){
    // Forks of pink staghorn on the rocky shore
    const base=[outer,.21,z],hue=0xff7469
    for(const sign of [-1,1]){
      const elbow=[outer+sign*.32,.67,z]
      b.pole(base,elbow,.112,hue,.091)
      for(const spread of [-1,1]){
        const tip=[elbow[0]+spread*.146,.96+.097*sign*spread,z+.047*spread]
        b.pole(elbow,tip,.076,hue,.04)
        b.bulb(...tip,.063,.075,.063,0xffd1b0,6,.01,3)
      }
    }
  }else if(level===1){
    // Starfruit among the cool blue foliage
    const y=h-.76*size
    b.pole([outer,h,z],[outer,y,z],.011,crown,.01,4)
    for(let j=0;j<5;j++){
      const a=j*tau/5,y0=y+.025
      b.pole([outer,y0,z],[outer+.24*sin(a),y0+.24*cos(a),z],.093,0xffdb66,.006,4)
    }
  }else if(crossing){
    for(let j=-1;j<=1;j++){
      const y=1.65-.64*Math.abs(j),tip=[outer+j*.57,y,z]
      b.pole([outer,.17,z],tip,.092,j?p.leaf:0x79a6ff,.171)
      b.pole(tip,[tip[0]+.095*j,y+.46,z],.171,0x96fff2,.001)
    }
  }
}

// Continuous banks use the navigation centreline. Width varies independently
// of bend radius, keeping both outer lanes traversable even in the narrows.
export function banks(world){
  const {scene,p,centre,width,length,material,random:r,level}=world
  const between=(a,b)=>mix(a,b,r()),pick=arr=>arr[floor(r()*arr.length)]
  const section=7,strips=[]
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
          [1.85,top(d,1.85),p.deep,.85],[3.8,top(d,3.8),p.deep,.82],
          [7.5,top(d,7.5),p.grass,.93],[14,2.8,p.deep,.84],[32,2.2,p.deep,.84]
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
      for(let j=0;j<23;j++){
        const d=from+section*r(),o=between(.22,1.3)
        const x=xAt(d,o),y=top(d,o)-.045,z=-d,size=between(.24,.67)
        for(let k=0;k<6;k++)b.blade(x,y,z,k*2.4+x,size*between(.22,.72),size*between(.25,1.12),size*between(.068,.19),pick([p.leaf,p.grass,p.light]),size*.19,.33,2)
        if(j<8)b.flower(x,y+size*.68,z,size*.38,pick(p.blooms))
      }
      for(let j=0;j<6;j++){
        const d=from+section*r(),x=xAt(d,between(-.12,.04)),z=-d
        const height=between(.39,.89)
        for(let k=0;k<4;k++)b.blade(x,.012,z,2.4*k+z,.24,height*between(.33,.92),.04,p.leaf,.1,.26)
        const tip=x+.09*sin(d)
        b.pole([x,0,z],[tip,height,z],.018,p.light,.012,4)
        b.bulb(tip,height,z,.055,.164,.055,pick([p.gold,p.blooms[1]]),5,.01,4)
      }
      for(let j=0;j<120;j++){
        const d=from+section*r(),o=between(.21,.95),x=xAt(d,o),y=top(d,o)-.02
        const a=b.v(x-.025,y,-d,p.deep)
        b.v(x+.025,y,-d,p.grass)
        b.v(x+.07*sin(d*.4+j),y+between(.08,.24),-d-.02,p.light,1.1,.21)
        b.tri(a,a+1,a+2)
      }
      for(let j=0;j<4;j++){
        const d=from+section*r(),x=xAt(d,between(-.52,-.29)),z=-d
        const rad=between(.13,.29),start=b.v(x,.018,z,p.grass,.63)
        for(let n=0;n<=11;n++){
          const a=n*.53+x*5,k=b.v(x+sin(a)*rad,.03,z+cos(a)*rad,p.leaf,n%2?1:.89)
          if(n)b.tri(start,k-1,k)
        }
        if(j===0)b.flower(x,.074,z,.18,p.blooms[0],7)
      }
      // The crowns overhang the river, with cool shadowed skirts and
      // smaller lobes toward the sun. Clustered trunks break the skyline.
      b=broad
      for(let j=0;j<9;j++){
        const d=from+section*r(),o=between(.97,3.1),x=xAt(d,o),y=top(d,o)
        const size=between(.45,1.18)
        b.bulb(x,y-.08,-d,size,size*.74,size*.94,pick([p.grass,p.deep,p.leaf]),7,.12)
      }
      for(let j=0;j<5;j++){
        const d=from+(j+r())/5*section,o=j%2?between(3.7,7.4):between(1.55,3.28)
        const x=xAt(d,o),z=-d,h=between(1.68,4.3),r0=between(.8,1.38)
        const mid=[x+.2*side,h*.55,z+.13],end=[x-.15*side,h,z]
        b.pole([x,.03,z],mid,.31,p.wood,.16,7)
        b.pole(mid,end,.162,p.wood,.102)
        b.pole(mid,[x-side*.63,h*.84,z+.27],.093,p.wood,.05)
        const crown=pick(p.canopy)
        if(!(j%2))trimTree(b,world,crown,x,h,z,r0,side)
        for(let k=0;k<6;k++){
          const a=k*2.4+x,fall=k/6,m=r0*between(.61,1.1)
          b.bulb(x+sin(a)*fall*r0*1.16,h+r0*(.64-1.07*fall),z+cos(a)*r0*fall,
            m,m*.79,m,blend(crown,p.deep,.64*fall),8,.079,4,.10)
        }
        if(j%2===0)for(let k=0;k<5;k++){
          const xx=x+between(-.75,.75)
          b.bulb(xx,h+.52*r0+between(-.46,.62),z+.84*r0,.33,.28,.32,crown,6,.15,3,.15)
        }
      }
      if(level===2){
        const d=from+3,x=xAt(d,3.55),r0=between(1.1,2.1)
        b.bulb(x,1.2,-d,r0,2.32*r0,r0,p.stones[0],9,.19,6)
        b.bulb(x+.15,1.2+2.19*r0,-d,r0*.63,.52,r0*.82,p.leaf,9,.13,4)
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
