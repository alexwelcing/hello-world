// Procedural profiles, built in the same bind coordinates as the work
// clothes. Marks, ear cuts and hat wear belong to the native identity.
import {J,bone,sides,ink,linen,brass,glint,sole,leather,ochre} from '../traders/forge.js'
const {sin,cos,abs}=Math
const chin=0xdfb97e,tuft=0x794835,fur=0xc28c57,rouge=0xb64124
function eye(g,d,s){
  const x=s*[.193,.177,.158,.155][d.species],z=[.269,.292,.283,.277][d.species]
  const w=.081+d.character*.016,y=1.602,h=.062+.009*d.strain
  const yaw=s*.41,tilt=s*(.041+.27*d.mark)
  g.medallion(x,y,z,1.5*w,1.51*h,yaw,tilt,[[1,-.047,d.pelt],[.925,.003,ink],[.728,.019,ink],[0,.023,sole]],12)
  g.medallion(x,y,z,w,h,yaw,tilt,[[1,.014,ink],[.77,.036,ink],[.46,.046,ink],[0,.05,ink]],12,1)
  g.rod(sole,[x-s*w,y+.026,z+.053],[x+s*.052,y+.084,z+.003],.021,.031)
  g.rod(sole,[x+s*.052,y+.084,z+.003],[x+s*.127,y+.118,z-.082],.031,.004)
  g.rod(chin,[x-s*w*.71,y-.082,z+.037],[x+s*.056,y-.061,z+.001],.006,.004,5)
  if(d.mark>.66&&d.patch===s)for(let j=0;j<2;j++)
    g.rod(fur,[x+s*(.066+j*.021),y-.054,z+.012],[x+s*(.041+j*.021),y-.132,z+.021],.009,.003,5)
}
function ears(g,d,s){
  g.set(bone(J.ear,s))
  const edge= s===d.patch?.041*d.mark:0
  if(d.species===0){
    g.rod(d.pelt,[s*.249,1.683,-.014],[s*.531,1.536,-.028],.097,.036,8)
    g.rod(fur,[s*.331,1.643,.047],[s*.529,1.533,.007],.044,.008,7)
    if(s===d.patch)g.medallion(s*.482,1.518,.039,.029,.053,0,-s*.19,[[1,0,leather],[.81,.008,brass],[0,.018,ochre]],8)
  }else if(d.species===1){
    g.loft(d.pelt,[[1.693,.116,.077,-.056,s*.25],[1.809,.137,.078,-.055,s*.303],
      [1.93,.098,.059,-.049,s*.392],[1.996-edge,.017,.022,.014,s*.479]],9)
    g.rod(0xad634c,[s*.291,1.772,.018],[s*.447,1.949-edge,.01],.083,.008,7)
    g.rod(0x622f29,[s*.267,1.768,.106],[s*.395,1.888-edge,.052],.019,.008,5)
  }else if(d.species===2){
    const tip=2.175+d.strain*.038-edge
    g.loft(ink,[[1.702,.096,.065,-.068,s*.199],[1.816,.132,.089,-.035,s*.258],
      [2.025,.082,.067,-.061,s*.336],[tip,.008,.013,-.089,s*.398]],9)
    g.loft(d.pelt,[[1.742,.081,.044,0,s*.203],[1.867,.112,.074,-.004,s*.285],[tip-.038,.006,.007,-.072,s*.391]],9)
    g.rod(0xcb8e63,[s*.269,1.812,.063],[s*.365,tip-.106,-.024],.075,.008,7)
    g.rod(0x642e24,[s*.265,1.85,.139],[s*.349,tip-.164,.032],.028,.008,6)
  }else{
    for(let i=0;i<3;i++)g.rod(i===1?fur:d.pelt,[s*.267,1.736-.074*i,0],
      [s*(.458-.021*i),1.886-.159*i,-.143],.072,.009,7)
  }
}
function muzzle(g,d){
  const ox=d.species===0,hog=d.species===1,w=ox?.213:hog?.193:.143
  const front=ox?.474:hog?.524:.54
  g.set(J.jaw)
  g.oval(ink,0,1.404,front-.171,w*.96,.081,.139,11,5)
  g.oval(hog?fur:chin,0,1.372,front-.175,w*.846,.056,.142,11,5)
  if(hog)for(const s of sides){
    g.rod(linen,[.125*s,1.376,.372],[.22*s,1.434,.436],.048,.036,7)
    g.rod(glint,[.22*s,1.434,.436],[.264*s,1.536,.41],.037,.003,7)
  }
  g.set(J.head)
  // Taper the bridge into the forehead, then turn the nostrils out.
  g.loft(hog?0xb7724e:ox?0xab774e:chin,
    [[1.418,w*.94,.127,front-.137],[1.47,w,.148,front-.148],[1.545,w*.793,.127,front-.17],
    [1.622,.081,.089,.254],[1.763,.052,.042,.202]],11)
  if(ox||hog){
    const depth=hog?.538:.466,rx=hog?.144:.188
    g.medallion(0,1.487,depth,rx,.092,0,0,[[1,-.102,ox?leather:tuft],[1,-.033,ox?0x412a25:0xa65443],
      [.932,0,ox?0x685246:0xd5846a],[.82,.006,ox?0x493932:0xb76858],[0,.024,ox?0x312722:0xc87761]],14)
    for(const s of sides){
      g.oval(0x211718,rx*.486*s,1.489,depth+.019,.037,.048,.014,8,4,-s*.375)
      g.rod(chin,[rx*.333*s,1.53,depth+.022],[rx*.562*s,1.526,depth+.011],.006,.004,5)
    }
    if(ox)for(let i=0;i<9;i++){
      const ring=k=>[.056*sin(k*.509+.916),1.419+.058*cos(k*.509+.916),.515]
      g.rod(brass,ring(i),ring(i+1),.011,.011,5)
    }
  }else{
    for(const s of sides){
      g.oval(linen,.079*s,1.46,.393,.117,.068,.123,9,4,s*.112)
      g.rod(glint,[.11*s,1.435,.465],[.112*s,1.373,.463],.02,.003)
      for(let j=0;j<3;j++)g.rod(ink,[.14*s,1.466+j*.011,.485-j*.018],
        [s*(.324+.056*sin(2*j)),1.409+j*.049,.382-j*.031],.005,.002,4)
    }
    g.loft(ink,[[1.443,.025,.027,.533],[1.497,.093,.067,.521],
      [1.537,.079,.059,.52],[1.557,.046,.038,.513]],9)
    g.rod(chin,[-.043,1.532,.571],[.016,1.536,.579],.006,.003,5)
  }
  for(const s of sides)g.rod(ink,[0,1.414,front-.031],[s*w,1.42,front-.096],.01,.006,5)
}
function horns(g,d,s){
  const dx=s*(.569+d.mark*.077)
  const nodes=[[.271*s,1.724,-.05],[.406*s,1.741,-.048],[dx*.89,1.807,-.031],[dx,1.939,.007],[dx*.933,2.051+.083*d.strain,.105]]
  const radii=[.118,.1,.068,.042,.002]
  for(let i=0;i<4;i++)g.rod([leather,fur,chin,linen][i],nodes[i],nodes[i+1],radii[i],radii[i+1],9)
  g.rod(0x87603d,nodes[1],[.424*s,1.745,-.044],.112,.105,8)
  g.rod(d.pelt,[.131*s,1.407,.27],[.164*s,1.216,.252],.089,.011,7)
}
function comb(g,d){
  g.set(J.jaw)
  g.rod(rouge,[0,1.453,.295],[-.03,1.23,.308],.087,.039,8)
  g.loft(ochre,[[1.412,.029,.043,.411],[1.463,.117,.113,.349],[1.491,.139,.096,.343]],9)
  g.set(J.head)
  g.loft(0xda8e33,[[1.406,.012,.023,.504],[1.48,.11,.1,.408],
    [1.562,.124,.114,.359],[1.611,.048,.053,.301]],9)
  g.rod(glint,[0,1.563,.469],[0,1.441,.518],.013,.004)
  for(const s of sides){
    g.rod(ink,[0,1.452,.491],[s*.116,1.476,.376],.009,.004,5)
    g.oval(0xdfd0aa,.207*s,1.467,.198,.092,.081,.093,9)
    g.rod(rouge,[.15*s,1.49,.268],[.111*s,1.269,.272],.067,.023,7)
  }
  for(let i=0;i<5;i++){
    const y=1.937+.132*sin(i*.81),z=.221-.127*i
    g.oval(i===2?0xd45029:rouge,0,y-.088,z,.056,.166,.096,9,5,.37*(d.mark-.5))
  }
}
function hat(g,d){
  const tilt=([x,y,z])=>[x,y+.125*d.patch*x-.068*z+.068*x*x,z]
  const hat=d.hat&&d.species<2
  if(hat){
    // Thin, sprung straw brim, worn leather band and small bright pin.
    const straw=0xd4a858
    const fold=([x,y,z],a)=>tilt([x,y+.026*sin(3*a)+.24*x*x-.092*z,z])
    g.loft(0xa5773a,[[1.824,.549,.536],[1.849,.566,.541]],25,fold)
    g.loft(straw,[[1.846,.557,.539],[1.857,.547,.522]],25,fold)
    g.loft(straw,[[1.79,.337,.307],[1.878,.342,.302],[2.031,.289,.239],[2.078,.242,.188]],16,tilt)
    g.loft(0x583329,[[1.844,.354,.31],[1.927,.33,.281]],16,tilt)
    g.loft(fur,[[1.906,.336,.292],[1.919,.336,.289]],16,tilt)
    for(let i=0;i<5;i++){
      const a=i*.088-1.042,direction=k=>fold([sin(a)*k,1.85,cos(a)*k],a)
      g.rod(i%2?ochre:chin,direction(.53),direction(.575+.024*cos(i*2)),.009,.002,4)
    }
    g.medallion(.105,...tilt([.105,1.87,.297]).slice(1),.041,.038,.25,0,
      [[1,0,leather],[.859,.008,brass],[0,.014,glint]],8)
  }else if(d.species===3)comb(g,d)
  else{
    const color=d.hat?d.kerchief:d.cloth
    const cap=([x,y,z])=>[x,y+.055*d.patch*x+.061*z,z]
    g.loft(color,[[1.721,.306,.251],[1.826,.338,.273],[1.931,.205,.211,-.047,.043*d.patch],
      [1.972,.078,.061,-.096,.082*d.patch]],15,cap)
    g.loft(d.hat?0xd59763:0x67513a,[[1.73,.317,.271],[1.764,.332,.287]],14,cap)
    for(let i=0;i<3;i++)g.rod(chin,cap([-.068+i*.038,1.739,.269]),cap([-.053+i*.038,1.755,.293]),.006,.004,4)
    if(d.species===2&&!d.hat){
      g.loft(leather,[[1.719,.301,.202,.221],[1.743,.306,.207,.215]],14,
        ([x,y,z])=>[x,y-.41*x*x+.037*z,z])
    }
  }
}
export function head(g,d){
  g.set(J.head)
  const w=[.406,.357,.317,.315][d.species]
  g.loft(d.pelt,[[1.263,.134,.154],[1.396,w*.793,.244],[1.53,w,.309],
    [1.678,w*.965,.289],[1.756,w*.913,.234],[1.831,w*.729,.18],[1.912,.11,.108]],15)
  for(const s of sides){
    ears(g,d,s)
    g.set(J.head)
    if(d.species===0)horns(g,d,s)
    for(let i=0;i<5;i++){
      const x=w*(.788+.033*sin(i*2)),y=1.578-i*.041
      const col=i%2?d.pelt:[0x49352a,tuft,chin,0xc89054][d.species]
      const r=d.species===2?.144:.083
      g.rod(col,[s*x,y,.168],[s*(x+r+.043*cos(i*2)),y-.126,.087],.08,.006,7)
      g.rod(i%2?d.pelt:fur,[s*x,y-.019,.246],[s*(x+r),y-.104,.139],.012,.002,4)
    }
    eye(g,d,s)
  }
  if(d.species!==3)muzzle(g,d)
  hat(g,d)
}
