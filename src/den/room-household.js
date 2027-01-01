import {TAU,blend,WOOD,PAINT,IRON,GLAZE,CLOTH,QUILT,FLAME} from './room-mesh.js'
import {lantern} from './room-hearth.js'

const {sin,cos,PI,abs}=Math
const dark=0x513829,oak=0x87633b,sapwood=0xb88a4c,iron=0x37332b,brass=0xab7e40
const cotton=0xcdb999,flax=0xad8c55,red=0x8f402e,green=0x39565b

function chair(g){
  const {rod,box,lathe,tri}=g
  for(const s of [-1,1]){
    rod([.22*s,.016,.192],[.183*s,.479,.163],.031,dark,WOOD,.033,6)
    rod([.214*s,.019,-.191],[.212*s,1.019,-.254],.031,dark,WOOD,.026,6)
    rod([.202*s,.198,-.215],[.202*s,.198,.179],.017,oak,WOOD,.017,5)
    box(0,.477,-.121*s,.496,.055,.236,oak)
    lathe(.211*s,1.018,-.254,[[0,.031],[.048,.046],[.078,.019],[.083,0]],oak,WOOD,8)
  }
  rod([-.198,.209,.182],[.198,.209,.182],.02,dark,WOOD,.02,6)
  for(let j=-2;j<=2;j++)rod([j*.067,.478,-.207],[j*.067,1.028,-.253],.013,oak,WOOD,.013,5)
  box(0,1.007,-.245,.429,.096,.042,oak)
  for(const s of [-1,1]){
    tri([0,1.034,-.222],[0,.979,-.222],[s*.044,1.004,-.222],dark)
    tri([s*.048,1.007,-.222],[s*.103,1.012,-.222],[s*.158,1.006,-.222],sapwood)
    tri([s*.239,.505,.181],[s*.19,.505,.201],[s*.121,.505,.19],sapwood)
  }
  box(0,.899,-.239,.426,.042,.034,dark)
}

// Table mill with a turned hopper, shoulder crank, sliding drawer and
// iron strap. Small screen details share the same mesh as the furniture.
function coffeeMill(g){
  const {box,rod,lathe}=g
  box(0,.96,0,.218,.183,.206,oak)
  box(0,.887,0,.251,.033,.223,dark)
  box(0,.961,.107,.182,.083,.016,dark)
  box(0,.961,.123,.169,.071,.017,0xb8723c)
  rod([0,.96,.13],[0,.96,.156],.016,brass,IRON,.024,7)
  box(0,1.05,0,.236,.031,.227,sapwood)
  lathe(0,1.065,0,[[0,.1],[.018,.097],[.053,.072],[.071,.036],[.076,0]],iron,IRON,12)
  lathe(0,1.078,0,[[0,.101],[.013,.098]],brass,IRON,12)
  rod([0,1.102,0],[0,1.18,0],.019,iron,IRON,.013,6)
  rod([0,1.176,0],[.177,1.19,-.071],.013,brass,IRON,.01,5)
  lathe(.177,1.177,-.071,[[0,.014],[.048,.023],[.074,.018],[.079,0]],dark,WOOD,8)
}

function table(g){
  const {box,rod,lathe}=g
  for(const s of [-1,1])for(const t of [-1,1]){
    rod([.759*s,.017,.309*t],[.759*s,.841,.309*t],.044,dark,WOOD,.061,7)
    rod([.759*s,.572,.309*t],[.759*s,.735,.309*t],.066,oak,WOOD,.066,7)
    if(t===1)box(0,.747,.311*s,1.536,.117,.044,dark)
  }
  for(let j=-2;j<=2;j++)box(0,.836,j*.16,1.787,.059,.155,blend(oak,sapwood,g.rnd()))
  coffeeMill(g.at(-.622,-.105,-.126))
  // Cotton gingham draped over the table. The weft fades before the
  // warp along the lower hem. Let the coloured threads cross in relief.
  const check=(u,v)=>[-.219+.623*u,.871-.303*Math.max(0,(v-.72)/.28)+.005*sin(19*u),
    -.366+.781*Math.min(v/.72,1)+.013*cos(17*u)]
  for(let j=0;j<14;j++)for(let i=0;i<9;i++){
    const c=(i%2&&j%2)?0x962e1e:(i+j)%2?0xc5805c:0xefd69e
    g.quad(check(i/9,j/14),check((i+1)/9,j/14),check((i+1)/9,(j+1)/14),
      check(i/9,(j+1)/14),j===13?red:c,CLOTH,.069,.077)
  }
  lathe(.318,.88,.011,[[0,.128],[.026,.154],[.162,.226],[.171,.211],[.036,.11],[.034,0]],green)
  lathe(.318,1.041,.011,[[0,.228],[.01,.214]],cotton,GLAZE,16)
  for(let i=0;i<4;i++){
    const a=i*2.39
    lathe(.31+.099*sin(a),1.003+.043*(i%2),.011+.099*cos(a),
      [[-.06,.019],[-.042,.057],[.017,.069],[.056,.048],[.047,0]],i%2?red:0xa97a35,GLAZE,10)
  }
  lathe(-.177,.88,.111,[[0,.076],[.014,.156],[.049,.168],[.05,.146],[.032,.102],[.026,0]],cotton,GLAZE,15)
  lathe(-.177,.919,.111,[[0,.166],[.013,.169],[.015,.153]],green,GLAZE,15)
}

// Tucked foot end, a rolled pillow and a quilt draped over the near rail.
// Fold heights soften at the sewn borders, catching a little sill light.
function bed(g){
  const {box,rod,lathe,cloth}=g
  const bar=(a,b,r)=>rod(a,b,r,iron,IRON,r,5)
  box(0,.342,0,1.307,.109,2.196,dark)
  box(0,.474,0,1.288,.222,2.167,cotton,CLOTH)
  for(const s of [-1,1]){
    const z=1.113*s,h=s<0?1.251:.853
    for(const t of [-1,1]){
      const x=.65*t
      bar([x,.014,z],[x,h,z],.033)
      lathe(x,h,z,[[0,.03],[.029,.061],[.081,.049],[.106,0]],brass,IRON,9)
    }
    for(let j=-4;j<=4;j++){
      bar([j*.125,.387,z],[j*.125,h-.056+.079*cos(j*.49),z],.016)
      if(j%2===0)bar([j*.125,h-.192,z],[j*.125,h-.125,z],.024)
    }
    bar([-.643,h-.16,z],[.643,h-.16,z],.023)
    let from=[-.65,h-.098,z]
    for(let j=1;j<=12;j++){
      const end=[.65*(j/6-1),h-.099+.113*sin(j*PI/12),z]
      bar(from,end,.028)
      from=end
    }
  }
  cloth(16,10,(u,v)=>{
    const a=sin(PI*u),b=sin(PI*v)
    return [(u-.5)*1.012,.61+.174*(a*b)**.42+.026*sin(u*17)*b,-.994+.464*v+.079*(u-.5)]
  },cotton,CLOTH,1.06,.5)
  cloth(36,25,(u,v)=>{
    const x=1.989*(u-.5),z=-.606+1.688*v
    const t=Math.max(0,abs(x)-.637)
    const drop=.019*cos(22*x+z*4)+.012*sin(12*z+x)+.008*cos(27*z)
    return [Math.sign(x)*(Math.min(.637,abs(x))+.55*t*t),.624+drop-t,z]
  },0x867648,QUILT,1.996,1.7)
  cloth(21,4,(u,v)=>[(u-.5)*1.323,.681+.026*sin(7*u+v*2),-.61+.185*v],v=>v===.25?green:cotton,CLOTH,1.32,.184)
  // Faded two-stripe wool blanket folded across the foot.
  cloth(30,10,(u,v)=>{
    const x=2.185*(u-.5),t=Math.max(0,abs(x)-.674)
    return [Math.sign(x)*(Math.min(.674,abs(x))+.52*t*t),.701+.012*cos(x*17+v*3)-t,
      .583+v*.437+.026*sin(8*u+v*2)]
  },(u,v)=>v===.1||v===.9?cotton:v===.3||v===.7?red:0x324752,CLOTH,2.17,.424)
}

function trunk(g){
  const {box,rod}=g
  box(0,.273,0,1.264,.523,.631,dark)
  for(let j=0;j<4;j++)box(0,.088+j*.121,.321,1.257,.113,.019,j%2?0x835839:0x905c38)
  box(0,.561,0,1.287,.069,.668,oak)
  for(const s of [-1,1]){
    box(s*.387,.297,.343,.063,.564,.034,iron,IRON)
    box(s*.387,.603,0,.063,.023,.719,iron,IRON)
    for(const y of [.073,.241,.481])rod([s*.387,y,.351],[s*.387,y,.37],.012,brass,IRON,.012,6)
    for(const y of [.063,.529]){
      box(s*.585,y,.341,.093,.108,.021,iron,IRON)
      rod([s*.59,y,.349],[s*.59,y,.359],.014,brass,IRON,.013,5)
    }
  }
  box(0,.493,.354,.11,.154,.027,brass,IRON)
  box(0,.47,.375,.021,.054,.018,iron,IRON)
}

// A battered hat and an empty work jacket hang by the entrance. The
// sleeve silhouette is tapered and the hem is a loose folded surface.
function coat(g){
  const {rod,cloth,box}=g
  box(0,1.782,0,.569,.087,.067,oak)
  for(let i=-1;i<=1;i++)rod([i*.18,1.781,.031],[i*.18,1.829,.17],.019,dark,WOOD,.027,7)
  const denim=0x334759,edge=0x5b737a
  cloth(18,12,(u,t)=>{
    const a=u*TAU,h=sin(5*a+t)
    return [( .139+.081*sin(t*PI)+.043*t)*cos(a),1.776-1.061*t+.041*h*t,
      .145+.085*sin(a)+.017*h]
  },denim,CLOTH,.91,1.061)
  box(0,1.245,.244,.033,.89,.017,edge,CLOTH)
  for(let j=0;j<5;j++){
    const y=.971+.131*j
    rod([0,y,.253],[0,y,.264],.013,brass,IRON,.012,6)
  }
  for(const s of [-1,1]){
    g.tri([s*.112,1.712,.251],[s*.17,1.591,.254],[0,1.459,.26],edge,CLOTH)
    cloth(10,9,(u,t)=>{
      const a=TAU*u,r=.082-.036*t
      return [s*(.16+.108*sin(t*2.48))+r*cos(a),1.651-.796*t,.144+.094*t+r*sin(a)]
    },denim,CLOTH,.273,.796)
    box(.103*s,1.127,.247,.108,.121,.017,edge,CLOTH,.061*s)
    box(.103*s,1.17,.257,.117,.021,.013,denim,CLOTH,.061*s)
    box(.229*s,.888,.238,.095,.065,.1,edge,CLOTH,.086*s)
  }
  // Brim and crown tilted out from a peg.
  const center=[-.167,1.858,.331]
  rod([-.169,1.848,.302],center,.217,flax,CLOTH,.222,23)
  rod(center,[-.151,1.887,.431],.131,sapwood,CLOTH,.114,17)
  rod(center,[-.159,1.867,.36],.138,dark,CLOTH,.127,18)
}

function boots(g){
  const {lathe,box}=g
  for(const i of [-1,1]){
    const x=.124*i
    box(x,.042,.061,.159,.051,.363,iron)
    box(x,.092,.084,.157,.081,.313,dark)
    lathe(x,.079,-.031,[[0,.081],[.121,.076],[.237,.093],[.251,.085],[.25,.064],[.097,.067],[.096,0]],dark,WOOD,10)
    for(let j=0;j<4;j++)box(x,.143+j*.022,.066-.007*j,.089,.013,.012,oak,WOOD,.214*i)
  }
}

function pantry(g){
  const {box,rod,lathe}=g
  box(0,.634,0,1.312,1.156,.55,dark)
  // Pie safe. Pressed tin inserts with punched diamonds let warm bread
  // cool behind closed doors. Alternate the ventilation and pin rows.
  for(let j=-1;j<=1;j++){
    const x=j*.426
    box(x,.563,.281,.399,.931,.042,green,PAINT)
    for(const Y of [.357,.765]){
      box(x,Y,.308,.298,.353,.015,0x948d78,IRON)
      for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){
        const d=abs(v)+abs(u)
        if(d>2||d===1)continue
        const X=x+u*.054,y=Y+v*.061
        g.quad([X-.009,y,.317],[X,y+.014,.317],[X+.009,y,.317],[X,y-.014,.317],0x2e2723,IRON,.021,.029)
      }
    }
    rod([x+.147,.56,.302],[x+.147,.56,.356],.019,brass,IRON,.029,6)
  }
  box(0,1.187,0,1.376,.083,.61,oak)
  for(let j=-2;j<=2;j++){
    const x=.237*j,h=g.rnd(.17,.318)
    lathe(x,1.228,-.04,[[0,.088],[h*.76,.104],[h*.91,.067],[h,.073],[h,0]],j%2?green:0xb49868,GLAZE,12)
    rod([x,1.219+h,-.04],[x,1.251+h,-.04],.086,iron,IRON)
  }
}

function sheaf(g,x,y,z,h){
  const {rod,rnd,tri}=g
  const tie=[x,y-.159,z+.042]
  rod([x,y,z],tie,.008,flax,CLOTH,.008,4)
  for(let i=0;i<10;i++){
    const a=i*2.41,r=rnd(.038,.122),c=blend(0x645533,0x998451,rnd())
    const dx=r*sin(a),dz=r*cos(a),dy=rnd(.69,.989)*(h-.159)
    const end=[tie[0]+dx,tie[1]-dy,tie[2]+dz]
    rod(tie,end,.006,c,WOOD,.003,3)
    for(let k=1;k<5;k++){
      const t=k*.22
      const u=x+dx*t,v=tie[1]-dy*t,w=tie[2]+t*dz,s=k%2?.041:-.041
      tri([u,v,w],[u+s,v-.029,w-.033],[u+s*1.34,v-.088,w+.017],c,CLOTH)
    }
  }
  rod([x,y-.219,z+.042],tie,.019,flax,CLOTH,.014,8)
}

export function household(g){
  const {rod,box,lathe}=g
  bed(g.at(3.244,-4.162))
  trunk(g.at(3.302,-2.32,-1.57))
  table(g.at(-3.53,-2.623,PI*.5))
  chair(g.at(-2.647,-2.638,-1.793))
  chair(g.at(-3.34,-4.086,.451))
  pantry(g.at(-3.201,-.592,PI))
  // A narrow end cupboard against the wall closes the gap beside the safe.
  box(-3.984,.788,-.592,.192,1.516,.617,0x704934)
  box(-3.986,.793,-.913,.18,1.473,.029,0x9d7146)
  box(-3.985,1.564,-.592,.202,.045,.639,0x81432c)
  for(const y of [.126,1.43])box(-4.05,y,-.932,.046,.115,.019,0x3c3731,IRON)
  chair(g.at(2.644,-.871,-2.551))
  coat(g.at(-1.239,-.123,PI))
  boots(g.at(-2.201,-.457,PI-.27))
  // Wall-mounted lantern with a wrought bracket.
  rod([1.15,1.869,-.127],[1.15,1.966,-.38],.018,iron,IRON)
  lantern(g,1.15,1.59,-.32,.909)
  // The hanging shade sits above head height and clear of the door.
  const x=.457,z=-3.012
  rod([x,2.692,z],[x,2.347,z],.012,iron,IRON)
  lathe(x,2.353,z,[[.08,.034],[.025,.057],[-.074,.205],[-.093,.216],[-.092,.192],[.019,.036]],green,IRON,22)
  lathe(x,2.252,z,[[-.087,0],[-.076,.044],[-.047,.071],[.016,.079],[.053,.041]],0xffcf86,FLAME,17)
  lathe(x,2.353,z,[[-.075,.21],[-.094,.218],[-.091,.191]],0xc4985b,IRON,22)
  // Loop a dark insulated cord under the joists and return to the
  // ceiling rose. Slender stems keep each little sheaf visibly attached.
  let last=[-4.172,2.672,z+.11]
  for(let j=1;j<=16;j++){
    const t=j/16,next=[-4.172+t*(x+4.172),2.676-.28*sin(PI*t),z+.11]
    rod(last,next,.009,iron,IRON,.009,4)
    last=next
  }
  rod([x,2.64,z],[x,2.681,z],.119,brass,IRON,.12,13)
  for(let j=0;j<2;j++)sheaf(g,-.761+.313*j,2.674,z+.107,j===0?.576:.429)
  // A nested set of iron pans beside the wood box. Two long hooks
  // set the handles clear of the window return.
  box(-3.224,1.981,-5.905,.824,.067,.114,oak)
  for(let j=0;j<3;j++){
    const peg=-3.498+j*.278,y=1.399+j*.079,r=.146-j*.023
    rod([peg,1.98,-5.864],[peg,y+.228,-5.75],.012,iron,IRON,.011,5)
    rod([peg,y+.063,-5.75],[peg,y+.235,-5.75],.021,iron,IRON,.024,5)
    rod([peg,y,-5.798],[peg,y,-5.729],r*.81,iron,IRON,r,14)
    rod([peg,y,-5.729],[peg,y,-5.72],r,brass,IRON,r,14)
    rod([peg,y,-5.72],[peg,y,-5.71],r*.89,0x242622,IRON,r*.89,14)
  }
  // A sewn towel on a dowel within reach of the bed.
  for(const X of [3.23,3.746])box(X,1.971,-5.947,.046,.096,.21,oak)
  rod([3.18,1.977,-5.844],[3.8,1.977,-5.844],.021,sapwood,WOOD,.021,6)
  g.cloth(14,14,(u,v)=>[3.27+.434*u+.014*sin(3*v),2.002-v*(.499+.025*sin(u*9)),
    -5.801+.018*cos(u*24-v*2)],(u,v)=>v===12/14?red:v===.5||v===10/14?green:cotton,
    CLOTH,.434,.516)
  return [
    {x:3.244,z:-4.162,width:1.446,depth:2.322,height:1.372},
    {x:3.302,z:-2.32,width:.723,depth:1.311,height:.638},
    {x:-3.53,z:-2.623,width:.826,depth:1.791,height:.866},
    {x:-2.647,z:-2.638,width:.66,depth:.663,height:1.101},
    {x:-3.34,z:-4.086,width:.701,depth:.705,height:1.101},
    {x:-3.301,z:-.592,width:1.576,depth:.641,height:1.597},
    {x:2.644,z:-.871,width:.735,depth:.721,height:1.101},
    {x:-2.218,z:-.457,width:.422,depth:.453,height:.371}
  ]
}
