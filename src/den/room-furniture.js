import {blend,TAU,WOOD,PAINT,IRON,GLAZE,CLOTH,BRAID} from './room-mesh.js'
import {radio} from './room-radio.js'
import {household} from './room-household.js'
import {hearth,lantern} from './room-hearth.js'
const {sin,cos,PI}=Math
const dark=0x492f21,oak=0x93603a,honey=0xaf8051,metal=0x483e31,iron=0x2c2d2a
const ivory=0xdac798,slate=0x2e5260,rust=0xac4422,tin=0x898576,brass=0xa77839

// An oval of cotton rags. The maker joined short strips of washed denim,
// flour sacking and a red print. Alternating steps in the indigo border
// echo the porch quilt. Flatten the raised braid along the traffic line.
function rug(g){
  const {cloth,rnd}=g
  const red=blend(0x882e1f,0xca5130,rnd())
  const blue=blend(0x1c3747,0x375358,rnd())
  const cream=blend(0xdfbb83,0xffdea9,rnd())
  const rows=[dark,blue,honey,cream,red,red,blue,cream,red,red,red,blue,
    honey,cream,dark,red,red,blue,blue,blue,cream,red,red,dark]
  const count=rows.length
  for(let j=0;j<count;j++){
    const c=rows[j],join=rnd(0,TAU),r=(j+1)/count
    const segment=(u,v)=>{
      const a=TAU*u+.076,t=(j+v)/count
      const wave=1+.009*sin(a*7)+.004*cos(a*13)+.009*sin(a*3+t*5)
      const worn=cos(a)**2
      return [1.946*t*wave*cos(a),.021+(.005+.007*worn)*sin(v*PI)+.002*sin(8*a+t*21),
        -3.278+1.473*t*wave*sin(a)]
    }
    cloth(72,2,segment,(u,v)=>{
      const a=u*TAU,step=Math.round(72*u)%6
      const diamond=Math.abs(step-3)+2*Math.abs(j-18)
      let piece=j>=17&&j<=19&&diamond<3?(diamond?cream:red):c
      if(cos(a-join)>.914)piece=blend(piece,j%3?blue:honey,.41)
      const faded=(.09+.24*sin(a)**6)*(.49+.23*sin(21*a+j)+.25*sin(4*a+j))
      return blend(blend(piece,cream,faded),dark,v===.5?.018:.24)
    },BRAID,10.7*r,.064)
  }
}

function cup(g,x,y,z,c=ivory){
  g.lathe(x,y,z,[[0,.054],[.126,.074],[.13,.064],[.032,.048],[.034,0]],c,GLAZE,10)
  g.lathe(x,y,z,[[.124,.076],[.135,.076],[.137,.067]],slate,IRON,10)
  g.arc(x+.064,y+.071,z,.047,.048,-PI*.5,PI*.5,.01,c,GLAZE,9)
}

function crock(g,x,y,z,r,h,c){
  g.lathe(x,y,z,[[0,.81*r],[.04*h,r],[.69*h,r],[.812*h,.693*r],[.903*h,.66*r],[.91*h,.813*r],
    [h,.803*r],[h,.649*r],[.766*h,.58*r],[.74*h,0]],c,GLAZE,12)
}
function preserves(g,x,y,z,c){
  const r=g.rnd(.059,.094),h=g.rnd(.161,.29)
  crock(g,x,y,z,r,h,c)
  g.lathe(x,y,z,[[h*.953,r*.838],[h+.013,r*.834],[h+.015,0]],metal,IRON,10)
  g.box(x,y+h*.49,z+r,.071,.049,.007,0xc4a76f,CLOTH,g.rnd(-.13,.13))
}
function clock(g,x,y,z){
  const {box,rod}=g
  rod([x,y,z-.072],[x,y,z],.253,dark,WOOD,.252,31)
  rod([x,y,z],[x,y,z+.022],.226,brass,IRON,.22,31)
  rod([x,y,z+.023],[x,y,z+.031],.208,ivory,GLAZE,.207,31)
  for(let i=0;i<12;i++){
    const a=i*TAU/12
    box(x-.175*sin(a),y+.175*cos(a),z+.037,.012,i%3?.021:.042,.013,metal,IRON,a)
  }
  rod([x,y,z+.049],[x+.074,y+.069,z+.047],.011,iron,IRON,.014,6)
  rod([x,y,z+.053],[x-.135,y+.041,z+.053],.009,iron,IRON,.009,5)
  rod([x,y,z+.042],[x,y,z+.068],.021,brass,IRON)
}

function kitchen(g){
  const {box,rod,lathe,cloth}=g
  const green=blend(0x335052,0x547376,g.rnd())
  box(1.158,.5,-5.55,2.041,.793,.701,dark)
  for(const x of [.234,1.158,2.071])box(x,.47,-5.18,.083,.93,.097,green,PAINT)
  for(let j=0;j<2;j++){
    const x=.693+.929*j
    box(x,.413,-5.146,.837,.536,.065,green,PAINT)
    for(const v of [-1,1]){
      box(x+.362*v,.415,-5.109,.067,.469,.04,green,PAINT)
      box(x,.417+.21*v,-5.109,.752,.062,.04,green,PAINT)
    }
    // A salvaged porcelain-enamel drawer front over a painted panel.
    // Thin chips follow the rail where a hand reaches for the catch.
    box(x,.794,-5.129,.846,.161,.056,blend(green,ivory,.76),PAINT)
    box(x,.859,-5.099,.801,.012,.006,slate,GLAZE)
    for(const v of [-1,1]){
      const X=x+v*.335
      box(X,.779,-5.095,.042,.014,.013,slate,IRON)
      for(const y of [.26,.544])if(j?v>0:v<0)
        box(x+v*.397,y,-5.077,.056,.07,.029,metal,IRON)
    }
    for(let m=0;m<7;m++){
      const X=x+.043*m-.185,Y=m%2?.20:.653
      g.tri([X,Y,-5.087],[X+.035,Y-.003,-5.087],[X+.014,Y+.009,-5.087],m%3?oak:honey)
    }
    for(const [X,Y] of [[x,.797],[x+(j?-.272:.272),.533]]){
      rod([X,Y,-5.115],[X,Y,-5.047],.022,metal,IRON,.024,7)
      rod([X,Y,-5.056],[X,Y,-5.024],.047,brass,IRON,.036,12)
    }
  }
  box(1.154,.919,-5.501,2.188,.074,.936,0xc4b289,GLAZE)
  box(1.154,.936,-5.028,2.19,.017,.015,slate,GLAZE)
  box(1.154,.887,-5.029,2.19,.016,.014,oak)
  box(1.154,.982,-5.865,2.188,.116,.065,oak)
  lantern(g,.71,1.214,-5.198,.91)
  // Enamel wash pan with a rolled blue lip and a cotton towel.
  lathe(1.399,.959,-5.393,[[0,.19],[.032,.234],[.183,.317],[.21,.329],[.214,.298],[.023,.164],[.021,0]],ivory,GLAZE,23)
  lathe(1.399,.959,-5.393,[[.201,.328],[.216,.335],[.221,.29]],slate,IRON,24)
  cloth(16,12,(u,v)=>[.995+.286*u,.968-(.407+.023*cos(13*u))*Math.max(0,(v-.25)/.75),
    -5.122+.154*Math.min(v*4,1)+.016*sin(u*20+v)],
    (u,v)=>u<.09||u>.92||v===.75?rust:v===10/12?slate:ivory,CLOTH,.29,.56)
  crock(g,1.966,.959,-5.6,.159,.341,slate)
  g.arc(2.08,1.143,-5.59,.103,.117,-1.61,1.57,.021,slate,GLAZE,12)
  cup(g,1.869,.959,-5.192)
  // Repaired shelf supported by diagonal timber brackets.
  for(const [level,y] of [1.587,2.091].entries()){
    const x=1.212
    box(x,y,-5.769,1.311,.057,.401,oak)
    box(x,y-.008,-5.563,1.328,.048,.034,honey)
    for(const s of [-1,1]){
      box(x+s*.508,y-.112,-5.939,.059,.278,.064,oak)
      rod([x+s*.508,y-.253,-5.934],[x+s*.508,y-.053,-5.623],.033,oak,WOOD,.033,5)
    }
    if(level){
      for(let j=0;j<6;j++)preserves(g,.689+.201*j,y+.034,-5.72,[rust,slate,0x724128,0x87734b][j%4])
    }else{
      for(let j=0;j<4;j++)lathe(.862,y+.031+.046*j,-5.764,[[0,.108],[.033,.157],[.057,.165],[.06,.14]],ivory)
      for(let j=0;j<2;j++)crock(g,1.274+.293*j,y+.032,-5.733,.112,.247,j?0xb37e42:slate)
    }
  }
  for(let j=0;j<3;j++){
    const x=1.12+.218*j
    rod([x,1.59,-5.639],[x,1.464,-5.639],.009,metal,IRON)
    cup(g,x-.082,1.365,-5.629,j===1?rust:ivory)
  }
  clock(g,.012,1.951,-5.776)
  radio(g)
}

// A shipping crate reused for pine splints. The top front slat has a
// handhold. The split faces are pale against the remaining strips of bark.
function kindling(g){
  const {box,rod,quad,tri,rnd}=g.at(-.265,-5.52)
  box(0,.027,0,.628,.047,.916,dark)
  box(0,.17,0,.56,.239,.79,0x442811)
  box(0,.23,-.433,.625,.402,.032,dark)
  for(const side of [-1,1]){
    box(.295*side,.237,0,.036,.423,.886,oak)
    box(.294*side,.453,0,.049,.021,.891,honey)
    box(0,.14+side*.064,.425,.629,.119,.035,side>0?oak:0x774729)
    box(.208*side,.337,.425,.209,.146,.035,oak)
    box(.247*side,.225,.454,.049,.413,.023,metal,IRON)
    for(const y of [.069,.204,.416])
      rod([.247*side,y,.465],[.247*side,y,.473],.011,iron,IRON,.008,6)
  }
  box(0,.294,.425,.216,.059,.035,oak)
  box(0,.421,.425,.628,.061,.037,honey)
  // A faded grain mark on the wide board, distressed at its edge.
  for(let j=0;j<3;j++)for(const s of [-1,1]){
    const h=.149+.031*j
    tri([0,h,.444],[s*.045,h+.031,.444],[s*.018,h+.032,.444],slate,PAINT)
  }
  // Stagger the cleft faces. Leave one side dark and a sliver of
  // bark on top where the axe split away from the grain.
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
    const x=(i-2.5)*.086,y=.312+j*.083+rnd(-.012,.009)
    const d=rnd(.253,.4),a=rnd(-.79,.82),r=rnd(.055,.063)
    const cut=(angle,z)=>[x+r*sin(angle+a)+.023*(z-d)*sin(j+i),y+r*cos(angle+a),z]
    const A=cut(.19,d),B=cut(1.62,d),C=cut(3.85,d),D=cut(5.36,d)
    const E=cut(.19,-.394),F=cut(1.62,-.394),G=cut(3.85,-.394),H=cut(5.36,-.394)
    const pine=blend(0xa06a32,0xe9bf7a,rnd())
    quad(A,B,C,D,pine,WOOD,.078,.086)
    quad(E,F,G,H,oak,WOOD,.078,.086)
    quad(E,A,B,F,pine,WOOD,.76,.08)
    quad(F,B,C,G,dark,WOOD,.76,.08)
    quad(G,C,D,H,i%3?oak:honey,WOOD,.76,.08)
    quad(H,D,A,E,i%2?0x714826:0x563321,WOOD,.76,.08)
    tri([x,y,d+.001],[B[0],B[1],d+.001],[x+.004,y-.005,d+.001],dark)
  }
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.163,y=rnd(.545,.57),s=rnd(-.121,.102)
    rod([-.23,y,z-s],[.231,y+rnd(-.029,.024),z+s],.044,i%2?oak:honey,WOOD,.031,5)
  }
}

// Deep bins beside the range and the door, a linen chest behind the
// bed, a narrow boot box by the chair. Fit the hasps and iron bands
// inside the measured outer dimensions used by the contact solver.
function storage(g){
  const bins=[]
  function chest(x,z,width,depth,h,turn,color){
    bins.push({x,z,width,depth,height:h})
    const {box,rod,tri,rnd}=g.at(x,z,turn*PI/2)
    const [w,d]=turn%2?[depth,width]:[width,depth]
    const face=d/2-.033,cap=h-.074
    const finish=color===oak?WOOD:PAINT
    box(0,cap/2,-.018,w-.032,cap,d-.065,dark)
    box(0,.038,0,w,.076,d-.016,dark)
    const n=Math.round(h/.16),pitch=(cap-.08)/n
    for(let i=0;i<n;i++){
      const c=blend(color,honey,rnd(.04,.23))
      box(0,.078+(i+.5)*pitch,-.014,w-.012,pitch-.006,d-.038,c,finish)
    }
    // Lid boards run perpendicular to the straps. Old paint has rubbed
    // through along the edge nearest the lock.
    const m=Math.max(2,Math.round(d/.186))
    box(0,cap+.017,0,w-.008,.024,d-.028,dark)
    for(let j=0;j<m;j++)
      box(0,h-.032,(j+.5)*d/m-d/2,w,.044,d/m-.004,blend(color,oak,rnd(.06,.34)),finish)
    for(const s of [-1,1]){
      const u=s*(w/2-.132)
      box(u,h-.005,0,.048,.01,d,metal,IRON)
      box(u,h/2,d/2-.018,.048,h-.004,.028,iron,IRON)
      for(const y of [.099,cap-.024])
        rod([u,y,d/2],[u,y,d/2-.005],.011,brass,IRON,.013,5)
      tri([s*.05,h-.054,face+.032],[s*.155,h-.054,face+.032],[s*.114,h-.036,face+.032],honey)
      // Tapered scrapes from sliding a lid back against the wall.
      tri([u+s*.026,h-.009,-d*.38],[u+s*.044,h-.009,-d*.38],
        [u+s*.029,h-.009,d*.14],honey)
    }
    box(0,cap-.018,face+.016,.086,.183,.02,metal,IRON)
    box(0,cap-.047,face+.028,.044,.038,.008,brass,IRON)
    box(0,cap-.048,face+.0325,.011,.023,.001,iron,IRON)
  }
  chest(-3.593,-5.264,1.156,1.376,.866,1,oak)
  chest(3.214,-5.709,1.854,.612,1.032,0,slate)
  chest(3.626,-.913,1.176,1.464,.91,-1,0x734531)
  chest(2.634,-.287,.742,.322,.59,2,0x615c3b)
  return bins
}

// Shallow wall boxes hold spare boards where the bed and table
// fall short of the wall. The washstand has a thick worn end panel.
function wallBoxes(g){
  g.box(2.286,.542,-5.50,.088,1.076,.912,slate,PAINT)
  g.box(2.289,1.094,-5.50,.107,.045,.931,oak)
  const bins=[{x:-4.083,z:-3.14,width:.238,depth:2.78,height:.472},
    {x:3.932,z:-2.32,width:.482,depth:1.28,height:.586}]
  for(const {x,z,width:w,depth:d,height:h} of bins){
    const {box}=g.at(x,z)
    box(0,h/2,0,w-.018,h-.03,d-.026,dark)
    for(const edge of [-1,1]){
      for(let i=0;i<3;i++)box(0,(i+.5)*h/3,edge*(d-.02)/2,w,h/3-.008,.02,i===2?honey:oak)
      box(0,h-.016,edge*d*.24,w,.03,d*.47,oak)
      box(0,h-.03,edge*d*.31,w,.055,.041,metal,IRON)
    }
  }
  return bins
}

export function furnish(g){
  rug(g)
  hearth(g)
  kitchen(g)
  const pieces=household(g)
  kindling(g)
  // Collision bounds describe solid floor pieces, not decorative wall
  // fixtures or floor coverings. Keep the whole walking corridor open.
  return [
    ...pieces,
    {x:-1.327,z:-5.405,width:1.473,depth:1.063,height:2.72},
    {x:-2.547,z:-5.371,width:.91,depth:.686,height:.84},
    {x:1.204,z:-5.501,width:2.288,depth:.936,height:1.42},
    {x:-.265,z:-5.52,width:.64,depth:.95,height:.64},
    ...storage(g),...wallBoxes(g)
  ]
}
