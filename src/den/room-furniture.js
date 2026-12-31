import {blend,TAU,WOOD,PAINT,IRON,GLAZE,CLOTH,BRAID,QUILT} from './room-mesh.js'
import {household} from './room-household.js'
import {hearth,lantern} from './room-hearth.js'
const {sin,cos,PI}=Math
const dark=0x492f21,oak=0x93603a,honey=0xaf8051,metal=0x483e31,iron=0x2c2d2a
const ivory=0xdac798,slate=0x4b6560,rust=0x8f3e25,tin=0x898576,brass=0xa77839

// Rag rug coils meet on the same ring. The darker half of each coil and
// the short fibre stitches in the shader catch the light independently.
function rug(g){
  const {cloth,rnd}=g
  const red=blend(0x6b2f21,0xad5531,rnd())
  const blue=blend(0x3f5151,0x657462,rnd())
  const cream=blend(0xa08359,0xd5b478,rnd())
  const rows=[dark,blue,blue,blue,cream,red,red,red,red,red,honey,dark,cream,blue,blue,blue,cream,
    dark,red,cream,honey,red,red,red,red,red,cream,blue,blue,cream,dark,red,blue,dark]
  const ring=(u,r,v)=>{
    const a=TAU*u+.076
    const wave=1+.01*sin(a*7)+.004*cos(a*13)
    return [1.946*r*wave*cos(a),.018+.015*sin(v*PI)+.0032*sin(8*a+r*21),-3.278+1.473*r*wave*sin(a)]
  }
  for(let j=0;j<rows.length;j++){
    const c=rows[j],r=(j+1)/rows.length
    cloth(88,2,(u,v)=>ring(u,(j+v)/rows.length,v),(u,v)=>blend(c,dark,.32*(v===.5?0:1)+.086*sin(u*22+j)),BRAID,11.7*r,.055)
  }
}

function cup(g,x,y,z,c=ivory){
  g.lathe(x,y,z,[[0,.054],[.126,.074],[.13,.064],[.032,.048],[.034,0]],c,GLAZE,13)
  g.lathe(x,y,z,[[.124,.076],[.135,.076],[.137,.067]],slate,IRON,14)
  g.arc(x+.064,y+.071,z,.047,.048,-PI*.5,PI*.5,.01,c,GLAZE,9)
}

function crock(g,x,y,z,r,h,c){
  g.lathe(x,y,z,[[0,.81*r],[.04*h,r],[.69*h,r],[.812*h,.693*r],[.903*h,.66*r],[.91*h,.813*r],
    [h,.803*r],[h,.649*r],[.766*h,.58*r],[.74*h,0]],c,GLAZE,15)
}
function preserves(g,x,y,z,c){
  const r=g.rnd(.059,.094),h=g.rnd(.161,.29)
  crock(g,x,y,z,r,h,c)
  g.lathe(x,y,z,[[h*.953,r*.838],[h+.013,r*.834],[h+.015,0]],metal,IRON,13)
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
  const green=blend(0x55665c,0xa49b7b,g.rnd())
  box(1.158,.5,-5.55,2.041,.793,.701,dark)
  for(const x of [.234,1.158,2.071])box(x,.47,-5.18,.083,.93,.097,green,PAINT)
  for(let j=0;j<2;j++){
    const x=.693+.929*j
    box(x,.413,-5.146,.837,.536,.065,green,PAINT)
    for(const v of [-1,1]){
      box(x+.362*v,.415,-5.109,.067,.469,.04,green,PAINT)
      box(x,.417+.21*v,-5.109,.752,.062,.04,green,PAINT)
    }
    box(x,.794,-5.129,.846,.161,.056,blend(green,ivory,.19),PAINT)
    for(const [X,Y] of [[x,.797],[x+(j?-.272:.272),.533]]){
      rod([X,Y,-5.115],[X,Y,-5.047],.022,metal,IRON,.024,7)
      rod([X,Y,-5.056],[X,Y,-5.024],.047,brass,IRON,.036,12)
    }
  }
  box(1.154,.919,-5.501,2.188,.074,.936,honey)
  box(1.154,.982,-5.865,2.188,.116,.065,oak)
  lantern(g,.71,1.214,-5.198,.91)
  // Enamel wash pan with a rolled blue lip and a cotton towel.
  lathe(1.399,.959,-5.393,[[0,.19],[.032,.234],[.183,.317],[.21,.329],[.214,.298],[.023,.164],[.021,0]],ivory,GLAZE,23)
  lathe(1.399,.959,-5.393,[[.201,.328],[.216,.335],[.221,.29]],slate,IRON,24)
  cloth(16,12,(u,v)=>[1.089+.214*u,.966-.34*Math.max(0,(v-.25)/.75),-5.087+.087*Math.min(v*4,1)+.012*sin(u*20)],
    u=>u<.12||u>.874?rust:ivory,CLOTH,.221,.4)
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
}

export function furnish(g){
  rug(g)
  hearth(g)
  kitchen(g)
  // Collision bounds describe solid floor pieces, not decorative wall
  // fixtures or floor coverings. Keep the whole walking corridor open.
  return [
    ...household(g),
    {x:-1.327,z:-5.405,width:1.473,depth:1.063,height:2.72},
    {x:-2.547,z:-5.371,width:.91,depth:.686,height:.84},
    {x:1.154,z:-5.501,width:2.188,depth:.936,height:1.42}
  ]
}
