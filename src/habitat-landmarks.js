import {Patch,TAU,blend} from './habitat-shapes.js'
const {PI,sin,cos,sqrt,abs}=Math

export function orchardFruit(b,x,y,z,r,c=0xff5938) {
  b.ball(x,y,z,r,r*1.02,r,c,.085,7)
  b.stick(x,y+r*.86,z,x+.2*r,y+r*1.44,z,r*.087,r*.04,0x693927,5)
  b.leaf(x,y+r*1.22,z,1.35,r*.98,r*.25,r*.37,0x77ad22,.26*r,.01)
  b.ball(x-r*.39,y+r*.51,z+r*.69,.15*r,.17*r,.13*r,0xffeba5,0,5)
}
export function appleTree(b,x,y,z,k,pick) {
  const {rand}=b
  const bark=0x9d5530, col=pick([0xff5233,0xffad16,0xff4758]),leaf=pick([0x75bd33,0x96cb39,0x66b73d])
  b.lathe(x,y,z,[[0,.49*k,bark,.71],[.37*k,.29*k,bark],[1.36*k,.19*k,bark],[2.03*k,.092*k,bark]],9,.24)
  for(let i=0;i<6;i++) {
    const a=i*2.4,u=sin(a),v=cos(a)
    b.stick(x,y+.33*k,z,x+u*.71*k,y-.06,z+v*.71*k,.166*k,.039*k,bark)
    b.stick(x,y+(1+.097*i)*k,z,x+u*.88*k,y+(1.82+.096*i)*k,z+v*.88*k,.14*k,.06*k,bark)
    b.ball(x+u*.79*k,y+(2.14+.097*i)*k,z+v*.79*k,.91*k,.85*k,.94*k,leaf,.17,10,.035)
  }
  b.ball(x,y+2.93*k,z,1.04*k,.92*k,1.1*k,blend(leaf,0xe2e853,.28),.16,10,.038)
  for(let i=0;i<19;i++){
    const a=i*2.39,r=rand(.99,1.49)*k
    const X=x+sin(a)*r,Y=y+(rand(1.47,1.95)+.067*(i%4))*k,Z=z+cos(a)*r
    orchardFruit(b,X,Y,Z,rand(.126,.202)*k,col)
  }
  for(let i=0;i<29;i++){
    const a=i*2.39,r=rand(.94,1.34)*k
    b.leaf(x+sin(a)*r,y+rand(1.9,2.79)*k,z+cos(a)*r,a,.49*k,rand(-.53,.16)*k,.202*k,
      pick([0x3b9d36,leaf,0xb5dd43]),.17*k,.05)
  }
}

export function mill(b,x,y,z,scene,uniforms){
  const cream=0xffe2a9, red=0xbd4430,roof=0xe95632,brown=0x87462b
  b.lathe(x,y,z,[[0,1.05,brown],[.46,1.02,0xc78746],[.48,1,cream],[2.78,.74,0xffedbe],[2.88,.84,brown],
    [2.98,1.09,red],[3.11,1.04,roof],[3.92,.14,red],[4.14,.044,0xffdb70]],16)
  for(let i=0;i<10;i++){
    const a=i*TAU/10,s=sin(a),c=cos(a)
    b.stick(x+s,y+.12,z+c,x+s*.746,y+2.8,z+c*.746,.053,.044,brown)
    b.stick(x+s*1.05,y+3.12,z+c*1.05,x+s*.1,y+3.97,z+c*.1,.043,.019,0xff9143)
  }
  for(const dy of [1.47,2.41]) b.lathe(x,y,z,[[dy,1.07-dy*.09,brown],[dy+.092,1.07-dy*.09,brown]],16)
  b.box(x,y+.52,z+1,.375,.54,.06,brown)
  b.ball(x,y+1.03,z+1,.37,.32,.085,brown)
  b.box(x,y+.47,z+1.046,.29,.47,.042,0x419886)
  b.ball(x+.17,y+.55,z+1.09,.05,.05,.045,0xffc443)
  for(const s of [-1,1]){
    b.box(x+.39*s,y+1.99,z+.78,.174,.255,.05,0x7d3c21)
    b.box(x+.39*s,y+1.99,z+.838,.123,.194,.025,0xffcb57)
    b.box(x+.39*s,y+1.99,z+.87,.139,.021,.022,0xb96231)
  }
  // The cream cloth is stretched between five timber cross-pieces.
  const f=new Patch()
  for(let i=0;i<4;i++){
    const a=i*PI*.5,s=sin(a),c=cos(a)
    f.box(-s*1.02,c*1.02,0,.039,1.02,.036,brown,a)
    for(let j=0;j<6;j++){
      const d=.72+.23*j,w=.114+.016*j
      f.box(c*w-s*d,s*w+c*d,-.03,w,.117,.038,j===5?roof:0xfff6d7,a)
      f.box(c*w-s*(d+.11),s*w+c*(d+.11),.012,w+.025,.022,.028,0xbb7436,a)
    }
  }
  f.ball(0,0,.08,.227,.227,.166,brown)
  f.ball(0,0,.199,.114,.114,.098,0xffb323)
  const sails=f.mesh(uniforms)
  sails.position.set(x,y+2.98,z+1.12)
  scene.add(sails)
  return t=>{sails.rotation.z=.65-.31*t}
}

export function palm(b,x,y,z,k,side=1) {
  const L=2.68*k
  for(let j=0;j<9;j++) {
    const f=j/9
    b.stick(x+side*f*f*.42,y+f*L,z,x+side*(f+1/9)**2*.42,y+(f+1/9)*L+.014,z,
      (.239-f*.089)*k,(.182-f*.083)*k,0xb57952,8)
  }
  for(let i=0;i<13;i++){
    const a=i*2.4,h=(i/13*1.62-1.06)*k,len=(1.98-.66*i/13)*k
    b.leaf(x+.42*side,y+L,z,a,len,h,.333*k,i%3===0?0x27ae73:i%3===1?0x90d145:0x2fbe76,.61*k,.112,8)
    b.leaf(x+.42*side,y+L+.026,z,a,len,h,.022*k,0xc0df4c,.68*k,.112,8)
  }
  for(let i=0;i<3;i++) b.ball(x+.42*side+.217*sin(2.1*i),y+L-.185,z+.217*cos(2.1*i),.198,.247,.196,0xa55c2c)
}
export function coral(b,x,y,z,k,c) {
  const tip=blend(c,0xfff5bd,.38)
  for(let i=-2;i<=2;i++) {
    const X=x+i*.193*k,Z=z+sin(i*2.7+.6)*k*.194,h=k*(.805-.112*abs(i)+.125*cos(5*i))
    b.stick(x,y,z,X,y+h*.47,Z,.105*k,.083*k,c)
    b.stick(X,y+h*.42,Z,X,y+h,Z,.093*k,.063*k,c)
    b.ball(X,y+h,Z,.069*k,.087*k,.069*k,tip,0,6)
    const s=i%2?1:-1
    b.stick(X,y+h*.54,Z,X+s*.137*k,y+h*.72,Z,.063*k,.044*k,c)
    b.stick(X+s*.137*k,y+h*.7,Z,X+s*.137*k,y+h*.94,Z,.049*k,.04*k,tip)
  }
}
export function shell(b,x,y,z,k,c) {
  const cream=0xffefe3
  for(let i=-4;i<=4;i++) {
    const a=i*.315,dx=sin(a),dy=cos(a)
    const col=i%2?c:blend(c,cream,.42)
    b.stick(x,y,z,x+dx*.89*k,y+dy*.88*k,z-.28*k,.035*k,.15*k,col,7)
    b.ball(x+dx*.89*k,y+dy*.88*k,z-.28*k,.15*k,.153*k,.142*k,col)
    b.stick(x,y+.03,z,x+dx*.61*k,y+.126*k,z+dy*.67*k,.056*k,.13*k,col)
  }
  b.ball(x,y+.42*k,z+.21*k,.321*k,.316*k,.312*k,0xffe7ae,.02,12)
  b.ball(x-.121*k,y+.582*k,z+.445*k,.07*k,.069*k,.063*k,0xfffff4)
}
export function lantern(b,x,y,z,k) {
  b.lathe(x,y,z,[[-.36*k,.11*k,0x9a4821],[-.32*k,.17*k,0xbb7031],[-.273*k,.17*k,0xff952e,1,.27],
    [-.13*k,.296*k,0xffb736,1,.27],[.108*k,.302*k,0xffe370,1,.34],[.24*k,.201*k,0xffae26,1,.23],
    [.25*k,.194*k,0x93542d],[.37*k,.04*k,0xb9723f]],9)
  for(let i=0;i<5;i++){
    const dx=sin(i*TAU/5),dz=cos(i*TAU/5)
    b.stick(x+.168*k*dx,y-.28*k,z+.168*k*dz,x+.31*k*dx,y-.08*k,z+.31*k*dz,.014*k,.014*k,0xff8a2d)
    b.stick(x+.31*k*dx,y-.08*k,z+.31*k*dz,x+.196*k*dx,y+.25*k,z+.196*k*dz,.014*k,.014*k,0xff9628)
  }
}
export function mushroom(b,x,y,z,k,c) {
  const dots=0xfce7ff,stem=0xc795d6
  b.lathe(x,y,z,[[0,.251*k,0x7864b5],[.25*k,.156*k,stem],[.673*k,.19*k,0xffcee2],
    [.81*k,.734*k,0xffbcdf,1,.29],[.857*k,.742*k,c],[1.14*k,.574*k,c,1.15],[1.34*k,.269*k,c,1.12],[1.39*k,0,c]],10,.05)
  for(let j=0;j<9;j++){
    const a=j*2.4,r=(j%2?.47:.627)*k
    b.ball(x+sin(a)*r,y+(j%2?1.19:1.014)*k,z+cos(a)*r,k*.084,k*.067,k*.081,dots,0,6)
  }
}
export function treehouse(b,x,y,z,k=1){
  const wood=0x9e533d, bark=0x6e3650, pale=0xffb668
  b.lathe(x,y,z,[[0,1.41,bark],[.67,1.02,bark],[2,.84,wood],[4.3,.67,bark],[7.4,.36,bark]],11,.28)
  for(let i=0;i<8;i++){
    const a=i*2.4,u=sin(a),v=cos(a)
    b.stick(x,y+.7,z,x+u*1.87,y-.02,z+v*1.87,.57,.193,bark)
    b.stick(x,y+4.74,z,x+u*2.61,y+6.37+sin(3*a),z+v*1.71,.44,.228,bark)
    b.ball(x+u*2.51,y+6.73+sin(3*a),z+v*1.94,2.01,1.57,1.72,i%2?0x693396:0x452d84,.24)
  }
  b.lathe(x,y,z,[[1.65,1.27,wood],[1.7,1.89,wood],[1.9,1.89,pale],[1.925,1.34,bark],
    [3.36,1.34,wood],[3.49,1.72,0xff9366],[3.79,1.72,0xdf416d],[4.42,1.09,0xc94287],[4.66,.58,0x922977]],16)
  for(let i=0;i<14;i++){
    const a=i*TAU/14,dx=sin(a),dz=cos(a)
    b.stick(x+dx*1.62,y+3.5,z+dz*1.62,x+dx*.61,y+4.57,z+dz*.61,.166,.078,0xe64b8e,7)
    b.stick(x+dx*1.31,y+1.93,z+dz*1.31,x+dx*1.34,y+3.47,z+dz*1.34,.066,.069,0x6a3553)
    if(i>0) {
      b.stick(x+dx*1.83,y+1.91,z+dz*1.83,x+dx*1.83,y+2.37,z+dz*1.83,.041,.04,pale)
      if(i>1)b.stick(x+dx*1.83,y+2.36,z+dz*1.83,x+sin(a-TAU/14)*1.83,y+2.36,z+cos(a-TAU/14)*1.83,.044,.044,wood)
    }
  }
  for(const s of [-1,1]) {
    b.ball(x+s*.827,y+2.857,z+1.058,.351,.369,.179,0x673353)
    b.ball(x+s*.827,y+2.857,z+1.091,.284,.288,.186,0xffd66a)
    b.box(x+s*.827,y+2.84,z+1.275,.028,.29,.027,wood)
    b.box(x+s*.827,y+2.84,z+1.275,.29,.028,.027,wood)
    b.stick(x+s*.373,y-.03,z+2.533,x+s*.373,y+2.06,z+1.71,.068,.068,wood)
    lantern(b,x+s*1.46,y+2.77,z+.966,.75)
  }
  b.box(x,y+2.37,z+1.38,.313,.495,.072,0x512b58)
  b.ball(x,y+2.81,z+1.38,.31,.317,.114,0x512b58)
  b.ball(x,y+2.732,z+1.5,.145,.145,.028,0xffdf5e)
  for(let i=1;i<9;i++)b.box(x,y+.215*i,z+2.51-i*.086,.43,.061,.102,pale)
}
