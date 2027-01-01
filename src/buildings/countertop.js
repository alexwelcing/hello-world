// Fixed workshop fittings use the surveyed table's top as their datum.
// Even in the narrowest two-partition house the lamp has its own bay.
// Everything here fits within a .45 m strip on the other side.
import {blend,WOOD,PAINT,IRON,GLAZE,CLOTH} from '../den/room-mesh.js'

const iron=0x3e3a34,pewter=0x797569,oak=0x80442a,pine=0xbc8746
const brass=0xb68843,cream=0xeedbb2,blue=0x465e65,red=0x982f18
const sides=[-1,1]

// Enamel spring scale with a ring of ticks and a needle under load.
function apples({lathe,rod,box,rnd},y){
  lathe(0,y,-.088,[[0,.158],[.051,.163],[.094,.097],[.332,.067],[.36,.167],
    [.379,.217],[.388,.201],[.371,.002]],blue,IRON,12)
  const dial=(r,z,c)=>rod([0,y+.218,z],[0,y+.218,z+.024],r,c,IRON,r,16)
  dial(.139,.028,brass)
  dial(.119,.05,cream)
  for(let j=-6;j<=6;j++){
    const a=j*.382
    box(.102*Math.sin(a),y+.218+.102*Math.cos(a),.076,.005,j%2?.013:.025,.006,iron,IRON,-a)
  }
  box(.021,y+.253,.082,.011,.114,.009,red,IRON,-.541)
  for(const [x,z,h] of [[-.078,-.164,.36],[.078,-.146,.36],[0,-.024,.36],[.018,-.129,.474],[-.049,.296,0]]){
    const c=blend(red,0xe79228,rnd(0,.63))
    lathe(x,y+h,z,[[0,.032],[.036,.067],[.093,.078],[.132,.054],[.126,.002]],c,GLAZE,6)
    rod([x,y+h+.117,z],[x+.015,y+h+.16,z],.005,oak,WOOD,.006,4)
  }
}

function scrub({lathe,box,cloth},y){
  // Ribbed tin let into a pale wood frame. The lower ends disappear in
  // the wash tub, with a length of wet cloth hanging over the near lip.
  lathe(0,y,-.045,[[0,.161],[.22,.207],[.234,.215],[.246,.204],[.234,.192],
    [.092,.165],[.092,.003]],pewter,IRON,12)
  for(const s of sides)box(.127*s,y+.346,-.102,.032,.538,.036,pine)
  for(const h of [.222,.54])box(0,y+h,-.102,.225,.074,.036,pine)
  box(0,y+.379,-.106,.23,.26,.021,iron,IRON)
  for(let i=0;i<12;i++)box(0,y+.262+.021*i,-.089,.229,.014,.022,0xa89e88,IRON)
  box(0,y+.546,-.08,.133,.019,.006,red,PAINT)
  cloth(9,8,(u,v)=>[.206*(u-.5),y+.251-.334*Math.abs(v-.5)+.012*Math.cos(u*17),
    .146+.135*(v-.5)+.019*Math.sin(13*u)],u=>u>.71&&u<.84?red:cream,CLOTH,.21,.32)
  box(.06,y+.022,.302,.145,.044,.102,0xc6a765,GLAZE)
}

function vise({box,rod},y){
  // A bench vise gripping a spoke blank and the sliding screw handle.
  box(0,y+.045,.173,.234,.09,.403,iron,IRON)
  for(const s of sides){
    const z=.169+s*.115
    box(0,y+.161,z,.153,.234,.117,blue,IRON)
    box(0,y+.266,z,.28,.095,.122,blue,IRON)
    box(0,y+.29,z-.068*s,.276,.055,.033,pewter,IRON)
  }
  box(0,y+.437,.166,.091,.559,.088,pine,WOOD,-.217)
  rod([0,y+.16,-.11],[0,y+.16,.398],.051,pewter,IRON,.051,8)
  rod([-.179,y+.128,.373],[.141,y+.182,.373],.014,iron,IRON,.014,6)
  for(const s of sides)rod([-.024+.147*s,y+.16+.024*s,.373],[-.024+.163*s,y+.16+.027*s,.373],.024,brass,IRON,.024,6)
  // Pair of sharp chisels laid against the back edge.
  for(const z of [-.177,-.277]){
    rod([-.184,y+.024,z],[-.016,y+.024,z],.019,oak,WOOD,.031,7)
    box(.092,y+.021,z,.219,.019,.047,pewter,IRON)
  }
}

function binder({rod,lathe,box,rnd},y){
  // Twine winds down from a vertical spool to the knot in a small
  // testing bundle. A paler layer is left exposed at each end.
  const z=-.172
  lathe(0,y,z,[[0,.156],[.041,.158],[.049,.062],[.469,.062],[.476,.156],
    [.513,.156],[.513,.032],[.549,.031],[.554,.003]],oak,WOOD,10)
  for(let i=0;i<15;i++){
    const r=.136+rnd(-.009,.006)
    const h=.045+.0287*i
    lathe(0,y+h,z,[[0,r-.013],[.016,r],[.033,r-.013]],i%4?pine:cream,CLOTH,8)
  }
  rod([-.13,y+.337,z],[0,y+.106,.186],.008,cream,CLOTH,.008,4)
  for(let j=0;j<13;j++){
    const x=rnd(-.211,-.158),h=rnd(.018,.101),d=rnd(.12,.256)
    rod([x,y+h,d],[.197,y+h+.023,d],.018,pine,WOOD,.008,4)
  }
  for(const z of [.115,.251])box(0,y+.067,z,.03,.128,.019,oak)
  box(0,y+.125,.18,.03,.021,.168,oak)
}

function grinder({box,rod,lathe,arc},y){
  box(0,y+.136,-.126,.271,.251,.282,oak)
  for(const h of [.02,.279])box(0,y+h,-.126,.331,.039,.331,pine)
  box(0,y+.136,.029,.22,.157,.024,0x5e3720,WOOD)
  rod([0,y+.136,.039],[0,y+.136,.072],.014,brass,IRON,.028,7)
  lathe(0,y+.296,-.126,[[0,.091],[.036,.066],[.129,.13],[.156,.134],
    [.156,.113],[.081,.071],[.079,.003]],brass,IRON,10)
  rod([0,y+.368,-.126],[0,y+.507,-.126],.014,iron,IRON,.014,6)
  box(.084,y+.507,-.126,.207,.019,.028,iron,IRON)
  lathe(.162,y+.507,-.126,[[0,.013],[.051,.028],[.087,.035],[.098,.003]],oak,WOOD,8)
  lathe(-.033,y,.221,[[0,.066],[.131,.079],[.138,.069],[.029,.057],[.024,.003]],cream,GLAZE,10)
  lathe(-.033,y,.221,[[.126,.08],[.141,.079],[.141,.066]],blue,IRON,10)
  arc(.049,y+.077,.221,.053,.05,-1.7,1.7,.011,blue,IRON,5)
}

function drafting({box,quad,lathe,rod},y){
  // A folded township plat with section rules and a diagonal road.
  box(0,y+.012,.044,.416,.019,.464,cream,CLOTH)
  for(let i=-3;i<=3;i++){
    const t=.059*i
    quad([t,y+.023,-.147],[t+.002,y+.023,-.147],[t+.002,y+.023,.236],[t,y+.023,.236],blue,PAINT)
    quad([-.183,y+.023,t+.04],[.185,y+.023,t+.04],[.185,y+.023,t+.043],[-.183,y+.023,t+.043],blue,PAINT)
  }
  quad([-.18,y+.024,.183],[-.18,y+.024,.21],[.18,y+.024,-.113],[.18,y+.024,-.131],red,PAINT)
  for(const z of [-.227,.314]){
    rod([-.208,y+.044,z],[.213,y+.044,z],.043,cream,CLOTH,.042,10)
    rod([-.209,y+.044,z],[.215,y+.044,z],.022,oak,WOOD,.022,7)
  }
  for(const s of sides)rod([s*.116,y+.042,.155],[0,y+.042,-.051],.008,brass,IRON,.017,5)
  const x=.065,z=-.342
  lathe(x,y,z,[[0,.054],[.067,.067],[.086,.041],[.142,.04],[.147,.024],[.088,.023]],
    blue,GLAZE,9)
  rod([x,y+.091,z],[x+.136,y+.435,z],.009,oak,WOOD,.013,5)
}

const stations=[apples,scrub,vise,binder,grinder,drafting]
export function countertop(g,y,work){stations[work](g,y)}
