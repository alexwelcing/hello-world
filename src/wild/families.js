// Additional anatomy shares the original 27-link bind skeleton. The crest
// selects an anatomical variation within a species, not a detachable prop.
import {sides,ink,linen} from '../traders/forge.js'
const {sin,cos,PI,abs}=Math

// At each fork the parent beam narrows. New tines grow from the beam
// itself, so variation in a stag's rack never disconnects an antler.
function rack(g,m,s){
  const {eye:y,head:z,crest,cheek:w,variation:v,horn,accent,rust,shade:dark}=m
  const start=[s*w*.51,y+.118,z-.046],length=.83+.17*v
  const n=5+crest
  let last=start
  for(let j=0;j<n;j++){
    const u=(j+1)/n,spread=.357+crest*.038
    const x=w*.51+spread*sin(u*1.89)
    const h=y+.106+length*(.174*sin(u*PI)+.592*u*u)
    const end=[s*x,h,z-.048-u*.266]
    g.rod(j%3?rust:accent,last,end,.053-.023*u,.048-.029*u,6)
    if(j>0&&(j%2||j===n-1)){
      const base=[s*(x-.019),h+.104,z-.21*u]
      const tip=[s*(x-.162+.032*j),h+.236-.047*u,z+.089-u*.291]
      g.rod(accent,end,base,.038,.027,5)
      g.rod(horn,base,tip,.027,.002,5)
      if(crest>=2)g.rod(horn,base,[s*(x+.098),h+.211,z-.246*u],.022,.003,5)
    }
    if(j===1)g.rod(horn,last,[s*w*.71,y+.369,z+.054],.033,.003,6)
    last=end
  }
  g.rod(dark,start,[s*w*.94,y+.181,z-.059],.074,.049,7)
}

// Widest at the temples. Ribbed keratin spirals back, below the ears
// and forward again. A short cheek guard sits inside the exposed point.
function curls(g,m,s){
  const {eye:y,head:z,crest,variation:v,horn,accent,rust,shade:dark}=m
  const turns=13+crest
  const at=u=>{
    const a=.21+u*(4.91+crest*.32),r=.248-.131*u+v*.051
    return [s*(.134+.229*sin(.27+1.91*u)),y+.056+r*cos(a),z+.028-r*sin(a)]
  }
  g.rod(rust,[s*.143,y+.077,z],at(0),.114,.104,8)
  let last=at(0)
  for(let i=1;i<=turns;i++){
    const u=i/turns,next=at(u)
    const radius=.121-.113*u
    g.rod(i>turns-3?horn:i%3===0?dark:accent,last,next,radius+.01,radius,7)
    last=next
  }
}

export function familyCrown(g,m,s,blade){
  const {eye:y,head:z,cheek:w,crest,accent,horn,coat,rust,shade:dark}=m
  if(m.stag){rack(g,m,s);return true}
  if(m.ram){curls(g,m,s);return true}
  if(m.tortoise||m.badger){
    // Low brows carry the armour on a digger. Upright points on this
    // skull would clip through the ground as it leans into a burrow.
    for(let j=0;j<2+crest;j++){
      const u=(j+1)/(2+crest)
      blade(g,rust,j%2?horn:accent,[s*.032,y+.083,z+.086-u*.119],
        [s*w*(1.11+u*.28),y+.165+u*.036,z+.039-u*.242],[s*.046,.023,.099])
    }
    return true
  }
  if(m.owl){
    // A brow of swept quills frames each bright facial disc.
    for(let i=0;i<5;i++){
      const u=i/4
      const tip=[s*(.196+.047*crest+.07*u),y+.406-.25*u,z-.121-.046*crest]
      blade(g,i%2?accent:rust,i%2?dark:horn,[s*.119,y+.067,z+.052],tip,[s*.082,.038,.05])
    }
    const size=w*.674
    for(let j=0;j<15;j++){
      const a=j*2*PI/15,p=s*(.11+size*cos(a)),q=y+size*sin(a)
      blade(g,j%2?rust:horn,j%2?accent:coat,[s*.114,y,z+.137],
        [p,q,z+.106],[s*.049*sin(a),-.043*cos(a),.012])
    }
    g.medallion(s*.113,y,z+.131,size,size*.94,s*.22,-s*.14,
      [[1,.001,dark],[.82,.033,horn],[.6,.056,rust],[.51,.061,ink],[0,.074,ink]],13)
    g.medallion(s*.113,y,z+.131,size*.46,size*.46,s*.22,-s*.14,
      [[1,.068,ink],[.64,.08,ink],[0,.086,ink]],12,1)
    blade(g,horn,accent,[s*.011,y+.042,z+.221],
      [s*(.26+.046*crest),y+.169+.021*crest,z+.032],[s*.041,.054,.004])
    return true
  }
  if(m.lynx||m.fox||m.heron){
    // A fan of swept quills on the nape leaves the ear outline clear.
    for(let j=0;j<3+crest;j++){
      const u=(j+1)/(3+crest)
      const run=m.heron?.493:.191
      blade(g,j%2?accent:rust,j%3?dark:horn,[s*.018,y+.091,z-.033],
        [s*w*(.18+u*1.16),y+.242-.217*u,z-run*(.57+u*.81)],[s*.048,.022,.046])
    }
    return true
  }
  return false
}

export function familyFace(g,m,s,blade){
  const {cheek:w,eye:y,head:z,horn,shade:dark,accent,rust}=m
  if(m.badger){
    const f=(a,b,c)=>[s*a*w,y+b,z+c]
    g.poly(linen,f(.07,.136,-.069),f(.43,.13,-.088),f(.46,.05,.153),f(.043,.059,.137))
    g.poly(linen,f(.42,.043,.143),f(.45,-.011,.274),f(.02,.005,.297),f(.01,.044,.135))
    blade(g,ink,dark,f(.29,.041,.138),f(1.32,.01,-.128),[.06*s,-.071,.025])
    blade(g,horn,rust,f(.32,-.048,.166),f(1.42,-.14,-.132),[.046*s,-.047,.027])
  }else if(m.lynx||m.fox){
    for(let j=0;j<6;j++){
      const u=j/5
      blade(g,j%3?horn:rust,j%2?accent:dark,[s*w*.62,y-.043,z+.057],
        [s*w*(1.13+.54*u),y-.253+.243*u,z-.03-.153*u],[s*.051,.052,.085])
    }
    if(m.lynx)for(let j=0;j<3;j++)g.rod(linen,
      [s*.069,y-.093,z+.187],[s*(.285+.048*j),y-.083-j*.036,z+.265],.005,.001,3)
  }else if(m.heron){
    g.rod(ink,[s*.038,y+.024,z+.155],[s*w*1.13,y+.047,z-.081],.016,.036,5)
  }
}

export function familyBody(g,m,blade){
  const {hip:y,length:l,head:z,eye:t,width:w,horn,coat,accent,rust,shade:dark}=m
  if(m.tortoise){
    // A tessellated shell with individual sloping scutes, a light reveal
    // at each seam, lower horn edge and raised central keel.
    g.set(0)
    g.loft(dark,[[y-.124,.207,.318],[y-.034,.384,.486],[y+.064,.411,.456],
      [y+.227,.302,.372],[y+.303,.132,.178]],12)
    g.loft(horn,[[y-.041,.362,.457],[y+.017,.432,.518],[y+.033,.419,.513]],13)
    const shell=(a,b,d)=>[.442*sin(a)*cos(b),y+.019+.351*sin(b)+d,.543*cos(a)*cos(b)]
    for(let k=0;k<12;k++){
      for(let j=0;j<3;j++){
        const a=k*PI/6,b=j*.474+.04
        const u=shell(a+.016,b,0),v=shell(a+.504,b,0)
        const x=shell(a+.504,b+.449,.006),q=shell(a+.016,b+.449,.006)
        const point=shell(a+.262,b+.211,.041)
        g.poly(k%2?coat:rust,u,v,point)
        g.poly(dark,v,x,point)
        g.poly((j+k)%2?accent:coat,x,q,point)
        g.poly(rust,q,u,point)
      }
    }
    for(let j=-2;j<=2;j++){
      const h=y+.339-.028*j*j
      g.rod(accent,[0,h-.062,j*.171],[0,h+.091,j*.184-.047],.085,.004,6)
    }
    g.set(1)
    g.rod(dark,[0,y,.277],[0,t-.058,z],.126,.088,8)
    return true
  }
  if(m.heron){
    g.set(0)
    g.loft(coat,[[y-.155,.09,.186],[y-.036,w,.399,-.11],[y+.113,.161,.343,-.065],[y+.18,.083,.173]],10)
    g.set(1)
    const p=[0,y+.194,z-.035],q=[0,t-.19,z-.232]
    g.rod(horn,[0,y,.09],p,.127,.081,8)
    g.rod(rust,p,q,.087,.063,8)
    g.rod(horn,q,[0,t-.044,z],.077,.081,8)
    for(const s of sides)for(let i=0;i<5;i++)
      blade(g,accent,i%2?coat:horn,[s*.056,p[1]+.031,p[2]],
        [s*(.067+.031*i),y-.126+.046*i,p[2]-.039*i],[s*.028,.048,.067])
    return true
  }
  if(m.owl){
    g.set(0)
    g.loft(coat,[[y-.166,.124,.15],[y-.073,w,.279],[y+.184,w*1.168,.251],
      [y+.287,w*.913,.181],[y+.331,w*.523,.174,.106]],11)
    for(let row=0;row<4;row++)for(let j=-4;j<=4;j++){
      const x=j*.061,z0=.271-.079*(j/4)**2,h=y+.286-row*.081
      blade(g,(row+j)%2?rust:horn,accent,[x,h,z0-.056],[x,h-.201,z0+.069],[.054,.005,.018])
    }
    g.set(1)
    g.rod(coat,[0,y+.146,.104],[0,t-.055,z],.217,.208,9)
    return true
  }
  return false
}

export function familyTail(g,m,root,end,blade){
  const {hip:h,length:l,coat,accent,horn,shade:dark,rust}=m
  if(m.fox){
    // A broad brush with a dipped tip that bends over three tail joints.
    const tip=[0,h+.208,-l-.469]
    g.rod(coat,root,end,.084,.153,8)
    g.set(19)
    g.rod(accent,end,tip,.157,.201,9)
    for(let j=0;j<12;j++){
      const q=j*PI/6
      blade(g,j%2?rust:accent,j%3?coat:horn,end,
        [.226*sin(q),tip[1]+.224*cos(q),tip[2]-.115],[.099*cos(q),-.108*sin(q),.029])
    }
    g.set(20)
    const endBrush=[0,h+.365,-l-.852]
    g.rod(horn,tip,endBrush,.208,.008,9)
    for(let j=0;j<11;j++){
      const q=j*2*PI/11
      blade(g,j%2?horn:accent,j%3?rust:coat,
        [.133*sin(q),tip[1]+.129*cos(q),tip[2]+.086],
        [.137*sin(q),endBrush[1]+.153*cos(q)-.04,endBrush[2]+.041+.066*cos(3*q)],
        [.121*cos(q),-.118*sin(q),.027])
    }
    return true
  }
  if(m.lynx||m.ram||m.stag||m.badger||m.tortoise){
    if(m.tortoise)g.rod(dark,[0,h,-l],[0,h-.044,-l-.331],.101,.003,6)
    else{
      const r=m.stag?.103:.064
      g.rod(m.stag?horn:coat,root,end,r,.061,7)
      g.oval(m.lynx?ink:rust,...end,.073,.076,.081,6,4)
      if(m.ram)g.rod(horn,end,[0,h+.126,-l-.331],.064,.009,6)
    }
    return true
  }
  return false
}

// Paint on the bind geometry once. Bands continue across the shoulder
// seam and wing coverts without extra texture samples or per-frame work.
export function markings(geometry,m){
  const {position:pos,link,pigment,detail}=geometry.attributes
  const {pattern,hip,width,head,eye,accent,horn,shade:dark}=m
  if(!pattern)return
  const seed=m.id*.413+m.variation*.36,period=14+(m.range||0)*.53
  const light=pattern===5?dark:pattern%2?horn:accent
  for(let i=0;i<pos.count;i++){
    const joint=link.getX(i)
    if(joint>=25||detail.getZ(i)>.5||joint===3||joint>13&&joint<18)continue
    const x=abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i)
    // A mask must stop at the hairline. Keep antlers and keratin
    // bright against a dark forehead rather than tinting the whole rack.
    if(joint===2&&y>eye+.154)continue
    const a=z+sin(9*y+seed)*.029,b=y-hip
    let wash=0
    if(pattern===1)wash=sin(a*29+seed)*cos(x*31+y*19)>.46?.89:0
    else if(pattern===2)wash=cos(period*a+seed)>.11?.75:0
    else if(pattern===3)wash=x<width*.36&&z>0||z<-.46?.85:0
    else if(pattern===4)wash=sin(period*(z+.93*x))>.42?.88:0
    else if(pattern===5)wash=joint===2&&abs(y-eye)<.093&&z<head+.264||b<-.171?.91:0
    else if(pattern===6)wash=cos((a+y*.28)*period*2.45+seed)>.07?.76:0
    else wash=sin(a*11+seed)*cos(10*x-3*b)>.021?.81:0
    if(!wash)continue
    const p=i*3
    for(let k=0;k<3;k++)pigment.array[p+k]=Math.round(pigment.array[p+k]*(1-wash)+(light>>(16-8*k)&255)*wash)
  }
}
