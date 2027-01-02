// Split-board packing table, skids driven into uneven ground. The last
// triangles are the edible lots, tied reeds, oil jugs or wound cord. One
// draw per station, with a shelf count cut from the shared pantry.
import {batch,blend} from '../plains/mesh.js'
import {bench,produce} from '../plains/merchandise.js'
import {stream} from '../plains/landform.js'

// A single waybill on the bench of the worker who took this lot.
// The three cream marks repeat on the road, on the dray and here.
export function receiptMark(s,i){
  if(!s[1370]||s[1371]<2||i!==s[1373])return 0
  return s[1371]|s[1375]<<3|s[1380]<<5
}

function waybill(m,dir,mark){
  const state=mark&7,good=(mark>>3)&3,kind=mark>>5
  const ink=0x422d20,cream=0xffe5a5,red=0xa03824,blue=0x33575c
  const {box,face,brace,turn}=bench(m,0,0,0)
  // Pin the end of the lashing to the outside rail. A torn cross
  // denotes a missing shipment, a blue check a paid outgoing load.
  const missing=state===3||state===7,paid=state===6
  const x=dir*.58
  box(x,.644,-.254,.042,.861,.042,ink)
  const point=(u,y)=>[x+dir*(.029-.23*u),1.404-y,-.23+.35*u]
  const strip=(a,b,t,d,c)=>m.quad(point(a,t),point(b,t),point(b,d),point(a,d),c)
  strip(0,1,0,.322,cream)
  strip(.035,.96,.019,.298,paid?blue:red)
  if(missing||paid){
    const line=(u,v,a,b)=>m.quad(point(u,v),point(u+.103,v),point(a+.103,b),point(a,b),cream)
    line(.16,paid?.15:.063,paid?.36:.73,.255)
    line(paid?.36:.16,.255,.73,.063)
  }else for(let j=0;j<3;j++){
    const a=.11+.235*j
    m.quad(point(a,.25),point(a+.094,.25),point(a+.299,.06),point(a+.205,.06),cream)
  }
  // A thin corner of torn canvas underneath the slip.
  m.tri(point(.038,.322),point(.56,.322),point(.25,.447),cream)
  if(missing||paid||state===5)return

  // The cradle hangs under the apron, inside the existing bench
  // footprint. The pantry renderer withholds this one lot from its pile.
  box(0,.124,.367,.782,.037,.303,ink)
  for(const j of [-1,1]){
    box(j*.356,.137,.36,.04,.36,.308,0x8c542b)
    box(j*.352,.289,.36,.056,.05,.318,0xbc824f)
  }
  for(let j=0;j<3;j++)box(0,.155+j*.075,.505,.742,.064,.024,j===1?0xcb9559:0xac7747)
  face(0,.172,.52,.264,.177,cream)
  face(0,.18,.523,.25,.156,red)
  for(let i=0;i<3;i++)brace(-.096+i*.072,.204,-.046+i*.072,.311,.527,.02,cream)
  if(state===4){
    // A meal leaves an enamel bowl with a chipped rim, no edible lot.
    turn(.21,.32,.408,blue,[[0,.049],[.088,.111],[.091,.098],[.027,.048],[.027,0]],11)
    turn(.21,.402,.408,cream,[[0,.113],[.012,.112],[.014,.09]],11)
  }else if(!good){
    const n=kind===1?3:1
    for(let j=0;j<n;j++){
      const u=(j-(n-1)/2)*.203
      turn(u,.274,.406,j===1?0xe87627:0xb7341c,[[0,0],[.036,.079],[.113,.105],[.176,.066],[.158,0]],8)
      brace(u,.43,u+.022,.49,.406,.014,ink)
    }
  }else if(good===1){
    for(let i=-2;i<=2;i++)box(i*.042,.18,.4,.038,.29+.018*i,.047,0xe1b76e)
    box(0,.399,.4,.226,.038,.061,red)
  }else if(good===2){
    turn(0,.173,.4,blue,[[0,.083],[.219,.084],[.256,.038],[.304,.038],[.304,0]],9)
    box(0,.472,.4,.066,.023,.062,cream)
  }else{
    for(let i=0;i<4;i++)turn(0,.21+i*.061,.4,cream,[[0,.08],[.03,.108],[.066,.079],[.066,0]],9)
    box(0,.231,.4,.024,.237,.217,ink)
  }
}

export function worktable(i,seed,role,ground,material,mark=0){
  const dir=i?1:-1,x=dir*3.42,z=8.1,y=ground(dir*2.65,z)
  const m=batch(0,0),rnd=stream(seed)
  const {box,face,brace,turn}=bench(m,0,0,0)
  const wood=0xa1764e,dark=0x4b3526,brass=0xd9ac66,iron=0x322e29
  const paint=[0x89402d,0x3f6753,0x35535e,0x826449][role]
  // Face the worker. Board ends follow the grade, deck stays level.
  for(const a of [-.51,.51])for(const b of [-.18,.18]){
    const low=Math.min(.39,ground(x-b*dir,z+a*dir)-y-.06)
    box(a,low,b,.078,.61-low,.092,blend(wood,dark,rnd()))
    box(a,.45,b,.082,.142,.096,paint)
  }
  for(const b of [-.19,.19]){
    box(0,.49,b,1.09,.11,.082,dark)
    brace(-.48,.16,.45,.51,b+.052,.051,wood)
  }
  for(let n=0;n<4;n++)box(0,.603,(n-1.5)*.138,1.24,.07,.134,blend(wood,0xe6b471,rnd()*.65))
  box(0,.615,.268,1.243,.068,.036,paint)
  for(let n=0;n<24;n++)face((rnd()-.5)*1.14,.626+.05*rnd(),.287,.012+rnd()*.054,.006,blend(paint,brass,rnd()))
  // A flywheel or press, a sorting crate or a spindle at the far end.
  if(role>=2){
    box(-.421,.67,0,.32,.027,.37,iron)
    if(role===2){
      turn(-.42,.693,0,paint,[[0,.148],[.37,.148],[.46,.072],[.47,.072],[.47,0]],12)
      for(const h of [.718,.967,1.043])turn(-.42,h,0,brass,[[0,.153],[.024,.153]],12)
      box(-.42,1.166,0,.052,.113,.05,iron)
      box(-.34,1.262,0,.23,.031,.052,brass)
      box(-.24,1.214,0,.047,.072,.042,iron)
    }else{
      for(const h of [.709,1.113])turn(-.42,h,0,wood,[[0,.171],[.021,.171],[.021,0]],11)
      turn(-.42,.732,0,0xe5c58b,[[0,.14],[.115,.148],[.264,.118],[.378,.14],[.378,0]],11)
      turn(-.42,1.133,0,iron,[[0,.032],[.153,.032],[.153,0]],7)
      for(let n=0;n<13;n++)brace(-.53,.75+.027*n,-.31,.78+.027*n,.14,.005,0xc59e5a)
    }
  }else{
    const rise=role===0?.128:.34
    for(const a of [-.54,-.31])box(a,.674,0,.031,rise,.413,wood)
    for(const h of [-.205,.205])for(let j=0;j<(role?4:2);j++)box(-.427,.678+.059*j,h,.268,.051,.025,j?paint:wood)
    for(let n=0;n<8;n++){
      const a=-.509+.167*rnd(),b=(rnd()-.5)*.24
      if(role===1)box(a,.68,b,.021,.39+.39*rnd(),.02,blend(0xc49043,0xf2d684,rnd()))
      else box(a,.68,b,.071,.159+.06*rnd(),.04,0x9d8051)
    }
  }
  box(.478,.674,.043,.188,.031,.276,0xd9b681)
  face(.478,.675,.186,.19,.04,0x712d21)
  if(mark)waybill(m,dir,mark)
  const root=produce(role,material,[.044,.675,0],m)
  root.userData.mark=mark
  root.name='Packing bench'
  root.position.set(x,y,z)
  root.rotation.y=-dir*Math.PI/2
  return root
}
