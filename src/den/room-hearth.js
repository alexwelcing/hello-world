import {TAU,blend,WOOD,IRON,GLAZE,COALS,FLAME,STONE,ENDGRAIN} from './room-mesh.js'

const {sin,cos,PI}=Math
const iron=0x312f2a, rim=0x585248, soot=0x161714, brass=0xab7939, copper=0xa8542a

// Wire guard, chimney, rolled fuel tank and wick. All sizes are related
// to the globe, which is also the origin of the local lighting term.
export function lantern(g,x,y,z,k=1){
  const {arc,rod,lathe}=g
  const profile=(rows,c,m=IRON)=>lathe(x,y,z,rows.map(([h,r])=>[h*k,r*k]),c,m,14)
  profile([[-.284,0],[-.284,.126],[-.263,.137],[-.236,.122],[-.174,.11],[-.138,.054],[-.138,0]],brass)
  profile([[-.257,.139],[-.246,.141]],iron)
  profile([[-.161,.094],[-.137,.103],[-.126,.084]],rim)
  profile([[-.132,.076],[-.098,.11],[-.037,.116],[.037,.089],[.133,.063],[.169,.067]],0xffd785,FLAME)
  profile([[.131,.103],[.15,.115],[.171,.082],[.216,.064],[.229,.079],[.241,0]],iron)
  for(const s of [-1,1]){
    const X=x+s*.139*k
    rod([x+s*.104*k,y-.221*k,z],[X,y+.132*k,z],.013*k,iron,IRON,.012*k,6)
    rod([X,y+.132*k,z],[x+s*.058*k,y+.188*k,z],.013*k,rim,IRON,.01*k,6)
    rod([x+s*.098*k,y-.113*k,z+.055*k],[x-s*.077*k,y+.119*k,z+.062*k],.004*k,iron,IRON,.004*k,4)
    rod([X,y+.116*k,z],[x+s*.17*k,y+.217*k,z],.006*k,iron,IRON,.006*k,4)
  }
  arc(x,y+.217*k,z,.17*k,.184*k,0,PI,.006*k,iron)
}

function kettle(g){
  const {lathe,rod,arc}=g
  const y=1.275,x=.091,z=.109
  lathe(x,y,z,[[0,.15,soot],[.032,.197,0x572d1d],[.112,.221,copper],
    [.209,.181,0x9c5732],[.246,.117,0x535346],[.247,0]],copper,IRON,19)
  lathe(x,y,z,[[.074,.214],[.081,.218],[.088,.217]],brass,IRON,19)
  lathe(x,y,z,[[.246,.127],[.262,.13],[.286,.04],[.288,0]],brass,IRON,22)
  lathe(x,y,z,[[.28,.021],[.307,.038],[.327,.029],[.328,0]],iron,IRON,13)
  rod([x+.128,y+.099,z],[x+.29,y+.173,z],.078,copper,IRON,.043,11)
  rod([x+.29,y+.173,z],[x+.355,y+.288,z],.043,copper,IRON,.027,11)
  rod([x+.351,y+.279,z],[x+.387,y+.305,z],.027,copper,IRON,.035,11)
  rod([x+.387,y+.305,z],[x+.392,y+.307,z],.024,soot,IRON,.024,10)
  arc(x,y+.168,z,.216,.31,0,PI,.013,iron,IRON,17)
  arc(x,y+.168,z,.214,.308,1.076,2.064,.024,0x62412e,WOOD,9)
}

function splitLogs(g){
  const {rnd,box,rod}=g
  box(0,.061,.018,.819,.099,.613,0x543e27)
  for(const s of [-1,1]){
    box(s*.394,.301,0,.045,.582,.594,0x624933,WOOD,-s*.09)
    box(0,.167,.305,.83,.13,.042,0x70553b)
  }
  for(let j=0;j<4;j++)for(let i=0;i<4-j%2;i++){
    const x=-.287+(j%2)*.094+.192*i,y=.192+.172*j,z=rnd(.24,.367)
    const r=rnd(.088,.113)
    rod([x+rnd(-.044,.044),y,-.319],[x,y,z],r,0x533623,WOOD,r*.88,7)
    // The ring coordinate follows the irregular bark line back to the
    // pith. One broad split and a shorter check stop at different rings.
    const hue=blend(0xaa7640,0xc79a66,rnd()),angle=i*2.1+j*1.27
    const point=(a,t,h)=>[x+r*(.074*sin(angle)+t*cos(a)),y+r*t*sin(a),z+h]
    g.cloth(14,2,(s,t)=>point(s*TAU,t*(.749+.046*cos(7*TAU*s)),.007),
      (s,t)=>t===1?blend(hue,0x573522,.39):hue,ENDGRAIN,1,r)
    for(const a of [angle,angle+2.4]){
      g.tri(point(a,a===angle?.11:.42,.009),point(a-.069,.74,.009),point(a+.065,.74,.009),soot)
    }
  }
}

// Cast-iron stove on a brick hearth. The legs, ash pan, knobs, fire
// grate and every joint in the flue are independent 3D silhouettes.
export function hearth(mesh){
  const g=mesh.at(-1.327,-5.405)
  const {box,rod,arc,lathe,rnd}=g
  box(0,.033,0,1.473,.052,1.063,0x483830,STONE)
  for(let j=0;j<4;j++)for(let i=0;i<6;i++)box(-.598+.239*i,.067,-.391+.26*j,.23,.035,.25,
    blend(0x72503c,0xa46c4a,rnd()),STONE)
  box(0,1.303,-.474,1.328,2.49,.116,0x5c5144,STONE)
  for(let j=0;j<20;j++)for(let i=0;i<(j%2?6:5);i++){
    const half=j%2&&(i===0||i===5)
    const X=.257*(i-(j%2?2.5:2))+(half?(i===0?.064:-.064):0)
    const shade=blend(0x623f2f,0x975e3e,rnd())
    box(X,.145+j*.122,-.391,half?.12:.249,.112,.059,blend(shade,soot,.47*Math.max(0,1-Math.abs(X)*2)),STONE,rnd(-.013,.013))
  }
  box(0,2.538,-.391,1.37,.078,.245,0x553f32,STONE)
  // Four spread feet with a rolled lip on the plinth.
  for(const s of [-1,1])for(const t of [-1,1]){
    const foot=[s*.328,.099,t*.29]
    rod(foot,[.267*s,.324,.238*t],.057,iron,IRON,.085,7)
    rod(foot,[foot[0],.133,foot[2]],.082,rim,IRON,.067,8)
  }
  box(0,.299,0,.88,.077,.767,rim,IRON)
  box(0,.352,0,.836,.067,.716,soot,IRON)
  lathe(0,0,0,[[.357,.39],[.408,.408],[.517,.386],[.737,.422],[.928,.395],[1.11,.351],
    [1.13,.387],[1.201,.389],[1.224,.399],[1.235,0]],iron,IRON,24)
  for(const [y,r] of [[.394,.427],[.495,.414],[.961,.4],[1.116,.406],[1.175,.414]]){
    lathe(0,0,0,[[y-.021,r-.027],[y-.01,r],[y+.015,r],[y+.028,r-.026]],rim,IRON,22)
  }
  for(let j=0;j<25;j++){
    const a=j*TAU/25,u=sin(a),v=cos(a)
    if(v>.56)continue
    rod([u*.386,.469,v*.386],[u*.421,.741,v*.421],.016,rim,IRON,.012,4)
    rod([u*.421,.741,v*.421],[u*.373,1.04,v*.373],.012,rim,IRON,.021,4)
  }
  box(0,.466,.41,.533,.117,.092,soot,IRON)
  for(let i=-3;i<=3;i++)box(i*.059,.469,.457,.021,.042,.009,rim,IRON)
  box(0,.729,.362,.704,.481,.132,rim,IRON)
  box(0,.729,.424,.656,.442,.052,soot,IRON)
  box(0,.728,.449,.549,.31,.019,0xf85712,COALS)
  for(let j=-4;j<=4;j++){
    const x=j*.061
    rod([x,.564,.482],[x,.904,.482],.012,iron,IRON,.01,5)
  }
  for(const s of [-1,1]){
    box(0,.727+.165*s,.483,.632,.034,.034,rim,IRON)
    rod([-.326,.72+s*.127-.044,.489],[-.326,.72+s*.127+.044,.489],.028,brass,IRON)
    rod([s*.337,.744,.442],[s*.337,.744,.503],.026,rim,IRON)
  }
  box(.391,.748,.501,.137,.037,.033,brass,IRON,.12)
  arc(0,.884,.483,.291,.079,0,PI,.018,iron)
  // A fluted fan cast into the fire door. Leave the mica clear between
  // the bars, with polished fasteners picking up the light at the ends.
  for(let j=1;j<10;j++){
    const a=PI*j/10
    rod([.088*cos(a),.914,.483],[.262*cos(a),.892+.067*sin(a),.483],.005,rim,IRON,.009,5)
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*.288,y=.727+t*.165
    rod([x,y,.498],[x,y,.509],.014,brass,IRON,.009,7)
  }
  rod([0,1.034,.364],[0,1.034,.441],.07,brass,IRON,.059,18)
  box(0,1.036,.446,.072,.023,.01,soot,IRON)
  // Counterweighted draft shutter under the hob, worn nickel strip,
  // catch with a dark grip and a pair of chipped enamel side brackets.
  for(let j=0;j<5;j++){
    const a=TAU*j/5
    rod([.036*cos(a),1.034+.036*sin(a),.44],[.036*cos(a),1.034+.036*sin(a),.445],
      .011,soot,IRON,.011,5)
  }
  rod([.428,.754,.5],[.498,.761,.5],.027,soot,IRON,.019,6)
  box(0,1.232,0,.95,.081,.826,rim,IRON)
  box(0,1.246,.416,.952,.012,.011,0xb39b78,IRON)
  for(const s of [-1,1]){
    box(s*.4,1.174,.351,.051,.109,.055,iron,IRON)
    rod([s*.4,1.172,.369],[s*.4,1.172,.396],.019,brass,IRON,.016,6)
    for(let m=0;m<6;m++){
      const x=s*(.247+.034*m)
      g.tri([x,1.226,.414],[x+s*.041,1.223,.414],[x+s*.006,1.211,.414],
        m%3?0x90512b:0xb59667,IRON)
    }
  }
  rod([-.153,1.275,.066],[-.153,1.281,.066],.206,soot,IRON,.206,23)
  // A short elbow sends the pipe around the overhead beam.
  const a=[-.211,1.263,-.154],b=[-.211,1.883,-.154],c=[-.309,2.129,.137],d=[-.309,2.976,.137]
  for(const [u,v] of [[a,b],[b,c],[c,d]])rod(u,v,.129,iron,IRON,.129,18)
  for(const [x,y,z] of [a,b,c,d,[-.309,2.579,.137]])rod([x,y-.037,z],[x,y+.036,z],.144,rim,IRON,.144,20)
  // Corrosion follows the rolled joint where the damper enters the flue.
  lathe(-.211,1.549,-.154,[[0,.133],[.031,.132],[.041,.133]],0x774629,IRON,18)
  for(let j=0;j<3;j++)
    rod([-.217,1.576+j*.119,-.031],[-.217,1.576+j*.119,-.011],.011,rim,IRON,.011,5)
  rod([-.211,1.672,-.154],[.019,1.672,-.154],.013,rim,IRON)
  box(.048,1.672,-.154,.076,.048,.03,brass,IRON,.466)
  kettle(g)
  splitLogs(mesh.at(-2.547,-5.371,.11))
}
