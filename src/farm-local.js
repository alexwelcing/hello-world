// Depression-era repair work, all within existing survey footprints.
// The porch details fasten to the outer face of a beam or upright. Keep
// the central bay and the full stair run open for both residents.
const {sin,cos,PI}=Math
const slate=0x4d4943,umber=0x5c3f2f,iron=0x373333

function screen(g,l,r,z){
  // A folding slat shade. The pull cords bow in the opposite direction
  // from the sag of the wooden slats.
  const {quad,rod,fade,wear}=g
  const base=g.region===4?0x89714e:0x9d5a37
  const drop=.53+.43*((g.key>>>9)%11)/10
  const at=(u,v,d=0)=>[l+(r-l)*u,2.535-drop*v-.043*sin(u*PI)*v,z+.123+.092*v*v+d]
  const n=g.far?3:11
  for(let j=0;j<n;j++){
    const k=j/n,a=(j+.94)/n
    const tint=fade(base,wear(.76,1.18))
    for(let i=0;i<3;i++){
      const x=i/3,y=(i+1)/3
      if(i===2&&j===n-1&&g.key%2)continue
      quad(at(x,k),at(y,k),at(y,a,.012),at(x,a,.012),tint)
    }
  }
  if(g.far)return
  for(const u of [.077,.92]){
    rod(at(u,0,.03),at(u,.52,.072),.012,.012,iron,3)
    rod(at(u,.52,.072),at(u,.95,.03),.012,.012,iron,3)
  }
  rod(at(0,.97,.04),at(1,.97,.04),.041,.042,umber)
}

function canvas(g,l,r,z){
  // Eight gores of faded striped cotton, one torn hem and two iron
  // braces. The striped wedges follow the bowed edge of the awning.
  const {tri,quad,rod,wear,fade}=g
  const shade=g.region===1?0x476054:0x3c4c60
  const at=(u,v)=>[l+(r-l)*u,2.57-.245*v-.083*v*sin(u*PI),z+.105+.284*v]
  for(const i of [0,1])rod([at(i,0)[0],1.93,z],at(i,1),.029,.025,iron,3)
  for(let j=0;j<9;j++){
    const a=j/9,b=(j+1)/9,p=at(a,1),q=at(b,1)
    const color=fade(j%2?0xd7c38e:shade,wear(.77,1.05))
    quad(at(a,0),at(b,0),q,p,color)
    if(g.far)continue
    const rim=v=>{
      const t=at(a+(b-a)*v,1)
      t[1]-=.063+.177*sin(v*PI)
      t[2]+=.031
      return t
    }
    if(j===7){tri(p,q,rim(.71),color);continue}
    quad(p,q,rim(1),rim(0),fade(color,.83))
    tri(rim(0),rim(1),rim(.5),fade(color,.77))
  }
}
function lattice(g,l,r,z){
  const {rod,quad,tri,fade}=g
  const tone=g.palette.trim
  const y=2.493,depth=z+.109,n=6
  const p=(u,v,h=0)=>[l+(r-l)*u,y-v,depth+h]
  const tint=fade(tone,1.19)
  rod(p(0,.35),p(1,.35),.033,.033,tint,4)
  for(let i=0;i<n;i++){
    const a=i/n,b=(i+1)/n
    if(g.region===3){
      // Salvaged pickets cut to a sunflower point.
      const c=fade(i%2?tone:0xc79b44,.96)
      quad(p(a,.0),p(b-.011,.0),p(b-.017,.28),p(a+.004,.31),c)
      tri(p(a+.004,.31),p(b-.017,.28),p(a+.061,.53),c)
    }else{
      rod(p(a,0),p(b,.355),.032,.026,tint,3)
      if(!g.far)rod(p(a,.355,.049),p(b,0,.049),.033,.028,tone,3)
    }
  }
}
function adobe(g,x,z){
  // Local red sandstone or a dark layer of ferruginous caprock.
  const {box,wear,fade}=g
  const color=g.region===7?0x57463d:0xa25638
  const layers=g.far?2:7
  const bottom=Math.min(-.34,g.soil(x,z)-.14),h=(1.101-bottom)/layers
  box(x,(1.1+bottom)*.5,z,.434,1.10-bottom,.446,0x413331)
  for(let i=0;i<layers;i++){
    const y=bottom+h*(i+.5),w=wear(.494,.539)
    box(x+wear(-.019,.019),y,z,w,h-.017,w,fade(color,wear(.78,1.21)))
    if(!g.far)box(x+wear(-.149,.131),y,z+w/2,.017,.99*h,.017,0x493527)
  }
  box(x,1.119,z,.593,.101,.593,0x8f816b)
}
export function regionalPorch(g,poles,z){
  const [l,a,b,r]=poles
  const id=g.region
  if(id===0||id===7)for(const x of [l,r])adobe(g,x,z-.046)
  for(const [x,y] of [[l,a],[b,r]]){
    if(g.work>=0&&x>0)continue // The right bay belongs to the workshop.
    if(id===1||id===5)canvas(g,x+.07,y-.07,z)
    if(id===3||id===6||id===7)lattice(g,x+.061,y-.061,z)
    if((id===0||id===4)&&((x<0)===(g.key%2===1)))screen(g,x+.103,y-.103,z)
  }
  if(id===2||id===4){
    // A galvanised half-round gutter, lost its fall at one end. The
    // downpipe runs behind the outside post on the low side.
    const {rod}=g
    const a=[l-.174,2.61,z+.17],b=[r+.155,2.547,z+.17]
    rod(a,b,.088,.087,0x747468,6,true)
    rod([r+.13,b[1],b[2]],[r+.152,2.27,z-.067],.053,.057,slate,5)
    rod([r+.152,2.27,z-.067],[r+.139,.342,z-.066],.057,.057,slate,5)
    if(!g.far){
      const h=[r+.139,.342,z-.066]
      rod(h,[r+.29,.249,z+.08],.061,.064,0x746157,6,true)
      for(const y of [.56,1.591,2.117]){
        rod([r+.152,y,z-.067],[r+.152,y+.063,z-.067],.074,.074,umber,6)
      }
    }
  }
}

// Reuse a surveyed pump site for a farm cistern. The support feet stop
// inside its existing 2.5 m square and brace the drum from below. These
// towers belong to the same opaque colour, depth and shadow batches.
export function cistern(g){
  const {rod,quad,box,tri,soil,wear,rand,fade,far}=g
  const zinc=g.region===2||g.region===7
  const base=rand(3.71,5.35),top=base+rand(1.92,2.46)
  const width=1.132,n=far?9:18
  const post=zinc?slate:0x624937
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=1.009*i,z=1.009*j,y=soil(x,z)
    const pt=(s,t)=>[i*s*(1.009-.236*t),t*base,j*(1.009-.236*t)]
    const a=pt(1,0)
    a[1]=Math.min(-.16,y-.086)
    rod(a,pt(1,1),.143,.113,post,4)
    if(!far)box(x,y-.031,z,.422,.49,.396,0x796859)
    const cross=(s,t)=>{
      const [u,v,w]=pt(s,t)
      return i===j?[u,v,w]:[w*i*j,v,u*i*j]
    }
    for(const k of [0,1]){
      rod(cross(1,.09+.44*k),cross(-1,.5+.44*k),.054,.06,post,3)
      if(!far)rod(cross(-1,.09+.44*k),cross(1,.5+.44*k),.059,.053,post,3)
    }
    rod(cross(1,.5),cross(-1,.5),.093,.094,post)
  }
  box(0,base-.073,0,2.419,.157,2.418,0x4d4037)
  const tone=zinc?0x777c79:0x876247
  const roof=zinc?0x635750:g.palette.roof
  const rim=(k,y,r=width)=>[r*sin(k*PI*2/n),y,r*cos(k*PI*2/n)]
  const height=top+.534
  for(let k=0;k<n;k++){
    const wall=fade(tone,wear(.73,1.26))
    quad(rim(k,base),rim(k+1,base),rim(k+1,top),rim(k,top),wall)
    tri(rim(k,top,1.219),rim(k+1,top,1.219),[0,height,0],fade(roof,wear(.83,1.14)))
    for(let j=0;j<(far?2:4);j++){
      const y=base+.16+j*(top-base-.34)/(far?1:3)
      quad(rim(k,y,1.157),rim(k+1,y,1.157),rim(k+1,y+.059,1.157),rim(k,y+.059,1.157),iron)
    }
    if(far)continue
    const l=k+wear(.1,.7),y=wear(base+.24,top-.37)
    tri(rim(l,y,1.15),rim(l+.12,y,1.15),rim(l+.027,y-.617,1.15),fade(wall,.67))
    rod(rim(k,top,1.216),[0,height,0],.025,.021,0x716454,3)
  }
  rod([0,height-.083,0],[0,height+.129,0],.087,.078,iron,7,true)
  rod([-.33,base,0],[-.33,soil(-.33,0)-.422,0],.089,.089,iron,5)
  if(far)return
  const floor=soil(0,1.166),steps=Math.ceil((top-floor)/.34)
  for(const s of [-1,1])rod([s*.224,floor-.066,1.17],[s*.224,top+.079,1.181],.037,.039,post)
  for(let j=1;j<=steps;j++){
    const y=floor+(top-floor)*j/steps
    rod([-.229,y,1.186],[.229,y,1.186],.024,.027,iron,3)
  }
}

// A last spray of leaves survives on the sheltered branches. Build it
// around a joint common to both tiers so distant colour never floats.
export function crown(g,[x,y,z],yaw,tip){
  const v=(g.key+Math.imul(tip,0x9e3779b1))>>>0
  if(y<2.5||v>>>30===(g.region===1?1:2)||(g.region===5&&v>>>31))return
  const a=.25+(v&255)*.0009
  const light=g.region===1?0x88833b:0x8b7953
  const dark=g.region===1?0x494b2d:0x544936
  const at=(i,h)=>[x+a*cos(yaw+i)+.11,y+a*h,z+a*sin(yaw+i)]
  for(let k=0;k<(g.far?2:5);k++){
    const d=k*2.41
    g.tri([x,y,z],at(d,-.49),at(d+1.61,.18+.3*sin(d)),g.fade(k%2?light:dark,.97+.21*sin(d)))
  }
}

// A short run of lath windbreak, stitched to two strands of wire.
// Keep the slats out of the lane and seated against the fence posts.
export function windbreak(g,left,right){
  const {wear,fade,quad,tri}=g
  const a=left(.8),b=right(.8)
  const slats=g.far?7:14,sag=wear(.023,.14)
  for(let i=0;i<slats;i++){
    if(!g.far&&wear()<.17)continue
    const u=(i+.41)/slats
    const x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u-sag*4*u*(1-u)
    const z=a[2]+(b[2]-a[2])*u+.044,w=g.far?.101:.055
    const lean=wear(-.076,.087)
    const p=(d,h)=>[x+d*w+lean*h,y+h,z+d*.009]
    const tone=fade(g.region===6?0x915537:g.palette.barn,wear(.64,1.32))
    const h=wear(.08,.237)
    quad(p(-1,-.69),p(1,-.673),p(1,h),p(-1,h),tone)
    if(!g.far)tri(p(-1,h),p(1,h),p(lean*7,h+.103),fade(tone,1.27))
  }
}
