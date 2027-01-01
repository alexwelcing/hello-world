// Cross-sections follow a bone or an authored centreline. The ridges on
// horns, talons and armour are part of the silhouette at both resolutions.
const {sin,cos,abs,max,min,hypot,PI,round}=Math
const clamp=t=>max(0,min(1,t))
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1]
const HIDE=0,HORN=1,FIN=2,EYE=3
export function beastForms(m,tools){
  const {low,J,tube,vertex,paint,coat,tawny,cream,mid,dark,pad,guardHair}=tools
  const {size,face,pip}=m
  const ivory=pip?0xe5c791:0xcac5a1
  const ridge=pip?0x965d3e:0x87958a
  const black=pip?0x221c19:0x171e23
  const ochre=pip?0xe69c49:0xb7b99c
  const n=(v,l)=>low?l:v
  const scale=j=>j===J.head||j===J.jaw||J.ear.includes(j)?face:size
  function emit(j,x,y,z,color,kind,uv){
    const k=scale(j)
    // Adjacent pairs of bones share the same longitudinal parameter,
    // including the plume and spines on either side of each knuckle.
    let bone=j
    if(j===J.tail){
      const d=(-z-.437)/m.tail
      bone=d<.34?[J.body,J.tail,clamp(d/.34)]:
        d<.66?[J.tail,J.tailMid,(d-.34)/.32]:[J.tailMid,J.tailTip,clamp((d-.66)/.34)]
    }
    vertex(k*x,k*y,k*z,color,bone,uv,kind)
  }
  // Each section gives x y z, two radii and the local pigment.
  function sweep(j,rows,axis=Z,count=8,kind=HIDE,detail=null,surface=null){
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
      const relief=surface?.(angle,t),k=relief?.scale??1
      const x=r[3]*sine*k,y=r[4]*cosine*k
      const col=detail?detail(r[5],sine,cosine,t,angle):r[5]
      emit(j,r[0]+a*x+d*y,r[1]+b*x+e*y,r[2]+c*x+f*y,col,kind,relief?.uv)
    })
  }
  // Unbroken cylindrical coordinates on each curved horn and tine.
  // xy tracks the flutes, z runs from the burr towards the worn tip.
  function antler(a,t){
    const u=a+t*.37
    return {scale:1+.065*cos(4*u)+.026*sin(3*u),uv:[sin(u),cos(u),2+t]}
  }
  function barb(j,a,b,c,r,k,color,tip,axis=Z,kind=HORN,count=7,surface=null){
    const rows=[],steps=n(4,3)
    for(let i=0;i<=steps;i++){
      const t=i/steps,u=1-t
      const p=a.map((value,l)=>value*u*u+2*t*u*b[l]+c[l]*t*t)
      const radius=.018+(.74+.49*sin(t*PI))*u**.84
      rows.push([...p,r*radius,k*radius,paint(color,tip,t*t)])
    }
    return sweep(j,rows,axis,count,kind,null,surface)
  }
  // Rolled, windblown locks. Their longitudinal shaft and narrow
  // unpainted edges catch low sun even on the coarse geometry tier.
  function vane(j,a,b,c,r,k,root,top,lift,kind=HIDE){
    const middle=paint(root,top,.45)
    const rows=[ [...a,.70*r,.42*k,root],
      [b[0],b[1],b[2],r,k,middle],
      [b[0]*.51+c[0]*.49,b[1]*.53+c[1]*.47-lift,b[2]*.49+c[2]*.51,r*.66,k*.64,top],
      [...c,r*.025,k*.033,paint(top,ivory,.56)] ]
    return sweep(j,rows,Y,n(9,8),kind,(col,x,y,t)=>paint(col,ivory,
      t*clamp((y-.4)*2)*.72,.84+.18*y+.25*clamp(1-abs(y)*3)))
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
      const muzzle=clamp((z-.097)*7)
      const x=w*X*(1-.074*Y)*(pip?1+.087*muzzle:.96),v=y+h*Y
        +.011*clamp(1-abs(z-.14)*9)*clamp(Y*1.7)
      const lower=clamp((-.028-v+abs(x)*.23)*19)
      const mask=clamp((.090-abs(v+.089-.85*(z-.017)))*13)
      const eye=clamp(1-hypot(abs(x)-.126,v-.04,z-.126)*10)
      const nose=clamp((z-.196)*7.3)
      const top=paint(coat,tawny,.14+Y*.27)
      let col=paint(top,mid,mask*clamp(abs(x)*7)*.82)
      col=paint(col,cream,lower*.86)
      col=paint(col,black,eye*.84)
      col=paint(col,dark,nose*.78)
      // Inherited forehead and cheek masks. The ochre blaze breaks
      // left of centre. The pale fork follows Brin's antler pedicles.
      const bridge=clamp((z+.012)*9)*clamp((.303-z)*17)*clamp((Y-.22)*3)
      const blaze=pip?abs(x+.016+.013*sin(z*23)):abs(abs(x)-clamp(.2-z)*.40)
      const shape=pip?.038+.022*cos(z*32):.041
      col=paint(col,pip?ivory:cream,clamp((shape-blaze)*39)*bridge*.94)
      const cheek=clamp(1-abs(z-.078)*8)*clamp(abs(x)*11)*clamp(1-abs(v+.031)*38)
      col=paint(col,cream,cheek)
      // Soot-dark muzzle, bleached where the whiskers emerge.
      const pad=clamp(1-abs(v+.041)*29)*clamp(1-abs(z-.251)*14)
      col=paint(col,ivory,pad*clamp(abs(x)*14))
      emit(J.head,x,v,z,col,HIDE)
    })
    guardHair(area,J.head,260,.052*face,(x,y,z)=>{
      const s=x<0?-1:1
      if(abs(x)<.137*face||z>.093*face)return
      return [s*.55,-.64,-.63,s,.06,.24]
    })
    // Lower jaw, mouth seam and enamel. The overbite is visible even at
    // the lower geometry tier. The two animals favour opposite sides.
    sweep(J.jaw,[
      [0,-.052,.012,.112,.054,mid],[0,-.087,.066,.143,.065,mid],
      [0,-.103,.161,.099,.046,cream],[0,-.110,.237,.074,.030,cream],
      [0,-.099,.284,.064,.025,ivory],[0,-.086,.301,.044,.009,dark]
    ],Y,16)
    sweep(J.head,[
      [0,-.041,.273,.076,.044,dark],[0,-.036,.311,.074,.043,black],
      [0,-.041,.332,.048,.032,0x372f28],[0,-.042,.341,.033,.021,black]
    ],Y,14,HORN)
    for(const s of [-1,1]){
      oval(J.head,[s*.044,-.033,.330],[.016,.010,.007],0x0e0c0c,0x302927,HORN)
      // Rounded whisker pads, pinched under the bridge. Light tips
      // on the cheek lead into the fangs without covering the lip.
      sweep(J.head,[
        [s*.067,-.041,.187,.018,.011,mid],[s*.085,-.038,.221,.027,.023,tawny],
        [s*.079,-.044,.259,.024,.027,ivory],[s*.055,-.048,.300,.017,.017,dark]
      ],Y,8,HIDE,(c,x,y)=>paint(c,mid,.36+.50*clamp(y)))
      sweep(J.head,[
        [s*.166,-.054,.080,.002,.003,dark],[s*.130,-.063,.134,.009,.013,black],
        [s*.097,-.071,.207,.008,.009,black],[s*.073,-.078,.267,.008,.011,black],
        [s*.040,-.076,.305,.006,.008,dark]
      ],Y,7,HORN)
      const fang=((pip?1:-1)===s?.159:.146)*(pip?1:.90)
      barb(J.head,[s*.088,-.062,.234],[s*.097,-.111,.245],[s*.082,-fang,.233],.019,.022,ivory,cream)
      barb(J.head,[s*.107,-.072,.177],[s*.112,-.097,.193],[s*.106,-.112,.196],.011,.013,ivory,cream)
      // Angular orbital ridges and tear stripe.
      sweep(J.head,[
        [s*.038,.067,.163,.010,.012,mid],[s*.077,.071,.164,.022,.021,ochre],
        [s*.119,.083,.134,.032,.036,coat],[s*.165,.091,.079,.033,.033,mid],
        [s*.193,.086,.019,.025,.023,ridge],[s*.232,.082,-.058,.003,.004,dark]
      ],Y,10,HORN)
      barb(J.head,[s*.122,.011,.142],[s*.117,-.044,.172],[s*.097,-.058,.207],.017,.009,dark,mid,Z,HIDE)
      // A dark waterline set into a pale stepped orbit. These ridges
      // stay below the cornea as the lids narrow and pupils track.
      sweep(J.head,[
        [s*.088,.028,.182,.004,.003,mid],[s*.112,.006,.171,.011,.008,black],
        [s*.137,.011,.148,.013,.012,ivory],[s*.162,.028,.112,.018,.014,ochre],
        [s*.205,.050,.066,.002,.003,mid]
      ],Y,8,HIDE,(c,x,y)=>paint(c,black,clamp(y)*.87))
      barb(J.head,[s*.121,.093,.139],[s*.169,.129,.076],[s*.209,.130,.039],
        .017,.013,mid,ivory,Y,HIDE,7)
      eye(s)
      // Three separate facets of a swept cheek. The dark socket trails
      // into the top feather, the last curves down below the jaw.
      vane(J.head,[s*.121,.014,.121],[s*.199,.038,.061],
        [s*(pip?.261:.282),.101,-.088],.029,.039,black,mid,.011,HORN)
      vane(J.head,[s*.103,-.023,.152],[s*.188,-.023,.073],
        [s*(pip?.29:.313),-.014,-.131],.033,.061,mid,pip?ochre:cream,.009)
      vane(J.head,[s*.093,-.060,.141],[s*.176,-.081,.026],
        [s*(pip?.242:.237),-.151,-.129],.033,.045,ivory,pip?cream:ridge,-.014)
      // Scallop the ruff with offset, narrower locks. The lower pair
      // breaks the contour into separate clumps on both mesh tiers.
      const ruff=vane(J.head,[s*.135,-.023,.119],[s*.211,-.060,.054],
        [s*(pip?.271:.304),-.103,-.089],.026,.032,mid,pip?tawny:ridge,-.007)
      guardHair(ruff,J.head,24,.063*face,()=>[s*.54,-.45,-.87,s,-.26,.32])
      if(!low)vane(J.head,[s*.128,-.028,.139],[s*.203,-.012,.094],
        [s*.273,.024,-.047],.012,.019,dark,ivory,.009)
      if(!low&&s===(pip?-1:1)){
        for(let i=0;i<3;i++){
          const x=.168+i*.015
          barb(J.head,[s*x,-.026,.106-i*.012],
            [s*(x+.014),-.045,.094-i*.012],
            [s*(x+.017),-.079,.068-i*.012],.005,.009,ivory,mid,X,HIDE,5)
        }
      }
      // Fine lines fan out across the wider silhouette of the cheek.
      // The roots share the muzzle's rigid transform.
      for(let i=0;i<(low?2:4);i++){
        const y=-.036-.008*i
        const z=.26-.021*(i%2)
        const start=[s*.088,y,z]
        if(!low&&i<3){
          const root=.102-.004*i
          oval(J.head,[s*root,y,z],[.004,.004,.006],dark,mid,HIDE,5)
        }
        barb(J.head,start,[s*.152,y+.014-.005*i,z+.026],
          [s*(.173+.022*(i%3)),y-.028-.012*i,.138-.022*i],
          .0013,.0015,mid,ivory,Y,HIDE,4)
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
      const across=x*.058,height=y*.034+across*s*.258
      emit(J.head,s*.116+across*.72+s*.69*z*.026,.036+height,
        .151-s*.69*across+.72*z*.026,black,EYE,[x,y,s])
    })
  }
  function horns(s){
    // Fractional hard-surface IDs label the two main beams only. Pip
    // favours the chipped horn, Brin the opposite side. Neither tines nor
    // teeth inherit their fittings. No extra attributes or material draws.
    const beam=HORN+((s<0)===pip?.125:.25)
    if(pip){
      // Curved, banded keratin. A fine ripple in the cross-section breaks
      // the rim into growth rings at grazing angles.
      const rows=[]
      const steps=n(36,24)
      for(let i=0;i<=steps;i++){
        const t=i/steps
        // The left horn is worn to a blunt, tilted chip. The right
        // climbs from a broad base, droops and hooks toward the sun.
        const u=t*(s<0?.914:1)
        const x=s*(.107+.341*u+.018*sin(u*PI))
        const y=.108+.591*u-.522*u*u+.045*sin(u*PI*2)+.13*u**6
        const z=.015-.52*u*u+.061*u
        const band=(.5+.5*cos(PI*2*9*u))*(1-u)
        const r=.102*(1-u)**.76*(1+.21*band)+.0016
        const base=paint(mid,black,u*3.7)
        const tint=paint(base,ivory,clamp((u-.39)*2)+.51*band)
        rows.push([x,y,z,r,.88*r,tint])
      }
      sweep(J.head,rows,X,13,beam,(col,x,y,t,a)=>
        paint(col,ochre,.28*clamp(.4+cos(PI*16*t))*clamp(1-t),
          1-.25*max(0,sin(5*a+4*t))**2),antler)
    }else{
      const bone=0x867959
      const branch=(a,b,c,r)=>barb(J.head,a,b,c,r,r*.8,bone,cream,X,HORN,9,antler)
      sweep(J.head,[
        [s*.107,.081,.051,.080,.072,dark],[s*.136,.164,.045,.067,.058,mid],
        [s*.155,.221,.017,.055,.045,bone],[s*.170,.289,-.057,.045,.043,ivory],
        [s*.211,.333,-.126,.039,.03,bone],[s*.278,.396,-.211,.024,.023,ivory],
        [s*.317,.47,-.254,.016,.014,cream],[s*.309,.505,-.243,.002,.002,cream]
      ],X,11,beam,(col,x,y,t,a)=>paint(col,dark,.4*max(0,sin(4*a+t*5))**2),antler)
      // The raised burr casts a dark collar at the base of each beam.
      sweep(J.head,[
        [s*.117,.121,.049,.066,.069,dark],[s*.126,.139,.047,.079,.073,bone],
        [s*.133,.152,.044,.076,.072,ivory],[s*.137,.163,.043,.064,.052,mid]
      ],X,16,HORN,(col,x,y,t,a)=>paint(col,dark,.52*max(0,cos(6*a))**2),
        (a,t)=>({scale:1+.08*sin(a*5)+.05*cos(a*3+t)}))
      branch([s*.133,.205,.021],[s*.221,.242,.110],[s*.221,.366,.148],.037)
      branch([s*.174,.284,-.044],[s*.391,.302,-.062],[s*.423,.429,-.094],.037)
      branch([s*.234,.346,-.15],[s*.149,.431,-.142],[s*.163,.498,-.107],.03)
      if(s<0)branch([s*.30,.309,-.063],[s*.323,.295,.017],[s*.354,.371,.042],.021)
      else branch([s*.303,.31,-.063],[s*.372,.276,.012],[s*.414,.331,.021],.019)
      branch([s*.138,.18,.048],[s*.068,.209,.098],[s*.043,.284,.116],.023)
    }
  }
  function ear(s,j){
    const len=m.ear*(pip?1:1.10)
    sweep(j,[
      [0,0,0,.065,.039,mid],[s*.071,.017,-.027,.083,.047,coat],
      [s*.144,.072,-.054,.071,.038,tawny],[s*.208,.122,-.088,.039,.024,dark],
      [s*.251*len,.166,-.115,.003,.003,black]
    ],Z,15,FIN,(c,x,y,t)=>{
      const rim=paint(c,ivory,.52*clamp((.31-abs(y))*6))
      return y>.54&&t<.82?paint(dark,pip?0x944931:0x644333,t*.99):rim
    },(a,t)=>({scale:1-.44*max(0,cos(a))**3*sin(t*PI),uv:[sin(a),t,2]}))
    // Cartilage rolls inwards over a thin cupped ear. The root is
    // set behind the cheek while the tip follows its own ear bone.
    sweep(j,[
      [s*.028,.058,.002,.022,.017,mid],[s*.079,.100,.002,.015,.013,ochre],
      [s*.151,.137,-.035,.009,.010,ivory],[s*.251*len,.166,-.115,.002,.002,dark]
    ],Z,7,HIDE)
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
      // White wheat barbs framed by the dark V of Pip's bib. Brin's
      // paired locks curl the other way, parting at the breastbone.
      const base=paint(mid,cream,.29)
      for(let i=0;i<3;i++){
        const x=.142-.039*i,y=.202-.034*i
        const end=pip?.073-.031*i:.14-.041*i
        const from=pip?x:.029+.027*i
        const col=pip?(i===1?ochre:ivory):(i===0?ivory:ridge)
        const b=paint(base,tawny,i*.22)
        const bib=sweep(J.neck,[
          [s*from,y,.103,.028,.019,b],
          [s*(pip?x*.81:.061+.014*i),y-.055,.166,.043,.040,b],
          [s*(pip?x*.64:.09+.003*i),y-.101,.189,.043,.022,col],
          [s*end,y-.148-.029*i,.205+.017*sin(i*1.4),.004,.003,cream]
        ],Z,8,HIDE,(c,x,z,t)=>paint(c,cream,.45*clamp(z)*t))
        guardHair(bib,J.neck,23,.065*size,()=>[s*.19,-.88,.26,s*.31,.12,.91])
      }
      const open=m.fan||m.split&&s===1
      const flare=m.mantle*(open?1.35:.97)
      // Stagger the widths and lengths of the shoulder locks. The
      // longest quill turns with the outline of the shoulder blade.
      for(let i=0;i<5;i++){
        const y=.291-i*.063,h=.167*flare*(1-.18*i/6)
        const c=paint(coat,dark,i/5)
        const a=[s*(.091+.006*sin(i)),y,-.024]
        const b=[s*(.19+h*.18),y+.009,-.113]
        const d=[s*(.148+h*(.39+.27*sin(i*.81))),y-.005-.061*i,-.142-h]
        const fan=vane(J.neck,a,b,d,.045,.078,c,i===2?ivory:i%2?ridge:ochre,
          -.021+.008*i,pip?HIDE:FIN)
        guardHair(fan,J.neck,pip?23:15,.069*size,()=>[s*.31,-.46,-.9,s,.02,.1])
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
    const base=pip?0x522b21:0x27333f
    const rows=[],rib=[]
    for(let i=0;i<=12;i++){
      const t=i/12,z=.282-.79*t
      const h=.799-.03*sin(t*PI)
      const k=m.split&&abs(t-.5)<.10?.51:1
      // Scallop the crest and let it taper into the caudal spines.
      const fade=clamp((1-t)*3.97)
      const height=spread*(.312-.122*t)*k*m.mantle*(pip?.71+.39*abs(sin(i*2.11)):fade)
      const top=[.013*sin(1.96*i),h+height,z-.152-.074*sin(1.47*i)]
      if(!pip){
        const f=.96+.13*sin(i*1.88)+.15*sin(i*.67)
        const radius=(height*f+.101)*.5
        rows.push([0,h-.10+radius,z-.08*t,.023,radius,i%2?ridge:mid])
      }
      if(i%2||pip){
        const p=[0,h-.074,z],q=[0,h+.11,z-.034]
        if(pip){
          const mane=barb(J.crest,p,q,top,.042,.061,base,i%3?ochre:cream,X,HIDE)
          guardHair(mane,J.crest,17,.058*size,x=>[x*.91,.48,-.89,x*14,.81,.47])
        }else{
          const arc=.99+.14*sin(i*1.88)+.14*sin(i*.67)
          rib.push([p,[0,h+.092,z-.087*t],[0,h+height*(arc+.12),z-.08*t-.055]])
        }
      }
    }
    if(!pip){
      // Keep the membrane on transverse ribs as the crown grows. A
      // tangent frame can fold where a tall rib adjoins the split.
      tube(n(10,6),rows.length-1,(a,t)=>{
        const [,y,z,w,h,c]=rows[round(t*(rows.length-1))]
        emit(J.crest,w*sin(a),y+h*cos(a),z,paint(c,cream,cos(a)**2*.81),FIN)
      })
      for(const [a,b,c] of rib)barb(J.crest,a,b,c,.039,.033,base,ivory,X,HORN)
    }
    for(const s of [-1,1]){
      for(let i=0;i<5;i++){
        const z=.232-.151*i,y=.761-.032*sin(i*.75)
        const fringe=vane(J.crest,[s*.079,y,z+.11],[s*.138,y+.04,z],
          [s*(.153+.022*sin(i*1.34)),y+.088-.026*i,z-.188],
          .042,.056,mid,i===2?ochre:ridge,.018,pip?HIDE:FIN)
        if(pip)guardHair(fringe,J.crest,12,.083*size,()=>[s*.31,.13-.1*i,-.94,s,.61,.12])
      }
    }
  }
  function tail(){
    const j=J.tail,k=m.tail
    const rows=[
      [0,.663,-.437,.099,.093,mid],[0,.665,-.541,.112,.116,coat],
      [0,.617,-.667,.099,.102,coat],[0,.534,-.743,.093,.093,dark],
      [0,.406,-.822,.093,.092,coat],[0,.318,-.903,.079,.086,pip?mid:ivory],
      [0,.251,-1.006,.081,.071,pip?tawny:mid],[0,.215,-1.143,.063,.063,mid],
      [0,.211,-1.243,.046,.054,pip?ivory:dark],[0,.237,-1.325,.042,.044,ridge],
      [0,.292,-1.431,.027,.026,ivory],[0,.351,-1.473,.002,.002,cream]
    ]
    for(const r of rows)r[2]=-.437+(r[2]+.437)*k
    const brush=sweep(j,rows,X,14,HIDE)
    guardHair(brush,null,58,.067*size,(x,y,z)=>{
      const slope=-z/size-.9
      return [x*2.1,slope,-.95,x*9,.55,.24]
    })
    for(let i=1;i<10;i++){
      const [,y,z,w]=rows[i]
      const length=.112-.006*i+.019*cos(i*1.42)
      barb(j,[0,y+.01,z+.035],[0,y+w+.011,z],[0,y+w+length,z-.144],
        w*.48,w*.57,mid,i%2?ivory:ochre,X,HORN,7)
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
      guardHair(plume,null,126,.064*size,x=>[x*2,.35,-.82,x*11,.67,.08])
    }
  }
  function limb(s,rear){
    const j=(rear?J.leg:J.arm)[s<0?0:1]
    const upper=rear?.317:m.upper/size,lower=rear?.351:m.lower/size
    const w=rear?.111:.089
    const haunch=sweep(j,[
      [0,.111,0,w*.28,w*.49,mid],[0,.037,.004,w,w*1.19,coat],
      [0,-.042,.006,w*1.12,w*1.45,coat],[0,-upper*.62,.006,w*.85,w*1.12,mid],
      [0,-upper*.88,0,w*.62,w*.84,tawny],[0,-upper-.041,0,w*.51,w*.53,mid]
    ],Z,14,HIDE,(col,x,y,t)=>paint(col,tawny,clamp(y*.67)*.67))
    // Keep the underside of the folded elbow clear of the floor.
    guardHair(haunch,j,24,.066*size,(x,y)=>{
      if(y<-.76*upper*size)return
      return [s*.16,-.88,-.51,s,-.23,-.18]
    })
    // Small overlapping shields follow the deltoid and haunch.
    for(let i=0;i<3;i++){
      const h=.046-.063*i
      const x=w*(i===0?.77:i===2?.91:1)
      const pale=i===1
      vane(j,[s*(x-.022),h+.013,.063],[s*(x+.027),h-.015,-.011],
        [s*(x+.011),h-.029-.014*i,-.128-.054*pale],.021,.042,
        pale?dark:coat,pale?ochre:tawny,.012,HORN)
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
    const foot=j+2,claw=J.claws[(rear?2:0)+(s<0?0:1)]
    const draw=()=>oval(foot,[0,0,0],[.061,m.pad/size,.076],dark,mid,HIDE,10)
    if(rear)draw()
    else pad(draw)
    for(let i=-1;i<=1;i++){
      const z=i===0?.078:.065
      const x=i*.036
      if(!low)oval(claw,[x,-.011,z-.021],[.023,.031,.044],dark,mid,HORN,7)
      barb(claw,[x,-.006,z-.021],[x*1.18,.003,z+.035],[x*1.25,-.036,z+.063],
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
