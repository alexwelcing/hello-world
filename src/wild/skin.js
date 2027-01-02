// One articulated skin per body in the current band. All coordinates in
// metres, +Z to the snout. A crest changes both profile and moving parts.
// Grounding uses the sockets produced here, including different leg lengths.
import {tailor,sides,ink,linen,ochre} from '../traders/forge.js'

import {frontier,kerchief} from './fauna.js'
import {familyCrown,familyFace,familyBody,familyTail,markings} from './families.js'

const {cos,sin,PI}=Math
const profiles=[
  // hip height, flank width, half length, eye height, forward reach, head width
  [.46,.193,.265,.74,.422,.172], // gaunt, long-backed
  [.39,.298,.272,.587,.483,.243], // high shoulder and low snout
  [.51,.207,.155,.937,.203,.148], // keel and neck
  [.38,.183,.211,.681,.304,.166], // tucked forequarters
  [.674,.204,.31,.984,.443,.151], // stag
  [.296,.237,.302,.442,.449,.183], // badger
  [.666,.177,.172,1.184,.296,.125], // heron
  [.469,.269,.26,.774,.401,.188], // ram
  [.411,.161,.249,.664,.389,.148], // fox
  [.25,.335,.277,.401,.532,.153], // tortoise
  [.472,.249,.129,.862,.133,.241], // owl
  [.502,.188,.281,.703,.37,.188], // lynx
  [.532,.303,.336,.763,.507,.286], // bison
  [.39,.125,.115,.715,.155,.155], // bat
  [.247,.234,.27,.37,.433,.155], // armadillo
  [.427,.119,.167,.952,.315,.194], // mantis
  [.281,.251,.366,.416,.477,.179], // gator
  [.729,.181,.134,1.266,.307,.131], // crane
  [.292,.212,.206,.446,.397,.159], // porcupine
  [.326,.169,.223,.516,.347,.153] // skunk
]

function shade(a,b,f){
  const part=k=>Math.round((a>>k&255)*(1-f)+(b>>k&255)*f)<<k
  return part(16)|part(8)|part(0)
}

// Carved feather, hackle or cheek blade with a light ridge on its edge.
// The width vector is deliberately independent of the direction of growth.
function blade(g,c,d,[x,y,z],[u,v,w],[a,b,t]){
  const p=[x,y,z],q=[u,v,w],mx=.63*x+.37*u,my=.63*y+.37*v,mz=.63*z+.37*w
  const left=[mx+a,my+b,mz+t],right=[mx-a,my-b,mz-t]
  const ridge=[mx,my+.22*(Math.abs(a)+Math.abs(t)),mz+.26*Math.abs(b)]
  g.poly(c,p,left,q,ridge);g.poly(d,p,right,q,ridge)
}
function hook(g,root,knee,point,r,c,d){
  g.rod(c,root,knee,r,r*.66,7)
  g.rod(d,knee,point,r*.72,.0025,7)
}

function crown(g,m){
  const {crest,eye:y,head:z,cheek:w,coat,accent,horn,rust,shade:dark,variation:v}=m
  g.set(2)
  for(const s of sides){
    g.set(2)
    if(familyCrown(g,m,s,blade))continue
    const p=(a,b,c)=>[s*a*w,y+b,z+c]
    if(crest===0){
      for(let i=0;i<6;i++){
        const f=i/5
        blade(g,i%2?accent:rust,i%3?dark:coat,p(.24+.44*f,.095,-.04),
          p(.43+1.06*f,.33-.254*f,-.247-.11*f),[.042*s,.054,.016])
      }
    }else if(crest===1){
      const base=p(.64,.069,-.017),end=p(1.53,.252,-.231)
      hook(g,base,p(1.24,.164,-.083),end,.065,dark,accent)
      hook(g,end,p(1.38,.385,-.176),p(1.14,.47,-.098),.043,rust,horn)
      g.rod(horn,p(1.26,.17,-.101),p(1.31,.186,-.128),.054,.051,7)
    }else if(crest===2){
      const h=.34+.14*v,elbow=p(1.22,.245,-.08)
      hook(g,p(.48,.09,.02),elbow,p(1.67,h,-.199),.052,rust,horn)
      hook(g,elbow,p(1.43,.336,.03),p(1.16,h+.039,.084),.037,accent,horn)
      g.rod(horn,p(.91,.174,-.045),p(.69,h-.051,-.019),.025,.003,5)
    }else{
      // The fan flares outward on a threat, like the two halves of a seed pod.
      g.set(s<0?4:5)
      for(let j=0;j<8;j++){
        const a=-.74+j*.258,r=.388+.028*cos(PI*j)
        const q=p(.42+r*cos(a)/w,.017+r*sin(a),-.171)
        blade(g,j%2?accent:rust,j%2?horn:coat,p(.63,.06,-.05),q,[-s*sin(a)*.068,.068*cos(a),.015])
      }
    }
    if(m.hare&&crest!==2&&crest!==1){
      hook(g,p(.57,.094,.011),p(1.17,.217,.076),p(1.43,.363,.043),.048,dark,horn)
    }
    g.set(2)
  }
}

function skull(g,m){
  const {bird,hare,boar,cheek:w,eye:y,head:z,accent,coat,horn,shade:dark,rust,variation:v}=m
  const nose=bird?.364:hare||m.lynx?.212:boar?.348:m.tortoise?.237:m.fox?.309:.328
  g.set(2)
  g.loft((_,a,row)=>[dark,coat,coat,coat,rust][row],
    [[y-.155,.51*w,.086,z+.02],[y-.093,w,.183,z+.014],[y+.027,w,.169,z],
      [y+.103,w*.86,.122,z-.026],[y+.149,.4*w,.084,z-.037]],11)
  if(m.heron){
    g.rod(horn,[0,y-.035,z+.101],[0,y-.031,z+.633],.062,.002,6)
    g.set(3)
    g.rod(ochre,[0,y-.069,z+.115],[0,y-.042,z+.591],.048,.002,5)
  }else if(m.owl){
    hook(g,[0,y-.028,z+.167],[0,y-.061,z+.231],[0,y-.153,z+.218],.046,horn,ink)
  }else if(bird){
    // Hooked upper bill, slate gape and nostril cuts.
    g.loft(rust,[[y-.076,.094,.105,z+.197],[y-.045,.104,.129,z+.195],[y+.021,.067,.108,z+.147]],8)
    hook(g,[0,y-.042,z+.239],[0,y-.081,z+.32],[0,y-.181,z+nose],.065,horn,ink)
    g.set(3)
    g.loft(ochre,[[y-.142,.055,.051,z+.153],[y-.092,.083,.104,z+.177]],7)
  }else{
    const wide=boar?.159:hare||m.fox||m.lynx?.081:.107
    g.loft(boar?rust:coat,[[y-.112,.78*wide,.099,z+nose-.145],[y-.049,wide,.136,z+nose-.133],
      [y+.005,wide*.89,.134,z+nose-.151],[y+.053,wide*.87,.08,z+.091]],9)
    g.oval(boar?0x713e37:ink,0,y-.05,z+nose-.012,wide*.92,boar?.091:.053,.055,9,4)
    g.set(3)
    g.loft(dark,[[y-.167,.48*wide,.078,z+nose-.178],[y-.127,.86*wide,.124,z+nose-.145],
      [y-.099,.86*wide,.132,z+nose-.143]],8)
    g.set(2)
    for(const s of sides){
      g.oval(boar?ink:rust,s*.49*wide,y-.047,z+nose+.033,.018,.014,.008,5,3)
      if(boar){
        hook(g,[s*.097,y-.134,z+.201],[s*.205,y-.068,z+.282],[s*.211,y+.128,z+.275],.052,linen,horn)
        g.rod(horn,[s*.081,y-.14,z+.256],[s*.122,y-.205,z+.359],.028,.002)
      }else{
        g.rod(horn,[s*.75*wide,y-.083,z+nose-.059],[s*.61*wide,y-.209,z+nose-.034],.032,.003)
        g.rod(linen,[s*.795*wide,y-.086,z+nose-.14],[s*.66*wide,y-.166,z+nose-.125],.019,.004,4)
      }
    }
  }
  for(const s of sides){
    const p=(x,h,f)=>[s*w*x,y+h,z+f]
    g.set(2)
    familyFace(g,m,s,blade)
    if(m.owl)continue
    // Cheek guard below the eye, ring of soot and a heavy swept upper lid.
    blade(g,horn,rust,p(.52,-.046,.136),p(1.47,-.12,-.136),[s*.037,.047,-.012])
    const size=hare?.059:bird?.054:boar?.049:.05
    g.medallion(s*w*.747,y+.012,z+.117,size*1.28,size,s*.77,-s*.22,
      [[1.36,-.018,dark],[1.23,.005,ink],[.94,.019,ink],[0,.02,ink]],10)
    g.medallion(s*w*.747,y+.012,z+.117,size*1.19,size*.9,s*.77,-s*.22,
      [[1,.022,ink],[.67,.036,ink],[0,.042,ink]],10,1)
    g.rod(accent,p(.36,.031,.163),p(1.06,.097,.067),.031,.041,6)
    blade(g,accent,rust,p(.85,.062,.085),p(1.58,.118,-.089),[s*.033,.042,.01])
    if(bird&&!m.heron){
      g.oval(ink,s*.069,y-.024,z+.249,.019,.012,.019,5,3)
    }
    g.set(s<0?4:5)
    if(m.tortoise||m.ram||m.heron)continue
    const h=hare?.51+.129*v:boar?.136:m.badger?.069:m.lynx?.246:m.fox?.301:.198
    const tip=bird?p(1.23,h+.039,-.296):p(hare?1.71:1.28,h+.111,-.105-.059*v)
    const front=p(.57,.051,.04),back=p(.872,.035,-.148),rim=p(1.31,.083,-.014)
    g.poly(dark,front,tip,back,rim)
    g.poly(coat,rim,tip,back)
    g.poly(accent,front,tip,rim)
    g.poly(horn,p(.89,.126,.014),tip,p(1.11,.12,-.003))
    if(m.lynx||m.fox){
      g.rod(coat,p(.77,.039,-.028),tip,.091,.026,6)
      blade(g,horn,accent,p(.63,.102,.068),tip,[.046*s,.018,.027])
      g.rod(ink,tip,[tip[0]+.03*s,tip[1]+(m.lynx?.128:.057),tip[2]-.065],.027,.002,4)
    }
    if(hare){
      const t=p(1.23,h*.61,-.04)
      g.rod(dark,p(.86,.055,-.04),t,.07,.086,7)
      g.rod(coat,t,tip,.086,.009,7)
      blade(g,accent,horn,p(.95,.124,.038),[tip[0],tip[1]-.04,tip[2]+.021],[.071*s,0,.04])
    }
  }
  // A blaze between the eyes breaks up the forehead, the largest plane
  // seen from above. Feather shafts lead back into the raised mane.
  g.set(2)
  if(!m.badger&&!m.tortoise&&!m.owl)for(let j=-2;j<=2;j++){
    const a=j*.23
    const tip=[w*a*1.57,y+.207+.079*cos(a*5),z-.152-.035*v]
    blade(g,j%2?accent:rust,j%2?dark:horn,[w*a,y+.105,z+.04],tip,[w*.254,.017,0])
    g.poly(j%2?accent:rust,[w*(a-.117),y+.113,z+.069],
      [w*a,y+.012+.083*Math.abs(a),z+.174-.048*a*a],[w*(a+.132),y+.107,z+.078])
  }
  crown(g,m)
}

function mantle(g,m){
  const {width:w,hip:y,length:l,head:z,eye:t,coat,accent,horn,rust,shade:dark,boar,hound,hare,bird,variation:v}=m
  if(familyBody(g,m,blade))return
  const h=boar?.354:m.ram?.327:m.badger?.188:.238
  g.set(0)
  g.loft((_,a,i)=>[dark,rust,coat,coat,dark][i],[
    [y-.151,w*.62,l+.054,-.01],[y-.061,w,l+.15,0],[y+.073,w*1.09,l+.166,.024],
    [y+h*.72,w*.859,l+.036,.01],[y+h,w*.38,l*.74,.008]],12)
  g.set(1)
  g.rod(coat,[0,y+.053,.38*l],[0,t-.048,z-.04],w,w*.66,9)
  // Collar locks alternate value, following the tilt of the throat.
  for(const s of sides){
    for(let j=0;j<7;j++){
      const u=j/6,top=y+.06+u*(t-y-.091),at=l*.61+(z-l*.61-.056)*u
      const spread=w*(1-.31*u)
      blade(g,j%2?rust:accent,j%3?dark:coat,[s*spread*.32,top+.098,at+.093],
        [s*(spread+.095),top-.117,at-.04],[s*.048,.014,.082])
    }
    for(let j=0;j<5;j++){
      const a=j/5
      blade(g,j%2?dark:rust,j%2?coat:accent,[s*w*.4,y+.163,l*.42],
        [s*(w+.068)*(.11+a),y-.213+.086*a,l+.13-.14*a],[s*.049,.059,.062])
    }
    g.set(0)
    if(!bird){
      // Flank stripes taper as they reach the belly.
      for(let j=0;j<5;j++){
        const u=.26-.112*j
        g.poly(j%2?accent:rust,[s*w*.76,y+.72*h,u-.069],
          [s*w*1.13,y+.076,u+.041],[s*w*.97,y-.078,u-.043],[s*w*1.079,y+.074,u-.068])
      }
    }
    g.set(1)
  }
  if(boar){
    // Four overlapping shell plates forming a shoulder shield.
    g.set(0)
    for(let j=0;j<4;j++){
      const q=.213-j*.144,rad=1-.063*j
      const at=(a,b,dy)=>{
        const angle=PI*a/8
        return [w*1.19*rad*cos(angle),y+.049+(.31+.047*b)*rad*sin(angle)+dy,q-.158*b]
      }
      for(let k=0;k<8;k++){
        g.poly(k%3?rust:coat,at(k,0,0),at(k+1,0,0),at(k+1,1,0),at(k,1,0))
        g.poly(horn,at(k,1,0),at(k+1,1,0),at(k+1,1,-.023),at(k,1,-.023))
      }
      g.rod(accent,[0,y+.231,q-.082],[0,y+.453-.033*j,q-.179],.085,.005,5)
    }
  }else if(hound||hare){
    g.set(0)
    for(let j=0;j<8;j++){
      const a=j/7,at=.258-.49*a,k=y+.19-.06*a
      blade(g,j%2?accent:rust,j%3?dark:horn,[0,k,at],[0,k+.227-.115*a+.049*v,at-.113],[.068,.008,.038])
    }
  }
}

function wings(g,m){
  const {hip:h,accent,shade:dark,coat,rust,horn}=m
  for(const s of sides){
    const i=+(s>0)
    g.set(21+i)
    g.rod(coat,[s*.117,h+.141,.086],[s*.422,h+.136,-.151],.144,.071,7)
    for(let j=0;j<7;j++){
      const u=j/6
      blade(g,j%2?dark:coat,j%2?rust:accent,[s*(.081+.178*u),h+.194,.027],
        [s*(.211+.314*u),h+.024,-.475+.158*u],[s*.063,.026,.01])
    }
    g.set(23+i)
    for(let j=0;j<10;j++){
      const u=j/9
      const start=[s*(.302+.127*u),h+.136,-.104]
      const end=[s*(.293+.568*u),h+.051-.102*sin(PI*u)+.071*u,-.754+.11*u+.232*u*u]
      blade(g,j%3?dark:rust,j%2?coat:accent,start,end,[s*.093,.013,.042])
      blade(g,j%2?accent:rust,j%3?horn:coat,start,
        [s*(.337+.363*u),h+.115,-.486+.221*u],[s*.082,.037,.039])
    }
  }
}

function tail(g,m){
  const {hip:h,length:l,accent,rust,coat,horn,shade:dark,variation:v}=m
  const root=[0,h+.074,-l],end=[0,h+.125,-l-.246]
  g.set(18)
  if(familyTail(g,m,root,end,blade))return
  if(m.hare){
    g.oval(horn,0,h+.121,-l-.181,.126,.144,.177)
    for(const s of sides)blade(g,coat,rust,root,[.113*s,h+.07,-l-.324],[s*.059,.092,.008])
  }else if(m.bird){
    for(let j=-4;j<=4;j++){
      const a=j*.21
      blade(g,j%2?dark:coat,j%3?accent:horn,root,
        [.476*sin(a),h+.091-.133*cos(a),-l-.681*cos(a)],[.099,.039,-.033])
    }
  }else{
    g.rod(coat,root,end,.092,.059,7)
    const tip=[0,h+.208,-l-.469]
    g.set(19)
    g.rod(dark,end,tip,.063,.036,7)
    g.set(20)
    g.rod(rust,tip,[0,h+.246,-l-.627],.071,.01,6)
    for(let j=-2;j<=2;j++){
      const u=j*.55
      blade(g,j%2?accent:rust,j%2?coat:horn,tip,
        [.121*sin(u),h+.303+.099*sin(u),-l-.586-.202*v*cos(u)],[.061,.036,0])
    }
  }
}

function paws(g,m){
  const {hip:h,width:w,length:l,accent,coat,horn,rust,shade:dark}=m
  const legs=[]
  for(let i=0;i<(m.bird?2:4);i++){
    const s=i%2?1:-1,rear=i<2
    const x=w*(m.tortoise?.94:rear?.813:.87)*s,z=m.bird?0:rear?-l:l
    const thick=m.bison?.124:m.mantis?.044:m.gator?.088:m.crane?.042:m.boar||m.tortoise?.112:m.heron?.044:m.bird||m.stag?.061:
      m.hare&&rear?.118:m.badger||m.ram?.096:.079
    const flex=m.bird?.162:(rear?1:-1)*(m.tortoise||m.badger?.084:m.stag?.151:.117)
    const top=[x,h+.008,z],knee=[x,h*.57,z+flex],foot=[x,.074,z]
    if(m.mantis||m.gator){
      knee[0]+=s*(m.mantis?.206:.096)
      foot[0]+=s*(m.mantis?.277:.111)
      foot[2]+=rear?-.079:.084
    }
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
    legs.push({top,knee,foot,upper:distance(top,knee),lower:distance(knee,foot)})
    g.set(6+i)
    g.oval(coat,x,h+.006,z,thick*1.21,thick*1.49,thick*1.46,7,4)
    g.rod(m.bird?dark:coat,top,knee,thick,thick*.66,7)
    g.set(10+i)
    g.rod(m.bird?accent:dark,knee,foot,thick*.601,m.heron?.024:thick*.473,6)
    g.oval(m.bird?rust:accent,...knee,thick*.71,thick*.68,thick*.71,7,3)
    g.set(14+i)
    const size=m.hare&&rear?.143:m.boar?.093:.079
    const px=foot[0],pz=foot[2]
    g.oval(dark,px,.066,pz+size*.41,thick*.82,.067,size,7,4)
    if(m.badger||m.tortoise){
      g.oval(m.badger?rust:coat,x,.069,z+.095,.111,.064,.099,8,4)
    }
    if(m.hoof){
      for(const side of sides){
        const u=x+side*.043
        g.loft(ink,[[.009,.042,.078,z+.072,u],[.071,.036,.054,z+.081,u]],5)
        g.rod(horn,[u,.072,z+.091],[u,.026,z+.168],.031,.005,4)
      }
    }else for(let k=-1;k<=1;k++){
      const u=px+.033*k,t=pz+size+(m.badger||m.armadillo?.056:0)
      hook(g,[u,.054,t-.012],[u+.018*k,.068,t+.038],[u+.031*k,.013,t+.097-.027*k*k],.023,m.bird?ochre:rust,horn)
    }
  }
  return legs
}

export function skin(card,variant,guest=false){
  const [hip,width,length,eye,head,cheek]=profiles[card.body]
  const v=variant*.001
  const m={...card,hip,width:width*(.947+.106*v),length,eye,head,cheek,variation:v,
    hound:card.body===0,boar:card.body===1,bird:[2,6,10,13,17].includes(card.body),hare:card.body===3,
    stag:card.body===4,badger:card.body===5,heron:card.body===6,ram:card.body===7,
    fox:card.body===8,tortoise:card.body===9,owl:card.body===10,lynx:card.body===11,
    bison:card.body===12,bat:card.body===13,armadillo:card.body===14,mantis:card.body===15,
    gator:card.body===16,crane:card.body===17,porcupine:card.body===18,skunk:card.body===19,
    hoof:[1,4,7,12].includes(card.body),guest,
    rust:shade(card.coat,card.accent,.57),shade:shade(card.coat,ink,.55)}
  const g=tailor(card.id*1000+variant)
  if(card.body>=12)frontier(g,m,blade)
  else{
    mantle(g,m)
    skull(g,m)
    tail(g,m)
  }
  if(m.bird&&!m.bat)wings(g,m)
  if(guest)kerchief(g,m,blade)
  const legs=paws(g,m),geometry=g.finish()
  markings(geometry,m)
  return {m,legs,geometry}
}
