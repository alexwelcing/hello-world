// Sun-bleached horizontal lap siding, vertical barn boards, and sheets of
// standing-seam tin. Each surface has its own grain direction. Cast-offs and
// spalls are strokes of geometry in that plane, not a repeating image.
import {site} from './plains/landform.js'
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
  function panel(l,b,r,t,d,c){
    g.quad(at(l,b,d),at(r,b,d),at(r,t,d),at(l,t,d),c)
  }
  function sheet(l,b,r,t,d,c){
    if(!opening||r<=-edge||l>=edge||b>=head)return panel(l,b,r,t,d,c)
    // Split every skin, including the backing boards and porch shadow.
    if(l< -edge)panel(l,b,-edge,t,d,c)
    if(r>edge)panel(edge,b,r,t,d,c)
    if(t>head)panel(max(l,-edge),head,min(r,edge),t,d,c)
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

function siding(g,p,w,bottom,top,paint,vertical=false){
  const {wear,fade,far}=g
  const n=far?4:ceil((vertical?2*w:top-bottom)/(vertical?.26:.173))
  // Continuous backing in the shadow of the split ends.
  p.sheet(-w,bottom,w,top,-.024,fade(paint,.51))
  for(let k=0;k<n;k++){
    const a=k/n,b=(k+1)/n
    const l=vertical?w*(a*2-1): -w, r=vertical?w*(b*2-1):w
    const base=vertical?bottom:bottom+(top-bottom)*a
    const high=vertical?top:bottom+(top-bottom)*b
    const bright=vertical?1:1-.34*a**8-.26*(1-a)**5
    const c=fade(paint,bright*wear(far?.94:.78,far?1.06:1.11))
    if(far){p.sheet(l,base,r,high,0,c);continue}
    if(vertical){
      const drop=wear()<.07?wear(.08,.42):wear(.01,.065)
      p.sheet(l+.006,base+drop,r-.004,high,0,c)
      p.sheet(l+.006,base+drop,l+.027,high,.003,fade(c,1.22))
      for(let t=0;t<3;t++){
        p.chip(wear(l+.04,r-.04),wear(base+.62,high-.43),.006+t*.002,
          wear(.018,.077),wear(.31,1.19),fade(c,t===2?1.18:.71))
      }
    }else{
      // Stagger open butt joints. A narrow edge catches the light.
      const join=w*wear(-.81,.81)
      p.sheet(l,base+.009,join-.006,high,0,c)
      p.sheet(join+.006,base+.009,r,high,0,fade(c,wear(.86,1.12)))
      p.sheet(l,base+.009,r,base+.031,.004,fade(c,1.17))
      for(let t=0;t<5;t++) {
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

function windowFrame(g,p,u,y,w,h,trim,shut=false){
  const b=y-h*.5,t=y+h*.5,l=u-w*.5,r=u+w*.5
  const {wear,fade,far}=g
  p.sheet(l-.09,b-.08,r+.09,t+.08,.042,fade(trim,.66))
  p.sheet(l,b,r,t,.057,0x242320)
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
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    const x=l+i*w*.5,v=b+j*h/3
    if(wear()<.18)continue
    const c=fade([0x2d2b28,0x353533,0x545959][j],wear(.74,1.04))
    p.sheet(x+.016,v+.017,x+w/2-.018,v+h/3-.019,.061,c)
    if(wear()<.3)g.tri(p.at(x+.03,v+h*.31,.066),p.at(x+.14,v+.045,.066),p.at(x+w*.47,v+h*.31,.066),fade(c,1.19))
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
function roofing(g,at,span,base,aged){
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
    for(let k=0;k<5;k++){
      const u=wear(l+(r-l)*.16,r-(r-l)*.2),v=wear(.1,.94)
      const dx=wear(.031,.135)/n,dy=wear(.022,.23),h=.006+k*.002
      quad(at(u,v-dy*.44,h),at(u-dx,v+.01,h),at(u+dx*.43,min(.984,v+dy),h),at(u+dx,v,h),
        k===1?fade(color,1.26):wear()<.58?fade(color,.79):fade(aged,wear(.81,1.2)))
    }
  }
  if(!far){
    for(const end of [0,1])quad(at(end,0,.017),at(end,1,.02),at(end,1,-.123),at(end,0,-.12),fade(base,.82))
    for(const v of [.47,.964])quad(at(0,v,.02),at(1,v,.02),at(1,v+.009,.02),at(0,v+.009,.02),fade(base,.7))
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
    rod([x,2.486,f+.13],[x,3.014,front],.087,.085,0x433329)
  }
  if(far)return
  for(let k=0;k<11;k++){
    const z=front+.166*k
    g.quad([l,.444,z],[l,.444,z+.159],[r,.444,z+.159],[r,.444,z],fade(0x816a53,wear(.71,1.06)))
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
    box(door,h-.041,z,site.stairWidth,.082,site.tread,fade(0x998068,wear(.79,1)))
    box(door,h-.019,z+site.tread*.48,site.stairWidth+.021,.038,.043,0x99816a)
    for(const s of [-1,1])box(door+s*.837,h-.005,z,.022,.014,.021,0x463a30)
  }
  for(const s of [-1,1])rod([door+s*.837,site.floor-rise-.101,edge],
    [door+s*.837,lower-.101,edge+steps*site.tread],.104,.104,0x523e2e)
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
    for(const s of [-1,1]){
      box(s*1.34,y-.003,v,.026,.011,.026,0x3e3429)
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
  const w=4.3,f=site.front,b=-3.91,z=(f+b)/2,high=3.49,peak=rand(5.04,5.53)
  const white=rand()<.68?0xc3b697:0x98876c
  const trim=rand()<.59?0x7f7660:0xa09479
  const tin=rand()<.46?0x6d6260:0x784f3f
  const door=0,wide=rand()<.65||g.home,loft=rand()<.54
  const end=rand()<.49?-1:1
  foundation(g,w,b,f,.436)
  const front=face(g,0,f,0,1,true),rear=face(g,0,b,0,-1)
  for(const p of [front,rear]){
    siding(g,p,w,.4,high,white)
    p.sheet(-w,high-.342,w,high,.018,fade(white,.51))
    if(p===front){
      // The porch casts a long, uneven shadow under the awning.
      const radius=wide?4.022:2.82
      p.sheet(-radius,1.012,radius,3.024,.021,fade(white,.54))
      if(!far)for(let k=0;k<11;k++){
        const y=1.026+k*.176
        p.sheet(-radius,y,radius,y+.017,.025,fade(white,.32))
      }
      portal(g,p,trim)
      for(const s of [-1,1])windowFrame(g,p,s*2.047,1.736,1.028,1.482,trim)
      if(!far&&wide){
        p.sheet(-3.88,.415,3.88,.64,.039,0x413429)
      }
    }else for(let k=0;k<3;k++)windowFrame(g,p,(k-1)*2.56,1.878,1.12,1.543,trim,k===1)
  }
  for(const s of [-1,1]){
    const p=face(g,s*w,z,s,0),r=(f-b)/2
    siding(g,p,r,.4,high,white)
    tri(p.at(-r,high),p.at(r,high),p.at(0,peak),fade(white,.84))
    if(!far){
      for(let j=1;j<11;j++){
        const y=high+(peak-high)*j/11,a=r*(1-j/11)
        p.sheet(-a,y-.031,a,y,.012,fade(white,wear(.41,.67)))
      }
    }
    p.sheet(-.255,high+.184,.255,high+.778,.024,0x594c3c)
    if(!far)for(let i=0;i<5;i++)p.sheet(-.239,high+.229+i*.109,.239,high+.269+i*.109,.033,trim)
    for(const k of [-1,1])windowFrame(g,p,k*1.373,1.821,1.111,1.48,trim,s===end&&k===1)
    for(const k of [b,f])box(s*w,1.91,k,.151,3.214,.151,trim)
    const R=r+.292
    const at=(u,v,h)=>[(2*u-1)*(w+.327),peak+.068-(peak-high+.176)*v+h,z+s*v*R]
    roofing(g,at,2*w+.654,tin,0x974e31)
    box(0,high-.157,z+s*R,2*w+.656,.152,.12,0x574737)
    if(!far)for(const j of [-1,1])rod(at(j<0?0:1,0,-.081),at(j<0?0:1,1,-.082),.099,.096,trim)
    if(!far)for(let i=0;i<15;i++){
      const x=.59*(i-7)
      rod([x,high+.038,z+s*(r-.116)],[x,high-.232,z+s*(r+.281)],.086,.066,0x4d4033)
    }
  }
  box(0,peak+.073,z,2*w+.673,.112,.183,0x57443a)
  chimney(g,end*2.94,peak-.96,z-.626,1.967)
  if(loft){
    // Small gabled dormer with its own ridge and fascia.
    const x=-end*1.163,y=peak-.813,Z=z+2.466
    const p=face(g,x,Z,0,1)
    p.sheet(-.858,y-.876,.858,y+.46,0,fade(white,.94))
    tri([x-.858,y+.46,Z],[x+.858,y+.46,Z],[x,y+.826,Z],white)
    for(const s of [-1,1]){
      const X=x+s*.858
      g.quad([X,y-.861,Z],[X,y+.46,Z],[X,y+.46,z],[X,y-.24,z],fade(white,.69))
      g.quad([x,y+.826,Z+.156],[x+s*1.02,y+.391,Z+.156],[x+s*1.02,y+.391,z],[x,y+.826,z],tin)
      rod([x,y+.826,Z+.173],[x+s*1.02,y+.391,Z+.173],.079,.079,trim)
      rod([x+s*1.02,y+.39,Z+.156],[x+s*1.02,y+.39,z],.066,.066,trim)
    }
    windowFrame(g,p,0,y-.047,.72,.775,trim)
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
  const paint=rand()<.76?0x8d4936:0x79624c
  const roof=rand()<.43?0x616261:0x625347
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
}
