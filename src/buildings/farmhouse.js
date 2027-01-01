// Purpose-built furnishings for the smaller houses. Use short lathe
// profiles, open handles and painted drawers for readable silhouettes.
import {workRack} from '../farm-trades.js'
import {countertop} from './countertop.js'
import {blend,WOOD,PAINT,IRON,GLAZE,CLOTH,COALS,FLAME,STONE} from '../den/room-mesh.js'

const {PI,sin}=Math
const dark=0x40291c,oak=0x995f3a,pine=0xb68755,iron=0x3c3833,rim=0x655c50
const soot=0x201d1b,brass=0xae803d,copper=0xb3562a,ivory=0xe5ce96,blue=0x465f62
const sides=[-1,1]

export function cookstove(g){
  const {box,lathe,rod,arc,quad}=g
  box(0,.032,0,.853,.045,.833,0x74513b,STONE)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    box(.282*i,.061,.274*j,.275,.029,.267,blend(0x754435,0x9d644c,g.rnd()),STONE)
  }
  for(const s of sides)for(const t of sides){
    rod([s*.316,.077,t*.291],[s*.264,.3,t*.224],.046,iron,IRON,.065,6)
  }
  box(0,.286,0,.767,.064,.697,rim,IRON)
  box(0,.65,0,.706,.699,.642,iron,IRON)
  for(const y of [.427,.93])box(0,y,0,.739,.041,.677,rim,IRON)
  box(0,.999,0,.817,.067,.766,soot,IRON)
  box(0,1.044,0,.848,.038,.784,rim,IRON)
  // A removable ash drawer under the mica-windowed firebox.
  box(0,.365,.334,.489,.073,.056,soot,IRON)
  box(0,.367,.381,.179,.023,.05,iron,IRON)
  for(const s of sides)box(.083*s,.367,.387,.018,.044,.052,rim,IRON)
  box(0,.641,.346,.593,.395,.055,soot,IRON)
  quad([-.229,.484,.387],[.229,.484,.387],[.229,.766,.387],[-.229,.766,.387],0xff9628,COALS,.458,.282)
  for(let i=-3;i<=3;i++)box(i*.067,.625,.397,.024,.299,.021,i%2?iron:rim,IRON)
  for(const s of sides){
    box(.252*s,.625,.383,.047,.342,.055,rim,IRON)
    box(0,.625+s*.151,.394,.532,.032,.035,rim,IRON)
    rod([.172*s,.866,.332],[.172*s,.866,.396],.019,iron,IRON,.023,6)
  }
  rod([-.194,.866,.395],[.194,.866,.395],.018,iron,IRON,.018,8)
  rod([-.109,.866,.395],[.109,.866,.395],.024,soot,IRON,.024,9)
  for(const s of sides)rod([s*.109,.866,.395],[s*.124,.866,.395],.025,0x886234,IRON,.023,7)
  for(const y of [.526,.731]){
    rod([-.282,y-.052,.384],[-.282,y+.052,.384],.022,iron,IRON,.022,6)
    box(-.246,y,.409,.094,.03,.014,iron,IRON)
    rod([-.208,y,.413],[-.208,y,.422],.008,rim,IRON,.008,6)
  }
  // Rolled flue, two joints, lintel trim and a butterfly damper.
  rod([-.163,1.063,-.207],[-.163,3.006,-.207],.133,iron,IRON,.112,11)
  for(const y of [1.118,1.805,2.515,2.881]){
    rod([-.163,y-.029,-.207],[-.163,y+.029,-.207],.145,rim,IRON,.145,11)
  }
  rod([-.18,1.688,-.207],[.081,1.688,-.207],.014,iron,IRON,.014,5)
  box(.083,1.688,-.207,.043,.144,.036,brass,IRON,.319)
  // Copper water kettle with bail and flared spout.
  lathe(.002,1.063,.117,[[0,.129],[.054,.157],[.151,.135],[.193,.084],[.194,.006]],copper,IRON,13)
  lathe(.002,1.063,.117,[[.188,.089],[.202,.096],[.218,.034],[.22,.006]],brass,IRON,11)
  rod([.002,1.28,.117],[.002,1.32,.117],.019,iron,IRON,.031,7)
  rod([.107,1.14,.117],[.203,1.196,.117],.051,copper,IRON,.029,8)
  rod([.197,1.183,.117],[.25,1.28,.117],.031,copper,IRON,.033,8)
  rod([.247,1.277,.117],[.253,1.29,.117],.035,brass,IRON,.036,8)
  rod([.253,1.289,.117],[.254,1.292,.117],.027,soot,IRON,.027,8)
  arc(.002,1.174,.117,.161,.23,0,PI,.012,iron,IRON,9)
}

function lamp(g,x,z){
  const {lathe,rod,arc}=g
  lathe(x,1.25,z,[[-.36,.13],[-.315,.128],[-.255,.078],[-.202,.103],[-.154,.119],[-.113,.055]],brass,IRON,12)
  lathe(x,1.25,z,[[-.131,.052],[-.109,.082],[-.083,.077],[-.028,.098],[.059,.075],[.133,.051],
    [.184,.054]],0xffdf90,FLAME,10)
  lathe(x,1.25,z,[[.174,.077],[.19,.078],[.201,.064],[.203,.007]],brass,IRON,10)
  for(const s of sides){
    const u=x+s*.115
    rod([x+.085*s,1.083,z],[u,1.375,z],.009,iron,IRON,.009,5)
    rod([u,1.375,z],[x+.058*s,1.452,z],.009,iron,IRON,.009,5)
  }
  arc(x,1.379,z,.119,.174,0,PI,.006,iron,IRON,8)
}

function bench(g,w,d,h,paint){
  const {box,rod,rnd,tri}=g
  for(const s of sides){
    const x=s*(w/2-.075),z=d/2-.076
    for(const t of sides){
      rod([x,.013,z*t],[x,h-.166,z*t],.034,paint,PAINT,.051,6)
      box(x,.099,z*t,.085,.045,.086,oak)
      box(x,h-.143,z*t,.107,.188,.105,paint,PAINT)
    }
    box(x,.227,0,.067,.068,d-.134,paint,PAINT)
    box(x,h-.106,0,.052,.131,d-.123,paint,PAINT)
    box(0,h-.131,s*z,w-.114,.166,.065,paint,PAINT)
  }
  box(0,.206,0,w-.129,.068,.058,oak)
  const dx=w*.21
  box(dx,h-.133,d*.5-.037,w*.38,.13,.045,blend(paint,pine,.25),PAINT)
  rod([dx,h-.133,d*.5-.022],[dx,h-.133,d*.5],.016,iron,IRON,.031,7)
  for(let i=-1;i<=1;i++)box(0,h-.031,i*d/3,w,.062,d/3-.003,blend(oak,pine,rnd()))
  // Knife marks, an exposed strip of sapwood, and chipped paint on
  // the front skirt. Endpoints stay inside the original footprint.
  for(let i=0;i<12;i++){
    const u=rnd(-.45,.32)*w,v=rnd(-.19,.37)
    tri([u,h+.001,v],[u+.012,h+.001,v+.009],[u+.08,h+.001,v+.042],i%2?dark:ivory)
  }
  box(0,h-.047,d/2-.001,w-.014,.014,.003,pine)
  for(let i=0;i<7;i++){
    const u=rnd(-.341,.145)*w,v=rnd(-.198,-.071),z=d/2-.042
    tri([u,h+v,z],[u+.096,h+v,z],[u+.027,h+v+.017,z],oak)
  }
}

export function table(g,w,d,h,paint,work=-1){
  const {lathe,arc,cloth,box}=g
  bench(g,w,d,h,paint)
  // A flour-sack towel, still hanging off the near edge, as well as
  // blue-rimmed enamelware and the storm lamp.
  const edge=d/2+.002
  cloth(10,9,(u,v)=>[w*-.257+.243*(u-.5),h+.009-.49*Math.max(0,v-.334)+.009*sin(14*u)*v,
    edge-.534*Math.max(0,.334-v)+.013*sin(16*u)*v+.015*v],u=>u<.12||u>.88?blue:ivory,CLOTH,.243,.551)
  lamp(g,-.23*w,-.13)
  if(work>=0){
    workRack(g,w,work)
    countertop(g.at(.213*w,0),h,work)
  }else{
    const x=.168*w
    lathe(x,h,-.062,[[0,.123],[.153,.18],[.158,.167],[.026,.107],[.023,.005]],ivory,GLAZE,14)
    lathe(x,h,-.062,[[.146,.181],[.16,.186],[.164,.164]],blue,IRON,14)
    lathe(x-.04,h,.228,[[0,.057],[.129,.071],[.127,.059],[.018,.049],[.017,.005]],ivory,GLAZE,9)
    lathe(x-.04,h,.228,[[.122,.072],[.132,.072],[.134,.059]],blue,IRON,9)
    arc(x+.022,h+.071,.228,.041,.044,-1.57,1.57,.009,blue,IRON,5)
  }
  // Tucked three-plank stool, clear of the paths around the table.
  box(-w*.26,.436,.22,.362,.053,.316,oak)
  for(const s of sides)box(-w*.26+s*.124,.209,.22,.059,.409,.254,pine,WOOD,.124*s)
}

export function workbench(g,w,d,h,paint){
  const {box,rod,lathe}=g
  bench(g,w,d,h,blend(paint,oak,.43))
  for(const s of sides){
    box(s*w*.37,h+.304,-.352,.046,.627,.051,oak)
    for(let i=0;i<3;i++)box(0,h+.071+i*.24,-.317,w-.221,.107,.03,i===1?dark:oak)
  }
  // Bow saw hanging from the backboard and three turned tool handles.
  for(const s of sides)box(s*.294-.34,h+.291,-.254,.038,.33,.05,pine,WOOD,s*.113)
  box(-.34,h+.295,-.212,.62,.035,.035,oak)
  box(-.34,h+.151,-.225,.629,.036,.013,rim,IRON)
  rod([-.604,h+.435,-.248],[-.076,h+.435,-.248],.006,brass,IRON,.006,4)
  for(let i=0;i<3;i++){
    const x=.183+i*.115
    rod([x,h+.224,-.241],[x,h+.533,-.241],.012,rim,IRON,.012,5)
    rod([x,h+.401,-.241],[x,h+.556,-.241],.028,pine,WOOD,.036,6)
  }
  box(.298,h+.402,-.219,.42,.046,.098,oak)
  // A worn wedge plane with a tilted iron and a short scrub handle.
  box(.012,h+.048,.104,.292,.096,.107,oak)
  box(-.037,h+.105,.103,.021,.126,.078,rim,IRON,.64)
  rod([.066,h+.072,.104],[.092,h+.173,.104],.031,dark,WOOD,.026,6)
  // Bolted cast-iron vise, hand wheel pin and conical oiler.
  const x=-.264*w
  box(x,h+.052,.14,.226,.098,.284,iron,IRON)
  for(const z of [.126,.306])box(x,h+.126,z,.268,.135,.073,blue,IRON)
  rod([x,h+.096,.15],[x,h+.096,.403],.04,rim,IRON,.037,8)
  rod([x-.069,h-.027,.386],[x+.069,h+.214,.386],.011,iron,IRON,.011,6)
  lathe(.292,h,.07,[[0,.101],[.103,.102],[.168,.035],[.314,.007]],copper,IRON,9)
  box(.248,.259,0,.681,.044,.356,dark)
  for(let i=0;i<3;i++)box(.248,.314+.067*i,0,.624,.066,.34,i%2?pine:oak)
}
