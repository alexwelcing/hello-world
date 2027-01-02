// The last eight prairie families reuse the same 27-link skin. Forearms,
// flight feathers, ears, antennae and quills all move in that palette.
import {sides,ink,linen,ochre} from '../traders/forge.js'

const {cos,sin,PI}=Math
const tau=2*PI

function eye(g,s,x,y,z,r,dark,angle=.65){
  g.medallion(s*x,y,z,1.16*r,r,s*angle,-s*.21,
    [[1.38,-.024,dark],[1.22,.005,ink],[.94,.019,ink],[0,.02,ink]],11)
  g.medallion(s*x,y,z,1.14*r,r*.96,s*angle,-s*.21,
    [[1,.021,ink],[.61,.036,ink],[0,.044,ink]],11,1)
}

// Most of a bull's mass hangs from the shoulders. Hair descends from
// a sloped hump, leaving the hind legs and thin switch sharply outlined.
function bison(g,m,blade){
  const {hip:h,eye:y,head:z,coat,horn,rust,shade:dark,accent,variation:v}=m
  g.set(0)
  g.loft(coat,[[h-.183,.184,.32],[h-.111,.289,.484],[h+.119,.316,.511],
    [h+.268,.264,.421,.067],[h+.351,.194,.292,.138]],12)
  g.set(1)
  g.loft((_,a,i)=>[dark,coat,rust,coat,dark][i],[
    [h-.162,.231,.311,.213],[h+.01,.368,.366,.209],[h+.231,.366,.361,.233],
    [h+.433,.294,.229,.221],[h+.528,.113,.142,.188]],12)
  for(const s of sides){
    for(let i=0;i<11;i++){
      const u=i/10,a=[s*(.244+.092*sin(u*PI)),h+.286,.451-.517*u]
      blade(g,i%3?coat:rust,i%2?dark:accent,a,
        [s*(.316+.102*sin(u*PI)),h-.241+.27*u-.074*cos(5*u),a[2]-.095],[.038*s,.068,.082])
    }
  }
  g.set(2)
  g.oval(coat,0,y+.029,z,.307,.256,.269,12,7)
  g.oval(rust,0,y-.064,z+.177,.171,.157,.167,10,5)
  g.oval(ink,0,y-.126,z+.302,.195,.111,.089,11,5)
  for(const s of sides){
    g.oval(dark,s*.097,y-.111,z+.374,.048,.036,.019,6,3)
    eye(g,s,.199,y+.026,z+.203,.055,dark)
    g.rod(accent,[s*.053,y+.061,z+.278],[s*.243,y+.117,z+.167],.041,.065)
    // Segmented swept prairie horns. The sweep length and final twist
    // belong to this animal even when it later travels to a different farm.
    let last=[s*.214,y+.115,z]
    for(let i=1;i<=8;i++){
      const u=i/8,angle=u*(1.92+.13*m.crest)
      const p=[s*(.218+(.318+v*.101)*sin(angle)),y+.115+.26*(1-cos(angle)),z+.124*u*u]
      g.rod(i<=2?dark:i<6?rust:horn,last,p,.111-.012*i,.101-.012*i,7)
      last=p
    }
    for(let i=0;i<8;i++){
      const u=i/7
      blade(g,i%3?dark:rust,i%2?coat:accent,[s*u*.21,y+.186,z+.128],
        [s*u*.318,y+.325+.065*cos(7*u),z-.113],[s*.072,.036,.051])
      blade(g,i%3?coat:rust,dark,[s*.219,y+.038,z+.136],
        [s*(.097+.25*u),y-.305+.061*u,z+.17-.19*u],[s*.097,.061,.027])
    }
  }
  g.set(3)
  g.oval(dark,0,y-.209,z+.217,.145,.076,.119,8,4)
  for(let i=-4;i<=4;i++)blade(g,i%2?dark:rust,i%2?coat:dark,[i*.023,y-.208,z+.225],
    [i*.031,y-.405+.014*i*i,z+.147],[.048,.037,.032])
  g.set(18)
  g.rod(coat,[0,h+.117,-m.length],[0,h+.048,-m.length-.288],.047,.032,6)
  g.set(19)
  g.rod(dark,[0,h+.048,-m.length-.288],[0,h-.21,-m.length-.374],.037,.021,6)
  g.oval(ink,0,h-.217,-m.length-.374,.068,.108,.073,7,4)
}

// The forearm and the fingers each carry their own half of a stitched,
// scalloped membrane. Their common seam is the wrist hinge.
function bat(g,m,blade){
  const {hip:h,eye:y,head:z,coat,horn,rust,shade:dark,accent,variation:v}=m
  g.set(0)
  g.oval(coat,0,h+.084,-.021,.159,.231,.211,10,5)
  g.set(1)
  g.rod(rust,[0,h+.075,.03],[0,y-.091,z],.136,.151,8)
  for(const s of sides){
    const i=+(s>0),root=[s*.117,h+.141,.086],wrist=[s*.438,h+.297,.021]
    g.set(21+i)
    g.rod(dark,root,wrist,.065,.039)
    g.rod(horn,wrist,[s*.48,h+.395,.093],.036,.002)
    const back=[s*.082,h-.148,-.274]
    g.poly(rust,root,wrist,back)
    g.poly(coat,wrist,back,[s*.431,h-.144,-.385])
    g.set(23+i)
    const n=4+m.crest%2
    const finger=u=>[s*(.423+.608*u+.071*v*u),h-.148+.486*u*u,-.401+.46*u*u]
    let last=finger(0)
    for(let j=1;j<=n;j++){
      const tip=finger(j/n),mid=[.5*(last[0]+tip[0]),.5*(last[1]+tip[1])+.082,.5*(last[2]+tip[2])+.082]
      g.poly(j%2?accent:rust,wrist,last,mid)
      g.poly(j%2?rust:coat,wrist,mid,tip)
      g.rod(j===n?horn:dark,wrist,tip,j===n?.041:.02,.006,5)
      blade(g,dark,horn,wrist,[tip[0]+s*.055,tip[1]-.045,tip[2]-.031],[s*.042,.017,.011])
      last=tip
    }
    g.set(4+i)
    const lobe=[s*(.271+.056*v),y+.441+.032*m.crest,z-.099]
    const a=[s*.033,y+.038,z+.028],b=[s*.279,y+.127,z+.017]
    g.poly(dark,a,lobe,b,[s*.193,y+.066,z-.143])
    g.poly(accent,a,lobe,b)
    blade(g,rust,horn,[s*.126,y+.099,z+.046],lobe,[s*.068,.026,.014])
    g.set(2)
    eye(g,s,.089,y+.002,z+.128,.061,dark,.51)
    g.rod(horn,[s*.063,y-.069,z+.183],[s*.043,y-.208,z+.201],.034,.001)
    blade(g,dark,accent,[s*.132,y-.042,z+.031],[s*.274,y-.172,z-.148],[s*.027,.056,.052])
  }
  g.set(2)
  g.oval(coat,0,y-.024,z,.17,.153,.154,10,6)
  g.oval(rust,0,y-.057,z+.172,.081,.049,.048,8,4)
  g.poly(ink,[-.047,y-.031,z+.212],[0,y+.099,z+.207],[.047,y-.031,z+.212])
  g.set(3)
  g.oval(dark,0,y-.113,z+.129,.085,.043,.088,8,3)
  g.set(18)
  g.poly(dark,[-.1,h+.054,-.103],[0,h-.069,-.454],[.1,h+.054,-.103])
}

function mantis(g,m,blade){
  const {hip:h,eye:y,head:z,coat,horn,rust,shade:dark,accent,variation:v}=m
  g.set(0)
  g.rod(dark,[0,h,.155],[0,h,-.313],.085,.112,8)
  for(let i=0;i<6;i++){
    const u=i/5
    g.oval(i%2?rust:coat,0,h+.029+.171*u*u,-.113-u*.418,.149-.079*u,.147-.055*u,.128-.057*u,8,4)
  }
  g.set(1)
  g.rod(coat,[0,h,.084],[0,y-.098,z-.032],.087,.067,7)
  g.rod(accent,[0,h+.194,.185],[0,y-.109,z-.032],.114,.072,6)
  g.set(2)
  g.loft(coat,[[y-.133,.03,.066,z+.048],[y-.038,.161,.141,z],
    [y+.061,.219,.112,z-.024],[y+.112,.065,.091,z-.051]],7)
  for(const s of sides){
    const i=+(s>0)
    g.set(2)
    g.oval(rust,s*.171,y+.039,z+.003,.102,.108,.089,8,5)
    eye(g,s,.182,y+.039,z+.054,.089,dark,.42)
    g.set(3)
    g.rod(horn,[s*.083,y-.068,z+.103],[s*.018,y-.181,z+.156],.039,.002)
    g.set(4+i)
    const tip=[s*(.214+.06*m.crest),y+.436+.103*v,z-.121]
    g.rod(dark,[s*.07,y+.053,z+.024],tip,.017,.008,4)
    g.oval(horn,...tip,.017,.036,.024,5,3)
    // A raptorial foreleg has a barbed inside edge which closes against
    // the femur. The claw and all its teeth rotate around the same pin.
    g.set(21+i)
    const shoulder=[s*.048,h+.226,.19],elbow=[s*.278,h+.073,.338],pin=[s*.387,h+.411,.524]
    g.rod(dark,shoulder,elbow,.057,.036)
    g.rod(coat,elbow,pin,.051,.063)
    g.oval(accent,...pin,.073,.069,.076,7,4)
    g.set(23+i)
    const claw=u=>[pin[0]-s*.115*u*u,pin[1]-.384*u,pin[2]+.172*sin(PI*u*.81)]
    let last=pin
    for(let j=1;j<=5;j++){
      const end=claw(j/5)
      g.rod(j===5?horn:rust,last,end,.081-.011*j,j===5?.004:.074-.011*j,5)
      if(j<5)g.rod(horn,end,[end[0],end[1]-.053,end[2]-.121+.013*j],.034,.002,4)
      last=end
    }
    g.set(0)
    blade(g,rust,accent,[0,h+.086,.071],[s*.098,h+.302,-.657],[s*.151,.029,.064])
  }
}

function crane(g,m,blade){
  const {hip:h,eye:y,head:z,coat,horn,rust,shade:dark,accent,variation:v}=m
  g.set(0)
  g.oval(coat,0,h+.044,-.037,.207,.208,.343,11,6)
  g.set(1)
  g.rod(dark,[0,h,.111],[0,h+.308,.213],.132,.079,9)
  g.rod(horn,[0,h+.299,.213],[0,y-.051,z-.033],.08,.059,8)
  for(const s of sides){
    for(let j=0;j<6;j++)blade(g,accent,j%2?rust:coat,[s*.046,h+.23,.177],
      [s*(.049+.032*j),h-.197+j*.026,.285-.038*j],[s*.042,.051,.033])
    g.set(2)
    eye(g,s,.095,y+.007,z+.075,.049,dark)
    g.rod(0xa73420,[s*.094,y+.059,z+.051],[s*.146,y+.091,z-.026],.041,.047,6)
    g.set(1)
  }
  g.set(2)
  g.oval(coat,0,y,z,.129,.124,.168,10,5)
  g.rod(ink,[0,y-.023,z+.113],[0,y-.037,z+.501],.055,.002,7)
  // Golden crown with individual dark guard hairs. Long legs and a tall
  // neck distinguish this upright bird from a heron's folded throat.
  for(let j=0;j<30;j++){
    const a=j*2.4,r=.17+.194*j/29,q=.157+.068*v+.017*m.crest
    const tip=[r*sin(a),y+q+.229*cos(a)*r+.176*(1-j/29),z-.174+r*.586*cos(a)]
    g.rod(j%3?accent:dark,[0,y+.054,z-.048],tip,.012,.008,4)
    blade(g,j%3?horn:accent,rust,[0,y+.123,z-.122],tip,[.029,.013,.019])
  }
  g.set(3)
  g.rod(ochre,[0,y-.063,z+.097],[0,y-.062,z+.472],.041,.002,6)
  g.oval(0xab3725,0,y-.119,z+.074,.049,.109,.054,7,4)
  g.set(18)
  for(let j=-5;j<=5;j++)blade(g,j%2?coat:dark,rust,[0,h+.162,-.117],
    [j*.037,h+.042-.114*cos(j*.31),-.583-.16*cos(j*.56)],[.082,.038,.037])
}

// Gator jaws rotate about the hinge behind the last tooth, including
// the lower teeth and underside. The raised nostrils stay with the skull.
function gator(g,m,blade){
  const {hip:h,eye:y,head:z,length:l,coat,horn,rust,shade:dark,accent}=m
  g.set(0)
  g.oval(coat,0,h+.034,0,.249,.188,.58,12,6)
  g.set(1)
  g.rod(rust,[0,h+.022,.176],[0,y-.056,z-.043],.235,.171,9)
  g.set(2)
  g.oval(coat,0,y-.052,z,.192,.163,.207,11,6)
  g.loft(coat,[[y-.097,.169,.283,z+.294],[y-.036,.181,.295,z+.291],[y+.002,.124,.261,z+.276]],11)
  g.set(3)
  g.loft((_,a,i)=>i?rust:horn,[[y-.212,.121,.266,z+.253],[y-.138,.167,.281,z+.286],[y-.115,.164,.293,z+.286]],11)
  for(const s of sides){
    g.set(2)
    g.oval(rust,s*.129,y+.034,z+.032,.081,.079,.113,7,4)
    eye(g,s,.141,y+.034,z+.103,.048,dark)
    g.oval(dark,s*.084,y-.003,z+.51,.045,.034,.051,7,4)
    for(let i=0;i<7;i++){
      const q=.134+i*.064,x=s*(.176-.004*(i-3)**2)
      g.set(2)
      g.rod(horn,[x,y-.063,z+q],[x*.89,y-.157-.019*(i%2),z+q],.022,.001,5)
      g.set(3)
      g.rod(linen,[x*.986,y-.143,z+q+.026],[x*.94,y-.05+.025*(i%2),z+q+.027],.022,.001,5)
    }
    g.set(0)
    for(let j=0;j<9;j++){
      const u=j/8,x=s*(.078+.022*cos(PI*j)),q=.341-u*.751
      g.rod(j%2?accent:rust,[x,h+.112,q],[x*1.46,h+.309-.065*u,q-.062],.064,.006,5)
    }
  }
  const tip=[0,h+.208,-l-.469],end=[0,h+.125,-l-.246]
  g.set(18)
  g.rod(coat,[0,h+.074,-l],end,.176,.129,9)
  g.set(19)
  g.rod(dark,end,tip,.134,.098,8)
  g.set(20)
  g.rod(coat,tip,[0,h+.253,-l-.907],.101,.009,7)
  for(let j=0;j<3;j++)blade(g,accent,horn,[0,tip[1],tip[2]-.089*j],
    [0,h+.403-.033*j,tip[2]-.179-.087*j],[.054,.009,.092])
}

// A low burrowing frame carries three very different defences. The shell
// rolls, the quills fan at the shoulders, and the brush flags overhead.
function burrower(g,m,blade){
  const {hip:h,eye:y,head:z,width:w,length:l,coat,accent,rust,horn,shade:dark}=m
  const plate=m.armadillo
  g.set(0)
  g.oval(coat,0,h+.061,-.009,w,.208,l+.144,12,6)
  g.set(1)
  g.rod(rust,[0,h+.073,.116],[0,y-.053,z-.031],w*.84,.132,7)
  g.set(2)
  g.oval(coat,0,y-.029,z,.166,.153,.169,10,5)
  const nose=plate?.393:m.skunk?.264:.222
  g.rod(rust,[0,y-.047,z+.076],[0,y-.091,z+nose],.115,.047,9)
  g.oval(ink,0,y-.089,z+nose,.057,.049,.055,7,4)
  g.set(3)
  g.rod(dark,[0,y-.127,z+.079],[0,y-.132,z+nose-.024],.048,.025,6)
  for(const s of sides){
    g.set(2)
    eye(g,s,.114,y+.009,z+.117,.052,dark)
    g.rod(accent,[s*.059,y+.047,z+.151],[s*.16,y+.083,z+.031],.024,.04)
    g.set(s<0?4:5)
    const tip=[s*.227,y+(plate?.291:.162),z-.101]
    g.rod(coat,[s*.113,y+.04,z-.02],tip,.081,.029,6)
    blade(g,rust,horn,[s*.101,y+.061,z+.059],tip,[.062*s,.01,.015])
    g.set(2)
    if(m.porcupine){
      g.rod(linen,[s*.031,y-.102,z+.186],[s*.029,y-.194,z+.213],.031,.021,4)
      for(let j=0;j<4;j++)blade(g,j%2?dark:horn,accent,[s*.101,y-.068,z+.079],
        [s*(.21+.046*j),y-.161+.021*j,z-.136],[.038*s,.038,.061])
    }
    if(m.skunk){
      blade(g,linen,horn,[0,y+.005,z+.192],[s*.094,y+.247,z-.099],[s*.053,.028,.022])
      blade(g,horn,linen,[s*.082,y-.026,z+.116],[s*.223,y-.11,z-.069],[s*.064,.047,.042])
      g.set(0)
      for(let j=0;j<8;j++){
        const u=j/7
        blade(g,linen,j%2?horn:accent,[s*.066,h+.172,.32-u*.438],
          [s*(.068+.109*sin(PI*u)),h+.235+.067*sin(PI*u),.127-u*.466],[s*.066,.061,.021])
      }
    }
  }
  const base=[0,h+.074,-l],end=[0,h+.125,-l-.246],tip=[0,h+.208,-l-.469]
  if(plate){
    g.set(0)
    const n=7+m.crest
    for(let j=0;j<n;j++){
      // Each transverse band flares over the next, with a bone edge.
      const u=j/(n-1),size=.72+.28*sin(PI*u)
      const point=(k,t)=>{
        const a=-.27+3.68*k/11,r=size*(.93+.16*t)
        return [.312*r*cos(a),h+.042+.344*r*sin(a),.402-.713*u-t*.791/n]
      }
      for(let k=0;k<11;k++){
        g.poly(k%4===0?rust:j%2?coat:dark,point(k,0),point(k+1,0),point(k+1,.82),point(k,.82))
        g.poly(j%2?horn:accent,point(k,.82),point(k+1,.82),point(k+1,1),point(k,1))
      }
    }
    g.set(18)
    g.rod(coat,base,end,.097,.071,7)
    g.set(19)
    g.rod(rust,end,tip,.077,.047,7)
    g.set(20)
    g.rod(accent,tip,[0,h+.237,-l-.753],.06,.004,7)
    for(let j=0;j<4;j++)g.oval(j%2?dark:horn,0,h+.218,tip[2]-.043*j,.063-j*.007,.061-j*.006,.014,6,3)
  }else if(m.porcupine){
    for(const s of sides){
      g.set(s<0?21:22)
      for(let j=0;j<9;j++)for(let k=0;k<5;k++){
        const u=j/8,v=(k+(j%2)*.46)/5
        const r=.78+.19*sin(8.73*j+1.07*k)+.039*m.crest
        const a=[s*(.017+.157*v),h+.093,.266-.451*u]
        const b=[s*(.059+.464*v)*r,h+.227+.443*(1-v)*r,a[2]-.23-.247*u*r]
        const p=[a[0]*.28+b[0]*.72,a[1]*.28+b[1]*.72,a[2]*.28+b[2]*.72]
        g.rod((k+j)%3?dark:accent,a,p,.042,.023,4)
        g.rod((k+j)%2?linen:horn,p,b,.025,.001,4)
      }
    }
    g.set(18)
    g.rod(coat,base,end,.087,.052)
  }else{
    // A high, curled, two-tone brush. Each tuft follows its tail link.
    const arc=[[...base],[0,h+.226,-l-.247],[0,h+.608,-l-.341],[0,h+.891,-l-.061]]
    m.tailArc=arc
    for(let j=0;j<3;j++){
      g.set(18+j)
      const a=arc[j],b=arc[j+1]
      g.rod(j===2?horn:coat,a,b,j===0?.09:.182,j===2?.099:.182,10)
      for(const s of sides)for(let k=0;k<7;k++){
        const u=k/6,spot=k<2||k===6
        blade(g,spot?linen:dark,spot?horn:coat,[s*.051,a[1]+.036,a[2]],
          [s*(.063+.227*sin(PI*u)),b[1]+.129-.059*u,b[2]+.473*(u-.51)],
          [s*.091,.037,.099])
      }
    }
  }
}

export function frontier(g,m,blade){
  if(m.bison)bison(g,m,blade)
  else if(m.bat)bat(g,m,blade)
  else if(m.mantis)mantis(g,m,blade)
  else if(m.gator)gator(g,m,blade)
  else if(m.crane)crane(g,m,blade)
  else burrower(g,m,blade)
}

// An indigo kerchief tied over one shoulder. A coral border and a brass
// pin read from the high farm camera, including against a dark coat.
// Links 25–26 stay out of the coat's regional pigment pass.
export function kerchief(g,m,blade){
  const navy=0x26405b,denim=0x557f9c,red=0xf45536,gold=0xffc44b
  const w=m.bison?.417:m.crane||m.heron?.123:m.mantis?.131:m.bird||m.bat?.266:
    Math.max(.229,m.width+.075)
  const y=m.eye-(m.bison?.019:m.heron||m.crane?.178:.131)
  const z=m.head-.121,r=m.bison?.293:m.mantis?.112:.188
  const at=(i,t)=>[w*cos(i*tau/16),y+t+.07*cos(i*tau/16),z+r*sin(i*tau/16)]
  g.set(25)
  for(let j=0;j<16;j++){
    g.poly(j%2?denim:navy,at(j,-.082),at(j+1,-.082),at(j+1,.06),at(j,.06))
    g.poly(red,at(j,.06),at(j+1,.06),at(j+1,.101),at(j,.101))
  }
  g.poly(denim,at(1,-.059),at(7,-.059),[0,y-.206,z+.217])
  const p=m.knot=[w,y+.074,z]
  g.oval(red,...p,.111,.096,.117,9,4)
  g.oval(gold,w+.058,y+.131,z+.064,.073,.065,.071,8,4)
  g.set(26)
  for(let j=0;j<2;j++){
    const end=[w+.218-.113*j,y+.062+.159*j,z-.452-.091*j]
    blade(g,j?red:denim,j?0xbd3022:navy,p,end,[j?.074:-.074,.073,.034])
    blade(g,gold,linen,[p[0]+.031,p[1]+.021,p[2]],end,[.023,.009,.008])
  }
}
