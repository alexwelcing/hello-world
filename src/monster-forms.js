// All attachments grow along a series of elliptical cross-sections. Each
// station is [x,y,z, width,depth, sRGB] in the owning joint's rest frame.
// Side parts share the same winding even when their centreline is mirrored.
const {sin,cos,abs,hypot,max,min,PI,round}=Math
const clamp=x=>min(1,max(0,x))
const mix=(a,b,t)=>a+(b-a)*t
const facing=[0,0,1], upward=[0,1,0], outward=[1,0,0]
const FUR=0,HARD=1,FIN=2,GLOW=3

export function beastForms(m,tools) {
  const {low,J,tube,paint,vertex,oval,coat,dark,light,cream,pad}=tools
  const {pip,neck,cheek}=m
  const charcoal=pip?0x442138:0x302460
  const jade=0x72c831
  const pearl=pip?0xffca5e:0xadfffb
  const mid=pip?0xea4022:0x6553c3
  const tip=pip?0xffed93:0xff89f4

  function sweep(bone,stations,kind,{axis=facing,n=10,fine=false,texture,ridge=0}={}){
    const scale=fine&&!low?2:1,length=stations.length-1
    const rings=[]
    for(let k=0;k<=length*scale;k++){
      if(k%scale===0){rings.push(stations[k/scale]);continue}
      // Centred midpoint refinement preserves the authored terminal rings
      // and all colour boundaries, including the narrow bands on the horns.
      const j=k>>1,a=stations[max(0,j-1)],b=stations[j],c=stations[j+1],d=stations[min(length,j+2)]
      rings.push([0,1,2,3,4].map(i=>{
        const t=(9*(b[i]+c[i])-a[i]-d[i])/16
        return i<3?t:max(.0015,t)
      }))
    }
    const frames=rings.map((r,i)=>{
      const p=rings[max(0,i-1)],q=rings[min(i+1,rings.length-1)]
      let u=q[0]-p[0],v=q[1]-p[1],w=q[2]-p[2]
      const inv=1/hypot(u,v,w)
      u*=inv;v*=inv;w*=inv
      let a=v*axis[2]-w*axis[1],b=w*axis[0]-u*axis[2],c=u*axis[1]-v*axis[0]
      const s=1/hypot(a,b,c)
      a*=s;b*=s;c*=s
      const j=Math.floor(i/scale)
      const tint=paint(stations[j][5],stations[min(length,j+1)][5],(i%scale)/scale,.91+.09*i/(rings.length-1))
      return [a,b,c,b*w-c*v,c*u-a*w,a*v-b*u,tint]
    })
    tube(low?max(5,round(n*.625)):n,length*scale,(angle,t)=>{
      const i=round(t*length*scale),r=rings[i]
      const [a,b,c,d,e,f,col]=frames[i]
      const x=sin(angle),z=cos(angle),v=ridge?1+ridge*cos(5*angle+t*3.1):1
      const h=r[3]*x*v,w=r[4]*z*v
      const rgb=texture?texture(col,x,z,t,angle):col
      vertex(r[0]+a*h+d*w,r[1]+b*h+e*w,r[2]+c*h+f*w,rgb,bone,undefined,kind)
    })
  }

  // A leaf, flame, hornlet or ray with individually curved edges. The
  // tangent defines the orientation of each cross-ring.
  function point(bone,path,w,d,base,end,kind=FUR,options={}){
    const [p,q,r]=path
    const stations=[]
    const len=low?4:6
    for(let j=0;j<=len;j++){
      const t=j/len,u=1-t
      const v=.018+(.42+.86*sin(t*PI)**.85)*(1-t**1.23)
      const row=p.map((x,i)=>u*u*x+2*u*t*q[i]+t*t*r[i])
      stations.push([...row,w*v,d*v,j<len*.46?base:end])
    }
    sweep(bone,stations,kind,{n:7,...options})
  }

  function antler(s){
    // Inner and outer tine split low, with one recurved crown point.
    // Raised light buds live on the ends, clear of the eye and cheek chart.
    const x=cheek*.344
    const limb=(path,w,d,base,end)=>point(J.head,path.map(([a,b,c])=>[s*(x+a),neck+b,c]),w,d,base,end,HARD,{n:9})
    const bud=(a,b,c,r)=>oval(J.head,[s*(x+a),neck+b,c],[r,r*1.14,r],0x9b61ee,0x8bfff6,0,GLOW)
    sweep(J.head,[
      [s*x,neck+.412,.014,.099,.087,0x22c2c7],
      [s*(x+.003),neck+.463,.021,.08,.069,0x38afe1],
      [s*(x+.008),neck+.491,.039,.064,.058,0x4856bd],
      [s*(x+.019),neck+.535,.028,.058,.051,0x6243cc],
      [s*(x+.031),neck+.613,-.03,.042,.041,0x7751de],
      [s*(x+.049),neck+.672,-.046,.032,.03,0xb05dea],
      [s*(x+.053),neck+.736,-.055,.022,.022,0x79f2ff],
      [s*(x+.045),neck+.788,-.073,.005,.005,0xefffff]
    ],HARD,{fine:true,ridge:.05,n:13})
    limb([[.011,.516,.018],[.119,.566,.023],[.15,.71,-.039]],.045,.039,0x5637a3,0x9d87ff)
    limb([[.029,.583,-.004],[-.066,.62,.001],[-.056,.716,.043]],.032,.035,0x7045be,0xab7aff)
    limb([[.089,.573,.017],[.148,.571,.045],[.181,.64,.062]],.028,.023,0x673cb3,0xc08cea)
    bud(.145,.693,-.036,.023)
    bud(-.054,.701,.041,.021)
    bud(.176,.631,.056,.018)
  }

  function horn(s){
    const x=cheek*.386
    const rings=[
      [-.002,.418,.022,.098,0xff8628],
      [.007,.47,.042,.092,0xd76421],
      [.009,.486,.042,.087,0xff9f28],
      [.012,.496,.041,.086,0xffca58],
      [.015,.509,.039,.075,0x854142],
      [.023,.54,.03,.071,0x402138],
      [.031,.556,.02,.062,0x542133],
      [.035,.563,.016,.07,0xc47859],
      [.046,.591,-.003,.059,0x60263b],
      [.052,.604,-.016,.052,0x341730],
      [.061,.615,-.029,.057,0xe87c3c],
      [.075,.638,-.051,.046,0xffbd49],
      [.088,.668,-.079,.032,0xffd348],
      [.094,.702,-.107,.02,0xffe576],
      [.092,.745,-.135,.009,0xffefa9],
      [.079,.782,-.147,.0023,0xfff6b2]
    ]
    sweep(J.head,rings.map(([a,b,c,r,color])=>[s*(x+a),neck+b,c,r,r*.87,color]),HARD,
      {n:16,ridge:.065,texture:(color,x,z,t,angle)=>{
        const g=1-.152*max(0,cos(6*angle+t*4))**2
        return color.map(n=>n*g)
      }})
  }

  function ear(s,j){
    const fox=m.sockets[0]===1
    const shell=fox?[
      [-.04,-.062,-.013,.094,.074,dark],
      [.049,.031,-.006,.136,.073,0xff9d39],
      [.134,.124,-.027,.127,.062,0xee581b],
      [.201,.222,-.078,.088,.048,0xd83b23],
      [.256,.306,-.113,.048,.028,0x7a2832],
      [.292,.369,-.143,.018,.014,0x4b2234],
      [.322,.406,-.166,.002,.003,0x301c37]
    ]:[
      [-.016,-.063,-.023,.078,.05,0x225195],
      [.055,.037,-.019,.103,.047,coat],
      [.189,.093,-.033,.096,.04,0x3fcee6],
      [.282,.145,-.068,.065,.03,0x74e8ef],
      [.349,.213,-.103,.037,.018,0xbaf6ff],
      [.407,.292,-.132,.003,.003,0xebffff]
    ]
    sweep(j,shell.map(([x,y,z,w,d,c])=>[s*x,y,z,w,d,c]),FIN,{n:20,fine:true,
      texture:(color,x,z,t)=>{
        const inner=fox?paint(0xeb5326,0x4f1632,t):paint(0x183e8d,0x974ce3,t)
        const f=clamp((z-.55)*4.7)*clamp((t-.11)*11)*clamp((.79-t)*10)
        if(f>0)return color.map((n,i)=>mix(n,inner[i],f))
        if(z>.06&&z<.55&&t<.86)return paint(fox?0xffbd46:0x62fff2,fox?0xff6f1e:0x84b3ff,t)
        if(z<-.6&&t>.48){
          if(t<.63)return paint(fox?0xffbd5e:0x5c5acb,fox?0xff6d12:0x944eee,t)
          return paint(fox?0x662034:0x573cc0,fox?0x982335:0xbf66fb,t)
        }
        return color
      }})
    if(fox){
      for(const [x,y,z,h] of [[.194,.16,.029,.074],[.165,.222,.029,.065],[.092,.18,.037,.062]]){
        point(j,[[s*.032,.006,.05],[s*.098,.105,.113],[s*x,y,z]],h,.034,0xffaf36,0xffe890)
      }
      point(j,[[s*.112,.04,-.04],[s*.211,.044,-.089],[s*.303,.136,-.133]],.058,.047,0x882131,0xfe6630)
    }else{
      point(j,[[s*.059,.014,.018],[s*.136,.083,.053],[s*.335,.19,-.07]],.018,.013,0xc383ff,0xaaffff,GLOW)
      point(j,[[s*.073,.028,-.038],[s*.246,.027,-.081],[s*.362,.074,-.16]],.053,.031,0x5545c0,0x9dfafd,FIN)
    }
  }

  function crest(){
    if(m.sockets[1]===1){
      const leaf=(s,l,y,d)=>point(J.crest,[[0,0,.037],[s*l*.32,y*m.crest,.094],[s*l,y*m.crest*.94,d]],
        .056,.029,0x18754f,jade,FIN,{n:9,texture:(c,x,z,t)=>z>.87?paint(0x1c7652,0xc5f351,t):c})
      leaf(1,.119,.204,.071)
      leaf(-1,.123,.123,.042)
    }else{
      point(J.crest,[[0,-.049,.045],[0,.074,.169],[0,.165*m.crest,.121]],.053,.031,0x3777c8,0x80ffff,FIN)
      point(J.crest,[[0,.016,.036],[0,.229,-.089],[0,.224*m.crest,-.191]],.041,.037,0x4c60c9,0xc5ffff,FIN)
    }
  }

  function mantle(s,j){
    const k=m.mantle*(m.split?1.04:1)
    // The same sockets express an airy, ribbed fan, folded protective
    // lobes or a split mantle. Pigment always belongs to this individual.
    const blades=m.fan?4:3
    for(let b=0;b<blades;b++){
      const open=m.fan||m.split&&b<2
      const a=open?1.11+.363*b:1.315+.448*b
      const l=(open?.344+.041*sin(b*1.35):.297+.018*b)*k
      const edge=pip?0xffde61:0x9affff
      // Scalloped gill membrane. The rays stand proud on the front face
      // and continue past the dipped edge as illuminated points.
      const at=(t,rise=0,offset=0)=>[
        s*l*(t*sin(a)-.076*sin(t*PI)),
        l*t*cos(a)+.034*sin(t*PI)+rise,
        -(open?.132:.164)*t-.011*sin(t*PI)+offset]
      if(open){
        const web=[[0,.046,.022,dark],[.23,.079,.03,dark],[.49,.083,.036,coat],
          [.69,.076,.026,coat],[.76,.055,.016,mid],[.835,.038,.012,tip],[1,.002,.002,cream]]
        sweep(j,web.map(([t,w,d,c])=>[...at(t),w*k,d,c]),FIN,{n:10,fine:true,
          texture:(c,x,z,t)=>{
            if(t>.81)return paint(pip?0xffae32:0xb764da,edge,clamp((t-.81)*6.4))
            if(abs(x)>.82)return paint(mid,pearl,t)
            return paint(dark,coat,t*1.36,.95+.11*abs(x))
          }})
        point(j,[at(.04,0,.016),at(.465,.036,.05),at(1.04,.005,.001)],.021,.014,dark,pearl,FIN)
      }else{
        // Broad downturned guard plates with a trailing flame-shaped curl.
        const plate=[
          [0,0,.056,.044,dark],[.28,0,.103,.075,dark],
          [.54,-.017,.099,.067,mid],[.79,-.04,.071,.051,coat],
          [.926,-.047,.047,.031,light],[1.09,-.026,.023,.014,light],[1.18,.01,.002,.002,cream]
        ]
        sweep(j,plate.map(([t,h,w,d,c])=>[...at(t,h),w*k,d,c]),FUR,{n:10,fine:true,
          texture:(c,x,z,t)=>abs(x)>.72?paint(dark,coat,t):c})
        point(j,[at(.15,.014,.05),at(.54,-.064,.121),at(1,-.033,.027)],.034,.022,coat,pearl)
      }
    }
  }

  function tail(){
    const k=m.tail,dir=pip?-1:1
    const stations=[
      [0,0,0,.094,.111,dark],
      [.012,-.01,-.129,.094,.093,coat],
      [.039,-.014,-.225,.091,.101,coat],
      [.064,-.005,-.283,.082,.091,mid],
      [.072,.005,-.301,.081,.088,charcoal],
      [.105,.026,-.353,.076,.08,dark],
      [.117,.037,-.375,.076,.078,light],
      [.146,.072,-.414,.064,.074,coat],
      [.185,.128,-.461,.057,.069,dark],
      [.211,.181,-.491,.057,.062,mid],
      [.22,.225,-.519,.051,.051,light],
      [.22,.253,-.536,.036,.036,pearl]
    ]
    sweep(J.tail,stations.map(([x,y,z,w,d,c])=>[x*k*dir,y*k,z*k,w,d,c]),FUR,{axis:outward,n:12,fine:true})
    const from=(x,y,z)=>[x*k*dir,y*k,z*k]
    const flame=(x,y,z,a,b,c,w,d,shade,end)=>point(J.tail,[from(.186,.124,-.451),from(x,y,z),from(a,b,c)],
      w,d,shade,end,pip?FUR:FIN,{axis:outward,n:10})
    if(pip){
      flame(.25,.324,-.538,.146,.542,-.753,.127,.113,0xeb2e15,0xff7c18)
      flame(.31,.309,-.555,.327,.498,-.579,.083,.074,0xf5561a,0xffb82f)
      flame(.236,.222,-.659,.215,.363,-.825,.099,.067,0xc32a26,0xff5c15)
      point(J.tail,[from(.228,.226,-.464),from(.307,.34,-.503),from(.193,.476,-.628)],.067,.066,0xffad17,0xfff181,GLOW,{axis:outward})
    }else{
      flame(.312,.347,-.519,.246,.574,-.617,.111,.048,0x4854c0,0x69ffe8)
      flame(.247,.222,-.672,.111,.258,-.838,.12,.048,0x6c47bb,0x8bfff5)
      flame(.285,.322,-.557,.312,.418,-.706,.094,.047,0x3155b4,0xca81f5)
    }
  }

  // The dorsal silhouette remains legible in a rear view. The ridge
  // follows the head, and the smaller scutes follow the waving tail.
  function ridge(){
    for(let i=0;i<4;i++){
      const h=neck+.428-i*.09
      const z=[-.118,-.185,-.209,-.194][i],w=.07-.004*i
      point(J.head,[[0,h,z],[0,h+.035,z-.109],[0,h-.071,z-.199+i*.019]],w,w*1.21,
        pip?0xd3391b:0x31459d,pip?0xffb82e:0x86fbff,pip?FUR:FIN,{axis:upward,n:9})
    }
    for(let i=0;i<3;i++){
      const z=-.15-i*.085,y=.056+.007*i
      point(J.tail,[[0,y,z],[0,y+.066,z-.013],[0,y+.092,z-.078]],.04,.044,
        mid,light,pip?FUR:FIN)
    }
  }

  function frill(s){
    // Feathered cheek edge, raised collar and contrasting barbels. Keep
    // the facial chart clear all the way out to both cheek marks.
    const h=neck+.112,w=cheek
    const color=pip?0xffbb47:0xc0fffa
    point(J.head,[[s*w*.73,h,.084],[s*w*1.12,h-.043,.063],[s*w*1.245,h+.009,-.028]],
      .063,.055,coat,color)
    point(J.head,[[s*w*.718,h-.022,.089],[s*w*.945,h-.095,.078],[s*w*1.137,h-.076,.028]],
      .047,.044,coat,pearl)
    for(let i=0;i<2;i++){
      const x=.10+i*.052,y=neck-.052+i*.018
      point(J.body,[[s*x*.77,y,.075],[s*x,y-.052,.18-i*.03],[s*(x+.065),y-.079,.167-i*.032]],
        .054,.037,pip?0xe35219:0x4988db,light)
    }
    // Tapered sideburn markings between the cheek and the outer ear.
    // Each leaf slopes with the arc of the cheek, away from both eyes.
    const z=.032,x=cheek*.961
    point(J.head,[[s*(x-.029),neck+.205,z+.043],[s*(x+.042),neck+.231,z-.047],[s*(x-.026),neck+.273,z-.132]],
      .021,.012,dark,mid,FIN,{axis:outward,n:8})
    point(J.head,[[s*(x-.021),neck+.162,z+.035],[s*(x+.044),neck+.181,z-.036],[s*(x-.021),neck+.207,z-.112]],
      .014,.011,mid,light,FIN,{axis:outward,n:8})
    // Pearl scales along the rear ridge; the outer scales are smaller.
    for(let i=0;i<3;i++){
      const x=s*(.085+.014*i),y=neck+.366-.066*i,z=[-.189,-.213,-.229][i]
      const w=.021-.003*i
      point(J.head,[[x,y,z],[x,y-.012,z-.041],[x,y-.057,z-.007]],w,.016,light,pearl,pip?HARD:GLOW,{n:6})
    }
  }

  function limbs(s,i){
    const arm=J.arm[i],leg=J.leg[i]
    // Broad wrist bands and a raised chevron follow both forearm bones.
    // Their elliptical silhouette blends smoothly into the hand and elbow.
    oval(arm,[0,-m.upper/2,0],[.07,m.upper*.742,.073],mid,coat)
    const cuff=[
      [-.214,.004,coat],[-.074,.045,mid],[.047,.059,coat],[.168,.066,light],
      [.24,.069,pearl],[.29,.071,mid],[.39,.073,dark],[.477,.073,mid],
      [.603,.072,coat],[.769,.066,coat],[.958,.058,mid],[1.14,.039,dark],[1.19,.004,dark]]
    sweep(arm+1,cuff.map(([y,r,c])=>[0,(y-1)*m.lower,0,r,r,c]),FUR,{n:12})
    point(arm+1,[[s*.043,-.037,.019],[s*.092,-.071,.026],[s*.051,-.12,.026]],
      .018,.019,light,cream,pip?HARD:GLOW,{axis:outward})
    point(arm,[[s*.039,-.034,.011],[s*.099,-.079,.011],[s*.061,-.128,.016]],
      .027,.021,coat,light,pip?FUR:FIN,{axis:outward})
    pad(()=>oval(arm+2,[0,0,0],[m.pad,m.pad*.94,m.pad],dark,coat))
    oval(arm+2,[-s*.044,.033,.03],[.037,.046,.048],mid,light,s*.29)
    oval(leg,[0,-.03,0],[.09,.095,.092],dark,coat)
    for(let i=0;i<2;i++){
      const x=.094+.028*i,y=.259-.051*i
      point(J.body,[[s*x,y,-.093],[s*x,y-.015,-.226+i*.024],[s*(x-.013),y-.054,-.166+i*.021]],
        .032,.027,mid,light,pip?HARD:FIN,{n:6})
    }
    oval(leg+1,[0,0,.03],[.103,.075,.144],dark,coat)
    for(let h=-1;h<=1;h++){
      const x=h*.052
      const end=.217-.023*abs(h)
      point(leg+1,[[x,-.004,.094],[x*1.2,.022,.178],[x*1.3,-.036,end]],
        .03,.028,pip?0xffb754:0x97d6eb,cream,HARD,{axis:upward})
      const w=x*.77
      point(arm+2,[[w,.002,.047],[w*1.23,-.002,.094],[w*1.15,-.027,.115-abs(h)*.008]],
        .019,.016,light,cream,HARD,{axis:upward})
    }
    for(let k=0;k<2;k++){
      const len=(pip?.137:.158)-k*.026
      point(arm+1,[[s*.038,-.128,-.018],[s*.105,-.065-.036*k,-.027],[s*len,.046-.082*k,-.079]],
        pip?.042:.052,.022,mid,light,pip?FUR:FIN)
    }
  }

  crest()
  tail()
  ridge()
  for(let i=0;i<2;i++){
    const s=i?1:-1
    if(pip)horn(s)
    else antler(s)
    frill(s)
    ear(s,J.ear[i])
    mantle(s,J.mantle[i])
    limbs(s,i)
  }
}
