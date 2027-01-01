import {shell as dimensions} from '../buildings/plan.js'
import {blend,TAU,WOOD,PAINT,LIME,IRON,CLOTH,GLASS} from './room-mesh.js'
import {stream,clamp,ramp} from '../plains/landform.js'
import {wheatBorder,weathering,mend,sashLock,calendar} from './distemper.js'
const {cos,sin,PI,abs,min}=Math
const {half,depth,height,entry,lintel}=dimensions
const jamb=entry/2,span=2*half
const walnut=0x633d24,gap=0x291e19,iron=0x47382c

function glazing(g,u,y,w,h,style,boarded,drape){
  const {trim,wear}=style
  const {box,quad,cloth,rnd,rod}=g
  const b=y-h*.5
  box(u,y,.036,w+.16,h+.14,.052,gap)
  if(boarded){
    for(let i=0;i<6;i++){
      const c=blend(0x61442c,0x92714c,rnd())
      box(u+w*((i+.5)/6-.5),y,.081,w/6-.005,h,.046,c,WOOD,rnd(-.007,.007))
    }
    for(const s of [-1,1])box(u,y+.47*s,.127,w,.136,.052,0x634931)
    box(u,y,.135,w*1.05,.093,.058,0x69503a,WOOD,.692)
  }else{
    quad([u-w*.5,b,.081],[u+w*.5,b,.081],[u+w*.5,b+h,.081],[u-w*.5,b+h,.081],0xffd48b,GLASS,w,h)
    box(u,y,.11,.039,h,.036,trim,PAINT)
    for(const s of [-1,0,1])box(u,y+h*.242*s,.11,w,s?.031:.073,.037,trim,PAINT)
    box(u,y-.03,.135,w,.019,.03,walnut)
    sashLock(g,u,y,w,trim)
    if(wear()<.27)mend(g,u,b,w,h,wear)
  }
  for(const s of [-1,1]){
    box(u+s*(w*.5+.014),y,.108,.104,h+.176,.097,trim,PAINT)
    box(u+s*(w*.5+.082),y,.101,.026,h+.196,.048,walnut)
    box(u+s*(w*.5-.038),y,.136,.027,h,.027,blend(trim,walnut,.21),PAINT)
    box(u+s*(w*.5-.123),b-.134,.123,.073,.17,.143,walnut,WOOD,s*.23)
  }
  box(u,b+h+.028,.111,w+.214,.11,.104,trim,PAINT)
  box(u,b+h+.099,.134,w+.291,.043,.158,walnut)
  box(u,b-.046,.152,w+.269,.078,.239,0xa37b4d)
  box(u,b-.126,.071,w-.127,.107,.088,trim,PAINT)
  if(!drape)return
  rod([u-w*.76,b+h+.201,.217],[u+w*.76,b+h+.201,.217],.019,iron,IRON)
  for(const s of [-1,1]){
    // A loose cotton panel, tied back by the sash and ragged at the hem.
    cloth(20,12,(a,t)=>{
      const hem=sin(a*29.)
      const pull=Math.exp(-((t-.64)**2)/.038)
      return [u+s*(w*.366+a*.318+pull*.148*(1-a)),b+h+.204-t*(h+.183+.025*hem),
        .232+.048*hem+.047*sin(6*t+a)]
    },(a,t)=>t>.91?0x9b533b:a<.08?0xa0805c:0xd2bc86,CLOTH,.32,h+.19)
    rod([u+s*.525,b+.562,.293],[u+s*.727,b+.545,.292],.024,0x995133,CLOTH)
  }
}

// The buried faces of plaster and boards never face a room or its
// opening. Submit only the painted side, with grain along the long edge.
function board(g,x,y,z,w,h,c,kind=WOOD){
  const u=g.rnd(0,7),v=g.rnd(0,5)
  const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2
  if(w<h)g.quad([a,l,z],[a,t,z],[b,t,z],[b,l,z],c,kind,h,w,u,v)
  else g.quad([a,l,z],[b,l,z],[b,t,z],[a,t,z],c,kind,w,h,u,v)
}

// Chair rails die against window casing. A solid uncut rail would cross
// the lower panes. Both bands share their grain across the openings.
function rail(g,lo,hi,windows,y,z,h,d,color,kind=WOOD){
  const u=g.rnd(0,7),v=g.rnd(0,5)
  const l=y-h/2,t=y+h/2,f=z+d/2,b=z-d/2
  function run(x,end){
    if(end<=x)return
    const a=u+x-lo,w=end-x
    g.quad([x,l,f],[end,l,f],[end,t,f],[x,t,f],color,kind,w,h,a,v)
    g.quad([x,t,b],[end,t,b],[end,t,f],[x,t,f],color,kind,w,d,a,v)
    g.quad([x,l,b],[end,l,b],[end,l,f],[x,l,f],color,kind,w,d,a,v)
  }
  let next=lo
  for(const [x,,width] of windows){
    if(x<lo||x>hi)continue
    run(next,x-width/2-.04)
    next=x+width/2+.04
  }
  run(next,hi)
}

function wall(g,w,style,windows,door=false){
  const {box,rnd,rod}=g
  // Split the front wall itself so no plaster, beadboard or kick strip
  // spans the operable doorway, even when rendered without the door.
  const spans=door?[[-w/2,-jamb],[jamb,w/2]]:[[-w/2,w/2]]
  for(const [lo,hi] of spans){
    const x=(lo+hi)*.5,L=hi-lo,n=Math.ceil(L/.155)
    board(g,x,height/2,.009,L,height,style.wall,LIME)
    board(g,x,.386,.023,L,.773,gap)
    for(let i=0;i<n;i++){
      const c=blend(style.panel,style.trim,rnd(0,.164))
      const u=lo+(i+.5)*L/n
      board(g,u,.383,.0415,L/n-.003,.767,c,PAINT)
      if(i%3===1){
        const a=u+rnd(-.051,.046),b=rnd(.218,.464)
        g.tri([a,b,.043],[a+.018,b+.022,.043],[a-.002,b+.239,.043],blend(c,walnut,.72))
      }
    }
    box(x,.067,.076,L,.137,.086,walnut)
    box(x,.152,.067,L,.036,.064,style.trim,PAINT)
    rail(g,lo,hi,windows,.779,.061,.088,.067,walnut)
    rail(g,lo,hi,windows,.837,.066,.036,.095,style.trim,PAINT)
    for(let i=0;i<Math.ceil(L*4);i++){
      const u=rnd(lo+.07,hi-.07),v=rnd(.94,2.6)
      const length=rnd(.029,.102),dx=rnd(-.065,.061)
      const chip=blend(style.wall,walnut,rnd(.27,.48))
      g.tri([u,v,.011],[u+rnd(.004,.017),v+.01,.011],[u+dx,v+length,.011],chip,LIME)
    }
  }
  if(door){
    box(0,(height+lintel)/2,0,entry,height-lintel,.018,style.wall,LIME)
    for(const s of [-1,1]){
      box((jamb+.079)*s,lintel/2+.021,.123,.153,lintel+.045,.152,walnut)
      box((jamb+.081)*s,lintel/2+.025,.21,.128,lintel+.05,.044,style.trim,PAINT)
      box((jamb+.166)*s,lintel/2+.036,.143,.031,lintel+.072,.086,walnut)
      box((jamb+.099)*s,.13,.178,.18,.262,.138,walnut)
      for(const y of [.386,1.72])rod([(jamb+.077)*s,y,.231],[(jamb+.077)*s,y,.24],.012,iron,IRON)
    }
    box(0,lintel+.078,.126,entry+.4,.15,.227,style.trim,PAINT)
    box(0,lintel+.167,.149,entry+.557,.061,.276,walnut)
  }
  weathering(g,style,windows)
  wheatBorder(g,w,style)
  box(0,height-.103,.06,w,.222,.143,walnut)
  box(0,height-.218,.081,w,.049,.174,0x94704b)
  for(const [u,y,w,h,board,drape] of windows)glazing(g,u,y,w,h,style,board,drape)
}

// Dull remnants of stain survive against the skirting. The traffic
// between the front sill and the two sides has worn the softer fir pale.
function traffic(x,z){
  const offset=x+.23*sin(1.7*z)
  const lane=min(abs(offset)+.21*Math.max(0,-3.9-z),abs(z+3.21+.16*sin(2.19*x)))
  const heat=ramp(1.19,.19,lane)
  return clamp(heat*.38+.23*ramp(1.15,.02,-z))
}

function floorboards(g){
  const {box,rnd,cloth,quad,tri}=g
  const step=(span-.046)/41
  const eased=[0,.046,.954,1]
  // Sawn fir, staggered butt joints and set nail heads. Fine scores
  // are actual tapered slivers and keep their own silhouette at grazing.
  box(0,-.028,-depth/2,span-.044,.046,depth,gap)
  box(0,-.012,-.031,entry,.028,.062,walnut)
  for(let j=0;j<41;j++){
    const x=(j-20)*step
    for(let a=.011-depth;a<-.067;){
      let b=Math.min(-.062,a+rnd(1.69,3.21))
      if(b>-.631)b=-.062
      const c=blend(0x764936,0xbc8d56,rnd())
      const w=step-.004,length=b-a-.004
      const scale=rnd(.87,1.16),stretch=rnd(.79,1.29)
      // Edges worn round by shoes. The opposing slopes take a different
      // light when the sun moves through the two sides of the room.
      cloth(3,eased,(s,t)=>[x+(t-.5)*w,t===0||t===1?.0017:.004,a+.002+s*length],(s,t)=>{
        const z=a+s*length
        const seam=min(s,1-s,t,1-t)
        const shade=.35*(1-ramp(.025,.69,min(half-abs(x),z+depth)))
        const board=blend(c,gap,shade+(seam?0:.16))
        return blend(board,0xd8b887,traffic(x,z)*(seam?1:.63))
      },WOOD,length*scale,w*stretch)
      // Flush square-cut nail heads, a single face at the board surface
      // instead of two hidden end caps and a buried shaft per nail.
      for(const s of [-1,1]){
        const X=x+.058*s
        for(const Z of [a+.043,b-.043])
          quad([X-.008,.006,Z-.006],[X+.006,.006,Z-.008],[X+.008,.006,Z+.006],
            [X-.006,.006,Z+.008],iron,IRON,.014,.014)
      }
      for(let i=0;i<4;i++){
        const X=x+rnd(-.081,.081),Z=rnd(a,b-.27)
        tri([X,.006,Z],[X+.011,.006,Z+.038],[X+.001,.006,Z+rnd(.06,.26)],
          blend(c,i%3?walnut:0xeec58c,rnd(.22,.63)))
      }
      if(rnd()<.52){
        const X=x+rnd(-.062,.062),Z=rnd(a+.186,b-.194)
        for(let i=0;i<7;i++){
          const t=TAU*i/7,v=TAU*(i+1)/7
          tri([X,.006,Z],[X+sin(t)*.013,.006,Z+cos(t)*.033],[X+sin(v)*.013,.006,Z+cos(v)*.033],walnut)
        }
      }
      a=b
    }
  }
}

export function shell(g,empty,trade){
  const {box,rnd,rod}=g
  const style={
    panel:blend(0x466158,0x8f7757,rnd()),
    trim:blend(0xaf9468,0xc8b489,rnd()),
    wall:blend(0xb49b72,0xdbc295,rnd())
  }
  if(trade){
    style.wall=blend(style.wall,trade.wall,.64)
    style.panel=blend(style.panel,trade.paint,.74)
    style.trim=blend(style.trim,trade.paint,.51)
  }
  // Decorative wear has a separate deterministic sequence. Adding a
  // stencil or a mended pane must never move a chair or change a quilt.
  style.wear=stream(style.wall^style.panel)
  style.ink=blend(0x30504c,style.panel,.21)
  floorboards(g)
  wall(g.at(0,-depth),span-.02,style,[[-2.56,1.434,1.12,1.543],[0,1.434,1.12,1.543,true],[2.56,1.434,1.12,1.543,false,!empty]])
  wall(g.at(0,-.049,PI),span-.02,style,[-1,1].map(s=>[s*2.047,1.292,1.028,1.482]),true)
  for(const s of [-1,1]){
    wall(g.at((half-.018)*s,-depth/2-.03,-s*PI/2),depth-.019,style,[[-1.373,1.377,1.111,1.48],[1.373,1.377,1.111,1.48]])
    for(const z of [-.164,.12-depth])box(s*(half-.134),height/2-.025,z,.178,height-.044,.19,walnut)
  }
  // Above the chest in the den, tacked across the fixed shutter in
  // generated farm kitchens. Neither location crosses a walking lane.
  calendar(empty?g.at(0,-depth+.17):g.at(half-.036,-depth/2-.03,-PI/2))
  box(0,height-.001,-depth/2-.023,span-.021,.016,depth-.038,gap)
  const board=(span-.056)/39
  for(let i=0;i<39;i++){
    const x=(i-19)*board
    const shade=blend(0x805234,0xb78654,rnd())
    const l=x-board*.5+.0025,r=x+board*.5-.0025,b=.0055-depth,t=-.0535
    const y=height-.06
    g.quad([l,y,b],[l,y,t],[r,y,t],[r,y,b],shade,WOOD,t-b,r-l,rnd(0,7),rnd(0,5))
  }
  for(let j=0;j<5;j++){
    const z=-.4-j*(depth-.872)/4
    box(0,height-.19,z,span-.19,.27,.183,blend(walnut,0x886044,rnd()))
    box(0,height-.32,z,span-.203,.034,.19,0x593720)
    for(const s of [-1,1]){
      box(s*(half-.395),height-.547,z,.146,.824,.137,walnut,WOOD,.78*s)
      for(const y of [height-.268,height-.12])rod([s*(half-.56),y,z+.08],[s*(half-.56),y,z+.105],.019,iron,IRON)
    }
  }
}
