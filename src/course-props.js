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

function dust(world) {
  const p=[]
  for(let i=0;i<240;i++)p.push(world.random(),world.random(),world.random())
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:world.time,dusk:{value:world.crossing?1:0}},
    vertexShader:`
      uniform float clock,dusk;
      varying float fade;
      void main(){
        vec3 p=(position-.5)*vec3(13.,5.,26.);
        p.z=mod(p.z+clock*1.75,26.)-20.;
        p.x=mod(p.x+.54*clock+6.5,13.)-6.5;
        p.y+=2.57+.22*sin(clock*2.4+p.x);
        fade=pow(.5+.5*sin(clock*2.4+position.z*138.),3.)*(.27+dusk*.18);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=2.+fade*6.;
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        vec2 p=abs(gl_PointCoord-.5);
        float v=length(p*vec2(.87,2.31));
        float alpha=1.-smoothstep(.04,.47,v);
        gl_FragColor=vec4(1.,.79,.51,fade*alpha);
      }`
  })
  const points=new T.Points(geometry,mat)
  points.frustumCulled=false
  world.scene.add(points)
  return points
}

// A kerosene lamp is both a supply on the river and a marker on a gate.
// The cage is visible from either bank and protects the warm chimney.
function lamp(b,x,y,z,k=1){
  const iron=0x39352b
  const tube=(lo,hi,r,R,c)=>b.pole([x,y+k*lo,z],[x,y+k*hi,z],r*k,c,R*k,10)
  tube(-.32,-.243,.203,.21,iron)
  tube(-.243,-.169,.21,.154,0x895638)
  tube(-.173,.142,.169,.134,0xffdc8d)
  tube(.143,.204,.198,.118,iron)
  tube(.203,.31,.116,.09,0x684634)
  for(const s of [-1,1]){
    const X=x+s*.21*k
    b.pole([X,y-.24*k,z],[X,y+.21*k,z],.022*k,iron,.019*k,5)
    b.pole([X,y+.209*k,z],[x,y+.475*k,z],.013*k,iron,.014*k,4)
  }
}

// Split willow ribs alternate over and under the circular weft.
function basket(mat){
  const b=new Brush()
  b.bulb(0,.14,0,.71,.28,.58,0x493624,20,0,8)
  for(let j=0;j<6;j++) {
    const r=.61+j*.032
    band(b,0,.02+j*.078,0,r,.81*r,.048,j%2?0xab7a45:0xc3955c)
  }
  for(let i=0;i<22;i++){
    const a=tau*i/22,u=cos(a),w=.81*sin(a)
    let last=[.59*u,-.03,.59*w]
    for(let j=0;j<6;j++){
      const r=.62+.032*j+((j+i)%2?.047:-.044),q=[r*u,.04+j*.077,r*w]
      b.pole(last,q,.04,0x7b502c)
      last=q
    }
  }
  band(b,0,.458,0,.79,.645,.067,0xdcac6e)
  band(b,0,.382,0,.8,.648,.023,0x563520)
  b.bulb(0,.354,0,.74,.07,.6,0x57351f,16,0)
  for(let i=0;i<24;i++){
    const seg=j=>[.77*cos(j*PI/24),.46+.87*sin(j*PI/24),-.09-.15*sin(j*PI/24)]
    b.pole(seg(i),seg(i+1),.055,i%2?0x916034:0xd4a569,.055,8)
  }
  for(const s of [-1,1])for(let j=0;j<3;j++){
    b.bulb(.769*s,.48+.044*j,-.09,.086,.037,.078,0x66533f,9,0)
  }
  for(let j=0;j<4;j++)b.pole([-.15+.085*j,.26,.631],[-.11+.085*j,.47,.69],.033,0x86542c,.042,5)
  return b.object(mat)
}

function cargo(mat,type){
  const b=new Brush()
  switch(type){
    case 0:
      b.bulb(0,.23,0,.277,.278,.276,0xae3922,14,.023,8,.29)
      b.pole([0,.4,0],[.058,.64,0],.027,0x52341f)
      b.blade(.032,.51,0,-1.65,.32,.073,.104,0x7f8042,.05,.04,5)
      break
    case 1:
      for(let i=-1;i<=1;i++){
        const x=.106*i,y=.82-.12*abs(i)
        b.pole([x,-.08,.02],[x+.16,y,0],.066,0xae6e34,.058)
        for(let n=0;n<3;n++)b.pole([x+.041*n,.19*n+.062,.02],[x+.041*n+.01,.19*n+.107,.02],.074,0xd6a25a)
        b.blade(x+.12,.6,0,i*1.5,.192,.24,.064,0x788148,.04,.09)
      }
      band(b,.08,.29,0,.179,.092,.041,0x8f3622,12)
      break
    case 2:
      lamp(b,0,.327,0,1.094)
      break
    case 3:
      for(let i=-1;i<2;i++){
        b.pole([0,-.04,0],[.142*i,.39,.039*i],.035,0x916535)
        b.bulb(.159*i,.44-.13*abs(i),.04*i,.206,.232,.208,0xe2d1b2,10,.086,6,.28)
      }
      for(const s of [-1,1])b.blade(0,.132,0,1.45*s,.33,.18,.11,0x8c754a,.022,.07)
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
    const a=i*2.4,x=.8*cos(a),y=sin(a*4)*.7,z=.65*sin(a)
    const start=b.v(x,y,z,0xe0d5b9)
    b.v(x+.087*sin(a),y+.127*cos(a),z+.019,0xd7a768)
    b.v(x+.039,y+.032,z+.043,0xcf9358)
    b.tri(start,start+1,start+2)
  }
  return b.object(mat)
}

const cargoColors=[0xdf9761,0xd3c579,0xfdd995,0xd9cab0]
const laneX=lane=>(lane-1)*1.46
export function makeBasket(world){
  const {scene,centre,material,level,speed}=world
  const craft=basket(material),pollen=dust(world)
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
  const {material,p,level}=world
  const b=new Brush(),h=finish?3.48:2.88
  const iron=0x39362f
  for(const side of [-1,1]){
    const x=side*width
    b.board(x,h*.46,0,.129,h*.61,.192,p.wood)
    b.board(x,h+.201,0,.157,.058,.224,iron)
    for(const y of [.26,.92,h-.31]){
      b.board(x,y,0,.141,.069,.207,iron)
      for(const n of [-1,1])b.pole([x+.069*n,y,.191],[x+.069*n,y,.232],.022,0x837154,.018,5)
    }
    b.pole([x,-.04,-.84],[x,1.64,0],.084,p.wood,.081,4)
    b.pole([x,h-.88,0],[x-side*.919,h,0],.098,p.wood,.101,4)
    b.pole([x,.88,0],[x+.73*side,-.112,0],.096,p.wood,.113,4)
    const outer=x+side*.35
    b.board(x+side*.27,h-.41,0,.342,.052,.074,p.wood)
    b.pole([outer,h-.449,0],[outer,h-.659,0],.019,iron,.019,4)
    lamp(b,outer,h-1.112,0)
    if(finish){
      b.pole([x,h,0],[x,h+.804,0],.035,p.wood,.029,5)
      // Frayed survey flag on each side of the final gate.
      for(let j=0;j<5;j++){
        const y=h+.733-j*.06,w=.46+.077*sin(j*6.9)
        const a=b.v(x,y,0,0xab482d),dx=side*w
        b.v(x,y-.061,0,0x8f3c24)
        b.v(x+dx,y-.185,.058,0xa85731,1,.51)
        b.v(x+dx,y-.12,.064,0x903c25,1,.49)
        b.quad(a,a+1,a+2,a+3)
      }
    }
  }
  b.board(0,h,-.035,width+.31,.137,.163,p.wood)
  b.board(0,h,.182,width+.13,.102,.024,iron)
  const paint=finish?0xebc585:0xc8a56e
  for(let j=0;j<(finish?3:level+1);j++){
    const x=(j-(finish?2:level)*.5)*.347
    b.board(x,h,.214,.058,.12,.017,paint,.426)
  }
  for(const side of [-1,1])for(let j=0;j<4;j++){
    const x=side*(width-.197*j)
    b.board(x,h,.218,.058,.109,.016,j%2?0xa7462a:paint,.41*side)
  }
  return b.object(material)
}

// Deck boards sit on two cross rails. Buckled straps hold the planks
// together while a short painter is coiled on the bow.
function skiff(mat){
  const b=new Brush(),dark=0x463326,iron=0x39352d
  for(const s of [-1,1]){
    b.board(0,.082,s*.54,1.391,.159,.12,dark)
    b.board(1.349*s,.214,0,.063,.214,.81,0x725338,-s*.17)
    b.board(0,.15,s*.794,1.347,.251,.046,0x805334)
    b.board(0,.397,s*.794,1.457,.043,.073,0xc2945d)
    b.board(0,.214,s*.844,1.35,.024,.018,0x50321f)
    for(const t of [-1,1]){
      const x=1.164*t,z=.79*s
      b.board(x,.194,z,.052,.261,.091,iron)
      b.pole([x,.287,z],[x,.287,z+.103*s],.032,0xa48762,.029,6)
      b.pole([x,.39,z],[x,.572,z],.084,dark,.071,7)
      b.pole([x,.535,z],[x,.611,z],.093,0x98704a,.092,7)
    }
  }
  for(let j=0;j<13;j++){
    const x=(j-6)*.204,c=[0x8e704e,0x9e7c54,0x876447,0x84664c][j%4]
    b.board(x,.312,0,.098,.071,.769,c)
    // Bake diffuse contact into the deck, in local coordinates so it
    // moves exactly with each passenger when the boat pitches and yaws.
    for(let n=0;n<=10;n++){
      const z=.152*(n-5)
      const row=b.count
      for(const dx of [-.098,.098]){
        const u=(abs(x+dx)-.674)*2.3,v=(z+.083)*1.63
        const gain=1.11-.55*Math.exp(-1.54*(u*u+v*v))-.14*(z/.76)**4
        b.v(x+dx,.392,z,c,gain)
      }
      if(n)b.quad(row-2,row-1,row+1,row)
    }
    for(const z of [-.631,.631])b.pole([x,.389,z],[x,.401,z],.014,iron,.013,5)
  }
  for(let j=0;j<4;j++)band(b,0,.428+j*.037,.48,.187-.01*j,.17-.012*j,.024,0xc29c63,12)
  b.pole([.17,.47,.49],[.38,.435,.735],.023,0xb6874c,.024,5)
  return b.object(mat)
}

function implement(mat,fan){
  const b=new Brush()
  b.pole([0,-.16,0],[0,.92,0],.04,0x89552d,.045,8)
  for(let i=0;i<3;i++)b.pole([0,-.13+.105*i,0],[0,-.08+.105*i,0],.049,0xc09a62)
  if(fan){
    for(let i=-3;i<=3;i++){
      const x=.108*i
      b.pole([0,.59,0],[x,1.08-.017*i*i,0],.024,i%2?0x936b39:0x794823,.054,4)
    }
    b.board(0,.841,.029,.247,.027,.023,0x69442b)
  }else{
    for(let j=-1;j<=1;j++)b.board(.082*j,.832,0,.041,j?.217:.257,.032,j?0x945a31:0xb5824c)
    b.board(0,1.022,0,.129,.033,.037,0x59432f)
  }
  return b.object(mat)
}

export function makeCrossing(world,recipe,low=false){
  const {scene,centre,material,level,speed}=world
  const hull=skiff(material),pollen=dust(world)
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
      barrier.pole([k*.18,-.16,0],[k*.18,h,0],.094,k%2?0x805637:0x8e6943,.089)
      barrier.bulb(k*.18,h,0,.092,.064,.092,0xa48154,6)
    }
    barrier.pole([-1.65,1.53,.096],[1.65,1.53,.096],.048,pickLine(i))
    barrier.pole([-1.65,.49,.096],[1.65,.49,.096],.048,pickLine(i))
    const wall=barrier.object(material)
    const burst=sparkBurst(material)
    scene.add(archway,wall,burst)
    return {at,x,d,archway,wall,burst}
  })
  function pickLine(k){return k%2?0x553a2b:0xbda980}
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
      // The skiff's bow arrives at the gate on the native decision tick.
      // Only a committed pass unfastens the barrier and raises the gate.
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
