import {trades} from '../farm-trades.js'
import {shell} from './plan.js'
import {joinery,blend,WOOD,PAINT,IRON,GLAZE,CLOTH,QUILT} from '../den/room-mesh.js'
import {cookstove,table,workbench} from './farmhouse.js'

const {sin,cos,PI}=Math
const sides=[-1,1]
const oak=0x995f3a,oil=0x5f3c26,bark=0x42291b,metal=0x3c3a31,brass=0xae803d
const ochre=0xc28a47,wheat=0xe1c794,red=0x9b472a,blue=0x526965

// Make one cut in the wall at each jamb. Each side of the boards can
// have a different finish. Keep just their visible faces on the backing.
function partitions(g,plan,paint){
  const {rnd,box}=g
  for(const {partition,x,z,width,depth,height} of plan.walls){
    if(!partition)continue
    const n=Math.ceil(depth/.188),d=depth/n
    box(x,height/2,z,width-.024,height,depth,bark)
    for(const side of sides){
      const face=g.at(x+side*width/2,z,side*PI/2)
      const tint=side*x<0?paint:blend(paint,oak,.43)
      for(let i=0;i<n;i++){
        const u=d*(i-n/2+.5),left=u-d/2+.002,right=u+d/2-.002
        const c=blend(tint,rnd()<.16?oak:wheat,rnd(.02,.27))
        face.quad([left,0,0],[left,height,0],[right,height,0],[right,0,0],c,PAINT,height,d,rnd(0,8),rnd(0,2))
        // Worn tongue, nail lines, a little splintering under the chair rail.
        if(i%3===1){
          const h=rnd(.3,.65)
          face.tri([right-.018,h,.001],[right,.184,.001],[right-.009,.23,.001],oil)
          face.box(u,.23,.003,.014,.014,.008,metal,IRON)
        }
      }
      for(const [h,t,thick,c] of [[.094,.181,.03,oil],[.79,.067,.037,oak],[2.728,.13,.032,oil]])
        face.box(0,h,thick/2,depth,t,thick,c)
      if(side*x<0&&z< -3.5){
        // A cracked enamel peg rail. Empty pegs flank the cotton dish rag.
        const span=Math.min(1.1,depth-.3)
        face.box(0,1.69,.024,span,.129,.042,0xbca570,PAINT)
        for(const i of [-1,0,1]){
          const u=span*i*.36
          face.rod([u,1.674,.032],[u,1.725,.129],.013,metal,IRON,.022,5)
        }
        face.cloth(10,5,(u,v)=>[(u-.5)*(.052+.284*v)+.025*sin(5*v),1.72-.631*v-.031*sin(17*u)*v,
          .1+.037*sin(16*u)*v+.026*sin(7*v)],u=>u<.15||u>.85?red:wheat,CLOTH,.263,.624)
      }
    }
  }
  for(const p of plan.portals)if(p.axis==='x'){
    const h=shell.height-p.height
    box(p.x,p.height+h/2,p.z,.125,h,p.width,paint,PAINT)
    for(const s of sides){
      box(p.x,p.height/2,p.z+s*(p.width/2+.048),.178,p.height,.096,oil)
      box(p.x,p.height/2,p.z+s*(p.width/2+.083),.194,p.height,.041,oak)
    }
    box(p.x,p.height+.064,p.z,.201,.128,p.width+.274,oil)
    box(p.x,p.height+.132,p.z,.216,.031,p.width+.325,oak)
  }
}

// Flat-woven scraps, faded across the middle by boots. The warp threads
// continue beyond both ends of the mat, with knots lost along the way.
function runner(g,w,d,accent){
  const {cloth,quad,rnd}=g
  w-=.02;d-=.138
  function point(u,v,dy=0){
    return [(u-.5)*w+.008*sin(v*19),.031+dy+.002*sin(17*v+6*u),(v-.5)*d+.004*sin(21*u)]
  }
  const warp=blend(red,accent,.22)
  cloth(8,18,point,(u,v)=>blend(warp,wheat,.08+.23*sin(PI*u)**3+.045*cos(v*41)),CLOTH,w,d)
  function strip(a,b,c,e,color){
    quad(point(a,b,.002),point(a,e,.002),point(c,e,.002),point(c,b,.002),color,CLOTH,(e-b)*d,(c-a)*w)
  }
  for(const [u,t,c] of [[.011,.034,oil],[.039,.052,wheat],[.061,.115,accent],[.119,.13,ochre],[.136,.152,bark]]){
    strip(u,0,t,1,c);strip(1-t,0,1-u,1,c)
  }
  // Sawtooth selvedges, alternating the salvaged indigo and ochre strips.
  for(let j=0;j<23;j++){
    for(const side of sides){
      const x=.5+.412*side,a=j/23,b=(j+1)/23
      g.tri(point(x-.024,a,.003),point(x+.024,b,.003),point(x-.024,b,.003),j%2?wheat:ochre,CLOTH)
    }
  }
  for(const v of [0,.955]){
    strip(.152,v,.848,v+.045,bark)
    strip(.152,v+.016,.848,v+.026,ochre)
  }
  // Turned diamonds in the weft, pieced from the same feed-sack dyes as
  // the bedcover. Reuse the seam points rather than stacked colour decals.
  for(let j=0;j<5;j++){
    const z=.148+j*.176
    for(const [x,w,h] of [[.5,.151,.084],[.252,.074,.047],[.748,.074,.047]]){
      const ring=(i,r)=>point(x+[0,w,0,-w][i]*r,z+[-h,0,h,0][i]*r,.004)
      for(let k=0;k<4;k++){
        const n=(k+1)%4
        quad(ring(k,1),ring(n,1),ring(n,.72),ring(k,.72),wheat,CLOTH,w,h)
        quad(ring(k,.72),ring(n,.72),ring(n,.33),ring(k,.33),k%2?accent:oil,CLOTH,w,h)
        g.tri(ring(k,.33),ring(n,.33),ring(0,0),ochre,CLOTH)
      }
    }
  }
  for(const t of [0,1])for(let i=0;i<63;i++){
    if(rnd()<.15)continue
    const u=(i+.5)/63,e=t+rnd(.009,.017)*(2*t-1),x=u+rnd(-.006,.006)
    quad(point(u-.004,t),point(u+.004,t),point(x+.003,e,-.016),point(x-.003,e,-.016),blend(wheat,oil,rnd(.1,.68)),CLOTH,.039,.018)
  }
}

function cot(g,w,d,h){
  const {rod,box,cloth}=g
  const tip=w*.5-.044,side=d*.5-.039,bed=h+.206
  for(const s of sides){
    const top=h+(s<0?.683:.481)
    for(const k of sides){
      rod([s*tip,.006,k*side],[s*tip,top,k*side],.031,metal,IRON,.027,7)
      rod([s*tip,top-.02,k*side],[s*tip,top+.046,k*side],.046,brass,IRON,.028,7)
    }
    rod([s*tip,h,-side],[s*tip,h,side],.027,metal,IRON,.027,6)
    rod([s*tip,top,-side],[s*tip,top,side],.026,metal,IRON,.026,6)
    for(let k=-2;k<=2;k++)
      rod([s*tip,h,k*.15],[s*tip,top,k*.15],.014,metal,IRON,.014,5)
    box(0,h,s*(side-.072),2*tip,.082,.044,metal,IRON)
  }
  box(0,h+.106,0,w-.144,.187,d-.149,0xc9b38b,CLOTH)
  cloth(9,12,(u,v)=>[-tip+.082+.3*u,bed-.013+.168*sin(u*PI)*sin(v*PI)+.01*sin(v*28),.655*(v-.5)],wheat,CLOTH,.312,.655)
  // Let the cotton batting slump over the rail. Keep its hem within the
  // walker's solid rectangle, even on the narrowest room seed.
  const edge=d*.5-.067
  cloth(18,18,(u,v)=>{
    const s=2*v-1,t=Math.max(0,Math.abs(s)-.667)*3
    return [-tip+.39+u*(2*tip-.474)+.017*sin(12*v),
      bed+.048+.018*cos(9*u+v*6)+.008*sin(22*u)-.354*t+.031*sin(31*u)*t-.055*(u===0||u===1),
      edge*Math.max(-1,Math.min(1,s*1.5))+.043*t*Math.sign(s)+.011*sin(20*u)]
  },wheat,QUILT,w-.53,1.49)
}

function shelves(g,w,h,paint){
  const {box,lathe,rnd}=g
  const back=-.155,front=.206,cap=h-.06
  box(0,h*.5,back,w,.955*h,.048,oil)
  for(const s of sides)box(s*(w/2-.044),h/2,.02,.072,h,.437,paint,PAINT)
  box(0,cap+.01,.021,w,.079,.461,oak)
  for(let i=0;i<4;i++){
    const y=.11+i*(cap-.11)/4
    box(0,y,.043,w-.127,.043,.362,oak)
    box(0,y-.019,front+.007,w-.019,.073,.038,paint,PAINT)
    // Lower shelves take bulk stores in tin or timber boxes.
    if(i<2){
      const n=i?3:2
      for(let j=0;j<n;j++){
        const width=(w-.229)/n,x=(j-(n-1)/2)*width,high=rnd(.168,.275)
        const color=blend(oak,paint,rnd())
        box(x,y+.022+high/2,.045,width-.032,high,.261,color,PAINT)
        box(x,y+.027+high,.045,width-.012,.04,.28,oil)
        box(x,y+.078,.182,.119,.034,.018,metal,IRON)
      }
      continue
    }
    if(i===2){
      // Salt-glazed crocks with cobalt slip bands and stacks of nesting
      // pie plates. Jars occupy the upper shelf, just below the crown.
      const y0=y+.022
      for(const s of sides){
        const x=s*w*.303,r=rnd(.102,.143)
        lathe(x,y0,.05,[[0,r*.81],[.026,r],[.192,r],[.211,r*.85],[.233,r],[.248,r],[.254,r*.8],[.206,r*.75],[.176,.003]],s<0?wheat:ochre,GLAZE,9)
        lathe(x,y0,.05,[[.147,r+.002],[.167,r+.002]],blue,GLAZE,9)
      }
      for(let k=0;k<4;k++){
        const x=rnd(-.021,.021)
        lathe(x,y0+k*.026,.034,[[0,.085],[.041,.139],[.042,.124],[.018,.089],[.018,.004]],k%2?wheat:blue,GLAZE,10)
      }
      continue
    }
    const n=Math.floor((w-.187)/.216)
    for(let j=0;j<n;j++){
      if(rnd()<.23&&j)continue
      const x=(j-(n-1)/2)*.216,z=.055+rnd(-.035,.032),r=rnd(.063,.091),a=rnd(.18,.272)
      const color=[red,blue,ochre,wheat,0x69704c][Math.floor(rnd(0,5))]
      lathe(x,y+.022,z,[[0,r*.88],[a*.19,r],[a*.77,r],[a*.88,r*.68],[a,r*.68]],color,GLAZE,7)
      lathe(x,y+.022,z,[[a-.01,r*.781],[a+.015,r*.78],[a+.02,.005]],metal,IRON,7)
      if(j%2){
        const h=y+.021+a*.46
        box(x,h,z+r-.005,.079,.057,.012,wheat,CLOTH,rnd(-.049,.062))
        box(x,h+.008,z+r+.004,.055,.008,.006,red)
      }
    }
  }
}

function crate(g,w,h,d){
  const {box}=g
  // A split end repaired with a pale cross brace and two square nails.
  for(let j=0;j<5;j++){
    const y=h*(j+.5)/5
    box(0,y,0,w-.049,h/5-.008,d-.086,j===1?oak:blend(oil,oak,j*.16))
  }
  for(const s of sides){
    box(s*(w/2-.057),h/2,0,.073,h,d-.017,oak)
    box(s*.141,.5*h+s*.084,.5*d-.012,.023,.022,.012,metal,IRON)
    box(s*w*.236,h+.012,0,.426*w,.028,d-.051,oil)
  }
  box(0,h/2,.5*d-.025,w*.711,.062,.019,0xb68755,WOOD,.54)
}

// Actual apertures in the cast range and lamp share their centres with
// the local light sources. All positions are in threshold coordinates.
export function practicalLights(plan){
  const table=plan.furniture.find(p=>p.kind==='table')
  const stove=plan.furniture.find(p=>p.kind==='stove')
  const {minX,maxX}=plan.rooms[0]
  return table&&stove?{bounds:[minX,maxX],lamp:[table.x-.23*table.width,1.25,table.z-.13],stove:[stove.x,.625,stove.z+.387]}:null
}

export function fittings(plan,work=-1){
  const g=joinery(plan.seed+74,13312)
  const trade=trades[work]
  let accent=blend(blue,0x567451,g.rnd())
  let paint=blend(0x627369,0xb38354,g.rnd())
  if(trade){
    accent=blend(trade.wall,trade.paint,.39)
    paint=blend(paint,trade.paint,.83)
  }
  partitions(g,plan,paint)
  for(const {kind,x,z,width:w,depth:d,height:h} of plan.furniture){
    const f=g.at(x,z)
    if(kind==='runner')runner(f,w,d,accent)
    if(kind==='cot')cot(f,w,d,h)
    if(kind==='workbench')workbench(f,w,d,h,paint)
    if(kind==='table')table(f,w,d,h,paint,work)
    if(kind==='stove')cookstove(f)
    if(kind==='crate')crate(f,w,h,d)
    if(kind==='shelves'){
      const side=w<d
      shelves(g.at(x,z,side?-Math.sign(x)*PI/2:PI),side?d:w,h,paint)
    }
  }
  const geometry=g.geometry()
  geometry.computeBoundingSphere()
  geometry.userData.lights=practicalLights(plan)
  geometry.userData.trade=trade
  return geometry
}
