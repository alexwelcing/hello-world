import {shell as dimensions} from '../buildings/plan.js'
import {blend,TAU,WOOD,PAINT,LIME,IRON,CLOTH,GLASS} from './room-mesh.js'
const {cos,sin,PI}=Math
const {half,depth,height,entry,lintel}=dimensions
const jamb=entry/2,span=2*half
const walnut=0x633d24,gap=0x291e19,iron=0x47382c

function glazing(g,u,y,w,h,trim,boarded,drape){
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
    cloth(24,19,(a,t)=>{
      const hem=sin(a*29.)
      const pull=Math.exp(-((t-.64)**2)/.038)
      return [u+s*(w*.366+a*.318+pull*.148*(1-a)),b+h+.204-t*(h+.183+.025*hem),
        .232+.048*hem+.047*sin(6*t+a)]
    },0xd2bc86,CLOTH,.32,h+.19)
    rod([u+s*.525,b+.562,.293],[u+s*.727,b+.545,.292],.024,0x995133,CLOTH)
  }
}

function wall(g,w,style,windows,door=false){
  const {box,rnd,rod}=g
  // Split the front wall itself so no plaster, beadboard or kick strip
  // spans the operable doorway, even when rendered without the door.
  const spans=door?[[-w/2,-jamb],[jamb,w/2]]:[[-w/2,w/2]]
  for(const [lo,hi] of spans){
    const x=(lo+hi)*.5,L=hi-lo,n=Math.ceil(L/.155)
    box(x,height/2,0,L,height,.018,style.wall,LIME)
    box(x,.386,.016,L,.773,.015,gap)
    for(let i=0;i<n;i++){
      const c=blend(style.panel,style.trim,rnd(0,.164))
      const u=lo+(i+.5)*L/n
      box(u,.383,.029,L/n-.003,.767,.025,c,PAINT)
      if(i%3===1)box(u+.021,.39,.043,.006,.52,.004,blend(c,walnut,.41))
    }
    box(x,.067,.076,L,.137,.086,walnut)
    box(x,.152,.067,L,.036,.064,style.trim,PAINT)
    box(x,.779,.061,L,.088,.067,walnut)
    box(x,.837,.066,L,.036,.095,style.trim,PAINT)
    for(let i=0;i<Math.ceil(L*4);i++){
      const u=rnd(lo+.01,hi-.01),v=rnd(.94,2.6)
      box(u,v,.011,.006,rnd(.035,.144),.005,blend(style.wall,walnut,.38),LIME,rnd(-.465,.411))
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
  box(0,height-.103,.06,w,.222,.143,walnut)
  box(0,height-.218,.081,w,.049,.174,0x94704b)
  for(const [u,y,w,h,board,drape] of windows)glazing(g,u,y,w,h,style.trim,board,drape)
}

function floorboards(g){
  const {box,rnd,rod,tri}=g
  const step=(span-.046)/41
  // Sawn fir, staggered butt joints and set nail heads. Fine scores
  // are actual tapered slivers and keep their own silhouette at grazing.
  box(0,-.028,-depth/2,span-.044,.046,depth,gap)
  box(0,-.012,-.031,entry,.028,.062,walnut)
  for(let j=0;j<41;j++){
    const x=(j-20)*step
    for(let a=.011-depth;a<-.067;){
      let b=Math.min(-.062,a+rnd(1.69,3.21))
      if(b>-.631)b=-.062
      const c=blend(0x82532e,0xbb8753,rnd())
      box(x,-.014,(a+b)*.5,step-.004,.036,b-a-.004,c)
      for(const s of [-1,1]){
        const X=x+.058*s
        for(const Z of [a+.043,b-.043])rod([X,.005,Z],[X,.007,Z],.008,iron,IRON,.007,6)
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

export function shell(g,empty){
  const {box,rnd,rod}=g
  const style={
    panel:blend(0x575b4a,0x766345,rnd()),
    trim:blend(0xaf9468,0xc8b489,rnd()),
    wall:blend(0xb49b72,0xdbc295,rnd())
  }
  floorboards(g)
  wall(g.at(0,-depth),span-.02,style,[[-2.56,1.434,1.12,1.543],[0,1.434,1.12,1.543,true],[2.56,1.434,1.12,1.543,false,!empty]])
  wall(g.at(0,-.049,PI),span-.02,style,[-1,1].map(s=>[s*2.047,1.292,1.028,1.482]),true)
  for(const s of [-1,1]){
    wall(g.at((half-.018)*s,-depth/2-.03,-s*PI/2),depth-.019,style,[[-1.373,1.377,1.111,1.48],[1.373,1.377,1.111,1.48]])
    for(const z of [-.164,.12-depth])box(s*(half-.134),height/2-.025,z,.178,height-.044,.19,walnut)
  }
  box(0,height-.001,-depth/2-.023,span-.021,.016,depth-.038,gap)
  const board=(span-.056)/39
  for(let i=0;i<39;i++){
    const x=(i-19)*board
    const shade=blend(0x805234,0xb78654,rnd())
    box(x,height-.031,-depth/2-.024,board-.005,.058,depth-.059,shade)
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
