// A little flooded glade. All shore, water and scatter share a single bank curve.
// Bake vertex colours, occlusion and the canopy light field once at startup.
import {shade} from './shade.js'
import * as T from 'three'
import { stream, waterfall } from './water.js'
const {sin, cos, PI, abs, min, max, sqrt, pow, exp} = Math
const tau = 2 * PI
const clamp = x => max(0,min(1,x))
const smooth = x => clamp(x)**2*(3-2*clamp(x))
export function edge(z) {
  const bend = smooth((abs(z)-.8)/2.6)
  return [bend*(.94*sin(z*1.03-1.12)+.37*sin(z*1.74)),
          .724+.041*cos(z*4)+.022*sin(z*8)+bend*(.37+.24*sin(2*z+1.9))]
}
function terrain(x,z) {
  const [c,w]=edge(z)
  const d=abs(x-c)-w
  const wild=smooth(max(abs(z)-1.35,abs(x)-2.12))
  return .112 + smooth(d/.27)*(.036 + wild*(.19+.12*sin(2*x-z)+.07*cos(4*z+2*x)))
    + wild*(.034*sin(5*x-z*3)+.15*max(d-1,0)) + .9*smooth((-z-3.55)*3)
}
export function ground(x,z){
  const [c,w]=edge(z)
  return terrain(x,z)*smooth((abs(x-c)-w+.05)*6)
}
function light(x,z){
  const sun=sin(2.1*x+z*.6+cos(z*2.9-x))+cos(x*2.7-z*2.3)+.7*sin(x*5.3+z*6.6)
  const shade=smooth((x*x*.83+z*z*.6-2.3)/10)
  return (.88+.24*smooth((sun+.8)*.92))*(1-shade*.36)
}
function color(hex){return new T.Color(hex)}
function paint(hex,k=1){return color(hex).multiplyScalar(k)}
class Batch {
  p=[];c=[];f=[];wind=[]
  v(x,y,z,tint,breeze=0){
    this.p.push(x,y,z);this.c.push(tint.r,tint.g,tint.b);this.wind.push(breeze)
    return this.wind.length-1
  }
  tri(i,j,k){this.f.push(i,j,k)}
  quad(a,b,c,d){this.f.push(a,b,d,b,c,d)}
  mesh(scene,t){
    shade(this.p,this.c)
    const g=new T.BufferGeometry()
    for(const [name,array,n] of [['position',this.p,3],['color',this.c,3],['breeze',this.wind,1]])
      g.setAttribute(name,new T.Float32BufferAttribute(array,n))
    g.setIndex(this.f)
    const m=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{uTime:t},
    vertexShader:`
    varying vec3 tint;
    attribute float breeze;
    uniform float uTime;
    void main(){
      vec3 p=position;
      float f=sin(p.z*1.8+uTime*1.7+p.x*.79)+.4*sin(p.x*3.-p.z*2.+2.4*uTime);
      p.x+=breeze*f;
      vec3 lit=color*(1.+breeze*f*2.);
      float haze=smoothstep(3.1,12.,-p.z);
      tint=mix(lit,vec3(.39,.61,.46),haze*.68);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,fragmentShader:`
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`})
    scene.add(new T.Mesh(g,m))
  }
}
export function landscape(scene,time) {
  const b=new Batch()
  let seed=618
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
  const between=(l,h)=>l+(h-l)*rnd(), pick=a=>a[Math.floor(rnd()*a.length)]
  const beach=0xeec997, dark=0x285c49, lime=0xc2e45b
  // Sections through the turf, exposed soil and shell sand at the waterline.
  for(const s of [-1,1]){
    let prev
    for(let i=0;i<=280;i++){
      const z=i*.075-10, [c,w]=edge(z),row=[]
      for(const [d,off,hue] of [[-.14,-.32,0x6c7655],[-.08,-.08,0xab915e],[.032,-.041,beach],[.086,-.037,0xf0ce89],[.09,.001,0x89ab40],[.17,0,0xb6d956],
        ...Array.from({length:32},(_,j)=>[.23+j*.24,0,0])]){
        const x=c+s*(w+d), y=terrain(x,z)+off
        const lawn=color(0x72c24c).lerp(color(0xc7e96c),clamp(.45+.28*sin(x*4-z*2)+.14*cos(x*7+z*5)))
        lawn.lerp(color(0x128455),smooth((abs(x)-1.45)*.55)+.11*sin(z*4+x*3))
        const col=paint(hue||lawn,light(x,z)*between(.96,1.04))
        row.push(b.v(x,y,z,col))
        const j=row.length-1
        if(prev && j)b.quad(prev[j-1],prev[j],row[j],row[j-1])
      }
      prev=row
    }
  }
  // Warped elliptical stones and cushions, with a soft shaded foot and a sunlit cap.
  function mound(x,y,z,r,h,d,hue,n=9,irregular=.15){
    const phase=rnd()*tau, k=light(x,z),base=color(hue)
    let last
    for(let j=0;j<=4;j++){
      const a= j===4?1.57:j*.52-.51, row=[]
      for(let i=0;i<n;i++){
        const t=i*tau/n, size=cos(a)*(1+irregular*(.5*cos(t*3-phase)+.37*sin(t*5+phase)+.3*cos(t*2+phase)))
        const dx=size*cos(t), dz=size*sin(t)
        const tint=base.clone().lerp(color(0xfff5b6),.11*clamp(sin(a)-dx*.8))
        const shade=clamp(.37+sin(a)*.55-.24*dx+dz*.08)
        row.push(b.v(x+r*dx,y+h*(sin(a)+irregular*dx*.5),z+d*dz,tint.multiplyScalar((.24+.86*shade)*k)))
      }
      if(last)for(let i=0;i<n;i++)b.quad(last[i],last[(i+1)%n],row[(i+1)%n],row[i])
      last=row
    }
  }
  // Bent, folded leaves have a bright central vein, contrasting half blades and curled tips.
  function leaf(x,y,z,angle,length,height,width,hue,curve=.13,breeze=.024,n=4){
    const dx=sin(angle),dz=cos(angle), k=light(x,z), base=color(hue)
    let last
    for(let j=0;j<=n;j++){
      const t=j/n, l=length*t, rise=height*t+curve*sin(t*PI)
      const w=width*(.02+pow(sin(PI*pow(t,1.1)),.72))
      const row=[]
      for(let e=-1;e<=1;e++){
        const mid=e===0
        const shade=(.34+.74*t)*(mid?1.19:1+.17*e*dz)
        const tint=base.clone().lerp(color(0xfffda8),(.10+(mid?.11:0))*t).multiplyScalar(k*shade)
        row.push(b.v(x+dx*l+dz*e*w,y+rise+(mid?w*.2:-w*.18)+w*.14*e,z+dz*l-dx*e*w,tint,breeze*t*t))
      }
      if(last)for(let a=0;a<2;a++)b.quad(last[a],last[a+1],row[a+1],row[a])
      last=row
    }
  }
  function plant(x,z,r,count=9,y=ground(x,z),hue=0){
    const phase=rnd()*tau
    for(let i=0;i<count;i++){
      const f=i/count,l=r*(1-f*.69)*between(.77,1.19)
      leaf(x,y-.04,z,phase+i*2.4,l,r*(.03+.94*f),r*between(.105,.25),
        hue||pick([0x2b9557,0x4db34f,0x88c643,0x288754,0x70bb38,0x98cf51]),r*between(.19,.48),r*.07)
    }
  }
  function flower(x,y,z,r,hue,petals=5,tilt=.5){
    const a0=rnd()*tau
    for(let j=0;j<petals;j++){
      const a=a0+tau*j/petals
      leaf(x,y,z,a,r,r*(.23-tilt*cos(a)),r*1.9/petals,hue,r*.15,.004,3)
    }
    mound(x,y+r*.12,z,r*.34,r*.29,r*.34,0xffb42b,5,0)
  }
  function stones(x,z,r,y=ground(x,z)){
    const h=r*between(.45,.85), d=r*between(.62,1.1)
    mound(x,y-.03,z,r,h,d,pick([0x9da18c,0x998e7e,0x848e84,0xb69e82,0x768d83]))
    if(r>.32 && rnd()>.23){
      mound(x-.04,y+h*.74,z-.02,r*.82,h*.41,d*.84,pick([0x67a43d,0x96c943,0x7dbb3b]),10,.18)
      plant(x,y===0?z-.03:z,r*.52,5,y+h*1.04)
    }
  }
  function cattail(x,z,h) {
    const y=.015, a=between(-.17,.17),u=x+a*h
    let last
    for(const [t,w,col] of [[0,.019,dark],[.77,.011,0xb7c653],[.79,.048,0x6e3d2b],[.98,.046,0xce7640],[1,.015,0xf5aa54],[1.06,.005,0xe8c27e]]){
      const p=x+a*h*t
      const j=b.v(p-w,h*t+y,z,color(col),t*.045)
      b.v(p+w,h*t+y,z,paint(col,.7),t*.045)
      if(last)b.quad(last,last+1,j+1,j)
      last=j
    }
    for(let j=0;j<4;j++)leaf(x,.01,z,rnd()*tau,h*.3,h*rnd()*.55,h*.034,0x7eb637,h*.26,.04,3)
  }
  function lily(x,z,r,bloom) {
    const t0=rnd()*tau, y=between(.015,.028)
    const center=b.v(x,y,z,color(0x2e9861))
    for(let j=0;j<=15;j++){
      const a=t0+j*.39
      const v=b.v(x+r*sin(a),y+.011,z+r*cos(a),color(j%2?0x86c953:0x9cd467))
      if(j)b.tri(center,v-1,v)
    }
    if(bloom){
      flower(x,.067,z,r*.83,0xff8aaf,8,0)
      flower(x,.10,z,r*.59,0xffe3cf,7,0)
    }
  }
  // Sun-flecked turf. Leave a clear playing space on both banks.
  for(let i=0;i<3900;i++){
    const z=between(-6,6), s=pick([-1,1]), [c,w]=edge(z)
    const d=between(.13,4.9),x=c+s*(w+d),y=terrain(x,z)
    const open=abs(x)<2.23 && abs(z)<1.6 && d>.26
    const h=between(.046,.16)*(open?.32:1),shade=light(x,z)
    const hue=pick([0x7ead30,0xfff586,0x75b23a,0xa8d338,0x54a339])
    for(let j=0;j<(open?1:3);j++){
      const dx=between(-.07,.07), width=between(.018,.044)
      const v=b.v(x-width,y-.008,z,paint(hue,.74*shade))
      b.v(x+width,y-.008,z,paint(hue,.74*shade))
      b.v(x+dx,y+h*rnd()+.022,z-.034,paint(hue,1.1*shade),.017)
      b.tri(v,v+1,v+2)
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<180;i++){
      const z=between(-6,6), [c,w]=edge(z),d=between(-.08,.16)
      const r=between(.025,.12)
      if(abs(z)>1.6||r<.068)stones(c+s*(w+d),z,r,d<.02?.008:.069)
    }
    for(let i=0;i<77;i++){
      const z=between(-6,6), [c,w]=edge(z),x=c+s*(w+between(.25,5.8))
      if(abs(x)<2.42 && abs(z)<1.88)continue
      const r=between(.24,.69)
      if(i%3===0)stones(x,z,r)
      else mound(x,ground(x,z)-.1,z,r,r*between(.5,1.14),r,pick([0x43974a,0x287c50,0x71b847,0x8aba3d]))
    }
    for(let i=0;i<172;i++){
      const z=between(-6.4,6.4), [c,w]=edge(z),x=c+s*(w+between(.3,5.5))
      if(abs(x)<2.45 && abs(z)<1.78)continue
      const r=between(.17,.65)
      if(i%3===0){
        const col=pick([0xffede3,0xffc12f,0xff8954,0xf97e87,0xffffed,0xc0a0ff])
        for(let j=0;j<4;j++){
          const xx=x+between(-.19,.19),zz=z+between(-.17,.17)
          flower(xx,ground(xx,zz)+.125,zz,between(.064,.139),col)
        }
      }else plant(x,z,r,7)
    }
    for(const z0 of [-3.1,-2.15,2.1,3.35,5.5]){
      const z=z0+between(-.35,.35),[c,w]=edge(z), x=c+s*w
      if(rnd()>.27)for(let i=0;i<5;i++)cattail(x+s*between(.02,.21),z+between(-.21,.16),between(.53,1.11))
      stones(x+s*.32,z+.25,.27)
      plant(x+s*.42,z+.19,.38)
    }
    // Taller background silhouettes beyond the little cascade.
    for(let i=0;i<28;i++){
      let z=between(-9.3,-5),x=s*between(1.9,8),r=between(.36,1.1)
      mound(x,terrain(x,z),z,r,r*1.25,r,pick([0x367848,0x257247,0x358b48,0x7ead3a]))
      if(i%3===1)mound(x,.25,z,r*.27,between(4,10),r*.27,0x66523c)
    }
  }
  for(const [z,s,r] of [[-2.08,-1,.21],[-2.38,-1,.15],[1.99,1,.18],[2.33,1,.22],[2.55,1,.14],[3.14,-1,.32],[3.46,-1,.16],[3.74,-1,.25],[4.34,1,.34],[-3.12,1,.27],[-3.28,1,.14]]){
    const [c,w]=edge(z)
    lily(c+s*(w-.33),z,r,r>.2)
  }
  for(const [x,z,r] of [[-2.67,1.34,.62],[2.6,1.66,.62],[-2.32,-1.49,.37],[2.37,-1.6,.5],[-1.7,2.82,.7],[1.99,3.3,.67]]){
    plant(x,z,r)
    for(let i=0;i<4;i++){
      const xx=x+between(-.33,.32), zz=z+between(-.16,.32)
      flower(xx,ground(xx,zz)+.28,zz,between(.11,.18),i%3?0xfff7e1:0xff8a68)
    }
  }
  // Tree crowns and a few broad leaves frame the pool.
  for(const s of [-1,1]) {
    for(let i=0;i<97;i++){
      const z=between(-8.7,-4.47),[c,w]=edge(z),x=c+s*(w+between(.13,2.8)), r=between(.15,.8)
      const y=terrain(x,z)
      if(i%2)plant(x,z,r,6,y+.07)
      else if(i%4===0)stones(x,z,r)
      else mound(x,y,z,r,r*1.3,r,pick([0x46944d,0x91bd2c,0x2e9556]))
    }
    for(let i=0;i<60;i++){
      const x=s*between(1.62,6),z=between(4.07,7.85),r=between(.38,1.06)
      plant(x,z,r,7,terrain(x,z)+.18,pick([0x1d8656,0x64b33e,0x228052]))
    }
    for(const [x,z] of [[2.2,2.53],[3.45,1.48],[1.42,4.32],[2.75,-2.14],[4.43,-1.48],[2.1,-3.58]]){
      const h=terrain(s*x,z)+.04
      for(let i=0;i<6;i++){
        const a=i*2.4,xx=s*x+cos(a)*.39,zz=z+sin(a)*.36
        plant(xx,zz,.36,5,h)
        flower(xx,h+.38,zz,between(.115,.2),i%2?0xffad49:0xfff8d8)
      }
    }
  }
  // A small, bowed footbridge upstream. Each plank is a shaded timber.
  function beam(x,y,z,rx,ry,rz,tint) {
    const v=b.wind.length
    for(let k=0;k<8;k++){
      const f=k%4
      b.v(x+((f===1||f===2)?rx:-rx),y+(k<4?-ry:ry),z+(f>=2?rz:-rz),paint(tint,k<4?.46:1))
    }
    b.quad(v+4,v+5,v+6,v+7)
    for(let j=0;j<4;j++)b.quad(v+j,v+(j+1)%4,v+(j+1)%4+4,v+j+4)
  }
  const bridgeZ=-5.41,center=edge(bridgeZ)[0]
  for(let i=-7;i<8;i++){
    const x=center+i*.232, y=1.27-.004*i*i
    beam(x,y,bridgeZ,.113,.076,.38+sin(i*19.24)*.034,pick([0xb37747,0xac7046,0xcb8955]))
    if(i%3===0)for(const s of [-1,1]){
      beam(x,y+.158,bridgeZ+s*.37,.076,.31,.076,0x81452c)
      beam(x,y+.465,bridgeZ+s*.37,.079,.028,.077,0xeab66c)
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<70;j++){
      const u=j/5-7
      const y=1.58-.004*u*u-.082*abs(sin(PI*u/3))
      beam(center+u*.232,y,bridgeZ+s*.37,.031,.031,.029,0xe4b471)
    }
    for(let i=0;i<39;i++){
      const x=s*between(1.74,3.24),z=between(-6,-3.89),y=terrain(x,z)+between(.08,.36)
      plant(x,z,between(.22,.61),6,y)
      if(i%4===0)flower(x,y+.31,z,.19,0xffefcc)
    }
    // Foreground ferns hang over the outer banks.
    for(let i=0;i<10;i++){
      const x=s*between(1.53,3.3),z=between(5.53,7.86),y=terrain(x,z)+.38
      plant(x,z,between(.5,1.03),9,y,pick([0x458749,0x2c7146,0x52943a]))
      if(i%3===0)flower(x,y+.43,z,.235,0xffc67c)
    }
    for(const [cx,cz] of [[2.33,.58],[1.77,-1.65],[1.67,1.72],[1.94,-3.5]]){
      for(let i=0;i<6;i++){
        const x=s*(cx+between(-.18,.18)),z=cz+between(-.13,.13),y=ground(x,z)
        plant(x,z,.143,4,y)
        flower(x,y+.119,z,between(.057,.099),i%2?0xfffdf4:0xffbe43)
      }
    }
  }
  b.mesh(scene,time)
  const water=stream(scene,edge,time)
  waterfall(scene,edge,time)
  return water
}
