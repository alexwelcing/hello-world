// Split-board packing table, skids driven into uneven ground. The last
// triangles are the edible lots, tied reeds, oil jugs or wound cord. One
// draw per station, with a shelf count cut from the shared pantry.
import {batch,blend} from '../plains/mesh.js'
import {bench,produce} from '../plains/merchandise.js'
import {stream} from '../plains/landform.js'

export function worktable(i,seed,role,ground,material){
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
  const root=produce(role,material,[.044,.675,0],m)
  root.name='Packing bench'
  root.position.set(x,y,z)
  root.rotation.y=-dir*Math.PI/2
  return root
}
