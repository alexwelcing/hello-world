import * as T from 'three'
import { Brush, smooth, mix } from './course-art.js'
import { createResident } from './residents.js'
const {sin,cos,PI,abs}=Math,tau=2*PI
const v=()=>new T.Vector3()

function band(b,x,y,z,rx,rz,r,color,n=18) {
  for(let i=0;i<n;i++){
    const a=tau*i/n,t=tau*(i+1)/n
    b.pole([x+rx*cos(a),y,z+rz*sin(a)],[x+rx*cos(t),y,z+rz*sin(t)],r,color,r,5)
  }
}

function stars(world) {
  const p=[]
  for(let i=0;i<240;i++)p.push(world.random(),world.random(),world.random())
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:world.time,dusk:{value:world.crossing?1:0}},
    vertexShader:`
      uniform float clock,dusk;
      varying float sparkle;
      void main(){
        vec3 p=(position-.5)*vec3(13.,5.,26.);
        p.z=mod(p.z+clock*1.75,26.)-20.;
        p.x+=.18*sin(clock*1.4+p.z);
        p.y+=2.57+.22*sin(clock*2.4+p.x);
        sparkle=pow(.5+.5*sin(clock*2.4+position.z*138.),3.)*(.44+dusk*.5);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=5.+sparkle*11.;
      }`,
    fragmentShader:`
      varying float sparkle;
      void main(){
        vec2 p=abs(gl_PointCoord-.5);
        float v=length(p);
        float star=1.-smoothstep(.004,.015,p.x*p.y);
        float alpha=1.-smoothstep(.04,.47,v);
        gl_FragColor=vec4(1.,.96,.67,sparkle*alpha*(.47+star*.7));
      }`
  })
  const points=new T.Points(geometry,mat)
  points.frustumCulled=false
  world.scene.add(points)
  return points
}

// Palm ribs, alternating wraps, a raised hoop and a flower tied at the bow.
function basket(mat){
  const b=new Brush()
  b.bulb(0,.14,0,.71,.28,.58,0x824125,20,0,8)
  for(let j=0;j<6;j++) {
    const r=.61+j*.032
    band(b,0,.02+j*.078,0,r,.81*r,.048,j%2?0xffb552:0xffcc73)
  }
  for(let i=0;i<22;i++){
    const a=tau*i/22,u=cos(a),w=.81*sin(a)
    let last=[.59*u,-.03,.59*w]
    for(let j=0;j<6;j++){
      const r=.62+.032*j+((j+i)%2?.047:-.044),q=[r*u,.04+j*.077,r*w]
      b.pole(last,q,.04,0xbe6133)
      last=q
    }
  }
  band(b,0,.458,0,.79,.645,.067,0xffce6c)
  band(b,0,.382,0,.8,.648,.023,0x863d28)
  b.bulb(0,.354,0,.74,.07,.6,0x835235,16,0)
  for(let i=0;i<24;i++){
    const seg=j=>[.77*cos(j*PI/24),.46+.87*sin(j*PI/24),-.09-.15*sin(j*PI/24)]
    b.pole(seg(i),seg(i+1),.055,i%2?0xee9742:0xffbf64,.055,8)
  }
  for(const s of [-1,1])for(let j=0;j<3;j++){
    b.bulb(.769*s,.48+.044*j,-.09,.086,.037,.078,0x62be96,9,0)
  }
  for(const s of [-1,1])b.blade(0,.27,.73,s*1.84,.32,.11,.09,0x469749,.03,0)
  b.flower(0,.33,.718,.187,0xff5f4b,6)
  return b.object(mat)
}

function cargo(mat,type){
  const b=new Brush()
  switch(type){
    case 0:
      b.bulb(0,.23,0,.277,.278,.276,0xff4d38,14,.023,8,.29)
      b.bulb(-.099,.32,.202,.054,.067,.041,0xffdac1,8,0)
      b.pole([0,.4,0],[.058,.64,0],.027,0x7f492b)
      b.blade(.032,.51,0,-1.65,.32,.073,.104,0x8bd933,.05,.04,5)
      break
    case 1:
      for(let i=-1;i<=1;i++){
        const x=.106*i,y=.82-.12*abs(i)
        b.pole([x,-.08,.02],[x+.16,y,0],.066,0xd78c39,.058)
        for(let n=0;n<3;n++)b.pole([x+.041*n,.19*n+.062,.02],[x+.041*n+.01,.19*n+.107,.02],.074,0xffdc68)
        b.blade(x+.12,.6,0,i*1.5,.192,.24,.064,0x92d839,.04,.09)
      }
      band(b,.08,.29,0,.179,.092,.041,0xef6137,12)
      break
    case 2:
      for(let i=0;i<6;i++){
        const a=i*tau/6
        b.blade(0,.12,0,a,.35,.11,.135,0x46d0b0,.04,.061)
      }
      b.bulb(0,.365,0,.247,.32,.247,0xffdd40,12,.006,6,.49)
      b.bulb(-.06,.416,.222,.089,.112,.042,0xffffbf,8,0)
      break
    case 3:
      for(let i=-1;i<2;i++){
        b.pole([0,-.04,0],[.142*i,.39,.039*i],.035,0xbb885a)
        b.bulb(.159*i,.44-.13*abs(i),.04*i,.206,.232,.208,0xffecce,10,.086,6,.28)
      }
      for(const s of [-1,1])b.blade(0,.132,0,1.45*s,.33,.18,.11,0x977fe7,.022,.07)
  }
  return b.object(mat)
}

function ring(mat,hue){
  const b=new Brush()
  for(let i=0;i<3;i++){
    let last
    for(let j=0;j<=12;j++){
      const a=i*tau/3+.153*j,r=.31+.025*j
      const q=[sin(a)*r,.026,cos(a)*r]
      if(last)b.pole(last,q,.018+j*.001,hue,.023,4)
      last=q
    }
    b.bulb(...last,.061,.037,.061,hue,5,0,3)
  }
  return b.object(mat)
}

function sparkBurst(mat){
  const b=new Brush()
  for(let i=0;i<19;i++){
    const a=i*2.4
    b.bulb(.8*cos(a),sin(a*4)*.7,.65*sin(a),.037,.064,.037,i%2?0xffda60:0xfffdd6,5,0,3)
  }
  return b.object(mat)
}

const cargoColors=[0xffb343,0xe4fa71,0xffed81,0xffc5f9]
const laneX=lane=>(lane-1)*1.46
export function makeBasket(world){
  const {scene,centre,material,level,speed}=world
  const craft=basket(material),pollen=stars(world)
  scene.add(craft)
  const rows=world.pickups=Array.from({length:9},(_,i)=>{
    const lane=(2*i+level+Math.floor(i/3))%3,kind=(i+level)%4
    const at=60+45*i,d=at*speed,x=centre(d)+laneX(lane)
    const prop=cargo(material,kind),halo=ring(material,cargoColors[kind])
    scene.add(prop,halo)
    return {prop,halo,at,x,d,lane}
  })
  const burst=sparkBurst(material)
  scene.add(burst)
  return (s,t,d,tick,drift,reduced)=>{
    const x=centre(d)+1.46*drift
    pollen.position.set(x,0,-d)
    craft.position.set(x,.04+.035*sin(t*3.46),-d)
    craft.rotation.set(.038*sin(t*2.92),.18*sin(t*.84),.049*sin(t*3.36)-.13*(s[97]-1-drift))
    let n=0,first=true
    burst.visible=false
    world.stream.eddy.value.set(0,0,0)
    for(let i=0;i<rows.length;i++){
      const {prop,halo,at,x:px,d:pd}=rows[i]
      const f=tick-at,caught=!!(s[98]&(1<<i))
      prop.visible=caught||(f<12&&f>-160)
      rows[i].available=halo.visible=!caught&&s[66]<at&&f>-114&&s[110]<3
      if(caught){
        const a=smooth(f/9)
        const rise=reduced?0:.46*sin(a*PI)
        const slot=[-.31,.29,.018][n++]
        prop.position.set(mix(px,x+slot,a),mix(.16,.43,a)+rise,mix(-pd,-d+(n===3?.22:-.05),a))
        prop.rotation.set(0,.16*sin(t+i),-slot*.63)
        prop.scale.setScalar(mix(1.32,.81,a))
        if(f<14&&f>=0&&!reduced){
          burst.visible=true
          burst.position.set(x,.64+f*.061,-d)
          burst.scale.setScalar(1.41*sin(PI*f/14))
        }
      } else if(prop.visible){
        const near=smooth((160+f)/30)*(1-smooth(f/12))
        const scale=near*(s[110]>=3?.62:1.29)
        prop.scale.setScalar(scale)
        prop.position.set(px,.17+.078*sin(t*3.54+i)-smooth(f/11)*.36,-pd)
        prop.rotation.set(.16*sin(2.1*t),.55*sin(1.2*t),.12*cos(2.47*t+i))
        if(halo.visible){
          halo.position.set(px,.021,-pd)
          halo.rotation.y=t*1.74
          if(first){
            first=false
            world.stream.eddy.value.set(px,-pd,1)
            const lane=rows[i].lane
            world.stream.trail.value.set(laneX(lane),s[113]&&s[97]===lane?1:0)
          }
        }
      }
    }
    return x
  }
}

export function arch(world,width,finish=false){
  const {material,p,crossing,level}=world
  const b=new Brush(),h=finish?3.48:2.88
  const glow=crossing?0xffdb6c:p.gold
  for(const side of [-1,1]){
    const x=side*width
    b.pole([x,-.37,0],[x,h+.09,0],.107,p.wood,.078,9)
    for(const y of [.26,.92,h-.53,h-.39,h+.09]){
      b.pole([x,y,0],[x,y+.092,0],.122,glow,.122,9)
      b.pole([x,y+.09,0],[x,y+.132,0],.115,p.accent,.115,9)
    }
    b.bulb(x,.04,0,.24,.23,.24,p.stones[0],9)
    const outer=x+side*.29
    b.pole([x,h-.47,0],[outer,h-.47,0],.056,p.wood)
    b.pole([outer,h-.49,0],[outer,h-1.22,0],.017,p.gold)
    b.bulb(outer,h-.96,0,.211,.284,.211,0xffad43,10,.018,5,.32)
    b.bulb(outer,h-.96,.021,.197,.219,.206,0xfff3ac,10,.01,5,.48)
    for(const y of [h-1.235,h-.707])b.bulb(outer,y,0,.119,.054,.119,p.accent,8,0)
    for(let i=-1;i<=1;i++)b.pole([outer+i*.025,h-1.23,0],[outer+.04*i+.052,h-1.51+.053*i,0],.024,p.accent,.017,4)
    b.bulb(x,h+.17,0,.132,.154,.132,glow)
    for(let i=0;i<4;i++)b.blade(x,h+.2,0,i*1.75,.32,.24+.16*sin(i),.074,i%2?p.accent:p.leaf,.041,.19)
  }
  const count=finish?14:10
  const line=j=>{
    const x=j*2/count-1
    return [width*x,h-.15+.38*(1-x*x),0]
  }
  for(let i=0;i<count;i++){
    const a=line(i),end=line(i+1)
    b.pole(a,end,finish?.085:.048,p.gold)
    const x=(a[0]+end[0])/2,y=(a[1]+end[1])/2
    const hue=[p.accent,p.gold,0xffefe1,p.leaf][i%4]
    const k=b.v(a[0],a[1],.025,hue)
    b.v(end[0],end[1],.025,hue)
    b.v(x+.029,y-.325-(i%2)*.081,.047,hue,.87,.65)
    b.tri(k,k+1,k+2)
  }
  for(let i=0;i<(finish?3:level+1);i++){
    const x=(i-(finish?2:level)*.5)*.347
    b.bulb(x,h+.29,.095,.169,.169,.069,p.accent,10,.02)
    b.flower(x,h+.30,.148,.165,0xffffce,6)
  }
  return b.object(material)
}

function skiff(mat){
  const b=new Brush()
  b.bulb(0,.112,0,1.46,.329,.836,0x954526,24,.02,7)
  b.bulb(0,.249,0,1.45,.21,.821,0xe6973c,24,.01,6,.31)
  b.bulb(0,.332,0,1.394,.107,.78,0xffce6c,24,.01,5)
  band(b,0,.313,0,1.43,.824,.056,0xffed95,30)
  for(let i=0;i<28;i++){
    const a=tau*i/28
    b.blade(1.29*sin(a),.236,.7*cos(a),a,.335,.15,.148,i%2?0x7dc631:0x3ba36d,.033,0)
  }
  b.bulb(0,.606,.48,.321,.313,.28,0xff933a,12,.01,6,.24)
  b.bulb(-.103,.702,.73,.061,.056,.04,0xffedb5,7,0,4)
  b.pole([0,.858,.48],[.017,.996,.48],.032,0x77553b)
  for(const direction of [-1,1])b.blade(0,.952,.48,direction*1.42,.278,.17,.098,0x8fcb42,.051,.13)
  return b.object(mat)
}

function implement(mat,fan){
  const b=new Brush()
  b.pole([0,-.16,0],[0,.92,0],.04,0x984623)
  for(let i=0;i<3;i++)b.pole([0,-.13+.105*i,0],[0,-.08+.105*i,0],.049,0xffc15b)
  if(fan){
    for(let i=-3;i<=3;i++){
      const x=.131*i
      b.pole([0,.59,0],[x,1.08-.017*i*i,0],.0682,i%2?0x81e5d5:0x22afbf,.082)
      b.bulb(x,1.08-.017*i*i,0,.079,.055,.055,0xfdf196,5)
    }
  }else{
    b.bulb(0,.814,0,.154,.294,.063,0xff9e3d,11,.014,5,.29)
    b.bulb(0,.878,.043,.115,.18,.043,0xffde79)
  }
  return b.object(mat)
}

export function makeCrossing(world,recipe,low=false){
  const {scene,centre,material,level,speed}=world
  const hull=skiff(material),pollen=stars(world)
  scene.add(hull)
  const crew=[0,1].map(i=>{
    const resident=createResident(i,recipe[i],4+level,low)
    const tool=implement(material,i===1)
    hull.add(resident.root)
    scene.add(tool)
    resident.root.position.set(i?.674:-.674,.396,-.083)
    resident.root.scale.setScalar(1.07)
    return {resident,tool,look:v()}
  })
  world.crew=crew
  const up=new T.Vector3(0,1,0),target=v(),dir=v()
  const gateX=k=>k%2===level%2?-.464:.464
  const gates=[0,1,2].map(i=>{
    const at=(i+1)*120,d=at*speed,x=centre(d)+gateX(i)
    const archway=arch(world,1.842)
    archway.position.set(x,-.01,-d-1)
    const barrier=new Brush()
    for(let k=-8;k<=8;k++){
      const h=1.66+.077*cos(k)
      barrier.pole([k*.18,-.16,0],[k*.18,h,0],.094,k%2?0xba6837:0xe3aa4c,.089)
      barrier.bulb(k*.18,h,0,.092,.064,.092,0xffdb86,6)
    }
    barrier.pole([-1.65,1.53,.096],[1.65,1.53,.096],.048,pickLine(i))
    barrier.pole([-1.65,.49,.096],[1.65,.49,.096],.048,pickLine(i))
    const wall=barrier.object(material)
    const burst=sparkBurst(material)
    scene.add(archway,wall,burst)
    return {at,x,d,archway,wall,burst}
  })
  function pickLine(k){return k%2?0x8d342c:0xf3e7ac}
  return (s,t,d,tick,drift,reduced,dt)=>{
    const blocked=s[105],stop=blocked>0,signal=s[101]===1&&tick-s[100]<15
    const index=Math.max(0,Math.min(2,Math.floor(tick/120)))
    const gate=gates[index]
    const between=stop?blocked-1:tick/120
    const side=stop?gateX(blocked-1):tick<120?gateX(0)*smooth(tick/120):
      mix(gateX(index-1),gateX(index),smooth(between-index))
    const x=centre(d)+side
    const emphasis=stop?0:smooth((tick%120-68)/36)
    const passed=!stop&&s[99]!==0&&tick%120<22
    const success=s[68]===1||passed
    pollen.position.set(x,0,-d)
    hull.position.set(x,.034+.042*sin(t*2.59),-d)
    hull.rotation.set(.039*sin(t*3.47),.076*sin(t*2),.04*sin(t*3))
    for(const [i,{resident,tool,look}] of crew.entries()){
      const sign=i?1:-1
      const checkIn=stop?smooth(.41+.53*sin(t*1.5+i*.88)):0
      resident.root.rotation.y=-sign*(signal?.05:.24+emphasis*.24+.49*checkIn)
      look.set(signal?x:stop?x+sign*(.44-checkIn*1.37):gate.x,
        .39+signal*.88+.6*checkIn,-d+(signal?5:stop?1.13-checkIn*.79:2.17))
      resident.animate({t,dt,look,grip:1,joy:success?.9:0,curious:signal||stop?.85:.22,shy:stop?.49:0,reduced})
      resident.hand.getWorldPosition(tool.position)
      const stroke=sin(t*4.14),heave=cos(t*4.14)
      const drop=stop?.22+.16*sin(t*1.95+i):i?.22-emphasis*.34:.053+heave*.11
      target.set(x+sign*(1.70+(i?.21*emphasis:.153*heave)),drop,-d+.72+(i?.07:.38)*stroke)
      dir.subVectors(target,tool.position)
      tool.scale.set(1,dir.length(),1)
      tool.quaternion.setFromUnitVectors(up,dir.normalize())
      tool.rotateY(i?.95+emphasis*.68:.12)
    }
    for(let i=0;i<gates.length;i++){
      const {at,x:gx,d:gd,wall,archway,burst}=gates[i]
      const delta=tick-at,passed=s[99]&(1<<i)
      const fade=passed?smooth((delta-11)/16):0
      archway.visible=wall.visible=fade<1
      archway.position.y=fade*4.98
      const closed=stop&&blocked===i+1
      // The pod's bow arrives at the gate on the native decision tick.
      // Only a committed pass unfastens the barrier and raises the bunting.
      wall.position.set(gx,-1.34+(closed?1.34*smooth(delta/11):passed?-.55*smooth(delta/5):0),-gd-1)
      burst.visible=!!passed&&delta>=0&&delta<21&&!reduced
      if(burst.visible){
        burst.position.set(gx,1.76+delta*.056,-gd-1)
        burst.scale.setScalar(2.1*sin(PI*delta/21))
      }
    }
    return x
  }
}
