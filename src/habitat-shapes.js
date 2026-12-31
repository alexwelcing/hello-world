import * as T from 'three'
import {weatheredSurface} from './habitat-paint.js'

// The three gardens share one mesh builder. Light and broad contact shadows
// are baked into vertices. Swaying grass and leaves store a wind weight.
const {PI,sin,cos,abs,sqrt,floor,max,min}=Math
export const TAU=PI*2
export const clamp=(x,l=0,h=1)=>min(h,max(l,x))
export function smooth(x){x=clamp(x);return x*x*(3-2*x)}
export function randomStream(seed) {
  return (a=0,b=1)=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return a+(b-a)*seed/4294967296
  }
}
export function blend(a,b,t) {
  t=clamp(t)
  return ((a>>16)*(1-t)+(b>>16)*t)<<16 |
    ((a>>8&255)*(1-t)+(b>>8&255)*t)<<8 |
    ((a&255)*(1-t)+(b&255)*t)
}

// The same angular samples recur across thousands of rings. Each profile
// still has its own perturbation and lighting. Keep double precision through
// the sun bake so ring boundaries and the seeded silhouettes stay identical.
const circles=[]
function circle(n) {
  return circles[n]??=Array.from({length:n},(_,i)=>{
    const a=TAU*i/n
    return {a,x:sin(a),z:cos(a),third:sin(a*3),seventh:sin(a*7)}
  })
}
const foliage=[]
const materials=new WeakMap()
function grow(values){
  const larger=new values.constructor(values.length*2)
  larger.set(values)
  return larger
}
export class Patch {
  count=0; indexCount=0
  constructor(seed=41,capacity=256) {
    this.rand=typeof seed==='function'?seed:randomStream(seed)
    this.xyz=new Float64Array(capacity*3)
    this.rgb=new Float64Array(capacity*3)
    this.weights=new Float32Array(capacity)
    this.indices=new Uint32Array(capacity*6)
  }
  get wind(){return this.weights.subarray(0,this.count)}
  v(x,y,z,c,gain=1,w=0) {
    if(this.count===this.weights.length){
      this.xyz=grow(this.xyz)
      this.rgb=grow(this.rgb)
      this.weights=grow(this.weights)
    }
    const id=this.count++,i=id*3
    this.xyz[i]=x;this.xyz[i+1]=y;this.xyz[i+2]=z
    this.rgb[i]=(c>>16)*gain/255
    this.rgb[i+1]=(c>>8&255)*gain/255
    this.rgb[i+2]=(c&255)*gain/255
    this.weights[id]=w
    return id
  }
  tri(a,b,c){
    const i=this.indexCount
    if(i===this.indices.length)this.indices=grow(this.indices)
    this.indices[i]=a;this.indices[i+1]=b;this.indices[i+2]=c
    this.indexCount+=3
  }
  quad(a,b,c,d){this.tri(a,b,d);this.tri(b,c,d)}
  stitch(start,n,closed=true){
    for(let i=0;i<(closed?n:n-1);i++){
      const a=start+i,b=start+(i+1)%n
      this.quad(a-n,b-n,b,a)
    }
  }
  // Latitude rings can be pinched or ruffled independently. This single
  // profile primitive makes fruit, thatch, lanterns, roofs, walls and stones.
  lathe(x,y,z,profile,n=10,rough=0,squash=1,w=0){
    const phase=this.rand(0,TAU),ring=circle(n)
    for(let j=0;j<profile.length;j++){
      const [h,r,c,g=1,l=0]=profile[j],start=this.count
      for(let i=0;i<n;i++){
        const {a,x:dx,z:dz,third,seventh}=ring[i]
        const size=rough&&r?r*(1+rough*(cos(3*a+phase)*.54+sin(5*a-phase)*.38)):r
        const light=.9-.113*dx+.092*dz+.04*rough*seventh
        this.v(x+dx*size,y+h+rough*r*.14*third,z+dz*size*squash,c,g*light+l,w*j/(profile.length-1))
      }
      if(!j)continue
      // Keep the separately shaded tips. Only the zero-area half of each
      // quad at a collapsed ring may be omitted.
      const previous=profile[j-1][1]
      if(r&&previous)this.stitch(start,n)
      else for(let i=0;i<n;i++){
        const a=start+i,b=start+(i+1)%n
        if(previous)this.tri(a-n,b-n,a)
        if(r)this.tri(b-n,b,a)
      }
    }
  }
  ball(x,y,z,r,h,d,c,rough=0,n=8,w=0){
    this.lathe(x,y,z,[[-h,0,c,.52],[-.59*h,.81*r,c,.76],[.11*h,r,c,1],
      [.67*h,.75*r,c,1.08],[h,0,c,1.17]],n,rough,d/r,w)
  }
  pole([x,y,z],[u,v,w],r,c,R=r,n=6){this.stick(x,y,z,u,v,w,r,R,c,n)}
  // General tapered branch or post with end grain.
  stick(x,y,z,X,Y,Z,r,R,c,n=6) {
    const dx=X-x,dy=Y-y,dz=Z-z,len=Math.hypot(dx,dy,dz)||1
    const hz=Math.hypot(dx,dz),ring=circle(n)
    const ax=hz>1e-5?dz/hz:1,az=hz>1e-5?-dx/hz:0
    const bx=-az*dy/len,by=(az*dx-ax*dz)/len,bz=ax*dy/len
    for(let j=0;j<2;j++){
      const start=this.count
      for(let i=0;i<n;i++) {
        const s=ring[i].x,t=ring[i].z,k=j?R:r
        const xx=ax*s+bx*t,yy=by*t,zz=az*s+bz*t
        this.v((j?X:x)+xx*k,(j?Y:y)+yy*k,(j?Z:z)+zz*k,c,
          .86-.16*xx+.21*yy+.145*zz+.09*j)
      }
      if(j)this.stitch(start,n)
      for(let i=1;i<n-1;i++)this.tri(start,start+i,start+i+1)
    }
  }
  // Half extents. Rotations are applied around Z then Y.
  box(x,y,z,rx,ry,rz,c,roll=0,yaw=0) {
    const p=this.count
    for(let j=0;j<8;j++){
      const i=j%4, dx=(i===1||i===2)?rx:-rx, dy=j<4?-ry:ry, dz=i>=2?rz:-rz
      const u=dx*cos(roll)-dy*sin(roll),v=dy*cos(roll)+dx*sin(roll)
      this.v(x+u*cos(yaw)+dz*sin(yaw),y+v,z+dz*cos(yaw)-u*sin(yaw),c,
        (j<4?.68:1.08)-(i===1||i===2?.07:0))
    }
    this.stitch(p+4,4)
    this.quad(p,p+1,p+2,p+3)
    this.quad(p+4,p+5,p+6,p+7)
  }
  leaf(x,y,z,a,len,h,width,c,bend=.11,wind=.034,steps=3) {
    const dx=sin(a),dz=cos(a)
    const curve=foliage[steps]??=Array.from({length:steps+1},(_,i)=>{
      const arc=sin(PI*(i/steps))
      return {arc,span:.015+arc**.66}
    })
    for(let j=0;j<=steps;j++){
      const t=j/steps, w=width*curve[j].span, start=this.count
      for(let s=-1;s<=1;s++){
        const f=s*w
        this.v(x+dx*len*t+dz*f,y+t*h+bend*curve[j].arc+(s?-.23:.18)*w,z+dz*len*t-dx*f,
          c,(.62+.53*t)*(s?1+s*.09:1.12),wind*t*t)
      }
      if(j)this.stitch(start,3,false)
    }
  }
  flower(x,y,z,r,c,heart=0x986537,n=5){
    const p=this.rand(0,TAU)
    for(let i=0;i<n;i++){
      const a=p+i*TAU/n
      this.leaf(x,y,z,a,r,r*(.29-.49*cos(a)),r*2.25/n,c,r*.12,.009,2)
    }
    this.ball(x,y+r*.105,z,r*.31,r*.28,r*.31,heart,0,5)
  }
  // Project the highest occluder into a shared sun-space atlas. A Poisson
  // footprint gives broad penumbrae without a shadow pass on the phone.
  static bake(patches,casters=[]) {
    const size=512,atlas=new Float32Array(size*size).fill(-5)
    const at=(x,y,z)=>{
      const i=floor(256+13*(x+y*.81)),j=floor(256+13*(z-y*.48))
      // Guard the sparse horizon rows against wrapping onto near ground.
      return i<2||i>=size-2||j<2||j>=size-2?-1:i+j*size
    }
    for(const {xyz:v,count} of patches.concat(casters))for(let i=0;i<count*3;i+=3){
      const j=at(v[i],v[i+1],v[i+2])
      if(j>=0&&v[i+1]>atlas[j])atlas[j]=v[i+1]
    }
    const offsets=[0,-1,1,-size,size,-size+1,size+1,size-1,-size-1,-2,2,2*size,-2*size]
    for(const {xyz:v,rgb:c,count} of patches)for(let i=0;i<count*3;i+=3){
      const j=at(v[i],v[i+1],v[i+2]),height=v[i+1]+.142
      if(j<0)continue
      let occlusion=0
      for(let k=0;k<offsets.length;k++){
        if(atlas[j+offsets[k]]>height&&++occlusion===7)break
      }
      const a=occlusion/7
      c[i]*=1-.394*a;c[i+1]*=1-.336*a;c[i+2]*=1-.259*a
    }
  }
  mesh(uniforms) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz.subarray(0,this.count*3),3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb.subarray(0,this.count*3),3))
    g.setAttribute('wind',new T.Float32BufferAttribute(this.wind,1))
    const Index=this.count<65535?T.Uint16BufferAttribute:T.Uint32BufferAttribute
    g.setIndex(new Index(this.indices.subarray(0,this.indexCount),1))
    return new T.Mesh(g,Patch.material(uniforms))
  }
  static material(uniforms) {
    // One opaque program and uniform set per habitat, shared with props.
    if(materials.has(uniforms))return materials.get(uniforms)
    const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms,vertexShader:`
      uniform vec3 mist;
      uniform float time;
      varying vec3 local,pigment;
      varying float distanceFade;
      attribute float wind;
      void main(){
        local=position;
        vec3 p=position;
        p.x+=wind*(sin(p.x*.94+p.z*1.28+time*1.78)+.42*sin(3.16*time-p.z*.69));
        vec4 pos=modelViewMatrix*vec4(p,1.);
        distanceFade=smoothstep(9.,25.,-pos.z);
        pigment=mix(color,mist,distanceFade*.95);
        gl_Position=projectionMatrix*pos;
      }`,fragmentShader:weatheredSurface})
    materials.set(uniforms,mat)
    return mat
  }
}
