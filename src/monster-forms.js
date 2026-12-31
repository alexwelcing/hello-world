// Cross-sections follow a bone or an authored centreline. The ridges on
// horns, talons and armour are part of the silhouette at both resolutions.
const {sin,cos,abs,max,min,hypot,PI,round}=Math
const clamp=t=>max(0,min(1,t))
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
const HIDE=0,HORN=1,FIN=2,EYE=3
export function beastForms(m,tools){
  const {low,J,tube,vertex,paint,coat,tawny,cream,mid,dark,pad,guardHair}=tools
  const {size,face,pip}=m
  const ivory=pip?0xd9bd8a:0xc1bfa3
  const ridge=pip?0x965d3e:0x87958a
  const black=pip?0x221c19:0x171e23
  const ochre=pip?0xcb8545:0x9c9e86
  const n=(v,l)=>low?l:v
  const scale=j=>j===J.head||J.ear.includes(j)?face:size
  function emit(j,x,y,z,color,kind,uv){
    const k=scale(j)
    // The tail is attached to the pelvis at its base. The tip gets all
    // the swing, so a wag travels the full length of the tapered trunk.
    const bone=j===J.tail?[J.body,J.tail,clamp((-z-.437)*1.39)]:j
    vertex(k*x,k*y,k*z,color,bone,uv,kind)
  }
  // Each section gives x y z, two radii and the local pigment.
  function sweep(j,rows,axis=Z,count=8,kind=HIDE,detail=null){
    const frames=rows.map((r,i)=>{
      const p=rows[max(0,i-1)],q=rows[min(rows.length-1,i+1)]
      let u=q[0]-p[0],v=q[1]-p[1],w=q[2]-p[2]
      const len=hypot(u,v,w)
      u/=len;v/=len;w/=len
      let a=v*axis[2]-w*axis[1],b=w*axis[0]-u*axis[2],c=u*axis[1]-v*axis[0]
      const norm=hypot(a,b,c)
      a/=norm;b/=norm;c/=norm
      return [a,b,c,b*w-c*v,c*u-a*w,a*v-b*u]
    })
    const last=rows.length-1
    return tube(n(count,max(4,round(count*.625))),last,(angle,t)=>{
      const i=round(t*last),r=rows[i],[a,b,c,d,e,f]=frames[i]
      const cosine=cos(angle),sine=sin(angle)
      const x=r[3]*sine,y=r[4]*cosine
      const col=detail?detail(r[5],sine,cosine,t,angle):r[5]
      emit(j,r[0]+a*x+d*y,r[1]+b*x+e*y,r[2]+c*x+f*y,col,kind)
    })
  }
  function barb(j,a,b,c,r,k,color,tip,axis=Z,kind=HORN,count=7){
    const rows=[],steps=n(4,3)
    for(let i=0;i<=steps;i++){
      const t=i/steps,u=1-t
      const p=a.map((value,l)=>value*u*u+2*t*u*b[l]+c[l]*t*t)
      const radius=.018+(.74+.49*sin(t*PI))*u**.84
      rows.push([...p,r*radius,k*radius,paint(color,tip,t*t)])
    }
    return sweep(j,rows,axis,count,kind)
  }
  function oval(j,where,r,color,edge=color,kind=HIDE,count=10){
    return tube(n(count,max(5,round(count*.62))),n(6,4),(a,t)=>{
      const angle=(t-.5)*PI*.97,w=cos(angle)
      emit(j,where[0]+r[0]*w*sin(a),where[1]+r[1]*sin(angle),
        where[2]+r[2]*w*cos(a),paint(color,edge,t),kind)
    })
  }
  // Deep cheeks taper into a long bony bridge. Unlike a painted face,
  // both snout and chin project in front of the orbits in profile.
  function skull(){
    const sections=[
      [-.206,.020,.039,.051],[-.187,.017,.108,.104],[-.151,.010,.167,.142],
      [-.085,.012,.201,.166],[-.035,.004,.212,.177],[.013,.006,.208,.166],
      [.059,.001,.189,.147],[.101,.002,.162,.128],[.139,.001,.130,.111],
      [.170,-.007,.116,.088],[.203,-.018,.100,.075],[.248,-.024,.086,.066],
      [.294,-.025,.081,.057],[.318,-.024,.061,.042],[.322,-.037,.026,.013]
    ]
    const area=tube(n(32,22),sections.length-1,(a,t)=>{
      const [z,y,w,h]=sections[round(t*(sections.length-1))]
      const X=sin(a),Y=-cos(a)
      const x=w*X*(1-.074*Y)*(pip?1:.96),v=y+h*Y
      const lower=clamp((-.028-v+abs(x)*.23)*19)
      const mask=clamp((.090-abs(v+.089-.85*(z-.017)))*13)
      const eye=clamp(1-hypot(abs(x)-.126,v-.04,z-.126)*10)
      const nose=clamp((z-.196)*7.3)
      const top=paint(coat,tawny,.25+Y*.35)
      let col=paint(top,mid,mask*clamp(abs(x)*7)*.82)
      col=paint(col,cream,lower*.86)
      col=paint(col,black,eye*.84)
      col=paint(col,dark,nose*.60)
      emit(J.head,x,v,z,col,HIDE)
    })
    guardHair(area,J.head,260,.052*face,(x,y,z)=>{
      const s=x<0?-1:1
      if(abs(x)<.137*face||z>.093*face)return
      return [s*.55,-.64,-.63,s,.06,.24]
    })
    // Lower jaw, mouth seam and enamel. The overbite is visible even at
    // the lower geometry tier. The two animals favour opposite sides.
    sweep(J.head,[
      [0,-.052,.012,.112,.054,mid],[0,-.087,.066,.143,.065,mid],
      [0,-.103,.161,.099,.046,cream],[0,-.110,.237,.074,.030,cream],
      [0,-.099,.284,.064,.025,ivory],[0,-.086,.301,.044,.009,dark]
    ],Y,16)
    sweep(J.head,[
      [0,-.041,.273,.076,.044,dark],[0,-.036,.311,.074,.043,black],
      [0,-.041,.332,.048,.032,0x372f28],[0,-.042,.341,.033,.021,black]
    ],Y,14,HORN)
    for(const s of [-1,1]){
      oval(J.head,[s*.047,-.034,.331],[.017,.010,.008],0x0e0c0c,black,HORN)
      sweep(J.head,[
        [s*.166,-.054,.080,.002,.003,dark],[s*.130,-.063,.134,.009,.013,black],
        [s*.097,-.071,.207,.008,.009,black],[s*.073,-.078,.267,.008,.011,black],
        [s*.040,-.076,.305,.006,.008,dark]
      ],Y,7,HORN)
      const fang=(pip?1:-1)===s?.159:.146
      barb(J.head,[s*.088,-.062,.234],[s*.097,-.111,.245],[s*.082,-fang,.233],.019,.022,ivory,cream)
      barb(J.head,[s*.107,-.072,.177],[s*.112,-.097,.193],[s*.106,-.112,.196],.011,.013,ivory,cream)
      // Angular orbital ridges and tear stripe.
      sweep(J.head,[
        [s*.038,.067,.163,.010,.012,mid],[s*.077,.071,.164,.022,.021,ochre],
        [s*.119,.083,.134,.032,.036,coat],[s*.165,.091,.079,.033,.033,mid],
        [s*.193,.086,.019,.025,.023,ridge],[s*.232,.082,-.058,.003,.004,dark]
      ],Y,10,HORN)
      barb(J.head,[s*.122,.011,.142],[s*.117,-.044,.172],[s*.097,-.058,.207],.017,.009,dark,mid,Z,HIDE)
      eye(s)
      // Heavy overlapping cheek plates sweep outward behind the jaw.
      for(let i=0;i<3;i++){
        const y=.032-i*.053
        barb(J.head,[s*.148,y,.106-i*.015],[s*(.227-.008*i),y-.012,.014],
          [s*(.267-.014*i),y-.029*i,-.092-.009*i],.022,.044,
          i===0?mid:i===1?coat:ivory,i===0?black:i===1?ridge:cream,Y,HORN,9)
      }
    }
    // Inherited double fleck and diamond on the raised forehead scutes.
    if(pip){
      oval(J.head,[-.052,.131,.108],[.022,.008,.026],ivory,cream,HORN)
      oval(J.head,[.016,.151,.083],[.014,.008,.018],tawny,ivory,HORN)
    }else{
      sweep(J.head,[
        [0,.17,.018,.004,.01,mid],[0,.159,.083,.037,.015,ivory],
        [0,.122,.139,.003,.003,cream]
      ],Y,8,HORN)
    }
  }
  function eye(s){
    // A shallow cornea, pointier towards the nose. Lids, iris and pupil
    // are drawn in a fixed eye chart so the gaze stays within the socket.
    tube(n(22,14),n(8,5),(a,t)=>{
      const phi=(t-.5)*PI*.963,r=cos(phi)
      const x=sin(a)*r,y=-cos(a)*r*(.71+.29*abs(cos(a))),z=sin(phi)
      const across=x*.046,height=y*.026+across*s*.28
      emit(J.head,s*.116+across*.72+s*.69*z*.021,.036+height,
        .149-s*.69*across+.72*z*.021,black,EYE,[x,y,s])
    })
  }
  function horns(s){
    if(pip){
      // Curved, banded keratin. A fine ripple in the cross-section breaks
      // the rim into growth rings at grazing angles.
      const rows=[]
      const steps=n(38,25)
      for(let i=0;i<=steps;i++){
        const t=i/steps
        const x=s*(.107+.291*t+.015*sin(t*PI))
        const y=.108+.584*t-.48*t*t+.019*sin(t*PI*2)
        const z=.015-.53*t*t+.093*t
        const band=(.5+.5*cos(PI*2*10*t))*(1-t)
        const r=.106*(1-t)**.76*(1+.145*band)+.0016
        const base=paint(mid,black,t*3.6)
        const tint=paint(base,ivory,clamp((t-.45)*2)+.36*band)
        rows.push([x,y,z,r,.85*r,tint])
      }
      sweep(J.head,rows,X,14,HORN,(col,x,y,t,a)=>
        paint(col,col,0,1-.183*max(0,sin(5*a+4*t))**2))
    }else{
      const bone=0x817864
      const branch=(a,b,c,r)=>barb(J.head,a,b,c,r,r*.84,bone,cream,X,HORN,9)
      sweep(J.head,[
        [s*.107,.081,.051,.080,.072,dark],[s*.136,.164,.045,.067,.058,mid],
        [s*.143,.221,.017,.055,.045,bone],[s*.175,.289,-.057,.043,.043,ivory],
        [s*.201,.333,-.126,.034,.030,bone],[s*.248,.396,-.211,.020,.023,ivory],
        [s*.234,.487,-.261,.002,.002,cream]
      ],X,11,HORN)
      branch([s*.133,.205,.021],[s*.221,.242,.110],[s*.221,.366,.148],.037)
      branch([s*.174,.284,-.044],[s*.325,.302,-.062],[s*.397,.421,-.094],.035)
      branch([s*.225,.366,-.174],[s*.152,.431,-.142],[s*.149,.507,-.107],.027)
      branch([s*.266,.322,-.063],[s*.293,.340,.016],[s*.275,.377,.025],.019)
    }
  }
  function ear(s,j){
    const len=m.ear*(pip?1:1.10)
    sweep(j,[
      [0,0,0,.065,.039,mid],[s*.071,.017,-.027,.083,.047,coat],
      [s*.144,.072,-.054,.071,.038,tawny],[s*.208,.122,-.088,.039,.024,dark],
      [s*.251*len,.166,-.115,.003,.003,black]
    ],Z,15,FIN,(c,x,y,t)=>{
      const rim=paint(c,cream,.32*clamp((.52-y)*4))
      return y>.35&&t<.82?paint(dark,coat,t*.54):rim
    })
    if(!pip)barb(j,[s*.012,-.013,-.031],[s*.148,-.038,-.074],[s*.245,.018,-.099],
      .071,.018,mid,ridge,Z,FIN)
  }
  // The neck is attached to the chest and rotated towards the muzzle.
  function neck(){
    const range=sweep(J.neck,[
      [0,-.113,.012,.12,.133,mid],[0,-.036,.018,.178,.177,coat],
      [0,.039,.024,.189,.176,coat],[0,.133,.021,.165,.166,tawny],
      [0,.224,.01,.141,.146,cream],[0,.313,.014,.136,.131,mid],
      [0,.371,.0,.106,.093,dark]
    ],Z,21,HIDE,(c,x,z,t)=>paint(c,cream,clamp((z-.51)*3)*.81))
    guardHair(range,J.neck,225,.082*size,(x,y,z)=>{
      const s=x<0?-1:1
      return [x*2.2,-.86,z*1.43,s*.68,.19,z*5]
    })
    for(const s of [-1,1]){
      const open=m.fan||m.split&&s===1
      const flare=m.mantle*(open?1.35:.97)
      // Overlapping throat quills fold into the shoulder at rest.
      for(let i=0;i<6;i++){
        const y=.28-i*.063,h=.164*flare*(1-.18*i/6)
        const c=paint(coat,dark,i/6)
        const a=[s*(.117+.018*sin(i)),y,-.026]
        const b=[s*(.19+h*.18),y+.024,-.098]
        const d=[s*(.152+h*.44),y-.109,-.165-h]
        const fan=barb(J.neck,a,b,d,.032,.073,c,i<2?ochre:ridge,Y,pip?HIDE:FIN,10)
        if(pip)guardHair(fan,J.neck,38,.086*size,()=>[s*.31,-.46,-.9,s,.02,.1])
        else barb(J.neck,a,b,d,.012,.011,mid,ivory,Y,HORN)
      }
      for(let i=0;i<4;i++){
        const y=.25-i*.058
        barb(J.neck,[s*.078,y,.073],[s*.131,y-.083,.146],[s*.124,y-.173,.106],
          .059,.027,tawny,i%2?cream:ivory,Z,HIDE,8)
      }
    }
  }
  function mantle(){
    // The old mantle sockets select an upright, folded or interrupted sail.
    const spread=m.fan?1.20:m.split?.89:.69
    const base=pip?0x54251a:0x27333f
    const tip=pip?0xcc8749:0xb8bfa3
    const rows=[],rib=[]
    for(let i=0;i<=12;i++){
      const t=i/12,z=.282-.79*t
      const h=.799-.03*sin(t*PI)
      const k=m.split&&abs(t-.5)<.10?.51:1
      // Scallop the crest and let it taper into the caudal spines.
      const fade=clamp((1-t)*3.97)
      const height=spread*(.312-.122*t)*k*m.mantle*(pip?.71+.39*abs(sin(i*2.11)):fade)
      const top=[.007*sin(1.96*i),h+height,z-.093-.046*sin(1.47*i)]
      if(!pip){
        const f=i%2?1.17:.82
        const radius=(height*f+.101)*.5
        rows.push([0,h-.10+radius,z-.08*t,.023,radius,i%2?ridge:mid])
      }
      if(i%2||pip){
        const p=[0,h-.074,z],q=[0,h+.11,z-.034]
        if(pip){
          const mane=barb(J.body,p,q,top,.034,.046,base,i%3?ochre:cream,X,HIDE)
          guardHair(mane,J.body,17,.058*size,x=>[x*.91,.48,-.89,x*14,.81,.47])
        }else rib.push([p,[0,h+.092,z-.068*t],[0,h+height*1.29,z-.08*t-.018]])
      }
    }
    if(!pip){
      // Keep the membrane on transverse ribs as the crown grows. A
      // tangent frame can fold where a tall rib adjoins the split.
      tube(n(10,6),rows.length-1,(a,t)=>{
        const [,y,z,w,h,c]=rows[round(t*(rows.length-1))]
        emit(J.body,w*sin(a),y+h*cos(a),z,paint(c,cream,cos(a)**2*.81),FIN)
      })
      for(const [a,b,c] of rib)barb(J.body,a,b,c,.031,.023,base,ivory,X,HORN)
    }
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const z=.265-.14*i,y=.752-(i>3?.006:.0)
        barb(J.body,[s*.077,y,z+.053],[s*.141,y+.052,z-.034],
          [s*.132,y+.065,z-.161],.038,.048,mid,ridge,X,HORN,7)
      }
    }
  }
  function tail(){
    const j=J.tail,k=m.tail
    const rows=[
      [0,.663,-.437,.099,.093,mid],[0,.665,-.541,.112,.116,coat],
      [0,.617,-.667,.099,.102,coat],[0,.534,-.743,.093,.093,dark],
      [0,.406,-.822,.093,.092,coat],[0,.318,-.903,.079,.086,mid],
      [0,.251,-1.006,.081,.071,coat],[0,.215,-1.143,.063,.063,mid],
      [0,.211,-1.243,.046,.054,dark],[0,.237,-1.325,.042,.044,ridge],
      [0,.292,-1.431,.027,.026,ivory],[0,.351,-1.473,.002,.002,cream]
    ]
    for(const r of rows)r[2]=-.437+(r[2]+.437)*k
    sweep(j,rows,X,14,HIDE)
    for(let i=1;i<10;i++){
      const [,y,z,w]=rows[i]
      const length=i<6?.103:.063
      barb(j,[0,y+.01,z+.035],[0,y+w+.019,z],[0,y+w+length,z-.109],
        w*.48,w*.50,mid,i%2?ivory:ochre,X,HORN,7)
    }
    for(const s of [-1,1]){
      const z=rows[8][2],y=rows[8][1]
      barb(j,[0,y,z+.115],[s*.06,y+.063,z],[s*.103,y+.126,z-.19],
        .024,.069,coat,pip?tawny:ivory,Y,pip?HIDE:FIN)
      if(!pip)barb(j,[0,y,z+.073],[s*.078,y,z-.033],[s*.124,y-.039,z-.172],
        .015,.038,mid,cream,Y,FIN)
    }
    if(pip){
      const plume=barb(j,[0,.22,rows[7][2]],[0,.20,rows[9][2]],
        [0,.342,rows[11][2]-.041],.063,.090,tawny,cream,Y,HIDE,13)
      guardHair(plume,j,126,.064*size,x=>[x*2,.35,-.82,x*11,.67,.08])
    }
  }
  function limb(s,rear){
    const j=(rear?J.leg:J.arm)[s<0?0:1]
    const upper=rear?.317:m.upper/size,lower=rear?.351:m.lower/size
    const w=rear?.111:.089
    sweep(j,[
      [0,.111,0,w*.28,w*.49,mid],[0,.037,.004,w,w*1.19,coat],
      [0,-.042,.006,w*1.12,w*1.45,coat],[0,-upper*.62,.006,w*.85,w*1.12,mid],
      [0,-upper*.88,0,w*.62,w*.84,tawny],[0,-upper-.041,0,w*.51,w*.53,mid]
    ],Z,14,HIDE,(col,x,y,t)=>paint(col,tawny,clamp(y*.67)*.67))
    // Small overlapping shields follow the deltoid and haunch.
    for(let i=0;i<4;i++){
      const h=.048-.044*i
      const x=w*(i===0?.77:i===3?.85:1)
      const pale=i===1||i===2
      barb(j,[s*(x-.019),h,.053],[s*(x+.034),h-.019,-.018],
        [s*(x+.008),h-.006,-.104-.025*(i===1)],.018,.029,
        pale?mid:coat,pale?ochre:ridge,Y,HORN,7)
    }
    // Forearms carry scaly cuffs. Hind hocks taper before the metatarsus.
    sweep(j+1,[
      [0,.040,0,.043,.048,mid],[0,-.012,0,.061,.073,coat],
      [0,-lower*.29,rear?-.044:.012,.054,.065,mid],
      [0,-lower*.53,rear?-.084:.023,.044,rear?.058:.043,dark],
      [0,-lower*.67,rear?-.066:.023,.038,.041,dark],
      [0,-lower*.81,rear?-.041:.016,.031,.037,dark],[0,-lower,0,.036,.043,mid],
      [0,-lower-.016,0,.019,.023,dark]
    ],Z,12)
    for(let i=0;i<3;i++){
      const y=-lower*(.21+.189*i),x=.049-i*.006
      const z=rear?-.029-.022*i:.017
      barb(j+1,[s*x,y+.03,z],[s*x,y-.021,z-.043],[s*(x+.009),y-.047,z-(rear?.092:.062)],
        .023,.035,dark,ridge,Y,HORN,6)
    }
    // The centre of the welded main pad, rather than an external marker,
    // is the grasp reference. Toe tips point in +Z and dig into the earth.
    const foot=j+2
    const draw=()=>oval(foot,[0,0,0],[.061,m.pad/size,.076],dark,mid,HIDE,10)
    if(rear)draw()
    else pad(draw)
    for(let i=-1;i<=1;i++){
      const z=i===0?.078:.065
      const x=i*.036
      if(!low)oval(foot,[x,-.011,z-.021],[.023,.031,.044],dark,mid,HORN,7)
      barb(foot,[x,-.006,z-.021],[x*1.18,.003,z+.035],[x*1.25,-.036,z+.063],
        .019,.018,ridge,ivory,Y,HORN,6)
    }
  }
  skull();neck();mantle();tail()
  for(const s of [-1,1]){
    horns(s)
    ear(s,J.ear[s<0?0:1])
    limb(s,false);limb(s,true)
  }
}
