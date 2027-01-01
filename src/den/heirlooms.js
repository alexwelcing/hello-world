// All dimensions in metres, origin at the centre of the body's underside.
// A single batch can hold any three forms. A patch is attached to its board
// or bundle and so survives a spill, a hand-off and an upside-down landing.
import {TAU,blend,WOOD,PAINT,IRON,CLOTH} from './room-mesh.js'
const {cos,sin,PI}=Math
const signs=[-1,1]
const zinc=13,hide=14,straw=15
const brass=0xd09a4f,brassLight=0xe9bc6e,iron=0x473d37,ash=0xc68853,oak=0x824731,
  walnut=0x48302a,dust=0xe5c18f,saddle=0x965031,cream=0xf2dcae,
  blue=0x356367,red=0x9f3626,green=0x40553e

// A face facing either local +z or -z. Stencils, metal pins and scrapes are
// thin polygons to avoid extra internal sides on small hardware.
function pin(g,x,y,z,r,color,kind=IRON,n=7){
  for(let i=0;i<n;i++){
    const a=TAU*i/n,b=TAU*(i+1)/n
    g.tri([x,y,z+.003*Math.sign(z)],[x+r*cos(a),y+r*sin(a),z],[x+r*cos(b),y+r*sin(b),z],
      blend(color,i<n/2?cream:walnut,.23),kind)
  }
}
function sheet(g,x,y,z,w,h,c,k=WOOD){
  g.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],c,k,w,h)
}
function bevel(g,y,w,h,d,c,k=WOOD,r=.006,x=0,z=0){
  const ring=(j,i)=>[x+((i&1)?1:-1)*(w*.5-j*r),y+h*.5-r+j*r,z+((i&2)?1:-1)*(d*.5-j*r)]
  for(const [a,b] of [[0,1],[2,3],[0,2],[1,3]])
    g.quad(ring(0,a),ring(0,b),ring(1,b),ring(1,a),blend(c,dust,.39),k,w,.008)
  g.quad(ring(1,0),ring(1,1),ring(1,3),ring(1,2),c,k,w,d,g.rnd(0,3),g.rnd(0,3))
  g.box(x,y-r*.5,z,w,h-r,d,c,k)
}
// Turned profiles along the x axis. Rings share their phase, preventing
// twisted ferrules and cracks between adjacent diameters.
function turn(g,y,rows,n=12){
  let prev
  for(const [x,r,c,k=WOOD] of rows){
    const ring=Array.from({length:n},(_,i)=>[x,y+r*cos(TAU*i/n),r*sin(TAU*i/n)])
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      if(prev)g.quad(prev[i],ring[i],ring[j],prev[j],c,k,
        Math.max(.003,Math.abs(x-prev[0][0])),TAU*r/n,x,TAU*r*i/n)
      if(!prev||x===rows[rows.length-1][0])g.tri([x,y,0],ring[i],ring[j],c,k)
    }
    prev=ring
  }
}

function crate(g){
  // Open packing case. The boards inside are darker where old fruit
  // stained the floor. Hand holes go all the way through both end slats.
  for(let j=0;j<5;j++)g.box(0,.018,(j-2)*.087,.596,.036,.084,[oak,0x985529,0x804129][j%3])
  for(const side of signs){
    const z=side*.205
    for(const end of signs){
      const x=end*.248
      g.box(x,.215,side*.171,.049,.36,.044,oak)
      g.box(x,.393,side*.171,.045,.009,.042,dust)
    }
    for(let j=0;j<4;j++){
      const y=.075+.095*j
      g.box(0,y,z,.6,.079,.03,[0xb0723c,0xdd9c5e,0xc28643,0xe1a652][j])
      for(const s of signs){
        pin(g,s*.248,y+.009,side*.221,.008,iron,IRON,5)
        g.tri([.3*s,y-.023,side*.221],[.3*s,y-.038,side*.221],
          [s*g.rnd(.18,.28),y-.038,side*.221],dust)
      }
    }
    const end=g.at(side*.285,0,side*PI*.5)
    for(let j=0;j<3;j++)end.box(0,.075+.095*j,0,.38,.079,.03,j===1?0xbe8552:0x965731)
    for(const s of signs)end.box(s*.133,.36,0,.114,.079,.03,ash)
    end.box(0,.39,0,.156,.02,.03,dust)
    end.box(0,.325,0,.156,.014,.03,oak)
    // Block-printed apple and black-green leaves on ragged paper.
    const a=side*.221
    for(let j=0;j<2;j++)sheet(g,-.033,.17+.095*j,a,.223,.078,0xead19b,CLOTH)
    for(const s of signs){
      sheet(g,s*.102-.033,.17,a+side*.001,.005,.078,green)
      sheet(g,s*.102-.033,.265,a+side*.001,.005,.078,green)
      pin(g,-.033+s*.022,.196,side*.224,.045,s<0?0xbd2e18:0xe5562e,CLOTH,10)
    }
    g.tri([-.032,.241,side*.224],[-.091,.274,side*.224],[-.05,.269,side*.224],green)
    g.tri([-.035,.24,side*.224],[.01,.294,side*.224],[.013,.269,side*.224],green)
    for(let j=0;j<3;j++)sheet(g,.154,.171+.016*j,a,.054+j*.014,.008,green)
  }
}

function trunk(g){
  // Waxed canvas over poplar, leather corners, paired sash locks and
  // folded grab handles on the short ends.
  const canvas=0x344c4d,leather=0x663525
  bevel(g,.21,.98,.42,.52,canvas,CLOTH,.012)
  bevel(g,.46,1.02,.08,.56,0x476562,CLOTH,.013)
  for(const s of signs){
    const z=s*.264
    for(const y of [.026,.38])g.box(0,y,z,.99,.034,.014,saddle,hide)
    g.box(0,.431,s*.279,1.014,.021,.007,leather,hide)
    for(const d of signs){
      const x=d*.335
      g.box(x,.212,z,.055,.414,.014,saddle,hide)
      g.box(x,.46,s*.28,.055,.079,.008,saddle,hide)
      g.box(x,.501,0,.055,.01,.56,saddle,hide)
      for(const f of signs)g.box(x+f*.022,.507,0,.002,.002,.55,0xd19e66,hide)
      for(const y of [.071,.226,.351,.454])pin(g,x,y,s*.286,.009,brassLight,IRON,6)
      g.box(d*.467,.216,z,.058,.424,.02,leather,hide)
      g.box(d*.489,.211,s*.23,.014,.42,.06,leather,hide)
      g.box(d*.473,.451,s*.255,.072,.079,.054,leather,hide)
      for(const y of [.033,.393,.465])pin(g,d*.467,y,s*(y>.44?.284:.275),.011,brass)
      if(s>0){
        g.box(x,.373,.278,.07,.094,.015,brass,IRON)
        g.box(x,.404,.29,.034,.099,.012,iron,IRON)
        g.box(x,.399,.299,.026,.067,.014,brassLight,IRON)
      }else g.box(d*.19,.408,-.28,.064,.093,.01,iron,IRON)
    }
    const end=g.at(s*.49,0,s*PI*.5)
    end.box(0,.247,.01,.26,.087,.02,leather,hide)
    for(const u of signs){
      end.box(u*.088,.233,.023,.036,.08,.01,brass,IRON)
      pin(end,u*.088,.26,.03,.011,brassLight)
    }
    end.box(0,.211,.036,.186,.027,.024,0x9d6436,hide)
  }
  g.box(0,.38,.279,.103,.107,.028,brass,IRON)
  g.box(0,.42,.296,.046,.091,.015,brassLight,IRON)
  pin(g,0,.365,.294,.012,walnut)
  sheet(g,0,.354,.298,.012,.028,walnut)
  // Torn destination ticket, rail ties and a scar through the stamp.
  const t=g.at(-.125,-.034,-.28)
  t.box(0,.502,0,.192,.003,.13,0xe3bb85,CLOTH)
  t.box(0,.504,0,.169,.002,.11,0xa64227,PAINT)
  t.box(0,.506,0,.116,.002,.072,cream,CLOTH)
  for(let i=0;i<5;i++)t.box(-.04+i*.018,.508,0,.007,.002,.047,iron)
}

function broom(g){
  turn(g,.05,[[-.45,.015,oak],[-.443,.021,ash],[-.387,.021,red,PAINT],
    [-.373,.0215,cream],[-.358,.021,red,PAINT],[.106,.021,ash],[.129,.028,oak]],9)
  // Hand-bound sorghum brush. Cross stitches disappear into the straw
  // and individual kinked fibres lift off the feathered cutting edge.
  const fan=(x,q,s)=>{
    const t=(x-.083)/.365
    return [x,.05+s*(.033+.014*sin(PI*t)-.01*q*q),q*(.039+.127*t)]
  }
  for(let i=0;i<28;i++){
    const q=i/14-1,next=q+1/14
    const x=g.rnd(.426,.445),c=blend(0x8c5323,0xfec976,g.rnd(.28,1))
    for(const s of signs){
      let a=fan(.083,q,s),b=fan(.083,next,s)
      for(const end of [.215,.32,x]){
        const u=fan(end,q,s),v=fan(end,next,s)
        g.quad(a,u,v,b,c,straw,end-a[0],.02,a[0],q)
        a=u;b=v
      }
      const p=fan(x+.012,q,s)
      p[1]+=s*g.rnd(.001,.012)
      g.tri(fan(.328,q,s),p,b,blend(c,dust,.35),straw)
    }
    g.quad(fan(x,q,-1),fan(x,next,-1),fan(x,next,1),fan(x,q,1),oak,straw,.015,.066)
    for(const edge of [q,next])
      g.quad(fan(.424,edge,-1),fan(x,edge,-1),fan(x,edge,1),fan(.424,edge,1),oak,straw,.021,.066)
  }
  for(const q of signs)g.quad(fan(.083,q,-1),fan(.448,q,-1),fan(.448,q,1),fan(.083,q,1),ash,straw,.365,.066)
  g.quad(fan(.083,-1,-1),fan(.083,1,-1),fan(.083,1,1),fan(.083,-1,1),oak,straw,.078,.066)
  for(const [x,c] of [[.129,red],[.157,blue],[.25,red],[.273,cream]]){
    const w=fan(x,1,1)[2]+.004
    for(const s of signs){
      g.box(x,.05+s*.047,0,.012,.006,w*2,c,CLOTH)
      g.box(x,.05,s*w,.012,.094,.005,c,CLOTH)
    }
  }
  for(let i=-5;i<=5;i++)g.box(.261,.1,i*.018,.026,.002,.004,walnut,CLOTH)
}

function basin(g){
  // Hollow, pressed-zinc tub. The spiral of pale metal along each rolled
  // edge catches the sun separately from the old red oxide underneath.
  const pale=0xbfc8bf,deep=0x576268,silver=0x849393,rust=0x985335
  const rows=[[.001,.29,.206,deep],[.014,.297,.212,rust],[.029,.297,.212,silver],
    [.033,.291,.206,deep],[.09,.30,.216,silver],[.106,.304,.219,pale],[.112,.30,.218,deep],
    [.24,.312,.232,silver],[.248,.318,.237,pale],[.255,.315,.233,deep],
    [.307,.32,.241,silver],[.313,.33,.25,pale],[.325,.33,.25,silver],[.33,.322,.241,pale],
    [.318,.31,.23,silver],[.07,.285,.198,0x778281],[.024,.267,.183,0x485151]]
  const v=(i,[y,x,z])=>[x*cos(i*TAU/28),y,z*sin(i*TAU/28)]
  for(let i=0;i<28;i++){
    for(let k=1;k<rows.length;k++){
      const a=rows[k-1],b=rows[k]
      g.quad(v(i,a),v(i+1,a),v(i+1,b),v(i,b),blend(b[3],rust,g.rnd(0,.12)),zinc,
        .068,Math.abs(b[0]-a[0]),i*.068,a[0])
    }
    for(const row of [rows[0],rows[16]])
      g.tri([0,row[0],0],v(i,row),v(i+1,row),row[0]>.01?0x78807b:deep,zinc)
  }
  // The seam was hammered over by hand, then riveted.
  g.rod([0,.032,.207],[0,.306,.241],.006,0x9ea6a2,zinc,.005,5)
  for(let i=0;i<5;i++)pin(g,.016,.052+.054*i,.211+.007*i,.005,rust)
  for(const s of signs){
    const side=g.at(s*.32,0,PI*s*.5)
    for(const x of [-.06,.06]){
      side.box(x,.227,.004,.033,.052,.012,deep,zinc)
      pin(side,x,.236,.013,.008,rust)
    }
    side.arc(0,.225,.015,.064,.061,PI,TAU,.007,silver,zinc,8)
    side.rod([-.039,.166,.017],[.039,.166,.017],.012,oak,WOOD,.012,7)
  }
}

function horse(g){
  bevel(g,.56,1.1,.10,.13,ash,WOOD,.006)
  for(const s of signs){
    g.box(0,.556,.065*s,1.1,.057,.003,green,PAINT)
    g.box(0,.565,.068*s,1.1,.004,.002,cream)
    g.box(0,.189,.151*s,.864,.062,.032,0x8e5534)
    const end=g.at(.392*s,0,PI*.5)
    for(const t of signs){
      end.box(.124*t,.26,0,.078,.531,.08,t>0?oak:ash,WOOD,.306*t)
      end.box(.195*t,.046,0,.08,.065,.083,red,PAINT,.306*t)
      for(const y of [.183,.41])pin(g,s*.391,y,t*(.25-.292*y),.011,iron)
    }
    // Crosspieces tie the paired legs. A bolt and washer pass through
    // the edge of the top rail.
    end.box(0,.346,s*.048,.275,.08,.018,red,PAINT)
    for(const x of [-.095,.095])pin(end,x,.345,.061*s,.01,iron)
    g.box(.392*s,.537,0,.093,.103,.143,0x575043,IRON)
    for(const d of signs)pin(g,.392*s,.553,.073*d,.015,brass)
  }
  for(let i=0;i<22;i++){
    const x=g.rnd(-.543,.529)
    g.tri([x,.611,-.062],[x+.007,.611,-.062],[x+g.rnd(-.019,.02),.611,g.rnd(-.025,.064)],walnut)
  }
  for(let i=0;i<8;i++){
    const x=g.rnd(-.32,.32),z=.069
    g.tri([x-.01,.581,z],[x,.579,z],[x-.006,g.rnd(.511,.552),z],dust,PAINT)
  }
}

function mallet(g){
  // Leather lacing at the grip and an end wedge proud of the steel hoop.
  turn(g,.075,[[-.31,.022,ash],[-.305,.029,oak],[-.294,.028,red,PAINT],
    [-.284,.026,cream],[-.102,.024,saddle,hide],[-.091,.026,red,PAINT],
    [.043,.022,ash],[.164,.028,0xddaa66],[.317,.028,oak]],10)
  for(let i=0;i<8;i++)g.rod([-.271+i*.019,.098,.005],[-.264+i*.019,.084,.024],
    .0025,dust,hide,.002,4)
  const across=g.at(.238,0,PI*.5)
  turn(across,.075,[[-.13,.06,ash],[-.123,.071,dust],[-.111,.071,oak],
    [-.108,.075,0x807062,IRON],[-.094,.075,iron,IRON],[-.09,.071,0x7e7669,IRON],
    [.09,.071,0xad6636],[.094,.075,0x776e63,IRON],[.108,.075,iron,IRON],
    [.111,.071,0x928570,IRON],[.123,.071,oak],[.13,.06,dust]],14)
  across.box(0,.076,.076,.012,.055,.011,red,PAINT,-.24)
  for(const s of signs){
    pin(g,.238,.075,.131*s,.052,0xcb9252,WOOD,12)
    for(let i=0;i<4;i++){
      const x=g.rnd(.218,.267),y=g.rnd(.055,.108)
      g.tri([x,y,.135*s],[x+.017,y+.006,.135*s],[x+.004,y-.006,.135*s],oak)
    }
  }
}

function bale(g){
  // Each slice bends in under the twine. The six packer's flakes at the
  // cut ends are visible when it tumbles, as are the knots underneath.
  const rows=[[-.35,.72],[-.326,.89],[-.27,.99],[-.188,1],[-.172,.93],[-.155,1],
              [-.06,1],[.067,.98],[.155,1],[.172,.93],[.188,.99],[.27,1],[.326,.89],[.35,.72]]
  const square=t=>Math.sign(t)*Math.abs(t)**.42
  const corner=(x,s,a)=>[x,.205+.204*square(cos(a))*s,.24*square(sin(a))*s]
  const strawColor=()=>blend(0xb37836,0xfcd374,g.rnd(.24,.83))
  let prev
  for(const [x,r] of rows){
    const ring=Array.from({length:24},(_,i)=>corner(x,r*g.rnd(.96,1.005),i*TAU/24))
    for(let i=0;i<24;i++){
      const j=(i+1)%24
      if(prev)g.quad(prev[i],ring[i],ring[j],prev[j],strawColor(),straw,x-prev[i][0],.064,x,.064*i)
      if(Math.abs(x)===.35)g.tri([x,.205,0],ring[i],ring[j],strawColor(),straw)
    }
    prev=ring
  }
  for(let i=0;i<416;i++){
    const x=g.rnd(-.288,.24),a=g.rnd(0,TAU),r=.994
    const [X,Y,Z]=corner(x,r,a)
    const bend=g.rnd(-.023,.023),c=i%7?strawColor():cream
    g.tri([X,Y,Z],[X+.008,Y+.006,Z-.004],
      [X+g.rnd(.038,.103),Y+bend,Z+g.rnd(-.021,.021)],c,straw)
  }
  for(const s of signs){
    const x=.172*s
    for(let i=0;i<24;i++)
      g.rod(corner(x,.967,i*TAU/24),corner(x,.967,(i+1)*TAU/24),.007,0x59301b,CLOTH,.007,5)
    g.rod([x-.013,.401,-.026],[x+.01,.403,.012],.011,walnut,CLOTH,.01,5)
    g.rod([x,.402,0],[x+.056,.415,.011],.004,0x573528,CLOTH,.002,5)
  }
}

function desk(g){
  const mahogany=0x763c2b
  // Three mended boards, a leather writing pad with a gold ruled edge,
  // two shallow drawers and a narrower one with a brass escutcheon.
  for(let i=0;i<3;i++){
    const y=.61,z=(i-1)*.1834
    bevel(g,y,1.1,.06,.182,i===1?0x81442f:mahogany,WOOD,.009,0,z)
  }
  g.box(0,.641,0,.744,.004,.402,0x25352c,hide)
  g.box(0,.644,0,.718,.003,.383,brassLight,IRON)
  g.box(0,.646,0,.711,.002,.375,0x365045,hide)
  for(const s of signs){
    for(const t of signs){
      const x=.455*s,z=.21*t
      g.box(x,.29,z,.072,.58,.072,mahogany)
      for(const y of [.034,.099,.354,.411])g.box(x,y,z,.078,.018,.078,oak)
      g.box(x,.016,z,.075,.022,.075,iron,IRON)
      g.box(x,.391,z,.082,.021,.082,walnut)
      g.box(x,.224,z+t*.036,.011,.206,.003,0xd08a4e)
    }
    g.box(.477*s,.527,0,.08,.092,.502,walnut)
    g.box(0,.576,.263*s,1.078,.015,.011,0xc98143)
  }
  g.box(0,.512,0,1.03,.135,.445,walnut)
  for(let i=-1;i<=1;i++){
    const w=i===0?.266:.362,x=.326*i
    g.box(x,.51,.231,w,.115,.021,0xa65b38)
    g.box(x,.51,.245,w-.03,.092,.011,mahogany)
    if(!i){
      g.box(x,.509,.253,.04,.052,.007,brass,IRON)
      pin(g,x,.519,.258,.008,walnut)
      sheet(g,x,.504,.259,.006,.025,walnut)
    }else{
      for(const u of signs)pin(g,x+u*.05,.519,.252,.02,brass)
      g.arc(x,.52,.265,.05,.031,PI,TAU,.005,brassLight,IRON,8)
    }
  }
  g.box(0,.447,0,1.055,.017,.492,0xb6713c)
  g.box(0,.452,-.247,.997,.011,.013,walnut)
}

function rollingPin(g){
  // A maple rolling pin with turned red ends. The dark dots are the
  // ends of the axle. Dough has dried into the end grain of the barrel.
  turn(g,.055,[[-.32,.011,iron],[-.315,.022,red,PAINT],[-.301,.025,red,PAINT],
    [-.265,.023,red,PAINT],[-.226,.017,red,PAINT],[-.221,.021,dust],[-.21,.021,red,PAINT],
    [-.207,.013,brass,IRON],[-.2,.047,0xc6884a],[-.189,.055,0xe2ae69],
    [.189,.055,0xe2b779],[.2,.047,0xd69853],[.207,.013,brass,IRON],
    [.21,.021,red,PAINT],[.221,.021,red,PAINT],[.226,.017,dust],
    [.265,.023,red,PAINT],[.301,.025,red,PAINT],[.315,.022,red,PAINT],[.32,.011,iron]],14)
  for(let i=0;i<20;i++){
    const x=g.rnd(-.18,.13),a=g.rnd(0,TAU)
    const p=(d,b)=>[x+d,.055+.055*cos(a+b),.055*sin(a+b)]
    g.tri(p(0,0),p(.022,.19),p(.042,.13),cream,CLOTH)
  }
}

export const heirlooms=[crate,trunk,broom,basin,horse,mallet,bale,desk,rollingPin]
