import {Patch,TAU,blend,randomStream} from './habitat-shapes.js'
import {snag,straw} from './habitat-prairie.js'
const {sin,cos,abs}=Math
const timber=0x68523b, iron=0x373632, pale=0xa58e68, rust=0x884829

export function orchardFruit(b,x,y,z,r,c=0x9b3e25) {
  b.lathe(x,y,z,[[-r*.85,0,c,.7],[-r,.38*r,c,.66],[-r*.46,.87*r,c,.94],
    [.29*r,r,c,1.12],[.83*r,.67*r,c,1.17],[.62*r,0,c,.86]],8,.084)
  b.stick(x,y+r*.65,z,x+.26*r,y+r*1.41,z,r*.077,r*.046,0x382b1c,4)
  b.leaf(x,y+r*1.22,z,1.35,r*.96,r*.05,r*.21,0x646034,.13*r,.01,2)
}
export function appleTree(b,x,y,z,k,pick){
  const c=pick([0xa44227,0xab6227,0xa23b28])
  snag(b,x,y,z,k*3.61,0x534430,pick([0x806634,0x777340,0x8b753f]),{
    twigs:8,leaves:13,fruit:(X,Y,Z)=>orchardFruit(b,X,Y,Z,.086*k,c)
  })
}

export function mill(b,x,y,z,scene,uniforms){
  // Four tapering legs, diagonal stays and an eighteen-vane head.
  const h=5.65,R=1.32
  const leg=(i,t)=>[x+sin(TAU*(i+.5)/4)*(1.14-.965*t),y+h*t,z+cos(TAU*(i+.5)/4)*(1.14-.965*t)]
  for(let i=0;i<4;i++){
    b.pole(leg(i,0),leg(i,1),.065,iron,.046,4)
    for(let j=0;j<4;j++){
      const t=j*.25
      b.pole(leg(i,t),leg(i+1,t),.038,timber,.036,4)
      b.pole(leg(i,t),leg(i+1,t+.25),.022,iron,.015,4)
      b.pole(leg(i+1,t),leg(i,t+.25),.016,timber,.016,4)
    }
    b.box(...leg(i,0),.103,.19,.099,0x96836d)
  }
  for(let j=0;j<18;j++){
    const t=j*.05
    b.pole(leg(3,t),leg(0,t),.017,timber,.017,4)
  }
  b.box(x,y+h-.85,z,.69,.053,.69,timber)
  b.stick(x,y+h,z-.36,x,y+h,z+.33,.14,.126,iron,9)
  // Braced water trough with uneven staves.
  const tx=x-1.3,tz=z+.24
  b.lathe(tx,y,tz,[[.06,0,0x5f5043],[0,.69,iron],[.72,.73,pale],[.72,.697,iron],[.57,.688,0x50432d],[.56,0,0x514932]],18)
  for(let i=0;i<18;i++){
    const a=i*TAU/18
    b.box(tx+.704*sin(a),y+.354,tz+.704*cos(a),.118,.38+.022*cos(i),.031,i%3?timber:pale,0,a)
  }
  for(const t of [.164,.608])b.lathe(tx,y,tz,[[t,.754,iron],[t+.028,.754,iron]],18)
  const f=new Patch()
  function point(a,r,d=0){return [r*sin(a),r*cos(a),d]}
  for(let i=0;i<18;i++){
    const a=i*TAU/18
    const color=blend(0x877966,0xd0c2a8,.5+.44*cos(i*2.13))
    for(const [u,v,hue] of [[.47,.88,color],[.88,1.,rust]]){
      const p=f.v(...point(a,R*u),hue,.88)
      f.v(...point(a+.26,R*u,.19*u),hue,1.14)
      f.v(...point(a+.26,R*v,.19*v),hue,1)
      f.v(...point(a,R*v),hue,.69)
      f.quad(p,p+1,p+2,p+3)
    }
    if(i%3===0)f.pole([0,0,-.055],point(a,R,-.06),.041,iron,.02,4)
    for(const d of [.51,.87])f.pole(point(a,R*d,-.035),point(a+TAU/18,R*d,-.035),.022,timber,.021,3)
  }
  f.ball(0,0,0,.158,.158,.096,iron)
  const rotor=f.mesh(uniforms)
  rotor.position.set(x,y+h,z+.33)
  rotor.rotation.y=.29
  scene.add(rotor)
  return t=>{rotor.rotation.z=.68-.75*t+.074*sin(t*.87)}
}

export function willow(b,x,y,z,k){
  // Broken cottonwood on the shoals, bent to leeward.
  snag(b,x,y,z,4.06*k,0x4d483c,0x81794d,{twigs:6,leaves:9,lean:.28})
}
export function reeds(b,x,y,z,k){
  const rnd=randomStream((x*7361+z*6287)|0)
  straw(b,x,y,z,.79*k,0x998253,rnd,11)
  for(let j=0;j<3;j++){
    const X=x+rnd(-.21,.21)*k,Z=z+rnd(-.17,.17)*k,h=rnd(.63,1.19)*k
    b.stick(X,y,Z,X+.11*h,y+h,Z,.012,.008,0x968058,3)
    b.stick(X+.093*h,y+h*.85,Z,X+.114*h,y+h*1.04,Z,.026,.021,0x69462a,4)
  }
}

// Boards are slightly skewed and separated so dark seams survive at
// phone scale. A torn rail exposes two posts on the water side.
export function jetty(b,x,y,z){
  const rng=randomStream(108)
  for(const side of [-1,1]){
    b.box(x+.65*side,y+.22,z-.92,.077,.081,1.43,timber)
    for(let i=0;i<4;i++){
      const dx=x+.682*side,dz=z+.4-i*.85
      b.stick(dx,y-.47,dz,dx,y+(i===2?.35:.79),dz,.073,.054,timber,7)
      if(i!==2)b.stick(dx,y+.69,dz,dx,y+.74,dz,.064,.066,iron)
    }
  }
  for(let j=0;j<16;j++){
    if(j===12)continue
    b.box(x+rng(-.041,.041),y+.311,z+.42-.18*j,.77,.036,.084,
      blend(0x6f573b,0xb1a48c,rng()),rng(-.024,.024),rng(-.029,.029))
  }
  for(let j=0;j<3;j++){
    const X=x-.36,jz=z-.67
    b.lathe(X,y,jz,[[.35+j*.065,.25,iron],[.38+j*.065,.249,0x574332]],10)
  }
  lantern(b,x+.68,y+1.03,z-2.15,.65)
}

export function lantern(b,x,y,z,k) {
  const glass=0xffcc77
  b.lathe(x,y,z,[[-.36*k,0,iron],[-.34*k,.218*k,timber],[-.26*k,.22*k,iron],
    [-.19*k,.155*k,glass,1,.2],[.09*k,.125*k,glass,1,.16],[.132*k,.17*k,iron],
    [.19*k,.119*k,rust],[.3*k,.096*k,iron],[.32*k,0,iron]],8)
  for(const s of [-1,1]){
    const dx=x+.21*k*s
    b.stick(dx,y-.26*k,z,dx,y+.15*k,z,.022,.021,iron,4)
    b.stick(dx,y+.15*k,z,x+.09*k*s,y+.215*k,z,.021,.021,iron,4)
    b.stick(dx,y+.15*k,z,x,y+.51*k,z,.013,.014,iron,3)
  }
}

export function stump(b,x,y,z,k) {
  b.lathe(x,y,z,[[-.089*k,.34*k,0x40372e],[.166*k,.26*k,0x4d4034],
    [.49*k,.213*k,0x564735],[.5*k,.197*k,pale],[.5*k,.109*k,timber],[.52*k,0,pale]],8,.17)
  for(let j=0;j<6;j++){
    const a=2.4*j
    b.stick(x,y+.3*k,z,x+sin(a)*.45*k,y-.078,z+cos(a)*.45*k,.081*k,.04*k,timber,4)
  }
}

export function treehouse(b,x,y,z){
  // Timber shelter set into a bank. The chimney, rafters, porch steps,
  // tarred boards and window muntins are all individual silhouettes.
  const rand=randomStream(206),width=1.82,front=z+1.14
  b.box(x,y+1.24,z,width,1.24,1.09,0x342e28)
  for(let j=0;j<26;j++){
    const X=x-width+(j+.5)*width/13
    const h=2.53+1.11*(1-abs(X-x)/width)
    b.box(X,y+h*.5,front-.04,.066,h*.5,.039,blend(0x57493b,0x928269,rand()))
    if(j%3===0)b.box(X+.034,y+h*.47,front,.004,h*.35,.004,0x372d24)
  }
  for(const s of [-1,1]){
    for(let j=0;j<15;j++){
      const Z=z-1.31+.19*j
      b.box(x+s*.97,y+3.037,Z,1.22,.043,.097,blend(0x4a4039,0x6a5543,rand()),-s*.547)
    }
    b.box(x+s*.974,y+3.029,front+.244,1.204,.067,.044,pale,-s*.547)
    const X=x+s*1.13
    b.box(X,y+1.47,front+.057,.41,.52,.074,0x382d27)
    b.box(X,y+1.47,front+.142,.317,.418,.024,0xb67e47)
    for(const t of [-.15,.15]){
      b.box(X,y+1.47+t,front+.173,.344,.018,.022,timber)
      b.box(X+2.46*t,y+1.47,front+.177,.047,.49,.024,pale)
    }
    b.box(X,y+1.47,front+.176,.019,.49,.029,timber)
    b.box(X,y+.987,front+.182,.46,.061,.055,pale)
    b.box(x+s*1.68,y+1.14,front+.941,.062,1.11,.056,timber)
    b.stick(x+s*1.69,y+1.78,front+.943,x+s*1.69,y+2.26,front+.524,.058,.04,pale)
    b.box(x+s*.421,y+1.108,front+.064,.049,.97,.047,pale)
  }
  b.box(x,y+1.13,front+.046,.371,.938,.055,0x2e2924)
  b.box(x+.226,y+1.13,front+.135,.239,.896,.034,0x665548,.02,-.3)
  b.box(x,y+2.33,front+.42,1.879,.069,.746,0x453a2e)
  b.box(x,y+2.24,front+1.12,1.888,.072,.081,pale)
  b.box(x,y+.136,front+.43,1.856,.131,.637,timber)
  for(let j=0;j<3;j++)b.box(x,y+.21-j*.061,front+1.18+j*.178,.69,.061,.092,pale)
  for(let j=0;j<8;j++)b.box(x-1.18,y+3.06+j*.129,z+.24,.204,.062,.17,j%2?0x723a29:0x81472e)
  b.box(x-1.18,y+4.038,z+.24,.237,.081,.201,iron)
  b.stick(x,y+3.655,z-1.42,x,y+3.655,z+1.39,.047,.043,iron)
  lantern(b,x+.68,y+1.76,front+.95,.711)
}
