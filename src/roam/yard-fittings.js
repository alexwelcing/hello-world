// Camp dimensions are local to the 30 m survey square. The ground is the
// live road surface. No large world coordinates enter these vertex buffers.
import {batch,blend} from '../plains/mesh.js'
import {bench} from '../plains/merchandise.js'
import {homestead} from '../homestead.js'
import {stream} from '../plains/landform.js'

const {sin,cos,PI}=Math
const ink=0x33271f,oak=0x85583b,iron=0x4c4740,rust=0x92432d,red=0xcb4022,
  ochre=0xd3a663,linen=0xf6dc9f,slate=0x405455
const sides=[-1,1],tau=2*PI

function wood(m,x=0,y=0,z=0){
  const b=bench(m,x,y,z)
  // A narrow, square-cut spar, useful for braces and stretched guy lines.
  function spar(a,d,r,color){
    const [u,v,w]=a,[i,j,k]=d
    const len=Math.hypot(i-u,k-w)
    const X=len?(k-w)*r/len:r,Z=len?(u-i)*r/len:0
    const p=(end,n,h)=>b.p(end?i+X*n:u+X*n,(end?j:v)+h*r,(end?k:w)+Z*n)
    for(const s of sides){
      m.quad(p(0,s,-1),p(1,s,-1),p(1,s,1),p(0,s,1),color)
      m.quad(p(0,-1,s),p(1,-1,s),p(1,1,s),p(0,1,s),blend(color,ink,.21))
    }
  }
  return {...b,spar}
}

function palisade(m,ground,rng,z,end){
  const x=12.75,n=Math.round((end-z)/.35)
  const {box,spar}=wood(m)
  for(let j=0;j<=n;j++){
    const v=z+(end-z)*j/n,h=ground(x,v),post=j===0||j===n
    if(post||j===n>>1){
      const high=post?1.24:1.09
      box(x,h-.17,v,.19,high+.17,.19,oak)
      box(x,h+high-.15,v,.194,.12,.2,rust)
      box(x,h+high-.19,v,.2,.031,.205,linen)
      box(x,h+high,v,.19,.012,.19,ochre)
      if(post){
        // A strip of red ticking clings to the nail above the opening.
        const p=(t,s)=>[x-.101-.057*sin(t*7),h+high-.082-.46*t+.05*cos(t*6),v+.14*s+.33*t]
        for(let i=0;i<4;i++){
          const t=i/4,u=t+.25
          m.quad(p(t,0),p(u,0),p(u,1),p(t,1),i===2?linen:red)
        }
        m.tri(p(1,0),p(1.35,.15),p(1,1),rust)
      }
    }else{
      const tone=blend(0x735340,0xd9b685,rng()),top=h+.63+rng()*.27
      const a=v-.146,b=v+.146,d=x-.042-rng()*.04
      box(d,h+.069,v,.063,top-h-.103,.293,tone)
      m.quad([d-.033,top-.04,a],[d-.033,top+.07*rng(),a],[d-.033,top+.04,b],[d-.033,top-.04,b],tone)
      m.tri([d-.034,top-.034,a],[d-.034,top-.26,a+.055],[d-.034,top-.034,a+.04],ink)
      for(const y of [.22,.54])box(d-.034,h+y,v,.008,.03,.03,iron)
    }
  }
  for(const h of [.21,.55]){
    for(let i=0;i<2;i++){
      const a=z+(end-z)*i/2,b=z+(end-z)*(i+1)/2
      spar([x+.052,ground(x,a)+h,a],[x+.052,ground(x,b)+h,b],.054,ink)
    }
  }
  spar([x+.107,ground(x,z)+.13,z],[x+.107,ground(x,end)+.76,end],.047,oak)
}

function leanTo(m,ground,rng){
  const {box,spar}=wood(m)
  const ridge=ground(23.5,12)+2.76
  // Ruched, faded flour sacks stitched over a bowed ridge. Make the eave
  // grow out of the hill even when the staked side is lower by half a metre.
  for(const s of sides){
    const x=23.5+s*2.45,hem=ground(x,12)+.84
    for(const z of [10,14]){
      const y=ground(x,z)
      box(x,y-.12,z,.104,hem-y+.2,.105,oak)
      spar([x,hem,z],[23.5,ridge,z],.043,ink)
      const stake=[x+s*.6,ground(x+s*.6,z)+.16,z+(z-12)*.31]
      spar([x,hem,z],stake,.015,linen)
      box(stake[0],stake[1]-.35,stake[2],.081,.41,.081,oak)
    }
    const cloth=(u,v,lift=0)=>[23.5+s*2.48*v,
      ridge+(hem-ridge)*v-.25*sin(v*PI)-.13*sin(PI*u)+.045*sin(u*31+v*.85)+lift,9.82+4.36*u]
    for(let j=0;j<30;j++){
      const u=j/30,w=(j+1)/30
      const shade=blend(j%6===0?slate:0xcda675,ink,.21*rng())
      for(let k=0;k<4;k++){
        const v=k*.25,a=v+.25
        m.quad(cloth(u,v),cloth(u,a),cloth(w,a),cloth(w,v),shade)
        if(j%6===1)spar(cloth(u,v,.014),cloth(u,a,.014),.012,linen)
      }
      if(j!==8&&j!==23){
        m.quad(cloth(u,1),cloth(w,1),cloth(w,1,-.18),cloth(u,1,-.16),shade)
        m.tri(cloth(u,1,-.16),cloth(w,1,-.18),cloth(w,1,-.21-rng()*.13),shade)
      }
      const d=10+j*4/30
      m.quad([x,hem,d],[x,hem,d+.134],[x,ground(x,d+.134)-.15,d+.134],[x,ground(x,d)-.15,d],blend(shade,ink,.64))
    }
    for(const [a,b,w,h] of [[.26,.48,.086,.22],[.65,.34,.14,.17]]){
      m.quad(cloth(a,b,.062),cloth(a+w,b,.062),cloth(a+w,b+h,.062),cloth(a,b+h,.062),0x8b6648)
      for(let j=0;j<5;j++)spar(cloth(a+w*j/5,b-.017,.075),cloth(a+w*j/5+.01,b+.029,.075),.007,linen)
    }
    m.tri([23.5,ridge,10],[23.5,hem,10],[x,hem,10],oak)
    m.quad([23.5,ridge,14],[x,hem,14],[x,ground(x,14)-.1,14],[23.5+s*.98,ground(23.5,14),13.58],0x866446)
  }
  for(const z of [10,14])box(23.5,ground(23.5,z)-.2,z,.12,ridge-ground(23.5,z)+.32,.12,ink)
  spar([23.5,ridge,9.67],[23.5,ridge,14.44],.059,oak)
  const f=ground(23.45,13.5)
  box(23.45,f-.12,13,2.5,.19,2,ink)
  // Low cot and enamel coffee pot just inside the fly.
  for(const z of [12.62,13.68])for(const x of [22.8,24.3])box(x,f-.17,z,.07,.59,.07,ink)
  box(23.6,f+.36,13.15,1.76,.12,1.16,slate)
  box(23.15,f+.47,13.1,.55,.16,1,0xbe9868)
  const {turn}=bench(m,24.5,ground(24.5,13.9),13.9)
  turn(0,0,0,iron,[[0,.16],[.31,.142],[.41,.129],[.42,0]],9)
  turn(0,.36,0,linen,[[0,.15],[.038,.15]],9)
}

function burrow(m,ground,rng,x,z){
  m.kind=2
  // Raised spoil rim with a torn dark throat. Short, asymmetric fans
  // keep adjacent holes from looking like stamped circular decals.
  const ring=[]
  for(let i=0;i<12;i++){
    const a=tau*i/12,R=.82+.34*rng()
    const point=(r,h)=>{
      const u=x+R*r*sin(a),v=z+R*r*cos(a)*.71
      return [u,ground(u,v)+h,v]
    }
    ring.push([point(.43,.055),point(.52,.13+rng()*.096),point(1,-.025)])
  }
  for(let i=0;i<12;i++){
    const [a,b,c]=ring[i],[d,e,f]=ring[(i+1)%12]
    m.tri([x,ground(x,z)+.069,z],a,d,0x211614)
    m.quad(a,d,e,b,0x65452a)
    m.quad(b,e,f,c,blend(0x905937,0xd3a164,rng()))
    m.tri(b,c,[(c[0]+f[0])*.5,c[1]+.04,(c[2]+f[2])*.5],oak)
  }
}

// A curved iron plowshare, with the striking chain on a separate pivot.
function ironPost(m,ground){
  const {p,box,spar}=wood(m,10.25,ground(10.25,18.55),18.55)
  box(.16,-.19,-.47,.16,1.93,.17,oak)
  box(.15,1.45,.02,.141,.134,1.31,0xb48455)
  spar([.16,.66,-.47],[.16,1.48,.041],.056,ink)
  for(const z of [-.26,.35])spar([.1,1.52,z],[0,1.15,z],.016,iron)
  const bend=(u,v)=>p(.11*sin(u*PI)-.077*v,1.21-.48*v-.09*u,-.46+.93*u-.21*u*v)
  for(let i=0;i<9;i++){
    const u=i/9,w=u+1/9
    m.quad(bend(u,0),bend(w,0),bend(w,.84),bend(u,.84),i<2?0x815339:0x657176)
    m.quad(bend(u,.84),bend(w,.84),bend(w,1),bend(u,1),0xccbd9a)
  }
  m.tri(bend(1,0),bend(1,1),p(.055,1.19,.75),iron)
  for(const z of [-.26,.31])box(.02,1.068,z,.088,.063,.061,ochre)
  box(-.037,1.47,.22,.3,.084,.066,iron)
  box(.16,1.301,-.47,.166,.124,.179,red)
}

export function striker(){
  const m=batch(0,0),{box,spar}=wood(m)
  for(let i=0;i<6;i++){
    const y=-.078*i
    box(0,y,0,i%2?.059:.026,.103,i%2?.024:.058,iron)
    box(0,y,0,.062,.021,.061,i%2?0xb28a5d:0xedba64)
  }
  box(0,-.54,0,.138,.19,.133,0x8e4b30)
  box(0,-.498,0,.142,.028,.141,linen)
  spar([0,-.419,0],[-.064,-.71,-.14],.047,red)
  return m.finish()
}

// A striped slip of reclaimed ticking on the wagon side. Three chalk
// strokes match the claim stamp on both the folded slip and the load.
function wagonLoad(m,ground){
  const {p,box,spar}=wood(m,16,ground(16,7.5),7.5)
  for(const s of sides){
    const stem=x=>p(x,2.11+.1*x,s*.88)
    for(const end of [-1.58,.97])spar([end,1.29,s*.765],[end,2.17+end*.1,s*.88],.046,ink)
    m.quad(stem(-1.58),stem(.97),p(.97,1.47,.805*s),p(-1.58,1.27,.805*s),0x63442e)
    for(let i=0;i<6;i++){
      const a=-1.58+.425*i,b=a+.399
      m.quad(stem(a),stem(b),p(b,1.53+.1*b,.894*s),p(a,1.53+.1*a,.894*s),i%3===0?slate:0xa97948)
    }
    box(.21,1.29,.905*s,.91,.682,.044,linen)
    box(.21,1.34,.935*s,.813,.571,.027,rust)
    for(let i=0;i<3;i++)spar([-.107+.191*i,1.45,s*.954],[.041+.191*i,1.803,s*.954],.034,linen)
    for(const x of [-1.118,.864])spar([x,2.13+x*.1,s*.867],[x-.27,.904+x*.1,s*.96],.017,ochre)
  }
  for(let j=0;j<8;j++){
    const a=-1.57+j*.316,b=a+.319
    const rise=(x,t)=>p(x,2.11+.1*x+.142*sin(t*PI),t*1.76-.88)
    for(let k=0;k<3;k++){
      m.quad(rise(a,k/3),rise(b,k/3),rise(b,(k+1)/3),rise(a,(k+1)/3),j%3?0xbd9560:0x69715e)
    }
  }
}

export function yardSite(ground){
  const m=batch(0,0),rng=stream(92104)
  homestead({mesh:m,x:16,z:7.5,ground,type:'wagon',rotation:-PI*.5,scale:1.19,seed:92193})
  wagonLoad(m,ground)
  leanTo(m,ground,rng)
  palisade(m,ground,rng,9,15)
  palisade(m,ground,rng,18.3,21.5)
  ironPost(m,ground)
  for(const [x,z] of [[8.2,6.8],[24,5.4],[24.3,23.5]]){
    burrow(m,ground,rng,x,z)
    burrow(m,ground,rng,x+1.18,z+1.47)
    burrow(m,ground,rng,x-1.53,z+.83)
  }
  return m.finish()
}

function apple(m,x,y,z,r,seed){
  const {turn,spar}=wood(m,x,y,z)
  const color=blend(0xbd2f1f,0xff9b32,seed)
  turn(0,0,0,color,[[0,0],[.18*r,.66*r],[.96*r,r],[1.6*r,.88*r],[1.86*r,.46*r],[1.67*r,0]],7)
  spar([0,1.74*r,0],[.24*r,2.28*r,0],.066*r,ink)
  m.tri([x,y+1.85*r,z],[x+.43*r,y+2.29*r,z+.21*r],[x+.86*r,y+1.99*r,z-.04*r],slate)
}

export function looseFruit(){
  const m=batch(0,0)
  apple(m,0,0,0,.18,.19)
  return m.finish()
}

// Doubled plank ends with hand holds. The cream diagonal on each handle
// repeats the stamp on the gate. Cut slat gaps right through to the fruit.
export function freightCrate(){
  const m=batch(0,0),{box,spar}=wood(m),rng=stream(714)
  box(0,.015,0,.797,.05,1.1,ink)
  for(const s of sides){
    for(const t of sides)box(s*.337,.04,t*.488,.064,.52,.068,oak)
    for(let j=0;j<4;j++){
      const y=.07+j*.134,c=blend(0x9b6030,0xe6ab63,rng())
      box(.381*s,y,0,.043,.119,1.096,c)
      for(const z of [-.45,.45])box(s*.405,y+.054,z,.013,.023,.024,iron)
      if(j<3)box(0,y,.525*s,.73,.117,.043,blend(c,linen,.14))
      else{
        for(const a of [-1,1])box(a*.264,y,.525*s,.206,.117,.045,ochre)
        box(0,y+.08,.525*s,.328,.039,.045,linen)
      }
    }
    box(.404*s,.127,0,.009,.278,.353,linen)
    box(.409*s,.136,0,.012,.256,.332,rust)
    for(let j=0;j<3;j++)spar([.419*s,.194,-.12+.091*j],[.419*s,.344,-.057+.091*j],.012,linen)
  }
  const empty=m.indices.length
  box(0,.04,0,.661,.301,.957,ink)
  for(let i=0;i<12;i++)apple(m,(i%3-1)*.214,.339+.07*rng(),(Math.floor(i/3)-1.5)*.231,.109+rng()*.021,rng())
  const crate=m.finish()
  crate.userData.empty=empty
  return crate
}
