// Limewash, dry pigment and worn oil paint. These small marks lie just
// inside the wall so that they read even on a grazing view from the door.
// All positions are metres in the local frame of a particular wall.
import {blend,WOOD,PAINT,LIME,IRON,STONE} from './room-mesh.js'

const umber=0x714634,oxblood=0x883b28,ochre=0xc58e4b
function strip(g,x,y,z,w,h,c,kind=LIME){
  g.quad([x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],c,kind,w,h)
}

// A two-colour block print under the picture rail. The jig was moved by
// hand. The ear is ochre and the leaves are the same mineral green the
// carpenter used to repaint the boards. Pressure fades between impressions.
export function wheatBorder(g,w,{wall,ink,wear}){
  const lo=.146-w/2,run=w-.292,count=Math.round(run/.421)
  const row=2.418
  const base=blend(wall,0x936836,.31)
  strip(g,lo,row,.011,run,.251,base)
  strip(g,lo,row+.014,.013,run,.014,blend(wall,ink,.76))
  strip(g,lo,row+.226,.013,run,.008,blend(wall,umber,.63))
  for(let i=0;i<count;i++){
    const x=lo+(i+.5)*run/count,y=row+.045+wear()*.008
    const strength=.78+.15*Math.sin(i*.81)+.07*wear()
    const leaf=blend(base,ink,strength)
    const stalk=blend(base,oxblood,strength*.83)
    const ear=blend(ochre,stalk,.65)
    const at=(u,v)=>[x+u,y+v,.014]
    g.tri(at(-.013,0),at(.012,0),at(.003,.169),stalk,LIME)
    for(const s of [-1,1]){
      g.quad(at(s*.006,.006),at(s*.079,.068),at(s*.176,.075),at(s*.059,.031),
        leaf,LIME,.16,.048)
      g.tri(at(s*.018,.064),at(s*.068,.099),at(s*.099,.144),leaf,LIME)
      for(let j=0;j<2;j++){
        const v=.05+j*.044
        if(wear()>.075)g.tri(at(0,v),at(s*.042,v+.056),at(s*.012,v+.041),ear,LIME)
      }
    }
    g.tri(at(-.013,.137),at(.014,.14),at(0,.18),ear,LIME)
  }
}

// Follow a fracture out from a window corner. The two banks taper into
// the wash, with short forks where the underlying laths change level.
function fracture(g,x,y,side,style){
  const {wear,wall}=style
  let width=.011
  const ink=blend(wall,0x44291f,.73)
  for(let i=0;i<7;i++){
    const u=x+side*(wear()-.26)*.104,v=y-.062-wear()*.104,z=.012
    const next=width*.81
    g.quad([x-width,y,z],[x+width,y,z],[u+next,v,z],[u-next,v,z],ink,LIME,.03,.13)
    if(i===1||i===4)g.tri([x-width,y,z],[x+width,y,z],[x-side*.091,v-.041,z],blend(wall,ink,.81),LIME)
    x=u;y=v;width=next
  }
}

export function weathering(g,style,windows){
  const {wear,wall}=style
  const x=windows[Math.floor(wear()*windows.length)]
  const side=x[0]<0?1:-1
  const edge=x[0]+side*(x[2]*.5+.066)
  const top=x[1]+x[3]*.5
  fracture(g,edge,top,side,style)
  // Discoloured tide mark below an old leak. Use a nonuniform grid of
  // strokes rather than separate overlaid transparent layers.
  for(const [u,y,w,h] of windows){
    const a=u+(u<0?1:-1)*(w*.5+.082)
    const size=.14+.33*wear()
    const damp=blend(wall,umber,.54)
    const widths=Array.from({length:8},()=>.28+.72*wear())
    g.cloth(7,2,(f,t)=>{
      const k=Math.round(f*7)
      const run=widths[k]*(1-.65*Math.abs(2*f-1))
      return [a+(f-.5)*size,y+h*.5+.16-size*run*t,.0106]
    },(f,t)=>blend(damp,wall,.35*f+t*.63),LIME,size,size)
  }
}

// Some of the thin interior panes are held with paper tape. Save most
// panes for the light and keep the cracks inside a single sash.
export function mend(g,u,b,w,h,wear){
  const s=wear()<.5?-1:1,v=b+h*.76
  const point=(a,t,d=.086)=>[u+s*a*w,v+t*h,d]
  const lead=0x685344
  g.tri(point(.47,.19),point(.46,.198),point(.27,.073),lead,IRON)
  g.tri(point(.27,.073),point(.29,.073),point(.21,.003),lead,IRON)
  g.tri(point(.27,.073),point(.49,.026),point(.29,.063),lead,IRON)
  g.quad(point(.29,.158,.089),point(.315,.169,.089),point(.402,.082,.089),point(.38,.073,.089),0xe0cc90,LIME,.14,.031)
}

// A flat, inset brass catch and a thumb-polished arc along the meeting rail.
export function sashLock(g,u,y,w,trim){
  strip(g,u-.066,y-.023,.151,.132,.041,0x44332b,IRON)
  strip(g,u-.018,y-.012,.153,.075,.016,0xc49859,IRON)
  g.tri([u-.17,y-.029,.136],[u-.07,y-.051,.136],
    [u+.15,y-.037,.136],blend(trim,umber,.66),WOOD)
  const x=u+w*.5-.051
  g.tri([x,y+.34,.157],[x+.021,y+.21,.157],[x,y-.043,.157],umber,PAINT)
}

// A farm supplier's tear-off pad. The miniature block print and four
// cut numerals are part of the same room mesh, with no font or bitmap.
export function calendar(g){
  const paper=0xe9d698,blue=0x294044,red=0xa53f22
  const ink=(x,y,z,w,h,c)=>strip(g,x,y,z,w,h,c,STONE)
  const at=(u,v,z=.014)=>[u,v+1.172,z]
  const triangle=(a,b,c,tint)=>g.tri(at(...a),at(...b),at(...c),tint,STONE)
  // The dark edge on the right and bottom is the thickness of the pad.
  ink(-.248,1.164,.001,.509,.801,0x543826)
  ink(-.255,1.172,.003,.51,.801,paper)
  ink(-.26,1.955,.004,.52,.022,blue)
  strip(g,-.009,1.957,.006,.018,.019,0x433024,IRON)
  ink(-.228,1.642,.005,.456,.288,0x69847d)
  ink(-.228,1.642,.006,.456,.162,0xe3a54f)
  const polar=(i,r)=>[.118+r*Math.cos(i*Math.PI/6),.666+r*Math.sin(i*Math.PI/6),.007]
  for(let i=0;i<12;i++)triangle([.118,.666,.007],polar(i,.055),polar(i+1,.055),0xffda81)
  triangle([-.228,.657,.008],[-.228,.501,.008],[.228,.565,.008],0x84533a)
  triangle([.228,.602,.009],[.228,.478,.009],[-.228,.492,.009],blue)
  for(let i=0;i<5;i++)
    triangle([-.219+i*.053,.471],[-.197+i*.053,.471],[.064,.548],red)
  // A gambrel roof, whitewashed door and silo against the ochre sky.
  ink(-.159,1.725,.01,.166,.071,red)
  triangle([-.17,.616],[-.117,.677],[-.066,.616],red)
  g.quad(at(-.066,.612),at(.031,.612),at(-.018,.677),at(-.12,.677),blue,STONE)
  ink(-.139,1.725,.016,.043,.051,paper)
  ink(.045,1.721,.011,.028,.122,blue)
  triangle([.038,.669],[.059,.697],[.08,.669],blue)
  ink(-.228,1.62,.005,.456,.013,red)
  // Slab serifs with mitred joins to keep the ink continuous at small sizes.
  function number(x,points){
    const turns=[]
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i]
      const dx=c-a,dy=d-b,len=Math.hypot(dx,dy)
      turns.push([-dy/len,dx/len])
    }
    let left,right
    for(let i=0;i<points.length;i++){
      const [u,v]=points[i],p=turns[i-1]||turns[i],q=turns[i]||p
      const r=.008/Math.max(.55,1+p[0]*q[0]+p[1]*q[1])
      const dx=(p[0]+q[0])*r,dy=(p[1]+q[1])*r
      const X=x+.013*u,Y=.306+.0122*v
      const a=at(X-dx,Y-dy,.01),b=at(X+dx,Y+dy,.01)
      if(i)g.quad(left,a,b,right,red,STONE)
      left=a;right=b
    }
  }
  number(-.173,[[0,8],[3,10],[3,0]])
  number(-.173,[[0,0],[6,0]])
  number(-.076,[[0,0],[3,.5],[5,3],[5,8],[4,10],[1,10],[0,8],[0,6],[1,5],[4,5],[5,6]])
  number(.019,[[0,9],[1,10],[4,10],[5,9],[5,7],[3,5],[2,5],[5,4],[5,1],[4,0],[1,0],[0,1]])
  number(.114,[[5,10],[.5,10],[0,5],[1,6],[4,6],[5,4.5],[5,1],[4,0],[1,0],[0,1]])
  ink(-.211,1.446,.008,.422,.013,blue)
  // September 1935 began on a Sunday. The red column is the rest day.
  for(let i=0;i<30;i++){
    const x=-.178+.059*(i%7),y=1.396-.045*Math.floor(i/7),tone=i%7?blue:red
    ink(x,y,.009,.011,.022,tone)
    if(i>8)ink(x-.016,y,.009,.009,.022,tone)
  }
  triangle([.14,.003],[.245,.007],[.24,.075],0xac855e)
  triangle([.14,.003],[.181,.061],[.24,.075],0xf6deb2)
}
