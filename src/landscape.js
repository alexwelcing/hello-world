// A little flooded glade. All shore, water and scatter share a single bank curve.
// Bake vertex colours, occlusion and the canopy light field once at startup.
import {shade,shoreFragment} from './shade.js'
import * as T from 'three'
import { stream, waterfall } from './water.js'
const {sin, cos, PI, abs, min, max, pow} = Math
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
const palette=new Map()
function color(hex){
  let c=palette.get(hex)
  if(!c){c=new T.Color(hex);palette.set(hex,c)}
  return c
}
function paint(hex,k=1){return color(hex).clone().multiplyScalar(k)}
class Batch {
  p=[];c=[];f=[];details=[]
  v(x,y,z,tint,kind=0,u=0,v=0){
    this.p.push(x,y,z)
    this.c.push(tint.r,tint.g,tint.b)
    this.details.push(kind,u*255,v*255)
    return this.p.length/3-1
  }
  tri(i,j,k){this.f.push(i,j,k)}
  quad(a,b,c,d){this.f.push(a,b,d,b,c,d)}
  mesh(scene){
    const atlas=shade(this.p,this.c,this.f)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setAttribute('surface',new T.Uint8BufferAttribute(this.details,3))
    g.setIndex(this.f)
    const m=new T.ShaderMaterial({
      side:T.DoubleSide,vertexColors:true,uniforms:{atlas:{value:atlas}},
      vertexShader:`
        varying vec3 tint,loc,detail;
        attribute vec3 surface;
        void main(){
          tint=color;loc=position;detail=vec3(surface.x,surface.yz/255.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:shoreFragment
    })
    scene.add(new T.Mesh(g,m))
    return atlas
  }
}
export function landscape(scene,time) {
  const b=new Batch()
  let seed=618
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
  const between=(l,h)=>l+(h-l)*rnd(), pick=a=>a[Math.floor(rnd()*a.length)]
  const beach=0xeec997, dark=0x285c49, lime=0xc2e45b
  // Sections through the turf, exposed soil and shell sand at the waterline.
  const section=[[-.14,-.32,0x516d56],[-.08,-.08,0xac8a54],[.032,-.041,beach],
    [.086,-.037,0xf0ce89],[.09,.001,0x78a937],[.17,0,0xb6d956],
    ...Array.from({length:32},(_,j)=>[.23+j*.24,0,0])]
  for(const s of [-1,1]){
    let prev
    for(let i=0;i<=280;i++){
      const z=i*.075-10, [c,w]=edge(z),row=[]
      for(const [d,off,hue] of section){
        const fleck=between(.96,1.04)
        if((i%2&&abs(z)>5)||(d>2.9&&Math.round((d-.23)/.24)%2))continue
        const x=c+s*(w+d), y=terrain(x,z)+off
        const lawn=color(0x72c24c).clone().lerp(color(0xc7e96c),clamp(.45+.28*sin(x*4-z*2)+.14*cos(x*7+z*5)))
        lawn.lerp(color(0x128455),smooth((abs(x)-1.45)*.55)+.11*sin(z*4+x*3))
        const col=(hue?color(hue).clone():lawn).multiplyScalar(light(x,z)*fleck)
        row.push(b.v(x,y,z,col,d<.09?5:1))
        const j=row.length-1
        if(prev && j)b.quad(prev[j-1],prev[j],row[j],row[j-1])
      }
      if(row.length)prev=row
    }
  }
  // Warped elliptical stones and cushions, with a soft shaded foot and a sunlit cap.
  function mound(x,y,z,r,h,d,hue,n=9,irregular=.15,kind=0){
    const phase=rnd()*tau, k=light(x,z),base=color(hue)
    if(abs(x)>6.2+r||z<-7.4)return
    if(abs(x)>2.9||z<-5.8||r<.11)n=min(n,6)
    let last
    for(let j=0;j<4;j++){
      const a=j*.52-.51,row=[]
      for(let i=0;i<n;i++){
        const t=i*tau/n, size=cos(a)*(1+irregular*(.5*cos(t*3-phase)+.37*sin(t*5+phase)+.3*cos(t*2+phase)))
        const dx=size*cos(t), dz=size*sin(t)
        const tint=base.clone().lerp(color(0xfff5b6),.11*clamp(sin(a)-dx*.8))
        const shade=clamp(.37+sin(a)*.55-.24*dx+dz*.08)
        row.push(b.v(x+r*dx,y+h*(sin(a)+irregular*dx*.5),z+d*dz,tint.multiplyScalar((.24+.86*shade)*k),kind,i/n,j/4))
      }
      if(last)for(let i=0;i<n;i++)b.quad(last[i],last[(i+1)%n],row[(i+1)%n],row[i])
      last=row
    }
    const top=b.v(x,y+h,z,base.clone().lerp(color(0xfff5b6),.11).multiplyScalar(k*1.032),kind,.5,1)
    for(let i=0;i<n;i++)b.tri(last[i],last[(i+1)%n],top)
  }
  // Bent, folded leaves have a bright central vein, contrasting half blades and curled tips.
  function leaf(x,y,z,angle,length,height,width,hue,curve=.13,twist=.024,n=4,kind=2){
    if(abs(x)>6.2+length||z<-7.4)return
    if(abs(x)>2.8||z<-5.8||length<.12)n=2
    const dx=sin(angle),dz=cos(angle), k=light(x,z), base=color(hue)
    let last
    for(let j=0;j<=n;j++){
      const t=j/n, l=length*t, rise=height*t+curve*sin(t*PI)
      const w=width*(.02+pow(sin(PI*pow(t,1.1)),kind===7?.57:.72))
      const row=[]
      for(let e=-1;e<=1;e++){
        const mid=e===0
        const shade=(.34+.74*t)*(mid?1.19:1+.17*e*dz)
        const tint=base.clone().lerp(color(0xfffda8),(.10+(mid?.11:0))*t).multiplyScalar(k*shade)
        row.push(b.v(x+dx*l+dz*e*w,y+rise+(mid?w*.2:-w*.18)+w*.14*e+twist*e*t*w,z+dz*l-dx*e*w,tint,kind,(e+1)/2,t))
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
      leaf(x,y,z,a,r,r*(.29-tilt*cos(a)),r*2.36/petals,hue,r*.15,.004,3,7)
    }
    mound(x,y+r*.12,z,r*.34,r*.29,r*.34,0xffb42b,5,0)
  }
  function stones(x,z,r,y=ground(x,z)){
    const h=r*between(.45,.85), d=r*between(.62,1.1)
    mound(x,y-.03,z,r,h,d,pick([0x9da18c,0x998e7e,0x848e84,0xb69e82,0x768d83]),9,.15,3)
    if(r>.32 && rnd()>.23){
      mound(x-.04,y+h*.74,z-.02,r*.82,h*.41,d*.84,pick([0x67a43d,0x96c943,0x7dbb3b]),10,.18,4)
      plant(x,y===0?z-.03:z,r*.52,5,y+h*1.04)
    }
  }
  function cattail(x,z,h) {
    const y=.015, a=between(-.17,.17)
    let last
    for(const [t,w,col] of [[0,.019,dark],[.77,.011,0xb7c653],[.79,.048,0x6e3d2b],[.98,.046,0xce7640],[1,.015,0xf5aa54],[1.06,.005,0xe8c27e]]){
      const p=x+a*h*t
      const j=b.v(p-w,h*t+y,z,color(col),0)
      b.v(p+w,h*t+y,z,paint(col,.7),0)
      if(last)b.quad(last,last+1,j+1,j)
      last=j
    }
    for(let j=0;j<4;j++)leaf(x,.01,z,rnd()*tau,h*.3,h*rnd()*.55,h*.034,0x7eb637,h*.26,.04,3)
  }
  function lily(x,z,r,bloom) {
    const t0=rnd()*tau, y=between(.015,.028)
    const center=b.v(x,y,z,color(0x267555))
    for(let j=0;j<=24;j++){
      const a=t0+j*.244
      const u=sin(a),v=cos(a),rr=r*(1+.043*sin(5*a))
      const k=b.v(x+rr*u*.87,y+.011,z+rr*v*.87,color(j%3?0x71b849:0x9ed159))
      b.v(x+rr*u,y+.018+.005*sin(4*a),z+rr*v,color(0xbadf6f))
      if(j){b.tri(center,k-2,k);b.quad(k-2,k-1,k+1,k)}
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
      b.v(x+dx,y+h*rnd()+.022,z-.034,paint(hue,1.1*shade))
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
    const v=b.p.length/3
    for(let k=0;k<8;k++){
      const f=k%4
      b.v(x+((f===1||f===2)?rx:-rx),y+(k<4?-ry:ry),z+(f>=2?rz:-rz),paint(tint,k<4?.46:1),6)
    }
    b.quad(v+4,v+5,v+6,v+7)
    for(let j=0;j<4;j++)b.quad(v+j,v+(j+1)%4,v+(j+1)%4+4,v+j+4)
  }
  // Slim cords are continuous curved tubes. Only the thin lashings and
  // the ends of the planks catch the direct light in the canopy shadow.
  function cord(point,count,r,hue,sideways=false){
    const n=6
    for(let j=0;j<=count;j++){
      const [x,y,z]=point(j/count),row=b.p.length/3
      for(let k=0;k<n;k++){
        const a=tau*k/n,dx=r*sin(a),dz=r*cos(a)
        b.v(x+(sideways?0:dx),y+(sideways?dx:0),z+dz,
          paint(hue,.81+(sideways?.37:-.23)*sin(a)+.13*cos(a)),6)
        if(j){
          const v=row+k,w=row+(k+1)%n
          b.quad(v-n,w-n,w,v)
        }
      }
    }
  }
  const bridgeZ=-5.41,center=edge(bridgeZ)[0]
  for(let i=-7;i<8;i++){
    const x=center+i*.232, y=1.27-.004*i*i
    const depth=.38+sin(i*19.24)*.034
    beam(x,y,bridgeZ,.111,.076,depth,pick([0xc37a38,0xc3874a,0xe89947]))
    beam(x,y+.071,bridgeZ+depth-.008,.107,.012,.014,0xf6bc6d)
    for(const side of [-1,1])mound(x+.03,y+.078,bridgeZ+side*.26,.017,.01,.017,0x74482f,5,0)
    if(i%3===0)for(const s of [-1,1]){
      const z=bridgeZ+s*.37
      beam(x,y+.162,z,.071,.31,.071,0x984627)
      for(let j=0;j<3;j++)beam(x,y+.29+j*.041,z,.079,.017,.079,j%2?0xbb713e:0xf4b762)
      mound(x,y+.47,z,.102,.055,.095,0xffca73,8,.05)
    }
  }
  for(const s of [-1,1]){
    cord(t=>{
      const u=t*12-6
      const y=1.58-.004*u*u-.082*abs(sin(PI*u/3))
      return [center+u*.232,y,bridgeZ+s*.37]
    },40,.027,0xffcd85,true)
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
  // Ferns follow a curved spine. Opposing leaflets taper from the base to
  // a bright terminal bud, with a different silhouette from the broad leaves.
  function fern(x,y,z,r,a) {
    const spine=t=>[x+sin(a)*t*r,y+r*(.17*t+.38*sin(t*2.7)),z+cos(a)*t*r]
    cord(spine,8,.009,lime)
    for(let i=0;i<8;i++){
      const t=(i+1)/9,[px,py,pz]=spine(t)
      const reach=r*(.26-.18*t)
      for(const side of [-1,1]){
        leaf(px,py,pz,a+side*(1.29-.58*t),reach,.021,reach*.23,
          i<3?0x449749:i<6?0x7fc832:0xb3de4e,.026,.03,2)
      }
    }
    leaf(...spine(.91),a,r*.21,.01,.038,0xb0da43,.024,.04,2)
  }
  for(const [x,z,r,h] of [
    [-.66,-4.05,.53,1.18],[-.31,-3.56,.49,.96],[.12,-3.29,.28,.39],
    [.63,-3.78,.32,.99],[.65,-3.36,.262,.58],[.88,-3.06,.19,.19],
    [1.85,-3.82,.46,1.08],[1.75,-3.31,.43,.64],[2.08,-3.03,.41,.53],
    [-.4,-2.88,.33,.29],[1.78,-2.65,.38,.28],
    [-1.19,4.41,.47,.42],[1.39,4.97,.46,.42],[1.59,1.93,.34,.33]
  ]){
    const y=z<-3.63?.06:z<-2.47?0:ground(x,z)+.045
    mound(x,y,z,r,h,r*.92,pick([0x889188,0x818283,0x657778]),11,.24,3)
    const top=y+h*.79
    mound(x-.03,top,z-.04,r*.76,h*.26,r*.67,pick([0x8bbd3d,0x669f35]),11,.24,4)
    if(h>.28){
      plant(x-.04,z-.017,.19+r*.22,7,top+.22*h)
      fern(x,top+.19*h,z,.41,x>1?-1.2:1.4)
    }
  }
  // Groundcover around the abutments and the near turns. Keep the centre
  // free so the tip of a reed and the feet of a resident remain visible.
  for(const [x,z,h] of [
    [-1.56,-3.98,1.25],[-1.04,-3.52,1.07],[1.17,-4.82,1.25],[1.62,-4.36,1.24],
    [-1.12,-3.1,.55],[-1.74,-2.51,.34],[1.77,-1.96,.42],
    [1.62,2.79,.54],[-1.73,2.56,.61],[-1.47,3.27,.48],
    [-1.22,4.08,.49],[1.97,3.88,.57],[1.55,5.23,.4],
    [-1.61,5.88,.62],[1.17,6.61,.69]
  ]){
    plant(x,z,.47,7,h,0x468c45)
    for(const a of [-.64,.26,1.03])fern(x,h+.09,z,between(.55,.88),a-Math.sign(x)*.8)
    for(let j=0;j<7;j++){
      const px=x+between(-.23,.21),pz=z+between(-.15,.24)
      const stem=between(.21,.48),top=h+stem
      cord(t=>[px+.038*t,h+stem*t,pz+.04*t],2,.008,0x8ab53b)
      flower(px+.038,top,pz+.04,between(.059,.119),pick([0xffb55a,0xfc8153,0xfff3ca]),6)
    }
  }
  // A sparse, broken waterline of wet pebbles and low clover.
  for(const s of [-1,1]){
    for(let i=0;i<104;i++){
      const z=between(-4.87,5.67),[c,w]=edge(z),o=between(-.125,.158)
      const x=c+s*(w+o),y=terrain(x,z),r=between(.017,.053)
      if(i%3||o<.067){
        mound(x,y+(o<-.071?-.117:-.048),z,r,r*.84,r*.74,pick([0xffd585,0xdcab68,0xb39070]),5,.1,3)
      }else{
        leaf(x,y,z,-s*1.36,r*1.8,r*.82,r*.56,0xb3d958,.04,.01,2)
        leaf(x,y,z,-s*.54,r*1.58,r*1.19,r*.54,0x91c539,.02,.01,2)
      }
    }
  }
  const atlas=b.mesh(scene)
  const water=stream(scene,edge,time,atlas)
  waterfall(scene,edge,time,atlas)
  return water
}
