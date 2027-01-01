// A small, early-thirties pickup. Separate front wings turn down to meet
// the running boards. The tall radiator, wire wheels, narrow cab and stake
// box are built in the same pigment batch as the dray they can replace.
const {cos,sin,PI}=Math
const black=0x272525,iron=0x49443b,rust=0x924c2e,chrome=0xb5a282
const glass=0x293135,sky=0x8b9285,pine=0xa38256
const sides=[-1,1]

export function pickup(g){
  const {far,fade,rand,wear}=g
  const enamel=[0x476059,0x425461,0x823e2c][Math.floor(rand()*3)]
  const hub=(s,q)=>g.soil(s*.721,q*1.094)+.367
  const lf=hub(-1,1),rf=hub(1,1),lr=hub(-1,-1),rr=hub(1,-1)
  const level=(lf+rf+lr+rr)*.25
  const roll=(rf+rr-lf-lr)/(4*.721),pitch=(rf+lf-rr-lr)/(4*1.094)
  // Set the ladder frame on the fitted axle plane. The springs take up
  // any residual twist so all four tyres plant even on uneven ground.
  const pt=([x,y,z])=>[x,level+y-.367+roll*x+pitch*z,z]
  const {quad,box,rod}=g.transform(pt)
  const rail=(a,b,r,c,n=4,caps=false)=>rod(a,b,r,r,c,n,caps)
  box(0,.395,-.059,1.112,.187,3.18,black)
  // Tapered bonnet with a high centre crease, then a black upright core.
  for(const s of sides){
    quad([s*.576,.47,.575],[s*.405,.47,1.584],[s*.362,1.104,1.584],[s*.524,1.176,.576],enamel)
    quad([s*.362,1.104,1.584],[0,1.193,1.584],[0,1.252,.576],[s*.524,1.176,.576],fade(enamel,1.29))
    if(!far)for(let j=0;j<14;j++){
      // A rolled lip picks up the sky on the aft edge of each louvre.
      const at=(z,y)=>[s*(.586-.165*(z-.575)-.07*(y-.47)),y,z]
      const z=.751+.054*j
      quad(at(z,.843),at(z,1.044),at(z+.024,1.035),at(z+.024,.818),j%5?black:rust)
      quad(at(z-.009,.846),at(z-.009,1.033),at(z,1.044),at(z,.843),fade(enamel,1.53))
    }
  }
  const grille=(x,y,z=1.602)=>[x,y,z]
  for(const s of sides){
    quad(grille(0,.45),grille(s*.408,.45),grille(s*.37,1.104),grille(0,1.197),black)
    rail(grille(s*.411,.451),grille(s*.361,1.106),.034,chrome)
    rail(grille(s*.372,1.105),grille(0,1.197),.042,chrome)
  }
  box(0,.411,1.704,1.754,.112,.086,iron)
  box(0,.445,1.705,1.758,.025,.093,chrome)
  if(!far){
    for(let k=-11;k<=11;k++){
      const x=k*.03,t=1.134-.22*Math.abs(x)
      quad(grille(x,.506,1.609),grille(x+.01,.506,1.609),grille(x+.01,t,1.609),grille(x,t,1.609),k%3?0x766c59:iron)
    }
    for(const s of sides)box(s*.52,.42,1.526,.082,.086,.36,black)
    rail([0,1.183,1.564],[0,1.222,1.564],.058,chrome,7,true)
    box(.04,.443,1.765,.363,.164,.022,0x2e312d)
    box(.04,.451,1.78,.248,.022,.018,0xccb077)
    rail([-.692,.914,1.367],[.692,.914,1.367],.025,black)
  }
  for(const s of sides){
    const lamp=z=>[s*.595,.949,z]
    rail(lamp(1.306),lamp(1.488),.136,iron,far?5:9)
    rail(lamp(1.47),lamp(1.524),.123,chrome,far?5:9,true)
    if(!far)rail(lamp(1.513),lamp(1.537),.092,0xe8d79a,9,true)
  }

  // Steel cab with set-back roof and a two-light windscreen.
  box(0,.801,.049,1.407,.707,1.161,enamel)
  box(0,1.435,-.504,1.41,.668,.079,enamel)
  box(0,1.748,-.004,1.516,.074,1.234,black)
  // Rolled corners around a fabric roof insert.
  const top=(s,t,d)=>[s*(.758-d*.152),1.785+d*.075,t*(.617-d*.141)-.004]
  for(const s of sides){
    quad(top(s,-1,0),top(s,1,0),top(s,1,1),top(s,-1,1),0x34322e)
    quad(top(-1,s,0),top(1,s,0),top(1,s,1),top(-1,s,1),0x403b34)
  }
  quad(top(-1,-1,1),top(-1,1,1),top(1,1,1),top(1,-1,1),0x514a3f)
  box(0,1.686,.598,1.479,.054,.22,0x24201e)
  quad([-.655,1.151,.613],[.655,1.151,.613],[.655,1.693,.516],[-.655,1.693,.516],glass)
  quad([-.49,1.313,-.55],[.49,1.313,-.55],[.49,1.62,-.55],[-.49,1.62,-.55],glass)
  if(!far){
    rail([0,1.162,.635],[0,1.687,.538],.021,0x6b6558)
    quad([-.634,1.53,.565],[-.113,1.406,.577],[.265,1.682,.536],[-.634,1.682,.532],0x596159)
    rail([-.632,1.195,.612],[-.212,1.361,.594],.012,black)
  }
  for(const s of sides){
    const side=(z,y,w=.709)=>[s*w,y,z]
    quad(side(-.433,1.118),side(.617,1.118),side(.516,1.714),side(-.433,1.714),glass)
    quad(side(-.417,1.451,.715),side(.452,1.691,.715),side(-.21,1.691,.715),side(-.417,1.568,.715),fade(sky,.74))
    rail(side(.601,1.13,.678),side(.521,1.729,.678),.066,enamel)
    box(s*.648,1.395,-.406,.158,.633,.255,enamel)
    box(s*.678,.426,-.013,.446,.072,1.723,black)
    if(!far){
      for(const z of [-.372,.585])box(s*.71,.836,z,.014,.654,.015,black)
      box(s*.71,1.143,.068,.037,.064,1.116,fade(enamel,1.47))
      box(s*.744,1.062,-.159,.046,.033,.141,chrome)
      box(s*.876,.433,-.013,.027,.015,1.417,iron)
      for(let j=0;j<11;j++){
        const u=wear(-.417,.335),v=wear(.58,.911),w=.711+j*.0007
        const width=wear(.045,.229)
        quad(side(u,v,w),side(u+.018,v+.053,w),side(u+width,v+.011,w),side(u+width*.67,v-.01,w),j<7?rust:fade(enamel,1.32))
      }
    }
  }
  if(!far){
    rail([-.705,1.236,.487],[-.906,1.403,.52],.022,iron)
    rail([-.91,1.406,.529],[-.94,1.406,.484],.077,chrome,8,true)
  }

  // The stake body uses salvage boards in three heights and restrained
  // gaps. Rusty strap iron holds the tailgate beneath the top rail.
  box(0,.703,-1.124,1.377,.432,1.169,fade(enamel,.83))
  box(0,.927,-1.133,1.272,.033,1.113,0x362a21)
  for(const s of sides){
    for(const z of [-.613,-1.613])box(s*.643,1.134,z,.073,.729,.085,0x684832)
    for(let j=0;j<3;j++){
      const v=1.002+j*.181
      const c=fade(pine,wear(.69,1.11))
      if(far)quad([s*.661,v,-1.708],[s*.661,v,-.553],[s*.661,v+.119,-.553],[s*.661,v+.119,-1.708],c)
      else box(s*.704,v,-1.13,.049,.129,1.148,c)
      if(s<0)box(0,v,-1.688,1.391,.128,.048,fade(pine,wear(.69,1)))
    }
    if(!far){
      box(s*.464,1.063,-1.728,.055,.782,.026,iron)
      box(s*.54,.68,-1.742,.262,.045,.076,iron)
    }
  }

  for(const q of sides)for(const s of sides){
    const cx=s*.721,z=q*1.094,y=hub(s,q)
    const tyre=(t,r,w=.074)=>[cx+s*w,y+r*cos(t),z+r*sin(t)]
    const N=far?8:16
    for(let i=0;i<N;i++){
      const t=2*PI*i/N,u=t+2*PI/N
      g.quad(tyre(t,.388,-.071),tyre(u,.388,-.071),tyre(u,.388),tyre(t,.388),black)
      if(far){
        g.tri(tyre(t,.388),tyre(u,.388),[cx,y,z],black)
        continue
      }
      g.quad(tyre(t,.388),tyre(u,.388),tyre(u,.226,.095),tyre(t,.226,.095),0x2e2a29)
      g.tri(tyre(t,.25,.045),tyre(u,.25,.045),[cx,y,z],0x211f1d)
      g.quad(tyre(t,.237,.101),tyre(u,.237,.101),tyre(u,.212,.101),tyre(t,.212,.101),fade(chrome,.73))
      g.tri(tyre(t,.229,.101),tyre(u-.164,.234,.101),tyre(t+.55,.049,.112),0x967652)
    }
    if(!far)g.rod([cx,y,z],[cx+s*.147,y,z],.092,.073,chrome,8,true)
    // A deep compound wing covers each wheel. Roll the side down and
    // carry the leading guard of the front wheels onto the foot board.
    const wing=(t,w,h)=>[cx+s*w,y+h*cos(t),z+h*sin(t)]
    const segments=far?4:9,high=q<0?.492:.528
    let t=-1.478
    for(let i=1;i<=segments;i++){
      const u=t+2.84/segments
      g.quad(wing(t,-.206,high),wing(u,-.206,high),wing(u,.177,high),wing(t,.177,high),black)
      g.quad(wing(t,.179,high),wing(u,.179,high),wing(u,.179,high-.089),wing(t,.179,high-.089),fade(iron,.67))
      if(!far)g.quad(wing(t,.186,high),wing(u,.186,high),wing(u,.186,high-.011),wing(t,.186,high-.011),0x8f7557)
      t=u
    }
  }
}
