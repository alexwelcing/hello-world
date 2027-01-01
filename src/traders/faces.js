// Each face is cut in profile as well as in elevation. Muzzle, lid, eye,
// whiskers and beak can turn past the viewer without swapping a texture.
import {J,bone,sides,ink,brass,glint,linen,leather,ochre,oxblood} from './forge.js'
const {sin,cos,PI,abs}=Math
const down=0xffe4b1,smoke=0x463831,buff=0xb59a72,mahogany=0x673f30
const spruce=0x34534b,reed=0x637061,dark=0x172f2c
export function badge(g,x,y,z,r,yaw=0){
  g.medallion(x,y,z,r,r,yaw,0,[[1,0,ink],[.85,.006,brass],[.66,.011,0xb4773d],[.39,.013,ink],[.22,.016,glint],[0,.017,brass]],8)
}
function eye(g,s,id){
  const owl=id===2
  const x=[.169,.164,.157][id]*s,y=[1.611,1.618,1.655][id],z=[.313,.29,.318][id]
  const w=[.098,.087,.108][id],h=[.067,.068,.093][id]
  const yaw=s*(owl?.22:.47),roll=s*(owl?.28:.19)
  const brow=[ink,0x4b2a21,0x714120][id]
  g.medallion(x,y,z,w*1.27,h*1.38,yaw,roll,
    [[1,-.022,brow],[.83,.003,ink],[.61,.011,0x160f0d],[0,.019,ink]])
  g.medallion(x,y,z,w,h,yaw,roll,[[1,.008,ink],[.75,.03,ink],[.45,.04,ink],[0,.045,ink]],12,1)
  g.rod(brow,[x-s*w,y+h*.41,z+.043],[x+s*w*.52,y+h*1.12,z+.006],.019,.032)
  g.rod(brow,[x+s*w*.52,y+h*1.12,z+.006],[x+s*w*1.5,y+h*1.46,z-.061],.032,.004)
  g.rod(owl?0xc49460:buff,[x-s*w*.66,y-h,z+.03],[x+s*w*.56,y-h*.79,z-.005],.006,.003,4)
}
function muzzle(g,id){
  const hare=id===1,k=hare?.86:1,z=hare?.447:.504
  const [light,mid,fleck]=hare?[linen,0xd4a26b,mahogany]:[down,0xc8ae84,smoke]
  g.set(J.jaw)
  g.oval(ink,0,1.396,.307*k,.174,.07,.166*k,10)
  g.oval(mid,0,1.38,.308*k,.135,.056,.147*k,10)
  if(hare)for(const s of sides)g.box(glint,.023*s,1.411,.404,.042,.063,.04)
  g.set(J.head)
  // A wedge-shaped bridge, with a narrow stripe above each muzzle.
  g.loft(light,[[1.426,.12,.097,z-.075],[1.466,.153,.136,z-.115],[1.535,.129,.107,z-.151],[1.64,.067,.084,.243],[1.748,.049,.04,.212]],10)
  for(const s of sides){
    const a=s*.083
    g.oval(light,a,1.452,z-.098,.128,.063,.116,10,5,s*.09)
    g.rod(ink,[0,1.413,z-.002],[s*.102,1.404,z-.026],.011,.006,5)
    g.rod(ink,[s*.102,1.404,z-.026],[s*.196,1.43,z-.093],.006,.002,5)
    for(let j=0;j<3;j++){
      const start=[s*(.11+j*.018),1.451+j*.013,z-.009-j*.011]
      g.rod(fleck,start,[s*(.349+.033*(j%2)),1.411+.052*j,z-.098-j*.037],.004,.0008,4)
    }
  }
  g.loft(hare?0x552d24:0x211b19,[
    [1.442,.033,.033,z+.001],[1.479,.087,.055,z+.007],[1.52,.095,.044,z+.004],[1.539,.054,.03,z-.01]
  ],8)
  g.rod(0xb8a181,[-.062,1.515,z+.044],[.017,1.516,z+.051],.007,.003,5)
  for(const s of sides)g.oval(0x140e0c,.053*s,1.486,z+.049,.018,.01,.009,6,3,s*.47)
}
function cheeks(g,id){
  const hare=id===1
  for(const s of sides){
    const light=hare?0xf0d096:down
    g.oval(light,.219*s,1.458,.215,.154,.09,.098,10,5,.24*s)
    // Guard hairs built as tapered solids along the cheek line.
    for(let j=0;j<5;j++){
      const y=1.536-.038*j,x=.234+.05*sin(j*.7)
      const tip=.398+.034*sin(j*.9)-.013*j
      const color=[buff,light,hare?0xd49555:linen,light,hare?0xaf683b:buff][j]
      g.rod(color,[s*x,y,.19],[s*tip,y-.07-.018*(j%2),.1],.079,.003,6)
      g.rod(j%2?0xab8455:light,[s*(x-.043),y+.002,.288-.008*j],[s*(tip-.016),y-.038,.184],.021,.001,4)
    }
    g.rod(hare?0x6a402a:ink,[.33*s,1.617,.136],[.434*s,1.488,.007],.084,.007,6)
    g.rod(hare?0x8e572e:smoke,[.32*s,1.521,.102],[.45*s,1.399,-.012],.097,.005,6)
  }
}
function badger(g){
  g.set(J.head)
  g.loft(0x382d29,[[1.299,.141,.142],[1.365,.294,.249],[1.536,.384,.31],[1.677,.353,.301],[1.809,.297,.249],[1.868,.173,.151]],16)
  cheeks(g,0)
  for(const s of sides){
    // Black stripes sweep around the outer socket and toward the nape.
    g.oval(ink,.225*s,1.599,.188,.184,.121,.127,12,6,.125*s)
    g.rod(ink,[.163*s,1.621,.254],[.059*s,1.51,.426],.069,.036,7)
    g.rod(ink,[.165*s,1.636,.256],[.318*s,1.741,.077],.107,.082,8)
    g.set(bone(J.ear,s))
    g.oval(ink,.33*s,1.766,-.123,.112,.124,.074,10,5,-s*.44)
    g.oval(buff,.344*s,1.775,-.079,.081,.096,.038,8,5,-s*.44)
    g.oval(smoke,.348*s,1.78,-.055,.057,.067,.024)
    g.set(J.head)
    eye(g,s,0)
  }
  g.loft(linen,[[1.571,.093,.038,.311],[1.673,.069,.048,.285],[1.781,.099,.05,.225],[1.851,.08,.04,.154]],9)
  muzzle(g,0)
  // Cracked green peak. Offset the high side and turn each of the
  // radial seams up into the crown to give the cap a broken-in tilt.
  const tilt=([x,y,z])=>[x,y-.09*x-.036*z,z]
  g.loft(dark,[[1.752,.357,.313],[1.812,.375,.342],[1.844,.4,.35]],16,tilt)
  g.loft(spruce,[[1.815,.384,.339],[1.884,.443,.368],[1.96,.39,.322,-.025,-.032],[2.024,.234,.204,-.064,-.045],[2.035,.141,.124,-.07,-.051]],16,tilt)
  g.loft(reed,[[1.873,.444,.37],[1.888,.443,.37]],16,tilt)
  g.loft(0xa27945,[[1.788,.376,.338],[1.804,.377,.345]],16,tilt)
  for(const j of [-2,0,2]){
    const u=j*.48
    g.rod(reed,tilt([.435*sin(u),1.882,.367*cos(u)]),tilt([.384*sin(u)-.032,1.961,.322*cos(u)-.019]),.007,.005,5)
    g.rod(reed,tilt([.384*sin(u)-.032,1.961,.322*cos(u)-.019]),tilt([-.045,2.045,-.06]),.006,.002,5)
  }
  const curve=p=>[p[0],p[1]-.092*p[0]-.45*p[0]**2+.118*p[2],p[2]]
  g.loft(ink,[[1.731,.352,.233,.299],[1.756,.352,.233,.299]],16,curve)
  g.loft(spruce,[[1.751,.35,.233,.299],[1.768,.338,.226,.3]],16,curve)
  g.rod(reed,curve([-.215,1.772,.476]),curve([-.051,1.771,.525]),.006,.004)
  badge(g,-.015,1.861,.354,.05)
  for(const s of sides)badge(g,.342*s,1.792-.032*s,.151,.036,s*1.26)
}
function hare(g){
  g.set(J.head)
  g.loft(0xa06539,[[1.312,.134,.154],[1.412,.258,.264],[1.538,.334,.298],[1.696,.318,.266],[1.799,.272,.231],[1.878,.138,.159]],14)
  cheeks(g,1)
  for(const s of sides){
    g.set(bone(J.ear,s))
    // Flat inner bowl of each ear is rolled into the dark velvet edge.
    const top=s<0?2.394:2.462
    const shape=([x,y,z])=>[x+s*(.146+.31*(y-1.79)+.15*(y-1.79)**2),y,z-.084-.178*(y-1.79)]
    g.loft(0x502e21,[[1.77,.062,.074],[1.937,.088,.072],[2.127,.126,.07],[top-.116,.109,.055],[top-.024,.059,.033],[top,.015,.02]],10,shape)
    g.loft(0xc07a42,[[1.814,.059,.061,.019],[2.044,.082,.061,.019],[2.163,.106,.054,.028],[top-.105,.08,.043,.027],[top-.045,.038,.027,.019]],10,shape)
    g.loft(oxblood,[[1.891,.022,.016,.077],[2.122,.065,.026,.064],[top-.109,.051,.02,.058],[top-.066,.009,.016,.051]],8,shape)
    g.rod(0xe3aa67,shape([-.072,2.09,.071]),shape([-.055,top-.106,.066]),.009,.003,5)
    g.set(J.head)
    g.rod(mahogany,[s*.183,1.59,.215],[s*.284,1.709,.097],.12,.09,8)
    g.rod(0x61341c,[s*.127,1.592,.265],[s*.058,1.525,.36],.042,.028)
    g.rod(linen,[s*.062,1.681,.274],[s*.262,1.72,.146],.021,.026)
    eye(g,s,1)
  }
  muzzle(g,1)
  // The brass rims are raised sockets with a recessed blue glass dome.
  g.loft(leather,[[1.736,.306,.264],[1.827,.266,.237]],14,([x,y,z])=>[x,y+.126*z,z])
  for(const s of sides){
    const a=s*.36
    g.medallion(.136*s,1.853,.236,.131,.123,a,0,
      [[1,-.098,ink],[1,.015,leather],[.937,.036,brass],[.805,.042,0xe3a86b],[.762,.042,0x493929],
        [.712,.036,ink],[.682,.043,0x45575a],[.458,.061,0x5d7472],[0,.075,0x314245]],16,2)
    g.rod(glint,[s*.136-.051,1.852,.307+s*.018],[s*.136+.023,1.902,.303-s*.008],.007,.003,5)
    g.rod(brass,[s*.136,1.848,.313],[s*.136+.05,1.885,.304-s*.016],.004,.001,4)
    badge(g,s*.285,1.797,.122,.033,s*1.18)
  }
  g.rod(ink,[-.054,1.851,.251],[.054,1.851,.251],.025)
}
function owl(g){
  g.set(J.head)
  const umber=0x603c2c
  g.loft(0x543724,[[1.278,.18,.171],[1.434,.337,.254],[1.585,.41,.291],[1.831,.398,.276],[1.969,.289,.221],[2.042,.141,.097]],16)
  // A barn owl's heart-shaped feather disk curves around both temples.
  // Build one concave central keel and sweep successive feather rings out.
  const outline=[],n=44
  for(let i=0;i<n;i++){
    const a=2*PI*i/n,c=cos(a)
    outline.push([.386*sin(a)*(1+.31*c),.318*c+.081*abs(sin(2*a))-(c>0?.082*Math.pow(c,16):0)])
  }
  function fan(r,d,col,jitter){
    const band=[]
    for(let i=0;i<n;i++){
      const [x,y]=outline[i],scale=r+(i%2?0:jitter)
      band.push([scale*x,1.651+scale*y,d-.42*x*x*scale-.33*y*y*scale])
    }
    if(prev)for(let i=0;i<n;i++){
      const j=(i+1)%n
      g.poly(Array.isArray(col)?col[i%col.length]:col,prev[i],prev[j],band[j],band[i])
    }
    prev=band
  }
  let prev
  fan(.001,.378,linen,0)
  fan(.54,.347,down,.01)
  fan(.71,.33,[linen,down,down,linen],.049)
  fan(.815,.314,[0xe6bd86,0xe7c58c,linen],.044)
  fan(.863,.309,0xd69c61,.015)
  fan(.906,.31,umber,.004)
  fan(1,.276,[0x754529,0xac6840,0x634736],.064)
  fan(1.035,.19,smoke,.034)
  for(const s of sides){
    for(let i=0;i<4;i++){
      const x=.313-.039*i,y=1.567-.055*i
      g.rod(i%2?0xc18a51:0x944d2a,[x*s,y,.253],[s*(x-.02),y-.061,.234],.013,.002,4)
    }
    g.rod(0xb1875a,[s*.075,1.672,.333],[s*.284,1.817,.252],.054,.007,8)
    eye(g,s,2)
    g.rod(0xbd7d42,[s*.048,1.684,.365],[s*.269,1.839,.285],.013,.003)
    g.rod(ochre,[s*.01,1.868,.302],[s*.185,1.974,.186],.028,.016)
    g.rod(0x895a38,[s*.316,1.898,.03],[s*.395,1.991,-.086],.081,.004,7)
  }
  g.set(J.jaw)
  g.loft(ink,[[1.436,.016,.028,.398],[1.534,.063,.052,.384],[1.559,.047,.049,.37]],7)
  g.set(J.head)
  g.loft(0x99542f,[[1.455,.009,.009,.473],[1.535,.049,.05,.438],[1.586,.078,.071,.397],[1.636,.034,.037,.35]],8)
  g.poly(brass,[-.066,1.59,.424],[0,1.647,.373],[0,1.585,.475],[-.026,1.549,.47])
  g.rod(glint,[0,1.601,.472],[0,1.478,.485],.007,.002,5)
}
export function face(g,id){[badger,hare,owl][id](g)}
