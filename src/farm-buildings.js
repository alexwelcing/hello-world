// Sun-bleached horizontal lap siding, vertical barn boards, and sheets of
// standing-seam tin. Each surface has its own grain direction. Cast-offs and
// spalls are strokes of geometry in that plane, not a repeating image.
import {trades,shopfront} from './farm-trades.js'
import {blend} from './plains/mesh.js'
import {regionalPorch} from './farm-local.js'
import {site} from './plains/landform.js'
import {dressPorch,vane} from './farm-details.js'
import {shakes,coping,patch,saddle,hipRoof} from './farm-roof.js'
const {sin,cos,min,max,abs,ceil,floor}=Math

// Probe the edges as well as the corners, particularly on a bluff.
function foundation(g,w,b,f,top){
  const samples=[-.9]
  for(const x of [-w,0,w])for(const z of [b,(b+f)*.5,f]){
    samples.push(g.soil(x,z)-.387)
  }
  const bottom=min(...samples)
  g.box(0,(top+bottom)*.5,(b+f)*.5,w*2-.056,top-bottom,f-b-.065,0x544638)
}

function face(g,x,z,nx,nz,opening=false){
  const edge=site.width/2,head=site.floor+site.height
  function at(u,v,d=0){return [x+u*nz+d*nx,v,z-u*nx+d*nz]}
  function panel(l,b,r,t,d,c,top=d){
    g.quad(at(l,b,d),at(r,b,d),at(r,t,top),at(l,t,top),c)
  }
  function sheet(l,b,r,t,d,c,top=d){
    if(!opening||r<=-edge||l>=edge||b>=head)return panel(l,b,r,t,d,c,top)
    // Split every skin, including the backing boards and porch shadow.
    if(l< -edge)panel(l,b,-edge,t,d,c,top)
    if(r>edge)panel(edge,b,r,t,d,c,top)
    if(t>head)panel(max(l,-edge),head,min(r,edge),t,d+(top-d)*(head-b)/(t-b),c,top)
  }
  function trim(u,y,d,w,h,thick,c){
    g.box(...at(u,y,d),nz?w:thick,h,nz?thick:w,c)
  }
  // A few dry, broken brushstrokes through the base paint.
  function chip(u,y,d,w,h,c){
    const q=g.wear(.23,.81)
    if(opening&&abs(u)<edge+w*.5&&y-h*.5<head)return
    g.quad(at(u-w*.5,y-h*.3,d),at(u+w*q*.5,y-h*.48,d),
      at(u+w*.5,y+h*.4,d),at(u-w*q*.53,y+h*.17,d),c)
  }
  return {sheet,at,trim,chip}
}

function siding(g,p,w,bottom,top,paint,vertical=false,shade=false){
  const {wear,fade,far}=g
  const n=far?4:ceil((vertical?2*w:top-bottom)/(vertical?.26:.173))
  // Continuous backing in the shadow of the split ends.
  p.sheet(-w,bottom,w,top,-.024,fade(paint,.51))
  for(let k=0;k<n;k++){
    const a=k/n,b=(k+1)/n
    const l=vertical?w*(a*2-1): -w, r=vertical?w*(b*2-1):w
    const base=vertical?bottom:bottom+(top-bottom)*a
    const high=vertical?top:bottom+(top-bottom)*b
    const bright=vertical?1:(1-.34*a**8-.26*(1-a)**5)*(shade?.71:1)
    // Replacement planks come from the lee side of an old shed.
    const repair=vertical&&(k+g.key)%13===0
    const c=fade(repair?0x866a50:paint,bright*wear(far?.94:.78,far?1.06:1.11))
    if(far){p.sheet(l,base,r,high,0,c);continue}
    if(vertical){
      const drop=wear()<.07?wear(.08,.42):wear(.01,.065)
      p.sheet(l+.006,base+drop,r-.004,high,0,c)
      p.sheet(l+.006,base+drop,l+.027,high,.003,fade(c,1.22))
      // Rain lifts the paint from the ends of the boards. Leave a
      // broken tide line of silver wood just above the foundation.
      const foot=base+drop
      const oak=fade(0x886d53,wear(.69,.9))
      const cleft=wear(.17,.58)
      g.quad(p.at(l+.006,foot,.004),p.at(r-.004,foot,.004),
        p.at(r-.004,foot+wear(.06,.24),.004),p.at(l+.006,foot+cleft,.004),oak)
      g.tri(p.at(l+.05,foot+.07,.005),p.at(l+.12,foot+.093,.005),
        p.at(l+.089,foot+cleft+.223,.005),fade(oak,1.18))
      for(let t=0;t<3;t++){
        p.chip(wear(l+.04,r-.04),wear(base+.62,high-.43),.006+t*.002,
          wear(.018,.077),wear(.31,1.19),fade(c,t===2?1.18:.71))
      }
    }else{
      // The exposed lower lip of each course projects over the one
      // below. A weathered bevel and its dark underside catch raking
      // sunlight even at the oblique camera angles near the door.
      const join=w*wear(-.81,.81)
      p.sheet(l,base+.009,join-.006,high,0,c)
      p.sheet(join+.006,base+.009,r,high,0,fade(c,wear(.86,1.12)))
      p.sheet(l,base+.002,r,base+.01,0,fade(c,.53),.018)
      p.sheet(l,base+.01,r,base+.031,.018,fade(c,1.22),0)
      for(let t=0;t<4;t++) {
        const u=wear(-w+.31,w-.31)
        p.chip(u,base+wear(.054,.124),.006+t*.001,wear(.09,.61),wear(.011,.067),
          wear()<.61?fade(c,wear(.53,.86)):fade(0xcfbfa1,bright))
      }
    }
  }
  if(vertical){
    p.sheet(-w,top-.22,w,top,.012,fade(paint,.55))
    p.sheet(-w,bottom,w,bottom+.12,.013,fade(paint,.72))
  }
}

function windowFrame(g,p,u,y,w,h,trim,shut=false,front=false){
  const b=y-h*.5,t=y+h*.5,l=u-w*.5,r=u+w*.5
  const {wear,fade,far}=g
  p.sheet(l-.09,b-.08,r+.09,t+.08,.042,fade(trim,.66))
  p.sheet(l,b,r,t,.057,0x211d1a)
  if(far)return
  for(const x of [l-.032,r+.032])p.trim(x,y,.073,.093,h+.16,.078,trim)
  p.trim(u,t+.058,.079,w+.25,.122,.092,fade(trim,.95))
  p.trim(u,b-.034,.096,w+.29,.089,.21,fade(trim,1.09))
  if(shut){
    // A shutter hanging from the upper hinge.
    for(let i=0;i<5;i++){
      const x=l+w/5*i,a=p.at(x,b-.022,.109),d=p.at(x+.095,t,.109)
      g.quad(a,p.at(x+w/5-.012,b,.109),p.at(x+w/5+.081,t,.109),d,fade(0x69574a,wear(.74,1.15)))
    }
    for(const v of [b+.17,t-.19])p.sheet(l+.047,v,r+.058,v+.11,.116,0x594637)
    return
  }
  // Reserve material zero for reflective glass in the front sash.
  if(front)g.kind(0)
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    const x=l+i*w*.5,v=b+j*h/3
    if(wear()<.18)continue
    const c=fade([0x2d2b28,0x353533,0x545959][j],wear(.74,1.04))
    p.sheet(x+.016,v+.017,x+w/2-.018,v+h/3-.019,.061,c)
    if(wear()<.3)g.tri(p.at(x+.03,v+h*.31,.066),p.at(x+.14,v+.045,.066),p.at(x+w*.47,v+h*.31,.066),fade(c,1.19))
  }
  if(front)g.kind(1)
  if(front){
    // A cotton curtain tucked against one sash, reflected light at the
    // head, and pale chips down the jamb where the paint is lifting.
    const out=u>0?r:l,s=u>0?-1:1
    const light=g.key%7!==0
    if(light)for(let j=0;j<4;j++){
      const v=j*.064,a=(j+1)*.064
      const pt=(x,k)=>p.at(out+s*x*(k===.5?.45:1),b+h*k,.068)
      const c=fade(0xb69c77,wear(.62,1))
      for(const k of [0,.5])g.quad(pt(v,k),pt(a,k),pt(a,k+.5),pt(v,k+.5),c)
    }
    g.tri(p.at(l+.021,t-.024,.069),p.at(r-.06,t-.027,.069),p.at(r-.038,t-.204,.069),0x75807b)
    for(let j=0;j<12;j++)p.chip((j%2?l-.034:r+.033),wear(b+.054,t-.081),.113+j*.0007,wear(.021,.056),wear(.036,.251),fade(trim,wear(.57,1.41)))
  }
  p.sheet(u-.017,b,u+.017,t,.072,trim)
  for(const j of [1,2])p.sheet(l,b+h*j/3-.019,r,b+h*j/3+.019,.077,fade(trim,.76))
  p.sheet(l,t-.07,r,t,.081,0x3f362c)
  if(wear()<.46){
    const v=wear(-.19,.2)
    g.quad(p.at(l-.102,y,.143),p.at(r+.072,y+v,.143),
      p.at(r+.09,y+.147+v,.143),p.at(l-.083,y+.153,.143),0x887056)
  }
}

// Sheet profiles run downslope from a to b, with the seam stepping from
// one end of the eave to the other. A single board edge closes the gable.
function roofing(g,at,span,base,aged,repair=false){
  const {wear,fade,far,quad}=g
  const n=far?4:ceil(span/.62)
  for(let i=0;i<n;i++){
    const l=i/n,r=(i+1)/n
    const color=fade(base,wear(.81,1.12)),end=far?1:wear(.987,1.013)
    quad(at(l,0,0),at(l,end,0),at(r,end,0),at(r,0,0),color)
    if(far)continue
    const seam=.037/span
    quad(at(l,0,.01),at(l,end,.012),at(l+seam,end,.041),at(l+seam,0,.04),fade(color,1.45))
    quad(at(l+seam,0,.04),at(l+seam,end,.041),at(l+seam*2,end,.01),at(l+seam*2,0,.01),fade(color,.57))
    if(repair&&(i+g.key)%7===0)patch(g,at,i,n)
    for(let k=0;k<4;k++){
      const u=wear(l+(r-l)*.16,r-(r-l)*.2),v=wear(.1,.94)
      const dx=wear(.022,.087)/n,dy=wear(.022,.23),h=.006+k*.002
      quad(at(u,v-dy*.44,h),at(u-dx,v+.01,h),at(u+dx*.43,min(.984,v+dy),h),at(u+dx,v,h),
        k===1?fade(color,1.26):wear()<.58?fade(color,.79):fade(aged,wear(.81,1.2)))
    }
  }
  if(!far){
    for(const end of [0,1])quad(at(end,0,.017),at(end,1,.02),at(end,1,-.123),at(end,0,-.12),fade(base,.82))
    if(!repair)for(const v of [.47,.964])quad(at(0,v,.02),at(1,v,.02),at(1,v+.009,.02),at(0,v+.009,.02),fade(base,.7))
  }
}

function chimney(g,x,y,z,height){
  const {wear,fade,box,far}=g
  box(x,y+height/2,z,.59,height,.5,0x764838)
  box(x,y+height,z,.72,.162,.62,0x5b3d31)
  box(x,y+height+.09,z,.62,.09,.55,0x85614b)
  if(far)return
  for(let j=0;j<4;j++){
    const angle=Math.PI*j/2,nx=Math.round(sin(angle)),nz=Math.round(cos(angle))
    const f=face(g,x+nx*.298,z+nz*.253,nx,nz)
    const a=nx?.25:.295
    for(let i=0;i<floor((height-.083)/.095);i++){
      const b=y+i*.095+wear(0,.012),l=wear(-.13,.13)
      f.sheet(-a,b,l,b+.078,.002,fade(0x956752,wear(.64,1.04)))
      f.sheet(l+.017,b,a,b+.078,.002,fade(0x92634d,wear(.52,1.11)))
    }
  }
  box(x,y+height+.14,z,.35,.025,.31,0x312922)
}

function portal(g,p,trim){
  const edge=site.width*.5,h=site.height,head=site.floor+h
  const {fade,far,wear}=g
  p.trim(0,head+.075,-.04,site.width+.3,.15,.28,trim)
  for(const s of [-1,1]){
    p.trim(s*(edge+.075),site.floor+h*.5,-.04,.15,h,.28,trim)
    if(far)continue
    p.trim(s*(edge+.023),site.floor+h*.5,.11,.044,h,.042,fade(trim,1.18))
    p.trim(s*(edge+.106),site.floor+.113,.088,.159,.226,.082,fade(trim,.76))
    for(let i=0;i<17;i++){
      p.chip(s*(edge+wear(.061,.121)),wear(.61,2.42),.102+i*.0005,wear(.009,.044),wear(.021,.164),
        fade(trim,wear(.52,1.21)))
    }
  }
  if(far){
    g.quad(p.at(-edge,site.floor,-.132),p.at(edge,site.floor,-.132),
      p.at(edge,head,-.132),p.at(-edge,head,-.132),0x47392c)
    return
  }
  p.trim(0,head+.142,.094,site.width+.48,.066,.106,fade(trim,1.12))
  p.trim(0,site.floor-.033,-.035,site.width,.066,.404,0x82664d)
  for(let i=0;i<6;i++)p.trim(-.713+i*.285,site.floor-.016,.17,.011,.019,.012,0x463829)
}

// Traffic polishes the middle of a plank. The two shoulders retain
// their stain and the ends split along the grain. Index the abrasions
// separately so extra cuts never re-roll the layout or repairs.
function boardWear(g,y,z,width,run,hue,salt){
  const {fade,tri,quad}=g
  const light=fade(hue,1.35),dark=fade(hue,.59)
  const w=width*.5
  const at=(x,v,h=.0015)=>[x,y+h,z+v*run]
  // Chipped nosing. Break it into sections to avoid a ruler-straight
  // stripe running the entire length of every tread.
  const shift=.19*Math.sin(g.key+salt*3)
  quad(at(-w,.44),at(-w,.5),at(.46+shift,.5),at(.63+shift,.41),light)
  quad(at(.59+shift,.45),at(.48+shift,.5),at(w,.5),at(w,.48),fade(hue,1.19))
  for(const side of [-1,1]){
    const a=side*(w-.012),b=a-side*(.22+.45*Math.abs(shift))
    tri(at(a,-.29),at(a,-.14),at(b,.04+shift),dark)
    tri(at(a,-.14),at(a,-.08),at(b,.04+shift),light)
  }
  for(let k=0;k<4;k++){
    const s=salt*7+k,r=Math.sin(s*57.7+g.key)
    const u=.61*r,v=-.37+k*.177+.078*Math.sin(s*3.06)
    const len=.22+.16*Math.cos(s*3.2),h=.002+.0004*k
    quad(at(u-len,v,h),at(u-len*.37,v+.06,h),at(u+len,v+.094,h),
      at(u+len*.53,v+.029,h),k===1?dark:light)
  }
}

function porch(g,front,door,wide,c){
  const {wear,fade,far,box,rod}=g
  const r=wide?3.93:2.73,l=wide?-3.93:-2.73,f=front+1.72
  const high=3.086,low=2.59
  const at=(u,v,h)=>[l-.17+(r-l+.34)*u, high+(low-high)*v+h,front-.09+v*1.995]
  roofing(g,at,r-l+.34,0x70564a,0x924b33)
  box((l+r)*.5,.357,front+site.porch*.5,r-l,.164,site.porch,0x695342)
  box((l+r)*.5,2.565,f,r-l+.14,.146,.15,fade(c,.6))
  const poles=[l+.08,door-1.13,door+1.13,r-.08]
  for(const x of poles){
    const lean=wear(-.052,.052),u=x+lean
    rod([u,.416,f-.043],[x,2.53,f],.103,.111,c,4)
    const below=min(-.432,g.soil(u,f-.05)-.16)
    box(u,(below+.295)*.5,f-.05,.226,.295-below,.246,0x484035)
    if(far)continue
    box(u,.52,f-.04,.182,.187,.182,fade(c,.76))
    box(x,2.389,f,.21,.137,.215,fade(c,.79))
    if(x>l+.1)rod([x,2.008,f],[x-.44,2.445,f],.057,.054,fade(c,.76))
    if(x<r-.1)rod([x,2.008,f],[x+.44,2.445,f],.057,.054,fade(c,.76))
    rod([x,2.023,f],[x,2.59,f-.54],.053,.053,fade(c,.7))
    rod([x,2.474,f+.13],[x,2.973,front],.087,.085,0x433329)
  }
  if(g.palette)regionalPorch(g,poles,f)
  if(g.work>=0)shopfront(g,poles,f)
  if(far)return
  for(let k=0;k<11;k++){
    const z=front+.166*k
    const hue=fade(0x816a53,wear(.71,1.06))
    g.quad([l,.444,z],[l,.444,z+.159],[r,.444,z+.159],[r,.444,z],hue)
    boardWear(g,site.floor,z+.0795,r-l,.159,hue,k)
  }
  // Missing spindles and a collapsed section on the downwind side.
  for(const i of [0,2]){
    const a=poles[i],b=poles[i+1],drop=i?-.35:0
    for(const y of [.654,1.239]){
      rod([a,y,f-.05],[b,y+drop,f-.05],.064,.064,fade(c,.77))
    }
    const n=ceil((b-a)/.263)
    for(let j=1;j<n;j++){
      if(wear()<(i?.41:.13))continue
      const x=a+(b-a)*j/n,y=drop*j/n
      rod([x,.647+y,f-.05],[x+wear(-.08,.08),1.222+y,f-.05],.033,.033,fade(c,wear(.63,.91)))
    }
  }
  const edge=front+site.porch
  let lower=0,steps=site.steps
  if(!g.home){
    // Follow the slope down from the raised foundation. Stop adding
    // boards once the final rise can be covered by a single step.
    for(steps=2;steps<=12;steps++){
      lower=min(.12,g.soil(door,edge+steps*site.tread))
      if(site.floor-lower<=.17*(steps+1)||steps===12)break
    }
  }
  const rise=(site.floor-lower)/(steps+1)
  for(let j=0;j<steps;j++){
    const h=site.floor-(j+1)*rise
    const z=edge+(j+.5)*site.tread
    box(door,h+rise*.42,z-site.tread*.5+.017,site.stairWidth-.083,rise*.89,.038,0x5d4836)
    const hue=fade(0x998068,wear(.79,1))
    box(door,h-.041,z,site.stairWidth,.082,site.tread,hue)
    boardWear(g,h,z,site.stairWidth,site.tread,hue,j+11)
    box(door,h-.019,z+site.tread*.48,site.stairWidth+.021,.038,.043,0x99816a)
    for(const s of [-1,1]){
      const x=door+s*.837
      g.quad([x-.013,h+.004,z-.013],[x+.013,h+.004,z-.013],
        [x+.013,h+.004,z+.013],[x-.013,h+.004,z+.013],0x463a30)
    }
  }
  for(const s of [-1,1])rod([door+s*.837,site.floor-rise-.101,edge],
    [door+s*.837,lower-.101,edge+steps*site.tread],.104,.104,0x523e2e)
  dressPorch(g,poles,front,f)
  // One rough chair pushed against the wall.
  const x=l+.66,z=front+.64
  for(const s of [-1,1]){
    rod([x+s*.224,.45,z-.19],[x+s*.224,1.36,z-.29],.038,.03,0x49392c)
    rod([x+s*.224,.45,z+.19],[x+s*.224,.871,z+.18],.039,.033,0x59442e)
  }
  box(x,.891,z,.525,.062,.491,0x72553f)
  for(let k=0;k<2;k++)box(x,1.163+k*.132,z-.26-k*.023,.493,.092,.032,0x725741)
}

// A farm cart crossing set on timber stringers above the creek. The deck
// shares its start, end, width and height with the walkable surface.
function crossing(g){
  const {box,rod,far,fade,wear}=g
  const {front,begin,end,span}=site
  const y=(site.deck-g.base)/g.scale,z=front+(begin+end)*.5
  const length=end-begin,n=far?4:21,run=length/n
  for(let i=0;i<n;i++){
    const v=front+begin+(i+.5)*run
    const hue=fade(0x92765a,wear(.68,1.12))
    box(0,y-.039,v,span+wear(.003,.085),.078,run-.003,hue)
    if(far)continue
    boardWear(g,y,v,span,run-.003,hue,i+23)
    for(const s of [-1,1]){
      const x=s*1.34
      g.quad([x-.016,y+.004,v-.016],[x+.016,y+.004,v-.016],
        [x+.016,y+.004,v+.016],[x-.016,y+.004,v+.016],0x3e3429)
      for(let k=0;k<4;k++){
        const h=y+.0005+k*.0004,u=wear(.22,1.333)*s,w=wear(-.059,.059)
        g.tri([u,h,v+w],[u-s*wear(.13,.85),h,v+w+.009],[u,h,v+w+.018],fade(hue,wear(.56,1.32)))
      }
    }
  }
  for(const s of [-1,1]){
    box(s*1.34,y-.185,z,.213,.23,length,0x5f4935)
    box(s*(span*.5-.036),y+.062,z,.114,.124,length,0x725a46)
    for(const t of [-1,1]){
      const x=s*1.723,v=z+t*1.237
      rod([x,g.soil(x,v)-.24,v],[x+s*.041,y+.393,v+.026],.163,.122,0x5a4434,far?4:7,true)
      if(!far)box(x+s*.022,y+.169,v,.244,.053,.245,0x463d32)
    }
  }
}

export function frameHouse(g){
  const {box,tri,far,rand,wear,fade,rod}=g
  const w=4.3,f=site.front,b=-3.91,z=(f+b)/2,high=3.49
  const hip=g.region===2||g.region===5||(g.region===4&&g.key%2===0)
  const peak=hip?rand(4.54,4.92):g.region===3?rand(5.56,5.81):rand(5.04,5.53)
  // The same survey chooses a layout independently of the number of
  // chips, repairs, shakes or rafters emitted at a given distance.
  let white=rand()<.68?0xd4c4a6:0xb6a986
  let trim=[0x9c6548,0x64766b,0xa19678,0x505f61,0xab9a76][g.key%5]
  let tin=rand()<.46?0x615d59:0x86543c
  if(g.palette){
    white=blend(white,g.palette.wall,.8)
    trim=blend(trim,g.palette.trim,.9)
    tin=blend(tin,g.palette.roof,.77)
  }
  if(g.work>=0){
    const {paint,wall}=trades[g.work]
    trim=blend(trim,paint,.74)
    white=blend(white,wall,.44)
  }
  const door=0,wide=rand()<.65||g.home||g.work>=0
  const style=g.key%11,end=rand()<.49?-1:1
  const cedar=g.region===2?false:g.region===1||style<5
  const loft=!hip&&(style>=2&&style<8||g.region===3&&style<9)
  const sag=saddle(g)
  foundation(g,w,b,f,.436)
  const front=face(g,0,f,0,1,true),rear=face(g,0,b,0,-1)
  for(const p of [front,rear]){
    siding(g,p,w,.4,high,white,false,p===front)
    p.sheet(-w,high-.342,w,high,.018,fade(white,.51))
    if(p===front){
      // Leave the shadow in the boards themselves. Weather marks and
      // the shifting butt joints must still read under the porch roof.
      portal(g,p,trim)
      for(const s of [-1,1]){
        const x=s*2.047
        windowFrame(g,p,x,1.736,1.028,1.482,trim,false,true)
        if(!far&&(style<4||style>5)){
          // Shutter swinging from the top hinge. The mismatched colour
          // is what remains of its old paint below a bleached rail.
          const u=x+s*.626,h=1.508
          const point=(k,v)=>p.at(u+s*k*.111+.154*(1-v)*s,1.001+h*v,.137+k*.009)
          for(let j=0;j<5;j++)g.quad(point(j,wear(0,.034)),point(j+.95,.007),point(j+.95,1),point(j,1),fade(trim,wear(.67,1.13)))
          for(const v of [.14,.79]){
            const k=u+s*(.269+.15*(1-v))
            p.sheet(k-.307,1.001+h*v,k+.307,1.103+h*v,.19,fade(trim,.69))
          }
        }
      }
      if(!far&&wide){
        p.sheet(-3.88,.415,3.88,.64,.039,0x413429)
      }
    }else for(let k=0;k<3;k++)windowFrame(g,p,(k-1)*2.56,1.878,1.12,1.543,trim,k===1)
  }
  for(const s of [-1,1]){
    const p=face(g,s*w,z,s,0),r=(f-b)/2
    siding(g,p,r,.4,high,white)
    if(!hip){
      tri(p.at(-r,high),p.at(r,high),p.at(0,peak),fade(white,.84))
      if(!far){
        for(let j=1;j<11;j++){
          const y=high+(peak-high)*j/11,a=r*(1-j/11)
          p.sheet(-a,y-.031,a,y,.012,fade(white,wear(.41,.67)))
        }
      }
      p.sheet(-.255,high+.184,.255,high+.778,.024,0x594c3c)
      if(!far)for(let i=0;i<5;i++)p.sheet(-.239,high+.229+i*.109,.239,high+.269+i*.109,.033,trim)
    }
    for(const k of [-1,1])windowFrame(g,p,k*1.373,1.821,1.111,1.48,trim,s===end&&k===1)
    for(const k of [b,f])box(s*w,1.91,k,.151,3.214,.151,trim)
    if(hip)continue
    const R=r+.292
    const at=(u,v,h)=>[(2*u-1)*(w+.327),peak+.068-(peak-high+.176)*v+h+sag(u,v),z+s*v*R]
    if(cedar)shakes(g,at,2*w+.654,g.palette?g.palette.roof:g.key%3===1?0x624f44:0x73665a)
    else roofing(g,at,2*w+.654,tin,0x944f35,true)
    coping(g,at,cedar?0x544131:0x674d3f)
    if(!far)for(const j of [-1,1])rod(at(j<0?0:1,0,-.081),at(j<0?0:1,1,-.082),.099,.096,trim)
    if(!far)for(let i=0;i<15;i++){
      const u=.5+.59*(i-7)/(2*w+.654)
      rod(at(u,1-.408/R,-.162),at(u,1-.011/R,-.107),.086,.066,0x4d4033)
    }
  }
  if(hip)hipRoof(g,w,(f-b)/2,z,high,peak,tin,trim)
  if(style<2||style===7){
    // A stove pipe with a rolled collar and a small, blackened rain cap.
    const x=end*2.68
    rod([x,peak-.96,z+.873],[x+.057,peak+.647,z+.873],.14,.14,0x493d35,far?4:8)
    rod([x+.047,peak+.494,z+.873],[x+.05,peak+.576,z+.873],.176,.176,0x77513a,far?4:8)
    rod([x+.057,peak+.641,z+.873],[x+.065,peak+.806,z+.873],.303,.029,0x534636,far?5:8,true)
  }else chimney(g,end*2.94,peak-.96,z-.626,1.967)
  if(loft){
    // The attic projects in front of the low ridge. A shallow check
    // on the weather side is enough to give the roof a second silhouette.
    const broad=style===4||style===5
    const x=-end*(broad?.637:1.504),Z=z+(broad?3.104:2.562)
    const span=broad?1.672:1.004,shoulder=peak-(broad?.876:.459)
    const top=peak+(broad?.392:.147)
    const p=face(g,x,Z,0,1)
    p.sheet(-span,high,span,shoulder,0,fade(white,.85))
    tri([x-span,shoulder,Z],[x+span,shoulder,Z],[x,top,Z],fade(white,.97))
    tri([x-span,shoulder,z],[x,top,z],[x+span,shoulder,z],fade(white,.78))
    if(!far)for(let j=0;j<11;j++){
      const y=high+(top-high)*(j+.55)/11
      const a=span*min(1,(top-y)/(top-shoulder))
      p.sheet(-a,y-.053,a,y-.012,.009,fade(white,wear(.54,.79)))
    }
    for(const s of [-1,1]){
      const X=x+s*span
      g.quad([X,high,Z],[X,shoulder,Z],[X,shoulder,z],[X,high,z],fade(white,.69))
      const cap=(u,v,h)=>[x+s*(span+.179)*v,top+(shoulder-top-.12)*v+h,Z+.197-u*(Z-z+.482)]
      g.quad(cap(0,0,0),cap(0,1,0),cap(1,1,0),cap(1,0,0),cedar?0x685549:tin)
      rod(cap(0,0,-.026),cap(0,1,-.026),.102,.101,trim)
      rod(cap(0,1,0),cap(1,1,0),.064,.065,trim)
      if(!far){
        for(let k=1;k<6;k++)g.quad(cap(0,k/6,.006),cap(1,k/6,.006),cap(1,k/6+.021,.008),cap(0,k/6+.021,.008),0x554538)
        p.trim(s*(span-.058),shoulder-.221,.032,.108,.679,.081,trim)
      }
    }
    if(style===2||style===3){
      const y=shoulder+.023
      p.sheet(-.339,y-.263,.339,y+.238,.061,0x302a24)
      if(!far)for(let i=0;i<4;i++)p.sheet(-.33,y-.217+i*.117,.33,y-.149+i*.117,.068,trim)
    }else windowFrame(g,p,0,shoulder-(broad?.034:.207),broad?.962:.679,broad?.939:.743,trim)
  }
  porch(g,f,door,wide,fade(white,.81))
  if(g.home)crossing(g)
}

function barnDoor(g,p,y,w,h,color,closed){
  const {wear,fade,rod,far}=g
  p.sheet(-w-.22,y-.02,w+.22,y+h+.27,.023,0x433426)
  p.sheet(-w,y,w,y+h,.036,0x221e1a)
  const gap=closed?.044:.476
  for(const s of [-1,1]){
    const x=(w*.5+gap)*s
    const l=x-w*.5,r=x+w*.5
    p.trim(s*(w+.11),y+h*.5,.079,.168,h+.07,.082,fade(color,.86))
    if(far){p.sheet(l,y,r,y+h,.116,fade(color,.84));continue}
    p.sheet(l,y+.057,r,y+h,.121,0x3f2e23)
    for(let k=0;k<7;k++){
      p.sheet(l+k*w/7,y+wear(.037,.126),l+(k+1)*w/7-.015,y+h,.127,fade(color,wear(.6,1.04)))
    }
    for(const x of [l+.049,r-.049]){
      p.trim(x,y+h*.5,.158,.096,h-.079,.061,0x927b60)
      p.trim(x,y+h+.128,.193,.052,.276,.058,0x362d25)
    }
    for(const v of [y+.132,y+h-.057])p.trim(x,v,.165,w,.11,.083,0x8f7c61)
    rod(p.at(l+.061,y+h-.076,.172),p.at(r-.061,y+.176,.172),.081,.081,0x8f795e)
    rod(p.at(r-.061,y+h-.076,.167),p.at(l+.061,y+.176,.167),.076,.076,0x816b56)
  }
  p.trim(0,y+h+.242,.13,2*w+1.653,.153,.156,0x594234)
}

// A barn has a steep lower pitch for headroom in the hayloft. The four
// roof panels follow the same profile used to cut the gable's siding.
export function gambrel(g){
  const {rand,far,wear,box,quad,tri,rod,fade}=g
  const w=4.10,z=5.01,y=rand(3.78,4.2),e=rand(2.49,2.75)
  const high=y+rand(2.21,2.63),peak=high+rand(.92,1.43)
  let paint=rand()<.76?0x8d4936:0x79624c
  let roof=rand()<.43?0x616261:0x625347
  if(g.palette){
    paint=blend(paint,g.palette.barn,.8)
    roof=blend(roof,g.palette.roof,.81)
  }
  const trim=0xa38e70
  const shut=rand()<.45
  foundation(g,w,-z,z,.072)
  for(const s of [-1,1]){
    const p=face(g,0,s*z,0,s)
    siding(g,p,w,0,y,paint,true)
    quad(p.at(-w,y),p.at(w,y),p.at(e,high),p.at(-e,high),paint)
    tri(p.at(-e,high),p.at(e,high),p.at(0,peak),fade(paint,.91))
    if(!far){
      const N=ceil(2*w/.27)
      for(let i=0;i<N;i++){
        const x=(i*.27-w),r=min(x+.259,w)
        const h=u=>abs(u)>e?y+(high-y)*(w-abs(u))/(w-e):high+(peak-high)*(e-abs(u))/e
        const c=fade(paint,wear(.72,1.12))
        const a=p.at(x,y,.012),b=p.at(r,h(r),.012)
        if(i<N-1)tri(a,p.at(r,y,.012),b,c)
        if(i>0)tri(a,b,p.at(x,h(x),.012),c)
        if(h(x)-y>.57)p.chip(x+.116,wear(y+.212,h(x)-.211),.019,.089,.366,fade(c,.68))
      }
      p.trim(0,y+.006,.036,w*2,.117,.082,fade(paint,.69))
      p.trim(0,y+.7,.086,1.896,1.71,.111,0x3c3026)
      p.sheet(-.848,y-.005,.848,y+1.436,.148,0x24211f)
      for(const i of [-1,1])p.trim(i*.875,y+.751,.152,.109,1.518,.089,trim)
      if(s<0||shut){
        p.sheet(-.814,y,.824,y+1.381,.163,paint)
        p.sheet(-.019,y,.019,y+1.381,.168,0x66462f)
        rod(p.at(-.796,y+.095,.184),p.at(.801,y+1.356,.184),.074,.074,trim)
      }
      p.trim(0,y+1.521,.133,2.025,.144,.177,trim)
      p.trim(0,y,.199,1.945,.194,.264,trim)
      // Wooden track and iron chain protrude through the high doors.
      p.trim(0,peak-.531,.596,.146,.19,1.82,0x574431)
      rod(p.at(0,peak-.576,1.364),p.at(0,peak-1.49,.092),.065,.065,0x463424)
      rod(p.at(0,peak-.587,1.43),p.at(.026,peak-1.954,1.445),.022,.021,0x272523,3)
      p.trim(.026,peak-1.903,1.445,.077,.139,.091,0x352c25)
    }else p.sheet(-.791,y,.788,y+1.399,.049,0x362a20)
    if(s>0)barnDoor(g,p,.034,1.79,y-.461,paint,shut)
    else{
      for(const i of [-1,1])windowFrame(g,p,i*2.113,1.92,1.121,1.162,trim,i>0)
      p.sheet(-.628,.079,.672,2.56,.054,0x422f21)
    }
    const side=face(g,s*w,0,s,0)
    siding(g,side,z,0,y,paint,true)
    for(let k=0;k<4;k++)windowFrame(g,side,(k-1.5)*2.39,2.078,1.19,1.077,trim,s<0&&k===1)
    for(const v of [-z,z])box(s*w,y*.5,v,.19,y+.06,.184,trim)
    const profile=[[0,peak+.078],[e+.068,high+.079],[w+.276,y-.186]]
    for(let i=0;i<2;i++){
      const [a,h]=profile[i],[b,t]=profile[i+1]
      const at=(u,v,d)=>[s*(a+(b-a)*v),h+(t-h)*v+d,(2*u-1)*(z+.247)]
      roofing(g,at,2*z+.494,roof,0x815441)
      for(const k of [0,1])rod(at(k,0,-.071),at(k,1,-.071),.115,.113,trim)
      box(s*b,t-.059,0,.132,.179,z*2+.596,0x544236)
    }
  }
  box(0,peak+.058,0,.202,.171,z*2+.62,0x534239)
  // Louvered hay ventilator on the ridge with a small hipped cap.
  const dz=rand(-1.65,1.65)
  box(0,peak+.284,dz,1.107,1.107,1.121,0x493c34)
  if(!far)for(let k=0;k<4;k++)box(0,peak+.231+k*.141,dz,1.174,.062,1.176,0x776657)
  box(0,peak+.861,dz,1.457,.089,1.471,0x5c4a3a)
  for(const s of [-1,1]){
    tri([s*.743,peak+.89,dz+.741],[s*.743,peak+.89,dz-.741],[0,peak+1.372,dz],roof)
    tri([.743,peak+.89,dz+s*.741],[-.743,peak+.89,dz+s*.741],[0,peak+1.372,dz],fade(roof,.82))
  }
  if(g.key%5<3)vane(g,peak+1.372,dz)
}
