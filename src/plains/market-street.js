// A continuous timber arcade on the south face of the Mercy Switch elevator.
// Location, camera and touch targets all use the same surveyed offsets.
import * as T from 'three'
import {compose} from '../camera/director.js'
import {stream,ramp,clamp} from './landform.js'
import {batch,blend} from './mesh.js'
import {createTrader} from '../traders/actors.js'
import {contact} from '../traders/contact.js'
import {X,Y,Z,position,journeys,followShot} from '../traders/road.js'

const timber=0x977251,iron=0x363231,brass=0xc98d41,paper=0xffdb98,ink=0x2d211e
const paint=[0x47746b,0x973f2c,0x394252]
const tau=2*Math.PI
const targets={
  goods:[-.97,.49,.69],scale:[0,.52,.69],freight:[.97,.49,.69],
  work:[-1.16,1.64,.08],loan:[1.16,1.64,.08],talk:[0,2.31,-.17],sun:[0,3.69,.37]
}
function bench(m,x,y,z){
  m.kind=1
  const p=(a,b,c)=>[x+a,y+b,z+c]
  const face=(a,b,h,w,v,c)=>m.quad(p(a-w/2,b,h),p(a+w/2,b,h),p(a+w/2,b+v,h),p(a-w/2,b+v,h),c)
  function box(a,b,h,w,v,d,c){
    const l=a-w/2,r=a+w/2,f=h+d/2,k=h-d/2,t=b+v
    face(a,b,f,w,v,c);face(a,b,k,w,v,c)
    m.quad(p(r,b,f),p(r,b,k),p(r,t,k),p(r,t,f),c)
    m.quad(p(l,b,f),p(l,b,k),p(l,t,k),p(l,t,f),c)
    m.quad(p(l,t,f),p(r,t,f),p(r,t,k),p(l,t,k),c)
    m.quad(p(l,b,f),p(r,b,f),p(r,b,k),p(l,b,k),blend(c,ink,.53))
  }
  function brace(a,b,u,v,h,w,c){
    const length=Math.hypot(u-a,v-b),dx=w*(v-b)/(2*length),dy=w*(a-u)/(2*length)
    m.quad(p(a-dx,b-dy,h),p(a+dx,b+dy,h),p(u+dx,v+dy,h),p(u-dx,v-dy,h),c)
  }
  // Turned vessels and lugs. A zero-radius end means a single cap vertex.
  function turn(a,b,h,c,profile,n=9){
    const v=(i,[dy,r])=>p(a+Math.sin(tau*i/n)*r,b+dy,h+Math.cos(tau*i/n)*r)
    for(let k=1;k<profile.length;k++){
      const l=profile[k-1],u=profile[k]
      for(let i=0;i<n;i++){
        const tint=blend(c,ink,(i+5*k)%5*.03)
        if(!l[1])m.tri(v(i,l),v(i,u),v(i+1,u),tint)
        else if(!u[1])m.tri(v(i,l),v(i,u),v(i+1,l),tint)
        else m.quad(v(i,l),v(i,u),v(i+1,u),v(i+1,l),tint)
      }
    }
  }
  return {p,box,face,brace,turn}
}
function counter(m,i,rnd){
  const {p,face,box,brace,turn}=bench(m,position(i),Y,Z)
  const tint=paint[i]
  // Worn boards, alternating tar strips and suspended canvas.
  for(let j=0;j<14;j++){
    const x=(j-6.5)*.245
    face(x,.05,-1.16,.239,2.8,blend(0x2d2420,0x865939,rnd()))
  }
  for(let j=0;j<30;j++){
    const a=(rnd()-.5)*3,b=1+rnd()
    brace(a,b,a+.006,b+rnd()*.44,-1.15,.007,ink)
  }
  // Leave the centre bay open for a hinged counter.
  for(const side of [-1,1]){
    box(side*1.14,.04,.32,.97,.85,.59,ink)
    box(side*1.14,.087,.71,.97,.039,.044,brass)
  }
  for(const x of [-1.51,-.69,.69,1.51]){
    box(x,.05,.65,.038,.777,.05,blend(tint,ink,.53))
    face(x,.714,.68,.023,.023,paper)
    face(x,.145,.68,.023,.023,paper)
  }
  // Suspended hurricane lamps. The two glass cores share a single
  // transparent pass with their haloes below.
  for(const x of [-1.27,1.27]){
    box(x,2.312,.53,.016,.421,.023,iron)
    turn(x,2.203,.53,iron,[[0,.142],[.021,.142],[.092,.047],[.133,.042],[.134,0]])
    turn(x,1.987,.53,iron,[[0,.103],[.051,.119],[.068,.09],[.069,0]])
    for(const q of [-1,1])box(x+.086*q,2.051,.53,.014,.146,.018,brass)
  }
  // Boards put out at opening. A bag of seed and shipping boxes lean
  // against the jambs, leaving a walking strip under the awning.
  for(let k=0;k<2;k++){
    const x=-1.47+.34*k,y=.55-.18*k
    turn(x,0,1.109,rnd()<.5?0xab773f:0xdfae69,[[0,.184],[y*.28,.219],[y*.86,.148],[y,.061],[y+.09,.101],[y+.092,0]])
    face(x,.133,1.326,.186,.093,0x9a4027)
    brace(x-.09,.179,x+.09,.179,1.33,.021,0xffce88)
  }
  box(1.27,0,1.28,.65,.42,.621,timber)
  for(let j=0;j<4;j++)face(1.27,.036+j*.091,1.594,.658,.081,blend(timber,ink,.2+.3*rnd()))
  brace(.97,.03,1.55,.374,1.61,.071,0xd8a264)
  for(const x of [.99,1.55])face(x,.001,1.62,.063,.42,0xb69264)
  face(1.36,.065,1.62,.196,.108,paper)
  for(let j=0;j<3;j++)face(1.32,.085+j*.028,1.63,.083+.035*rnd(),.013,iron)

  for(let k=0;k<6;k++){
    const col=blend(tint,timber,rnd()*.29)
    for(const side of [-1,1])face(1.14*side,.05+k*.133,.62,.97,.126,col)
  }
  for(const side of [-1,1]){
    box(1.175*side,.84,.32,1.04,.1,.74,timber)
    box(1.155*side,.817,.63,1,.017,.085,brass)
    const x=1.67*side
    box(x,0,.17,.13,2.94,.13,timber)
    box(x,.14,.18,.153,.11,.151,iron)
    brace(x,1.93,side*1.1,2.52,.246,.11,timber)
    for(let j=0;j<3;j++)face(x,.2+j*.92,.265,.03,.03,paper)
    box(side*1.21,1.04,-.78,.87,.055,.53,timber)
    box(side*1.22,1.8,-.78,.87,.055,.53,timber)
    for(let j=0;j<4;j++){
      const a=side*(.96+j*.17),b=1.855
      box(a,b,-.78,.13,.18+rnd()*.12,.11,blend(tint,timber,rnd()))
      face(a,b+.03,-.72,.104,.082,paper)
    }
  }
  for(let j=0;j<15;j++){
    const a=(j-7.5)*.235,b=a+.235,c=j%2?tint:0xdbbf8a
    const high=2.85+.02*rnd(),tip=2.49+rnd()*.036
    m.quad(p(a,3.06,-1.24),p(b,3.06,-1.24),p(b,high,.85),p(a,high,.85),c)
    m.quad(p(a,high,.85),p(b,high,.85),p(b,tip+.035,.85),p(a,tip+.035,.85),c)
    m.tri(p(a,tip+.035,.85),p((a+b)/2,tip,.87),p(b,tip+.035,.85),c)
  }
  box(0,2.61,.89,2.17,.43,.064,ink)
  box(0,2.62,.9,2.14,.405,.058,brass)
  // Shipping trunk at right, trading tray at left.
  box(.99,.94,.39,.55,.281,.348,blend(tint,timber,.57))
  box(.99,1.22,.39,.58,.041,.353,timber)
  for(const dx of [-.17,.17])box(.99+dx,.94,.39,.045,.33,.36,iron)
  face(.99,1.12,.577,.086,.11,brass)
  face(.99,1.144,.58,.029,.076,ink)
  face(.99,.985,.576,.198,.073,paper)
  for(let j=0;j<4;j++)face(.93+j*.035,1.022,.58,.025,.011,ink)
  for(let j=0;j<2;j++)box(-.99,.95+j*.085,.365,.63,.077,.438,timber)
  for(const x of [-1.23,-.75])face(x,.95,.59,.045,.16,brass)
  // The work fixtures share a shelf height but carry distinct silhouettes.
  if(i===0){
    turn(-1.16,1.094,-.64,iron,[[0,.148],[.21,.252],[.32,.234],[.365,.24],[.381,0]])
    turn(-1.16,1.47,-.64,brass,[[0,.26],[.045,.08],[.093,.05],[.1,0]])
    for(let k=0;k<2;k++){
      const a=1.05+.334*k
      turn(a,1.094,-.638,0xe2b877,[[0,.126],[.14,.185],[.32,.13],[.39,.046],[.445,.089],[.446,0]])
      face(a,1.21,-.45,.18,.053,tint)
    }
  }else if(i===1){
    turn(-1.18,1.094,-.6,0x658475,[[0,.16],[.06,.14],[.092,.093],[.521,.092],[.55,.11],[.57,0]])
    box(-1.31,1.429,-.6,.22,.081,.09,0x658475)
    brace(-1.21,1.69,-.87,1.48,-.531,.05,brass)
    for(let k=0;k<6;k++)turn(1.2,1.094+.081*k,-.63,0xebae60,[[0,.213],[.036,.254],[.08,.216],[.081,0]])
  }else{
    box(-1.21,1.094,-.6,.15,.65,.12,iron)
    for(let k=0;k<3;k++){
      m.kind=0
      face(-1.21,1.133+.205*k,-.532,.126,.15,[0x302619,0xeb8129,0xb61207][k])
      m.kind=1
    }
    for(let k=0;k<5;k++){
      box(1.18,1.095+.086*k,-.615,.54,.084,.44,k%2?iron:0x913321)
      face(1.18,1.105+.086*k,-.39,.47,.052,paper)
    }
  }
}
// All opaque architecture joins the ordinary streamed parcel. Saleable
// stock is a separate draw range so a trade needn't invalidate sunlight.
export function streetMesh(m,lod){
  if(lod>1)return
  const {box,face,brace}=bench(m,X,Y,Z),rnd=stream(6309)
  box(0,-.25,.84,10.68,.196,4.86,0x493026)
  for(let j=0;j<25;j++){
    box(0,-.06,-1.5+j*.193,10.68,.061,.178,blend(0xcf9c69,0x5d402b,rnd()))
    if(!lod&&j>9)for(let i=0;i<3;i++){
      const x=position(i)-X+.53,z=-1.5+j*.193
      box(x,.002,z,.018,.002,.174,ink)
      for(const a of [-.068,.068])box(x+a,.002,z,.03,.006,.026,iron)
    }
  }
  for(let j=0;j<10;j++){
    const x=j*1.14-5
    box(x,-3.45,2.99,.16,3.21,.16,0x593f2b)
    if(j<9)brace(x,-1.16,x+1.14,-.25,3.08,.118,timber)
  }
  for(let j=0;j<6;j++)box(2.63,-.435-j*.215,3.42+j*.34,2.38,.209,.352,timber)
  for(let i=0;i<3;i++){
    if(!lod)counter(m,i,rnd)
    else{
      const x=position(i)-X
      box(x,.02,.24,3.35,.908,.72,paint[i])
      box(x,2.65,-.13,3.5,.34,2,paint[i])
      face(x,.02,-1.16,3.31,2.91,ink)
      for(const a of [-1,1])box(x+a*1.66,.02,.21,.13,2.72,.13,timber)
    }
  }
}

function produce(i,mat,at=[-.99,1.105,.35]){
  const m=batch(0,0),g=bench(m,...at),amount=[0]
  const rnd=stream(3517+i)
  for(let j=0;j<9;j++){
    const a=(j%3-1)*.165,h=(Math.floor(j/3)-1)*.13
    if(!i){
      g.turn(a,0,h,blend(0xb83821,0xfda235,rnd()),[[0,.053],[.065,.092],[.132,.071],[.125,0]],7)
      g.brace(a,.12,a+.027,.166,h,.012,ink)
    }else if(i===1){
      g.box(a,0,h,.069,.34+rnd()*.17,.056,blend(0xb2843a,0xffdf87,rnd()))
      g.box(a,.16,h,.071,.043,.073,0x863f30)
    }else if(i===3){
      for(let n=0;n<3;n++)g.turn(a,n*.065,h,0xd2a56d,[[0,.064],[.027,.089],[.062,.068],[.063,0]],8)
      g.box(a,0,h,.019,.197,.174,ink)
    }else{
      g.turn(a,0,h,0x546866,[[0,.071],[.18,.072],[.202,.033],[.254,.032],[.26,0]],7)
      g.face(a,.043,h+.073,.068,.076,paper)
      g.box(a,.244,h,.063,.041,.066,brass)
    }
    amount.push(m.indices.length)
  }
  const mesh=new T.Mesh(m.finish(),mat)
  mesh.userData.amount=amount
  return mesh
}
function signboard(i){
  const c=document.createElement('canvas')
  c.width=768;c.height=136
  const g=c.getContext('2d')
  g.fillStyle=['#173b31','#6e2d1c','#223040'][i]
  g.fillRect(0,0,c.width,c.height)
  g.textAlign='center'
  g.font='bold 83px Georgia,serif'
  g.fillStyle='#ffe5a8'
  g.fillText(['A D A   P I K E','O R R I S   V A N E','M O T H   B E L L'][i],384,83,680)
  g.font='bold 27px Georgia,serif'
  g.fillStyle='#dba868'
  g.fillText(['★   RELIEF  KITCHEN   •   No. 6   ★','★   WELL  &  PUMP  REPAIR   ★','★   NIGHT  FREIGHT   •   M. S.   ★'][i],384,119)
  const rnd=stream(417+i)
  for(let j=0;j<1200;j++){
    g.fillStyle=j%3?'#0f0b074f':'#fff3b531'
    g.fillRect(rnd()*768,rnd()*136,1+6*rnd(),1+2*rnd())
  }
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  return t
}
function glowTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const g=canvas.getContext('2d')
  const light=g.createRadialGradient(64,64,3,64,64,62)
  light.addColorStop(0,'#ffeb96')
  light.addColorStop(.12,'#ffbe54e3')
  light.addColorStop(.45,'#e9691244')
  light.addColorStop(1,'#e4541300')
  g.fillStyle=light;g.fillRect(0,0,128,128)
  g.fillStyle='#fffbcf'
  g.fillRect(58,56,12,16)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}
function counterGate(i,mat){
  // The scale moves with the gate. Hinge in line with its centre
  // so the swing opens clear of the neighbouring sacks.
  const m=batch(0,0),{box,face,turn}=bench(m,.64,0,-.61)
  box(0,.04,.565,1.27,.85,.1,ink)
  for(let k=0;k<6;k++)face(0,.05+k*.133,.62,1.27,.126,blend(paint[i],timber,(k%4)*.067))
  box(0,.087,.71,1.27,.039,.044,brass)
  box(0,.84,.607,1.28,.1,.29,timber)
  box(0,.817,.63,1.27,.017,.085,brass)
  box(0,.94,.614,.493,.049,.29,iron)
  turn(0,.989,.614,brass,[[0,.105],[.065,.052],[.1,.058],[.167,.247],[.19,.256],[.169,0]],16)
  for(let j=0;j<4;j++)face((j-1.5)*.09,.95,.761,.047,.024,paper)
  // Slit in a tobacco tin for payments while the trader is away.
  turn(.449,.94,.607,0x55675e,[[0,.114],[.183,.114],[.196,.119],[.206,.119],[.206,0]],12)
  turn(.449,1.132,.607,brass,[[0,.122],[.022,.122],[.022,0]],12)
  box(.449,1.154,.607,.119,.004,.017,ink)
  face(.449,.98,.723,.119,.093,paper)
  face(.449,1.023,.724,.091,.016,paint[i])
  const gate=new T.Mesh(m.finish(),mat)
  gate.position.set(-.64,0,.61)
  return gate
}

function figures(stage,mat){
  const halo=glowTexture()
  return Array.from({length:3},(_,i)=>{
    const root=new T.Group()
    const stock=produce(i,mat)
    const letters=new T.Mesh(new T.PlaneGeometry(2.1,.374),new T.MeshBasicMaterial({map:signboard(i)}))
    letters.position.set(0,2.819,.938)
    const gate=counterGate(i,mat)
    const glow=new T.MeshBasicMaterial({map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    const lamps=new T.InstancedMesh(new T.PlaneGeometry(1.18,1.18),glow,2)
    lamps.setMatrixAt(0,new T.Matrix4().makeTranslation(-1.27,2.13,.675))
    lamps.setMatrixAt(1,new T.Matrix4().makeTranslation(1.27,2.13,.675))
    root.add(letters,gate,stock,lamps)
    stage.add(root)
    return {root,letters,gate,stock,glow}
  })
}

// A farm's exchange box stays beside the stairs when the trader
// approaches and leaves. Move actual units out of the pack as they
// are laid out, including a failed bid or a relief delivery.
function exchange(stage,mat,id){
  const m=batch(0,0),{box,brace,face}=bench(m,0,0,0)
  for(const a of [-.28,.28])for(const h of [-.17,.17]){
    box(a,-.29,h,.067,.88,.087,blend(ink,timber,.44))
  }
  box(0,.08,0,.624,.48,.417,ink)
  for(let j=0;j<5;j++)box(0,.09+j*.094,0,.618,.086,.45,blend(timber,ink,j*.091))
  brace(-.284,.116,.271,.544,.227,.055,brass)
  box(0,.562,0,.69,.057,.49,0xb88952)
  box(0,.601,.235,.69,.083,.036,paint[id])
  face(.127,.284,.234,.174,.112,paper)
  for(let n=0;n<4;n++)face(.084,n*.021+.304,.236,.076+(n%3)*.033,.008,ink)
  const root=new T.Mesh(m.finish(),mat)
  stage.add(root)
  const lots=[]
  function present(p,ox,oz){
    root.visible=!!p?.stand
    if(!root.visible)return
    root.position.set(p.stand.x-ox,p.stand.y,p.stand.z-oz)
    root.rotation.y=p.rotation-p.side*.28
    if(p.offered&&!lots[p.kind]){
      const stock=lots[p.kind]=produce(p.kind,mat,[0,.619,.063])
      stock.scale.set(1.16,1,1.16)
      root.add(stock)
    }
    for(const [kind,stock] of lots.entries())if(stock){
      stock.visible=p.offered>0&&kind===p.kind
      if(stock.visible)stock.geometry.setDrawRange(0,stock.userData.amount[p.offered])
    }
  }
  return present
}

export function marketStreet(stage,material,plate){
  let active=false,index=0,elapsed=0,from=0,cursor=0,opening=false,cast,started
  const points={station:{},trader:{}}
  const locate=journeys(),poses=[],bodies=[]
  let following=false,world,tick,speaker=-1,spoken
  function talk(){
    speaker=index
    spoken=tick
  }
  function prepare(land,s,nearby){
    world=land
    tick=s[0]
    const sub=(s[1]||0)/60
    // The home camera never sees the road. Avoid all address surveys
    // and rig work until a player approaches town or explores a farm.
    if(land.seed!==42||(!active&&!nearby)){poses.length=0;return}
    for(let i=0;i<3;i++)poses[i]=locate(land,s,i,sub)
  }

  for(const key in targets)points[key]={}
  const duration=()=>opening?.78:.54
  const moving=()=>active&&elapsed<duration()
  function enter(i=0){
    following=false
    const next=clamp(i|0,0,2)
    if(active&&index===next)return
    opening=!active
    if(opening)cursor=next
    from=cursor
    active=true;index=next;elapsed=0;started=undefined
  }
  function exit(){active=following=false;speaker=-1}
  function follow(i=index){
    enter(i)
    following=true
    cursor=from=index
    elapsed=duration()
  }
  function unfollow(){following=false}

  function track(dt,reduced,tick){
    if(!active)return null
    if(following&&poses[index])return followShot(world,poses[index])
    // A slow device may drop the middle shots entirely. Do not stretch
    // the crossing to match the clamped time step of the pose solver.
    started??=tick
    const age=tick==null?0:((tick-started)>>>0)/20
    elapsed=Math.max(age,elapsed+(reduced?2:dt))
    const t=ramp(0,duration(),elapsed)
    cursor=from+(index-from)*t
    const x=position(cursor),pull=opening?(1-t)*6:1.4*t*(1-t)
    const eye=[x-.082*pull,Y+1.86+.32*pull,Z+4.24+pull]
    const aim=[x,Y+1.31+.143*pull,Z]
    const shot=compose('switch',eye,aim,3.61+.82*pull,4.47+.69*pull,{moving:moving()})
    return {shot,site:{x,z:Z}}
  }
  function display(s,x,z,ox,oz,seed,light,t,reduced,dt){
    const near=seed===42&&Math.hypot(x-X,z-Z)<12
    if(near)cast??=figures(stage,material)
    for(let i=0;i<3;i++){
      const p=poses[i]
      if(cast){
        const {root,gate,letters,stock,glow}=cast[i]
        root.visible=near
        if(near){
          root.position.set(position(i)-ox,Y,Z-oz)
          const goods=s[592]?s[620+12*i+i]:5
          stock.geometry.setDrawRange(0,stock.userData.amount[clamp(goods,0,9)])
          glow.opacity=.79+.16*light.evening+(reduced?0:.043*Math.sin(t*13+i))
          const tint=.55+.28*light.direct
          letters.material.color.setRGB(tint*1.11,tint,.91*tint)
          gate.rotation.y=-Math.PI*.5*(p?.gate||0)
        }
      }
      // One living model per identity, shared across the counter, the
      // shoulder of the road and normal resident visits to this farm.
      const visible=p&&Math.hypot(x-p.x,z-p.z)<18
      if(!visible&&!bodies[i])continue
      if(!bodies[i]){
        const actor=createTrader(i),shadow=contact(plate)
        stage.add(actor.root,shadow)
        bodies[i]={actor,shadow}
      }
      if(visible&&p.stand)bodies[i].present??=exchange(stage,material,i)
      const {actor,shadow,present}=bodies[i]
      present?.(visible?p:null,ox,oz)
      actor.root.visible=shadow.visible=!!visible
      if(!visible)continue
      actor.root.position.set(p.x-ox,p.y,p.z-oz)
      actor.root.rotation.y=p.yaw
      const speaking=speaker===i&&((tick-spoken)>>>0)<64&&p.action==='idle'&&!p.walking
      // Even at a quiet counter a neighbour walking past catches an eye.
      let gaze=0
      if(p.place==='switch'&&!p.walking&&!speaking&&p.action==='idle'){
        for(const peer of poses)if(peer.walking&&peer.place==='switch'){
          const dx=peer.x-p.x,dz=peer.z-p.z
          gaze+=clamp(dx*.6,-1,1)*ramp(5.6,1.9,Math.hypot(dx,dz))
        }
      }
      actor.pose({...p,action:speaking?'talk':p.action,time:t,dt,reduced,light,gaze:clamp(gaze,-1,1)})
      shadow.position.copy(actor.root.position)
      shadow.userData.fit(p,light)
    }
  }
  function project(place,ox,oz){
    place(points.station,-3.17-ox,14.99,-47.62-oz)
    const p=poses[index]
    // Centre the hit on the face, clear of the actual scale underneath.
    if(active&&p&&(following||p.place==='switch'&&p.z<Z+3.45)){
      place(points.trader,p.x-ox,p.y+(p.action==='rest'?1.45:1.62),p.z-oz,.34)
    }else points.trader.y=-10000
    if(active)for(const name in targets){
      const [x,y,z]=targets[name]
      place(points[name],position(index)+x-ox,Y+y,Z+z-oz)
    }
  }
  return {points,enter,exit,prepare,follow,unfollow,talk,get following(){return following},track,display,project,step:delta=>enter(index+delta),
    get active(){return active},get index(){return index},get moving(){return moving()}}
}
