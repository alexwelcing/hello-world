import * as T from 'three'

// The three gardens share one mesh builder. Light and broad contact shadows
// are baked into vertices. Swaying fins, grass and leaves store a wind weight.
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

export class Patch {
  xyz=[]; rgb=[]; wind=[]; indices=[]
  constructor(seed=41){this.rand=randomStream(seed)}
  v(x,y,z,c,gain=1,w=0) {
    this.xyz.push(x,y,z)
    this.rgb.push((c>>16)*gain/255,(c>>8&255)*gain/255,(c&255)*gain/255)
    this.wind.push(w)
    return this.wind.length-1
  }
  tri(a,b,c){this.indices.push(a,b,c)}
  quad(a,b,c,d){this.indices.push(a,b,d,b,c,d)}
  stitch(start,n,closed=true){
    for(let i=0;i<(closed?n:n-1);i++){
      const a=start+i,b=start+(i+1)%n
      this.quad(a-n,b-n,b,a)
    }
  }
  // Latitude rings can be pinched or ruffled independently. This single
  // profile primitive makes fruit, thatch, lanterns, roofs, walls and stones.
  lathe(x,y,z,profile,n=10,rough=0,squash=1,w=0){
    const phase=this.rand(0,TAU)
    for(let j=0;j<profile.length;j++){
      const [h,r,c,g=1,l=0]=profile[j],start=this.wind.length
      for(let i=0;i<n;i++){
        const a=TAU*i/n,dx=sin(a),dz=cos(a)
        const size=r*(1+rough*(cos(3*a+phase)*.54+sin(5*a-phase)*.38))
        const light=.9-.113*dx+.092*dz+.04*rough*sin(7*a)
        this.v(x+dx*size,y+h+rough*r*.14*sin(3*a),z+dz*size*squash,c,g*light+l,w*j/(profile.length-1))
      }
      if(j)this.stitch(start,n)
    }
  }
  ball(x,y,z,r,h,d,c,rough=0,n=8,w=0){
    this.lathe(x,y,z,[[-h,0,c,.52],[-.59*h,.81*r,c,.76],[.11*h,r,c,1],
      [.67*h,.75*r,c,1.08],[h,0,c,1.17]],n,rough,d/r,w)
  }
  // General tapered branch or post with end grain.
  stick(x,y,z,X,Y,Z,r,R,c,n=6) {
    const dx=X-x,dy=Y-y,dz=Z-z,len=Math.hypot(dx,dy,dz)||1
    const hz=Math.hypot(dx,dz)
    const ax=hz>1e-5?dz/hz:1,az=hz>1e-5?-dx/hz:0
    const bx=-az*dy/len,by=(az*dx-ax*dz)/len,bz=ax*dy/len
    for(let j=0;j<2;j++){
      const start=this.wind.length
      for(let i=0;i<n;i++) {
        const s=sin(i*TAU/n),t=cos(i*TAU/n),k=j?R:r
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
    const p=this.wind.length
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
    for(let j=0;j<=steps;j++){
      const t=j/steps, w=width*(.015+sin(PI*t)**.66), start=this.wind.length
      for(let s=-1;s<=1;s++){
        const f=s*w
        this.v(x+dx*len*t+dz*f,y+t*h+bend*sin(PI*t)+(s?-.23:.18)*w,z+dz*len*t-dx*f,
          c,(.62+.53*t)*(s?1+s*.09:1.12),wind*t*t)
      }
      if(j)this.stitch(start,3,false)
    }
  }
  flower(x,y,z,r,c,heart=0xffac32,n=5){
    const p=this.rand(0,TAU)
    for(let i=0;i<n;i++){
      const a=p+i*TAU/n
      this.leaf(x,y,z,a,r,r*(.29-.49*cos(a)),r*2.25/n,c,r*.12,.009,2)
    }
    this.ball(x,y+r*.105,z,r*.31,r*.28,r*.31,heart,0,5)
  }
  // Project the highest occluder into a shared sun-space atlas. A Poisson
  // footprint gives broad penumbrae without a shadow pass on the phone.
  bake() {
    const size=512,atlas=new Float32Array(size*size).fill(-5),v=this.xyz,c=this.rgb
    const at=(x,y,z)=>floor(256+13*(x+y*.52))+size*floor(256+13*(z-y*.33))
    for(let i=0;i<v.length;i+=3){
      const j=at(v[i],v[i+1],v[i+2])
      if(v[i+1]>atlas[j])atlas[j]=v[i+1]
    }
    const offsets=[0,-1,1,-size,size,-size+1,size+1,size-1,-size-1,-2,2,2*size,-2*size]
    for(let i=0;i<v.length;i+=3){
      const j=at(v[i],v[i+1],v[i+2])
      let occlusion=0
      for(const d of offsets)if(atlas[j+d]>v[i+1]+.142)occlusion++
      const a=min(1,occlusion/7)
      c[i]*=1-.32*a;c[i+1]*=1-.245*a;c[i+2]*=1-.127*a
    }
  }
  mesh(uniforms,shadow=false) {
    if(shadow)this.bake()
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setAttribute('wind',new T.Float32BufferAttribute(this.wind,1))
    g.setIndex(this.indices)
    const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms,vertexShader:`
      uniform vec3 mist;
      uniform float time;
      varying vec3 rgb;
      attribute float wind;
      void main(){
        vec3 p=position;
        p.x+=wind*(sin(p.x*.94+p.z*1.28+time*1.78)+.42*sin(3.16*time-p.z*.69));
        vec4 pos=modelViewMatrix*vec4(p,1.);
        float fog=smoothstep(11.,28.,-pos.z);
        rgb=mix(color,mist,fog*.88);
        gl_Position=projectionMatrix*pos;
      }`,fragmentShader:`
      varying vec3 rgb;
      void main(){
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(rgb,0.,1.),1.));
        #include <colorspace_fragment>
      }`})
    return new T.Mesh(g,mat)
  }
}
