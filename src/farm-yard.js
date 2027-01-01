// The wind pump, dead cottonwoods, fences and dray share the metric basis
// used by the house. All wire, timber and branches have real parallax.
import {crown,windbreak} from './farm-local.js'
import {pickup} from './farm-truck.js'
const {PI,sin,cos,hypot,max,min}=Math
const tau=PI*2
const iron=0x453e37,rust=0x78452e,wood=0x806347

function rotor(pen,hub,far,phase){
  const {rod,quad}=pen
  const N=18,step=tau/N
  const spin=(a,r,z)=>[hub[0]+sin(a)*r,hub[1]+cos(a)*r,hub[2]+z]
  for(let i=0;i<N;i++){
    const a=i*step+phase
    if(far&&i%3===0){
      quad(spin(a-.132,.066,-.161),spin(a+.132,.066,-.161),
        spin(a+.043,.774,-.024),spin(a-.043,.774,-.024),iron)
    }else if(!far&&i%3===0)for(const sign of [-1,1]){
      rod(spin(a,.08,-.16),spin(a+sign*.29,1.515,-.024),.041,.024,iron,3)
    }
    // A galvanized American farm pump has a nearly closed wheel of bent
    // metal vanes. Their leading edges stand proud of the concentric rims.
    const x=spin(a-.109,.687,.034),y=spin(a+.126,.693,-.053)
    const s=spin(a-.133,1.776,.109),t=spin(a+.157,1.791,-.077)
    const c=[0x938373,0x857a6b,0x9f937f,0x726053,0x927155,0x8f8374][i%6]
    if(far)quad(x,y,t,s,c)
    else{
      const u=spin(a-.051,.687,.029),v=spin(a-.051,1.781,.092)
      quad(x,u,v,s,i%4?0xbaa88a:0x836049)
      quad(u,y,t,v,c)
      quad(spin(a+.138,.687,-.056),spin(a+.157,1.79,-.075),
        spin(a+.135,1.791,-.079),spin(a+.112,.687,-.049),0x504432)
      quad(spin(a+.016,.688,-.002),spin(a+.143,.688,-.052),
        spin(a+.149,1.352,-.031),spin(a+.063,1.032,-.023),i%3?0x695948:0x8a5939)
    }
    if(!far)for(const r of [.72,1.52])rod(spin(a,r,-.032),spin(a+step,r,-.032),.022,.022,iron,3)
  }
  rod(spin(0,0,-.236),spin(0,0,.112),.172,.137,0x5a4940,far?5:10,true)
  if(!far)rod(spin(0,0,.122),spin(0,0,.239),.133,.079,rust,8,true)
}

export function pump(g){
  const {box,rod,quad,rand,wear,fade,far,soil}=g
  const h=rand(7.37,7.91),half=h*.146,tip=h+.857
  const side=rand()<.5?-1:1
  const phase=rand(0,tau)
  const leg=(x,z,y)=>[x*(half-(half-.167)*y/h),y,z*(half-(half-.167)*y/h)]
  // Four angle-iron legs with through-bolted cross stays.
  for(const s of [-1,1])for(const k of [-1,1]){
    const y=soil(s*half,k*half)
    if(!far)box(s*half,y-.181,k*half,.377,.64,.377,0x80715c)
    rod(leg(s,k,min(y,-.11)),leg(s,k,h+.143),.077,.046,k>0?iron:0x5e4e42,4)
    for(let i=0;i<4;i++){
      const u=[.056,.36,.628,.84,1],a=u[i]*h,b=u[i+1]*h
      const across=t=>s===k?leg(-s,k,t):leg(s,-k,t)
      if(far){
        quad(leg(s,k,b),across(b),across(b-.052),leg(s,k,b-.052),iron)
        quad(leg(s,k,a),across(b),across(b-.078),leg(s,k,a-.078),iron)
        continue
      }
      rod(leg(s,k,b),across(b),.034,.034,iron,3)
      rod(leg(s,k,a),across(b),.025,.022,fade(iron,wear(.84,1.13)),3)
      rod(leg(s,k,b),across(a),.022,.025,iron,3)
      if(i===3)continue
      const c=leg(s,k,b)
      box(...c,.152,.152,.163,0x57483b)
    }
  }
  // Ladder, reciprocating rod, service platform, handrail and gear box.
  rod([0,soil(0,0)-.512,0],[0,h+.431,0],.063,.044,iron)
  const deck=h-.649
  box(0,deck,0,1.448,.097,1.229,0x514034)
  box(0,h+.311,0,.457,.702,.404,iron)
  if(far)rod([0,tip,-.545],[0,tip,.819],.229,.191,iron)
  else{
    rod([0,tip,-.545],[0,tip,.46],.229,.291,0x665043,8,true)
    rod([0,tip,-.608],[0,tip,.812],.114,.13,iron,6,true)
  }
  if(!far){
    for(const v of [-1,1]){
      rod([v*.231,.22,half+.051],[v*.231,deck,.287],.036,.024,iron,3)
      rod([v*.62,deck,.41],[v*.62,deck+.807,.39],.026,.033,iron,3)
      rod([v*.608,deck,.396],[v*.608,deck,-.58],.079,.079,wood)
      rod([v*.612,deck,-.48],[0,h-1.444,0],.047,.047,iron)
    }
    rod([-.62,deck+.807,.39],[.62,deck+.807,.39],.036,.037,iron,3)
    for(let j=1;j<22;j++){
      const y=j*deck/22,z=half+.051-(half-.236)*y/deck
      rod([-.229,y,z],[.23,y,z],.024,.024,iron,3)
    }
    rod([0,0,0],[0,1.306,0],.196,.153,0x5a493a,8)
    rod([0,.985,0],[.812,.833,.031],.089,.073,iron,6)
    box(.79,.29,.062,.092,.987,.086,iron)
    box(-.173,.169,.466,1.445,.325,.553,0x735b42)
    box(-.171,.334,.465,1.327,.031,.428,0x352f25)
  }
  // A wheel aligned with the wind has a slight tail offset for furling.
  const aft=(length,y)=>[side*length*.371,tip+y,-length]
  for(const k of [-1,1])rod(aft(.37,.039),aft(2.74,k*.362),.043,.032,iron,3)
  quad(aft(1.953,-.227),aft(3.19,-.601),aft(3.38,.673),aft(2.01,.246),0x9d8365)
  if(!far)for(const s of [-1,1]){
    const at=(t,y)=>{const p=aft(t,y);p[0]+=s*.021;return p}
    quad(at(2.84,-.441),at(3.143,-.536),at(3.307,.605),at(2.974,.502),rust)
  }
  const hub=[0,tip,.903]
  rotor(g.fan||g,g.fan?[0,0,0]:hub,far,phase)
  return {hub:g.point(hub),rotation:g.rotation,scale:g.scale}
}

// Forks and branch lengths are sampled in the same order for both tiers.
// Trunk and limbs are solid. Fine twigs are pairs of crossed tapered strokes.
export function cottonwood(g){
  const {rod,tri,quad,rand,wear,fade,far,soil}=g
  const reach=rand(.84,1.12),turn=rand(0,tau),wind=rand(.097,.31)
  const color=fade(0x453931,rand(.82,1.13))
  const split=rand(1.38,2.267)*reach
  const stump=[0,-.387,0],base=[rand(-.108,.108),.441,rand(-.097,.097)]
  const fork=[.165+rand(-.13,.187),split,rand(-.23,.204)]
  const fork2=[fork[0]+rand(.165,.385),split+reach*.864,fork[2]+rand(-.139,.22)]
  rod(stump,[base[0],base[1]+.13,base[2]],.451*reach,.317*reach,color,far?4:9)
  rod(base,[fork[0],fork[1]+.095,fork[2]],.328*reach,.241*reach,color,far?4:9)
  rod(fork,fork2,.241*reach,.207*reach,color,far?4:8,true)
  if(!far){
    for(let j=0;j<8;j++){
      const a=turn+j*.786,r=wear(.768,1.567)
      const x=r*sin(a),z=r*cos(a)
      rod([base[0]+.147*sin(a),wear(.116,.479),base[2]+.141*cos(a)],
         [x,soil(x,z)-.037,z],wear(.117,.195),.021,fade(color,wear(.91,1.27)),5)
    }
    for(let i=0;i<12;i++){
      const a=turn+.55*i,s=sin(a),c=cos(a)
      const p=[base[0]+s*.312*reach,base[1]-.13,base[2]+c*.312*reach]
      const t=wear(.45,1)
      const r=(.316-.074*t)*reach
      const q=[base[0]+(fork[0]-base[0])*t+s*r,base[1]+(fork[1]-base[1])*t,base[2]+(fork[2]-base[2])*t+c*r]
      rod(p,q,wear(.017,.046),.011,fade(color,wear(.56,1.47)),3)
    }
  }
  function twig(a,b,r,s){
    const x=b[0]-a[0],z=b[2]-a[2],y=b[1]-a[1]
    const flat=hypot(x,z),len=hypot(flat,y)
    const u=flat?z/flat:1,v=flat?-x/flat:0
    function strip(dx,dy,dz){
      const p=[a[0]-dx*r,a[1]-dy*r,a[2]-dz*r],q=[a[0]+dx*r,a[1]+dy*r,a[2]+dz*r]
      if(s)quad(p,q,[b[0]+dx*s,b[1]+dy*s,b[2]+dz*s],[b[0]-dx*s,b[1]-dy*s,b[2]-dz*s],color)
      else tri(p,q,b,color)
    }
    strip(u,0,v)
    if(!far)strip(-v*y/len,-flat/len,u*y/len)
  }
  let tip=0
  function branch(start,heading,tilt,length,r,n){
    // Positive tilt rises. Twig tips on a drooping lateral turn upward
    // again, with the downwind crown stripped more heavily on one side.
    let a=start,pitch=tilt,yaw=heading
    const steps=n===3?4:n===2?3:2
    const joints=[start]
    for(let j=0;j<steps;j++){
      const f=j/steps,t=(j+1)/steps
      const dist=length*rand(.74,1.26)/steps
      yaw+=rand(-.337,.337)
      pitch=min(1.578,pitch+rand(-.232,.297)+(n<=1?.14:-.018))
      const b=[a[0]+dist*(cos(pitch)*sin(yaw)+wind),a[1]+dist*sin(pitch),
        a[2]+dist*cos(pitch)*cos(yaw)]
      const radius=r*(1-.433*f),tip=r*(1-.485*t)
      if(n>=(far?3:2)){
        const size=far?3:n===3?6:4
        const h=radius*.49/dist
        const t=[a[0]+(a[0]-b[0])*h,a[1]+(a[1]-b[1])*h,a[2]+(a[2]-b[2])*h]
        rod(t,b,radius,tip,fade(color,wear(.78,1.07)),size,j===steps-1)
        if(!far&&n>2&&j>0){
          const v=cos(yaw),w=-sin(yaw)
          tri([a[0]+v*radius,a[1],a[2]+w*radius],
            [a[0]+v*radius*.94-.043,a[1]+.06,a[2]+w*radius*.94+.034],
            [b[0]+v*tip,b[1],b[2]+w*tip],fade(color,1.57))
        }
      }else if(n>=1||!far){
        twig(a,b,max(far?.042:.026,radius*1.33),n+j<steps-1||n>0?max(far?.034:.021,tip*1.33):0)
        if(!far&&!n&&j===1){
          const t=wear(-1.27,1.27),d=dist*wear(.62,1.34)
          twig(a,[a[0]+sin(yaw+t)*d,a[1]+d*wear(.18,.96),a[2]+cos(yaw+t)*d],.013,0)
        }
      }
      a=b;joints.push(a)
    }
    if(n===1&&(g.region===1||g.region===5))crown(g,a,yaw,tip++)
    if(!n)return
    const sign=rand()<.5?1:-1
    const degree=rand()<.42?3:2
    for(let i=0;i<degree;i++){
      const h=i===0?yaw+rand(-.46,.46):yaw+(i===1?sign:-sign)*rand(.605,1.585)
      const angle=i===0?pitch*.61+rand(.11,.529):pitch*.391+rand(-.275,.634)
      const at=i===2?joints[1]:i===1?joints[steps-1]:a
      const ratio=i===0?rand(.633,.843):rand(.41,.673)
      branch(at,h,angle,length*ratio,r*(i===0?.529:.365),n-1)
    }
  }
  for(let i=0;i<7;i++){
    const a=turn+i*2.399
    const top=i>3
    const l=i===0?rand(.618,1.483):rand(1.596,2.731)
    const y=top?rand(.814,1.422):rand(.189,.693)
    branch(i<3?fork:fork2,a,y,l*reach*1.101,rand(.097,.175)*reach,3)
  }
}

export function fenceLine(g){
  const {rand,wear,far,rod,tri,soil,fade}=g
  const posts=[]
  for(let i=0;i<=5;i++){
    const x=(i/5-.5)*12+(i&&i!==5?rand(-.241,.241):0)
    const z=rand(-.104,.103),y=soil(x,z)
    const dx=rand(-.204,.196),dz=rand(-.119,.121)
    const h=rand(1.113,1.434),r=rand(.072,.124)
    const hue=fade(0x6b5544,rand(.681,1.191))
    rod([x,y-.224,z],[x+dx,y+h,z+dz],r,r*.773,hue,far?3:5,true)
    if(!far){
      // Pale end grain, an exposed split, and a rusty staple.
      tri([x+dx-.04,y+h,z+dz],[x+dx,y+h+wear(.056,.184),z+dz],[x+dx+.042,y+h,z+dz+.043],0x9a8062)
      rod([x+.038,y+.019,z+r*.695],[x+dx-.023,y+h*.933,z+dz+r*.516],.022,.011,fade(hue,.63),3)
      for(const f of [.39,.821])rod([x+dx*f-.063,y+h*f,z+dz*f+r*.75],[x+dx*f+.064,y+h*f,z+dz*f+r*.744],.021,.014,iron,3)
    }
    posts.push(f=>[x+dx*f,y+h*f,z+dz*f+r*.683])
  }
  for(let i=0;i<5;i++){
    if((g.region===3||g.region===6)&&((i+g.key)%5<3))windbreak(g,posts[i],posts[i+1])
    if(!far&&i===0)rod(posts[i](.84),posts[i+1](.067),.067,.047,0x5f4937)
    for(const f of [.389,.644,.877]){
      const a=posts[i](f),b=posts[i+1](f)
      const sag=rand(.049,.184)*(f<.6?2:1)
      if(far){if(f!==.644)rod(a,b,.013,.013,iron,3);continue}
      let p=a
      for(let k=1;k<=5;k++){
        const t=k*.2
        const q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*t*(1-t)*sag,a[2]+(b[2]-a[2])*t]
        rod(p,q,.009,.009,iron,3)
        if(k<5)for(const s of [-1,1])tri([q[0]-.019,q[1],q[2]],[q[0]+.019,q[1],q[2]],
          [q[0]+s*.033,q[1]+s*.054,q[2]+s*.029],0x3f3027)
        p=q
      }
    }
  }
}

export function cart(g){
  if((g.key%100)<46)return pickup(g)
  const {rod,box,rand,wear,fade,far,quad,soil}=g
  // Horse-drawn dray left with one side board missing. Set each wheel on
  // its own contact patch. The plank bed spans the centres of the axles.
  const sink=rand(.013,.091)
  const hub=(x,z,r)=>soil(x,z)+r-sink
  const axle=(z,r)=>(hub(-.907,z,r)+hub(.907,z,r))*.5
  const y0=axle(-1.087,.713),y1=axle(1.057,.532)
  const offset=z=>y0+(y1-y0)*(z+1.087)/2.144
  const hue=rand()<.52?0x856044:0x775042
  function wheel(s,z,r){
    const x=s*.907,y=hub(x,z,r),steps=far?8:20
    const p=(a,R,d=0)=>[x+d,y+R*sin(a),z+R*cos(a)]
    let a=0
    for(let j=1;j<=steps;j++){
      const b=j*tau/steps
      if(far){
        quad(p(a,r),p(a,r-.089),p(b,r-.089),p(b,r),0x5e4430)
        if(j%2===0)quad(p(a-.06,-r),p(a+.06,-r),p(a-.06,r),p(a+.06,r),0x553f31)
      }else{
        for(const d of [-.049,.049]){
          quad(p(a,r,d),p(a,r-.077,d),p(b,r-.077,d),p(b,r,d),fade(wood,wear(.74,1.04)))
        }
        quad(p(a,r,-.051),p(a,r,.051),p(b,r,.051),p(b,r,-.051),iron)
        quad(p(a,r-.077,-.049),p(a,r-.077,.049),p(b,r-.077,.049),p(b,r-.077,-.049),0x503d2c)
        if(j%2===0)rod([x,y,z],p(a,r-.055),.032,.022,0x604736,4)
      }
      a=b
    }
    if(far)return
    rod([x-.151,y,z],[x+.151,y,z],.094,.093,0x644c3c,8,true)
    rod([x+s*.079,y,z],[x+s*.114,y,z],.104,.104,iron,8)
    rod([x+s*.127,y,z],[x+s*.177,y,z],.053,.053,iron,6,true)
    rod([0,offset(z),z],[x,y,z],.074,.076,iron,4)
  }
  const side=(s,z,v,d=0)=>[s*(.631+v*.109+d),offset(z)+.211+v,z]
  for(const s of [-1,1]){
    wheel(s,-1.087,.713);wheel(s,1.057,.532)
    if(far){
      const a=s<0?.45:.6,z=s*1.457
      quad(side(s,-1.511,0),side(s,1.511,0),side(s,1.511,a),side(s,-1.511,a),hue)
      quad(side(-1,z,0),side(1,z,0),side(1,z,a),side(-1,z,a),fade(hue,.88))
      continue
    }
    rod([s*.49,offset(-1.56)+.139,-1.56],[s*.49,offset(1.56)+.139,1.56],.097,.093,0x593e2f,4,true)
    for(const z of [-1.419,-.461,.573,1.452]){
      const y=offset(z)
      rod([s*.65,y+.129,z],[s*.766,y+.824,z],.057,.049,0x634533)
      for(const v of [.235,.537]){
        rod([s*.628,y+v,z],[s*(.69+v*.14),y+v,z],.024,.024,iron,4,true)
      }
    }
    rod([s*.255,y1-.046,1.074],[s*.268,soil(s*.268,3.293)+.06,3.293],.059,.051,wood,4,true)
    for(let j=0;j<4;j++){
      if(s<0&&j===3)continue
      const a=.15*j,b=a+.141
      quad(side(s,-1.511,a),side(s,1.511,a),side(s,1.511,b),side(s,-1.511,b),fade(hue,wear(.81,1.19)))
      const z=s*1.453
      quad(side(-1,z,a),side(1,z,a),side(1,z,b),side(-1,z,b),fade(hue,wear(.68,1.02)))
      quad(side(s,-1.511,a,.005),side(s,1.511,a,.005),side(s,1.511,a+.014,.005),side(s,-1.511,a+.014,.005),0x382a21)
      for(let i=0;i<8;i++){
        const v=wear(a+.026,b-.026),t=wear(-1.47,1.05),l=wear(.071,.43),d=.007+i*.001
        quad(side(s,t,v,d),side(s,t+.03,v+.014,d),side(s,t+l,v+.019,d),side(s,t+l-.034,v,d),fade(hue,wear(.52,1.43)))
      }
    }
  }
  for(let k=0;k<(far?1:8);k++){
    const x=-.635+(far?0:k*.157),w=far?1.27:.154
    const a=offset(-1.51)+.211,b=offset(1.51)+.211
    quad([x,a,-1.51],[x+w,a,-1.51],[x+w,b,1.51],[x,b,1.51],fade(wood,wear(.73,1)))
  }
  if(!far)for(let k=0;k<4;k++){
    const x=wear(-.16,.16),z=wear(-.38,.36),y=.287+k*.071
    rod([x,offset(z-.76)+y,z-.76],[x,offset(z+.76)+y,z+.76],.098,.064,fade(wood,wear(.78,1.13)),4,true)
  }
}
