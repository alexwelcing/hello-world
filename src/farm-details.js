// Objects placed beside, never on, the clear run from the yard to the sill.
// Scraps of work shirt, ticking and flour sack form a flying-geese quilt.
// The pattern is cut into the cloth itself so the folds carry both colours.
const {sin,cos,PI}=Math
const iron=0x383432,ash=0x9d774e,zinc=0x8c9287
const signs=[-1,1]

function quilt(g,left,right,z){
  const {tri,quad,fade,wear}=g
  const span=(right-left)*.754,l=left+span*.156
  const colors=[
    [0x983928,0xd5b573,0x485760],[0x465d63,0xb55738,0x57483b],
    [0x714b33,0x968168,0x715946],[0x69392e,0x965848,0x4c5f56]
  ][g.key%4]
  const canvas=0xead7ac
  const count=span>1.3?6:4
  function point(u,v,forward=0){
    const ripple=sin(u*22+.63*v)
    return [l+u*span+.031*v*v,1.308-.742*v+.012*v*ripple,
      z+.058+(.023+.022*v)*ripple+.018*v+forward]
  }
  for(let j=0;j<count;j++){
    const a=j/count,b=(j+1)/count,c=(a+b)*.5
    const light=wear(.88,1.035)
    const edge=fade(colors[0],light)
    const p=point(a,0),q=point(b,0)
    const r=point(b,0,-.194),s=point(a,0,-.194)
    quad(p,q,r,s,fade(edge,1.3))
    quad(s,r,point(b,.37,-.19),point(a,.37,-.19),fade(edge,.81))
    for(const v of [0,.905])quad(point(a,v),point(b,v),point(b,v+.095),point(a,v+.095),edge)
    for(let k=0;k<3;k++){
      const v=.095+k*.27,w=v+.27
      const u=point(c,v),h=point(a,w),i=point(b,w)
      tri(h,i,u,fade(colors[(j+k)%3],wear(.89,1.06)*light))
      tri(h,u,point(a,v),fade(canvas,light))
      tri(u,i,point(b,v),fade(canvas,wear(.74,.97)*light))
    }
    const x=wear(a,c)
    tri(point(x,.988,.005),point(x+.037,.987,.005),point(x+.015,wear(1.03,1.07)),canvas)
  }
}

// Kerosene hurricane lamp, with a short iron wall hook, the curved guard
// rising from a painted reservoir, glass chimney and rolled smoke hood.
function lantern(g,x,y,z){
  const {rod}=g
  const glaze=g.key%3===1?0x913c25:0x424e47
  function disc(a,b,r,s,c,cap=false){rod([x,y+a,z],[x,y+b,z],r,s,c,8,cap)}
  rod([x,y+.542,z-.229],[x,y+.555,z+.044],.023,.023,iron)
  rod([x,y+.381,z-.218],[x,y+.548,z-.032],.021,.016,iron)
  disc(0,.078,.126,.089,glaze,true)
  // The glass shares the day/night response of the window panes.
  // Keep the rolled brass lip, wire guard and enamel on opaque paint.
  disc(.061,.081,.099,.096,0xbb8c52)
  g.kind(0)
  disc(.081,.157,.065,.097,0xad7336)
  disc(.157,.31,.097,.062,0x987c56)
  g.kind(1)
  disc(.306,.374,.118,.063,glaze)
  disc(.303,.312,.122,.122,0xbf8f52)
  disc(.371,.402,.068,.081,iron,true)
  g.tri([x-.047,y+.125,z+.088],[x-.017,y+.159,z+.104],[x-.044,y+.283,z+.061],0xfff0ce)
  for(const s of signs){
    const a=[x+s*.135,y+.121,z],b=[x+s*.124,y+.314,z]
    const joint=[x+s*.061,y+.17,z+.085]
    rod([x+s*.035,y+.08,z+.06],joint,.006,.006,iron,3)
    rod(joint,[x+s*.048,y+.304,z+.059],.006,.006,iron,3)
    rod([x+s*.084,y+.035,z],a,.019,.017,glaze)
    rod(a,b,.017,.017,glaze)
    rod(b,[x+s*.047,y+.372,z],.019,.015,glaze)
    rod(b,[x,y+.568,z],.009,.009,iron,3)
  }
}

function washday(g,x,z){
  const {quad,box,rod,fade}=g
  // A tapered galvanised tub with rolled seams and a pair of wire grips.
  const rim=(i,y,r=.362)=>[x+r*sin(PI*i/6),y,z+r*cos(PI*i/6)]
  for(let k=0;k<12;k++){
    const lower=i=>rim(i,.446,.29),mid=i=>rim(i,.672,.344)
    quad(lower(k),lower(k+1),mid(k+1),mid(k),fade(zinc,.73))
    quad(mid(k),mid(k+1),rim(k+1,.782),rim(k,.782),zinc)
    quad(rim(k,.779,.369),rim(k+1,.779,.369),rim(k+1,.804,.369),rim(k,.804,.369),0xb8baa5)
    g.tri(mid(k),mid(k+1),[x,.672,z],0x41403b)
  }
  for(const s of signs){
    const a=[x+s*.439,.768,z-.084],b=[x+s*.439,.768,z+.084]
    rod([x+s*.355,.735,z-.069],a,.011,.011,iron,3)
    rod(a,b,.012,.012,iron,3)
    rod(b,[x+s*.355,.735,z+.069],.011,.011,iron,3)
  }
  const at=(u,v,d=0)=>[x+u+.074*v,.636+v,z+.068-.399*v+d]
  for(const s of signs)rod(at(s*.189,0),at(s*.189,.736),.041,.034,ash)
  quad(at(-.182,.016),at(.182,.016),at(.182,.526),at(-.182,.526),0x554f42)
  for(let i=0;i<9;i++){
    const v=.162+.041*i
    quad(at(-.182,v,.008),at(.182,v,.008),at(.182,v+.02,.016),at(-.182,v+.02,.016),0xc0b398)
  }
  box(...at(0,.607),.376,.146,.056,0xb59366)
  box(...at(0,.704),.442,.066,.065,ash)
}

export function dressPorch(g,poles,front,edge){
  const [left,inside,,right]=poles
  if(g.home||g.key%17>6)quilt(g,left,inside,edge)
  if(g.key%5!==0)lantern(g,g.key%3===1?-1.163:1.163,1.78,front+.257)
  if(g.work<0&&(g.home||g.key%7<4))washday(g,right-.616,front+.994)
}

// A sheet-iron rooster, cut out in silhouette above the hay ventilator.
// A rigid pin runs through the two globes and the compass cross.
export function vane(g,y,z){
  const {rod,tri,quad,far}=g
  const brass=0xa3814a
  const a=.15+(g.key%7)*.107,c=cos(a),s=sin(a)
  const p=(u,v,d=0)=>[u*c-d*s,y+v,z+u*s+d*c]
  rod(p(0,-.09),p(0,.634),.037,.023,iron)
  if(!far){
    for(const k of [.123,.417]){
      rod(p(0,k-.092),p(0,k),.028,.091,brass,6)
      rod(p(0,k),p(0,k+.092),.091,.028,brass,6)
    }
    rod(p(-.546,.274),p(.546,.274),.013,.013,iron,3)
    rod(p(0,.274,-.546),p(0,.274,.546),.013,.013,iron,3)
  }
  const h=.548
  rod(p(-.913,h),p(.973,h),.029,.029,iron)
  tri(p(-1.134,h),p(-.837,h-.126),p(-.837,h+.126),iron)
  for(const k of signs)quad(p(.533,h),p(.727,h+k*.148),p(1.069,h+k*.148),p(.927,h),iron)
  if(far)return
  const t=(u,v)=>p(u,h+v)
  for(const k of signs)rod(t(.04,.235),t(.063+k*.086,.014),.022,.018,iron,3)
  quad(t(-.24,.433),t(-.14,.233),t(.13,.158),t(.29,.463),iron)
  quad(t(-.247,.393),t(-.266,.677),t(-.184,.724),t(.054,.404),iron)
  tri(t(-.348,.652),t(-.227,.626),t(-.242,.719),brass)
  tri(t(-.19,.685),t(-.254,.779),t(-.125,.73),iron)
  for(let j=0;j<3;j++){
    const a=t(.286,.659-.104*j),b=t(.432,.551-.126*j)
    quad(t(.106,.27),t(.183,.556-.074*j),a,b,iron)
    tri(a,b,t(.468,.356-.149*j),iron)
  }
}
