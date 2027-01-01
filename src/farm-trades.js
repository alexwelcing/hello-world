// Each sign is hand lettered on salvaged boards, never a separate texture.
// In stead() order. Both sides of the threshold use the same pigments.
import {blend} from './plains/mesh.js'
import {stream} from './plains/landform.js'
import {WOOD,PAINT,IRON,CLOTH} from './den/room-mesh.js'

const {cos,sin,PI}=Math
const linen=0xf4dcab,pine=0xbc8852,oak=0x865030,bark=0x503021,iron=0x393638
const gold=0xd3a054,red=0xb04029,blue=0x476267
export const trades=[
  {word:'APPLES',paint:0x943c2c,wall:0xf7d49c},
  {word:'LAUNDRY',paint:0x336568,wall:0xc1d0be},
  {word:'WHEELS',paint:0x523b32,wall:0xad6d49},
  {word:'HAY',paint:0x81402a,wall:0xb05135},
  {word:'KITCHEN',paint:0x46604a,wall:0xe4ad74},
  {word:'SURVEY',paint:0x364656,wall:0xabb6ab}
]
const letters={
  A:'06102036 0434',C:'3120100105162635',D:'06002031352606',
  E:'30000636 0323',H:'0006 0333 3036',I:'0030 1016 0636',
  K:'0006 0430 1336',L:'000636',N:'06003630',P:'06002031322303',
  R:'06002031322303 1336',S:'30100102132334352606',T:'0030 1016',
  U:'000516263530',V:'00162630',W:'00061623263630',Y:'00132330 1316'
}
// Negative space cut around a few strokes gives a coarse brush a natural
// edge. The ends of each stroke overlap the next stroke by half its width.
function sign(g,z,rand){
  const {word,paint}=trades[g.work]
  const {box,quad,tri}=g
  const r=.211*word.length+.26
  box(0,2.91,z,r*2,.665,.076,paint)
  if(g.far)return
  const p=(x,y,d=.04)=>[x,2.91+y,z+d]
  for(const side of [-1,1]){
    box(0,2.91+.314*side,z+.02,r*2+.061,.043,.091,pine)
    box(side*(r-.048),2.91,z-.067,.092,.886,.056,bark)
    const y=side*.251
    quad(p(-r+.066,y),p(r-.066,y),p(r-.066,y+.014),p(-r+.066,y+.014),gold)
    for(const v of [-.186,.186])box(side*(r-.048),2.91+v,z+.041,.031,.033,.01,iron)
    const x=side*(r-.21)
    quad(p(x-.08,0),p(x,.124),p(x+.08,0),p(x,-.124),gold)
  }
  for(let n=0;n<word.length;n++){
    const x=(n-word.length*.5)*.422+.082,y=.179+rand()*.011
    const tint=blend(linen,gold,.16*rand())
    for(const path of letters[word[n]].split(' '))for(let j=2;j<path.length;j+=2){
      const a=x+path[j-2]*.086,b=y-path[j-1]*.06
      const u=x+path[j]*.086-a,v=y-path[j+1]*.06-b
      const k=.032/Math.hypot(u,v),i=k*u,h=k*v
      quad(p(a-i-h,b-h+i),p(a-i+h,b-h-i),p(a+u+i+h,b+v+h-i),p(a+u+i-h,b+v+h+i),tint)
    }
  }
  // Cut the letters with a split between boards and streaks of paint loss.
  quad(p(-r,.008,.043),p(r,.008,.043),p(r,.016,.043),p(-r,.016,.043),bark)
  for(let i=0;i<44;i++){
    const x=(2*rand()-1)*(r-.17),y=(rand()-.5)*.57
    tri(p(x,y,.044),p(x+.02,y+.008+.022*rand(),.044),p(x+.16*rand(),y+.002,.044),i%3?paint:oak)
  }
}

// One library of wall-mounted fixtures. Adapt pole shapes to each batch
// here. Exterior tools use distance culling, interior ones carry grain.
function mount(g,x,y,z,size,inside,rand){
  const p=([a,b,c])=>[x+size*a,y+size*b,z+size*c]
  const line=(a,b,r,c,m=WOOD,R=r,n=4)=>inside?
    g.rod(p(a),p(b),r*size,c,m,R*size,n):g.rod(p(a),p(b),r*size,R*size,c,n)
  const board=(u,v,d,w,h,t,c,m=WOOD)=>g.box(...p([u,v,d]),size*w,size*h,size*t,c,m)
  const panel=(a,b,c,d,hue,m=PAINT)=>g.quad(p(a),p(b),p(c),p(d),hue,m,size*.25,size*.28)
  return {line,board,panel,rand}
}

// Apples arranged on sloping grading screens, held behind a slatted lip.
function grading({board,line,rand}){
  for(const side of [-1,1]){
    const x=side*.559,y=side*.124
    for(const s of [-1,1])board(x+s*.461,y,.083,.081,.803,.192,oak)
    for(let i=0;i<3;i++){
      const h=y+.276*(i-1)
      board(x,h-.11,.114,.932,.051,.167,bark)
      board(x,h-.071,.214,1.015,.119,.043,i%2?pine:gold)
      for(let j=0;j<5;j++){
        const X=x+.167*(j-2),Y=h+.021+rand()*.036
        const c=blend(side>0?red:gold,0x732a1a,rand()*.59)
        line([X,Y-.086,.129],[X,Y+.021,.153],.049,c,PAINT,.093,5)
        line([X,Y+.021,.153],[X,Y+.071,.156],.093,c,PAINT,.035,5)
        if(j%2)line([X,Y+.065,.153],[X-.027,Y+.122,.146],.011,bark)
      }
    }
  }
}

// Pinned at both corners, heavy wet seams pulling below the centre.
function laundry({line,panel,rand}){
  const cord=x=>[x,.695+.105*x*x,.09]
  for(let j=-2;j<2;j++)line(cord(.63*j),cord(.63*(j+1)),.011,bark)
  for(let j=-1;j<=1;j++){
    const x=j*.758,h=j===0?1.376:.88+rand()*.234
    const at=(u,v)=>{
      const X=x+(.658+.061*v)*(u-.5),wave=sin(18*u+.85*v)
      return [X,cord(X)[1]-h*v-.039*wave*v-.052*sin(PI*u),.102+.079*v+.046*wave]
    }
    for(const u of [.06,.94]){
      const [a,b,c]=at(u,0)
      line([a,b-.092,c+.022],[a+.021,b+.091,c],.029,pine)
    }
    for(let k=0;k<6;k++)for(let i=0;i<10;i++){
      const a=i/10,b=a+.1,v=k/6,w=v+1/6
      const c=k===4||i===1||i===8?blue:j>0?0xa4b1a3:linen
      panel(at(a,v),at(b,v),at(b,w),at(a,w),blend(c,bark,.13*(1+cos(1.8*i))),CLOTH)
    }
  }
}

// Twelve mortised spokes, two layers of felloe and a shrink-fitted tire.
function rims({line,panel}){
  for(const [x,y,r,d] of [[-.391,-.071,.742,.06],[.566,.191,.541,.228]]){
    const at=(a,h,z=0)=>[x+cos(a)*h*r,y+sin(a)*h*r,d+z]
    for(let i=0;i<24;i++){
      const a=PI*i/12,b=PI*(i+1)/12
      for(const [u,v,h,c] of [[1,.938,.056,iron],[.938,.837,.056,i%4?oak:pine],[1,1,-.055,bark]]){
        panel(at(a,u,.056),at(b,u,.056),at(b,v,h),at(a,v,h),c)
      }
      if(i%2)line(at(a,.1),at(a,.899),r*.056,pine,WOOD,r*.031)
    }
    line([x,y,d-.041],[x,y,d+.099],.156,bark,WOOD,.135,9)
    line([x,y,d+.099],[x,y,d+.123],.116,gold,IRON,.049,9)
  }
}

function sheaves({line,rand}){
  for(let i=-1;i<=1;i++){
    const x=i*.697,y=rand()*.151-.051
    for(let k=0;k<12;k++){
      const t=rand()-.5,z=.051+rand()*.11,c=blend(gold,bark,rand()*.51)
      const head=[x+t*.738,y+.389+rand()*.272,z]
      line([x+t*.554,y-.691,z],[x+t*.197,y-.12,z],.054,c,WOOD,.033,3)
      line([x+t*.197,y-.12,z],head,.041,c,WOOD,.025,3)
      line(head,[head[0]+t*.126,head[1]+.193,z],.062,blend(c,linen,rand()*.51),WOOD,.01,3)
    }
    for(let k=0;k<2;k++)line([x-.137,y-.141+k*.069,.18],[x+.141,y-.129+k*.051,.18],.041,bark)
  }
}

// Squash, peppers and onions were strung up under the porch to dry.
function strings({line,board,rand}){
  board(0,.731,.056,2.442,.102,.149,oak)
  for(let i=-3;i<=3;i++){
    const x=.316*i,y=.517-.179*rand(),bulb=i%2===0
    const count=3+Math.round(rand()*3)
    line([x,.793,.104],[x,y-.16*count,.104],.019,pine)
    for(let j=0;j<count;j++){
      const a=x+(j%2?.068:-.068),b=y-.16*j
      const c=blend(bulb?linen:0xd4381c,oak,rand()*.48)
      line([x,b+.094,.104],[a,b,.128],.027,bulb?gold:0x645d29,WOOD,.102,5)
      line([a,b,.128],[a+(j%2?.045:-.045),b-(bulb?.092:.285),.17],.104,c,PAINT,bulb?.048:.009,5)
    }
  }
}

// Alternating red feet, hundredths marks and a folded plane table.
function survey({line,board,panel}){
  for(const s of [-1,1])for(let k=0;k<9;k++){
    const y=.191*(k-4)
    board(s*.993,y,.062,.114,.189,.077,k%2?linen:red,PAINT)
    for(let j=0;j<4;j++){
      const h=y+.045*(j-1.5),x=s*.993
      panel([x-.049,h,.106],[x+(j%2?.011:-.021),h,.106],[x+(j%2?.011:-.021),h+.013,.106],[x-.049,h+.013,.106],iron)
    }
  }
  for(const k of [-1,0,1]){
    const x=k*.637
    line([x,-.807,.091],[k*.106,.227,.101],.031,oak,WOOD,.082)
    line([x,-.807,.091],[x*.845,-.598,.092],.041,iron,IRON,.054)
  }
  board(0,.242,.109,.483,.111,.236,bark)
  line([0,.289,.134],[0,.528,.134],.136,gold,IRON,.118,8)
  line([-.44,.558,.14],[.539,.558,.14],.073,iron,IRON,.103,8)
  for(const x of [-.43,-.26,.229,.482])line([x,.558,.14],[x+.075,.558,.14],.118,gold,IRON,.118,8)
}

// A township map inked on a linen roller. Each survey picks its own
// meander and timber parcels, clipped to the same printed grid.
function township({line,panel,rand}){
  const height=.72
  for(const y of [-height,height])line([-1.19,y,.084],[1.19,y,.084],.064,oak,WOOD,.064,7)
  const page=(x,y,w,h,z,c)=>panel([x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],c,CLOTH)
  page(-1.074,-height,2.148,1.44,.092,linen)
  for(let i=-4;i<4;i++)for(let j=-2;j<2;j++){
    const x=.239*i,y=.277*j
    if(rand()<.52)page(x,y,.239,.277,.097,blend(0x859477,linen,rand()*.73))
  }
  for(let i=-4;i<=4;i++)page(.239*i,-.554,.009,1.108,.102,bark)
  for(let i=-2;i<=2;i++)page(-.956,.277*i,1.91,.009,.102,bark)
  const phase=rand()*PI
  const at=(i,h)=>[i*.059,.246*sin(phase+i*.304)+.087*cos(i*.617)+h,.105]
  for(let i=-16;i<16;i++)panel(at(i,0),at(i+1,0),at(i+1,.047),at(i,.047),blue)
  for(const [x,y] of [[-.745,.314],[.549,-.412],[.126,.064]]){
    page(x,y,.068,.067,.11,red)
    page(x+.097,y+.023,.092,.019,.11,bark)
  }
  for(let j=0;j<4;j++)page(-.941+.101*j,-.615,.103,.028,.107,j%2?iron:gold)
}

const fixtures=[grading,laundry,rims,sheaves,strings,survey]
export function shopfront(g,poles,f){
  const rand=stream(g.key^0x4e9841)
  sign({...g,...g.transform(([x,y,z])=>[x,2.574+.8*(y-2.574),z])},f+.224,rand)
  if(g.far)return
  const x=(poles[2]+poles[3])*.5
  for(const y of [g.work===5?.688:1.239,2.219])g.box(x,y,f+.086,poles[3]-poles[2],.094,.088,bark)
  fixtures[g.work](mount(g,x,1.51,f+.136,1,false,rand))
}
// The last ceiling beam is over the rear edge of the work table. Keep
// the hanging tools on its own side of the stove flue, above the lamp.
export function workRack(g,w,work){
  const size=Math.min(.705,.5+w*.113)
  const rack=mount(g,0,2.15,-.631,size,true,g.rnd)
  const rigid=work===0||work===2||work===3
  for(const s of [-1,1])rack.line([s,rigid?-.319:.718,0],[s,1.01,0],.042,iron,IRON)
  rack.board(0,.717,0,2.535,.129,.095,bark)
  if(rigid)rack.board(0,-.246,0,2.413,.102,.098,pine)
  if(work===5)township(rack)
  else fixtures[work](rack)
}
