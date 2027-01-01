// All three pieces share one opaque mesh and one translucent contact pass.
// Geometry is measured from the soles of the feet in the local frame of
// the corresponding native compound. Grain and traces of paint move with it.
import * as T from 'three'
import {joinery,blend,TAU,WOOD,PAINT,IRON} from './room-mesh.js'
import {stream} from '../plains/landform.js'

const {sin,cos}=Math
const walnut=0x704123,pine=0xbf8347,flax=0xe2bd7a,iron=0x44382d
const red=0xaa4327,teal=0x326563,BARK=12

// A worn bevel to catch the window even when the top falls into shade.
function board(g,top,w,z0,z1,h,color){
  const rim=blend(color,pine,.58)
  const rows=[[top-h,w-.007,z0+.006,z1-.006],[top-h+.008,w,z0,z1],
    [top-.012,w,z0,z1],[top,w-.011,z0+.009,z1-.009]]
  const kind=color===red?PAINT:WOOD
  let prev
  for(const [k,[y,x,a,b]] of rows.entries()){
    const now=[[-x,y,a],[x,y,a],[x,y,b],[-x,y,b]]
    if(prev)for(let i=0;i<4;i++){
      const j=(i+1)%4
      g.quad(now[i],now[j],prev[j],prev[i],k===2?color:rim,kind,
        i%2?b-a:2*x,k===2?h:.011,1.2,i*1.14)
    }
    if(k===0||k===3)g.quad(...now,k?color:walnut,kind,2*x,b-a,g.rnd(0,4),g.rnd(0,2))
    prev=now
  }
}

function seat(g,bench){
  // The bench is reclaimed deal. The red step has a replacement board.
  const [w,d,h,t,x,z,r]=bench?[.55,.258,.54,.08,.436,.182,.09]:[.3,.23,.36,.072,.228,.162,.074]
  const paint=bench?teal:red,bottom=h-t,n=bench?3:2
  for(let i=0;i<n;i++){
    const a=d*(2*i/n-1),b=a+2*d/n
    board(g,h,w,a+.002,b-.002,t,bench?[0xb9824e,0xcc9257,0xad7035][i]:i?red:0x995331)
    for(const side of [-1,1]){
      const X=x*side,Z=(a+b)*.5
      g.rod([X,h-.008,Z],[X,h+.002,Z],.014,iron,IRON,.01,7)
      g.box(X,h+.002,Z,.01,.002,.002,0xb9a982,IRON)
    }
  }
  for(const s of [-1,1]){
    // Recessed aprons, through tenons and the pale pinstripe along the lip.
    g.box(0,bottom-.036,z*s,2*x-r+.005,.073,r*.63,paint,PAINT)
    g.box(x*s,bottom-.033,0,r*.61,.067,2*z-r+.004,paint,PAINT)
    g.box(0,bottom-.064,s*(z+r*.318),2*x-r,.008,.003,flax)
    g.box(0,h-.04,s*(d-.001),w*2-.006,.01,.004,bench?teal:flax,PAINT)
    for(const v of [-1,1]){
      const X=x*s,Z=z*v
      g.box(X,bottom*.5,Z,r,bottom,r,paint,PAINT)
      g.box(X,.028,Z,r+.001,.054,r+.001,walnut)
      g.box(X,bottom-.091,Z,r+.007,.021,r+.007,bench?0x265153:0x86331c,PAINT)
      g.box(X,bottom-.038,Z+v*r*.51,.042,.026,.005,pine)
      g.rod([X,bottom-.038,Z],[X,bottom-.038,Z+v*(.5*r+.006)],.009,iron,IRON,.007,6)
      // Chips down to the honey-coloured wood on the outside corners.
      for(const u of [-1,1]){
        const edge=X+r*.5*u,front=Z+v*(r*.5+.001)
        const y=g.rnd(.059,.155)
        g.tri([edge,y,front],[edge-u*.013,y+.018,front],[edge-u*.003,y+.083,front],pine)
      }
    }
  }
  if(bench){
    // Painted ears of wheat around an old cooper's diamond mark.
    for(const side of [-1,1]){
      const Z=side*(z+r*.319),Y=bottom-.033
      g.quad([-.035,Y,Z],[0,Y+.021,Z],[.035,Y,Z],[0,Y-.021,Z],flax)
      for(const dir of [-1,1]){
        g.box(dir*.114,Y,Z,.124,.004,.002,flax)
        for(let i=0;i<4;i++){
          const X=dir*(.073+.027*i)
          for(const q of [-1,1])
            g.tri([X,Y,Z],[X+dir*.026,Y+q*.017,Z],[X+dir*.006,Y+q*.011,Z],flax)
        }
      }
    }
  }
}

// A fork of cottonwood with one split limb. Axes follow the three
// oriented pieces of the collision hull. The twists are visual only.
function branch(g){
  function limb(x,z,yaw,length,base,tip,bent){
    const local=g.at(x,z,yaw),sides=9
    let prev
    for(let j=0;j<=4;j++){
      const u=j*.25,f=(u-.5)*length,k=sin(Math.PI*u)
      const radius=base+(tip-base)*u
      const ring=[]
      for(let i=0;i<sides;i++){
        const a=i*TAU/sides+.18*k
        const r=radius*g.rnd(.89,1.08)
        ring.push([f+(j===4?g.rnd(-.021,.006):0),.05+cos(a)*r+.008*k,sin(a)*r+bent*k])
      }
      for(let i=0;i<sides;i++){
        const m=(i+1)%sides
        if(prev)local.quad(prev[i],ring[i],ring[m],prev[m],
          blend(0x482518,0xbb8c55,g.rnd(.21,.72)),BARK,length*.25,.036,f,i*.036)
        if(!j||j===4)local.tri([f-(j?.019:0),.05,0],ring[i],ring[m],i%3?flax:pine)
      }
      prev=ring
    }
  }
  limb(-.1575,0,0,.445,.047,.051,-.012)
  for(const s of [-1,1])limb(.185,s*.086,-.47*s,.385,.042,s>0?.031:.024,.008*s)
  // A knot where a twig broke, exposed sapwood and a long peel of bark.
  g.rod([-.214,.067,-.018],[-.233,.093,-.054],.023,walnut,BARK,.015,7)
  g.rod([-.232,.092,-.052],[-.235,.095,-.055],.014,flax,WOOD,.013,7)
  g.quad([-.352,.092,.006],[-.176,.111,.013],[-.053,.096,.024],[-.309,.082,.029],0xdfad65)
  g.tri([-.304,.081,.028],[-.313,.067,.038],[-.125,.084,.035],pine)
  g.tri([.313,.066,.17],[.382,.088,.192],[.347,.038,.182],flax)
}
function geometry(){
  const g=joinery(1935,2700),parts=[]
  for(let i=0;i<3;i++){
    const start=g.indexCount
    if(i===2)branch(g)
    else seat(g,i===1)
    parts.push([start,g.indexCount])
  }
  const mesh=g.geometry(),index=mesh.index.array
  const body=new Uint8Array(mesh.attributes.position.count)
  for(const [i,[a,b]] of parts.entries())for(let j=a;j<b;j++)body[index[j]]=i
  mesh.setAttribute('body',new T.BufferAttribute(body,1))
  return mesh
}
const vertexShader=`
  attribute vec4 pigment;
  attribute vec2 grainUV;
  attribute float body;
  uniform mat4 pose[3];
  uniform vec2 ground[3];
  varying vec4 tint;
  varying vec2 uvw;
  varying vec3 point,view;
  varying vec4 state;
  void main(){
    int i=int(body);
    point=(pose[i]*vec4(position,1.)).xyz;
    tint=vec4(pigment.rgb/255.,pigment.a);
    state=vec4(position.y,body,ground[i]);
    uvw=grainUV;
    view=inverse(modelViewMatrix)[3].xyz-point;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
  }`
const fragmentShader=`
  uniform sampler2D fibre;
  varying vec4 tint,state;
  varying vec2 uvw;
  varying vec3 point,view;
  vec3 dye(vec2 p){return texture2D(fibre,(p+.5)/64.).rgb;}
  vec3 glow(vec3 ray,vec3 n,vec3 hue){
    return hue*(.32+.68*max(0.,dot(normalize(ray),n)))/(.62+dot(ray,ray));
  }
  void main(){
    vec3 n=normalize(cross(dFdx(point),dFdy(point)));
    vec3 eye=normalize(view);
    float outside=state.w;
    float y=state.x;
    vec3 c=tint.rgb;
    vec3 wash=dye(uvw*vec2(7.,11.));
    vec2 p=uvw*vec2(3.,31.);
    float twist=.72*dye(p*vec2(1.71,.26)).r+.53*wash.g;
    vec3 grain=dye(p*vec2(2.,3.4)+2.7*twist);
    vec3 flake=dye(uvw*vec2(27.,84.)+wash.gb*1.71);
    float fine=1.-smoothstep(.003,.022,length(fwidth(uvw)));
    float ring=sin(p.y*8.3+twist*17.+grain.g*2.);
    float wear=smoothstep(.683,.81,dot(vec3(flake.b,wash.r,grain.r),vec3(.46,.36,.28)));
    if(tint.w<1.5){
      if(tint.w>.5)c=mix(c,vec3(.61,.37,.194),wear*.88);
      c*=.79+.257*grain.r+.17*wash.b+.069*ring*fine;
      c+=.106*(flake.r-.5)*fine;
      c*=1.-.23*fine*smoothstep(.67,.89,grain.g);
    }else if(tint.w>11.5){
      c=mix(c,vec3(.755,.652,.411),wear*.75);
      c*=.45+.52*grain.g+.31*wash.r+.29*flake.r;
    }
    // Soft overhang shadow follows the apron around the legs.
    float seat=state.y<.5?.288:.46;
    float ao=state.y>1.5?1.:.78+.22*smoothstep(-.023,.045,y-seat);
    float contact=smoothstep(.001,.13,point.y-state.z);
    vec3 sun=normalize(mix(vec3(1.,.68,-.43),vec3(.592,.59,-.53),outside));
    float key=dot(n,sun)+.183*(wash.r-.5);
    vec3 sky=mix(vec3(.466,.444,.461),vec3(1.209,1.126,.987),smoothstep(-.42,.86,key));
    vec3 fire=glow(vec3(-1.327,.66,-4.885)-point,n,vec3(1.389,.517,.161))
      +glow(vec3(.71,1.274,-5.)-point,n,vec3(.878,.543,.148));
    vec3 light=sky+mix(fire,vec3(.11,.116,.135),outside);
    vec3 rgb=c*light*ao*(.47+.53*contact);
    float gloss=dot(normalize(eye+sun),n);
    float spec=tint.w>2.5&&tint.w<3.5?.39:.059;
    rgb+=spec*smoothstep(.931,.999,gloss)*vec3(.978,.868,.681);
    gl_FragColor=vec4(rgb,1.);
  }`

// Analytic foot contacts and a softer directional penumbra share one
// instanced quad per object. Separation weakens both during a carry.
function shadows(uniforms){
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,0,1,1,0,1,1,0,-1,-1,0,-1],3))
  geo.setIndex([0,1,2,0,2,3])
  geo.instanceCount=3
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform mat4 pose[3];
      uniform vec2 ground[3];
      varying vec2 offset,drift;
      varying float body,lift;
      void main(){
        int i=gl_InstanceID;
        mat4 m=pose[i];
        body=float(i);
        lift=max(0.,m[3].y-ground[i].x);
        vec2 size=i==0?vec2(.686,.606):i==1?vec2(1.016,.723):vec2(.527,.35);
        vec2 shadow=mix(vec2(-.72,.33),vec2(-1.,.898),ground[i].y);
        drift=(shadow*mat2(m[0].xz,m[2].xz))*((i==0?.36:i==1?.54:.08)+lift*.52);
        offset=position.xz*(size+vec2(.55*lift))+.5*drift;
        vec4 p=m*vec4(offset.x,0.,offset.y,1.);
        p.y=ground[i].x+.003;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 offset,drift;
      varying float body,lift;
      float rectangle(vec2 p,vec2 d){
        vec2 q=abs(p)-d;
        return length(max(q,0.))+min(0.,max(q.x,q.y));
      }
      float fork(vec2 a){
        vec2 b=vec2(a.x,abs(a.y));
        vec2 v=vec2(.351,.173);
        vec2 q=b-v*clamp(dot(v,b)/dot(v,v),0.,1.);
        return min(length(q),length(b-vec2(clamp(b.x,-.375,.0),0.)));
      }
      void main(){
        float a,b;
        float blur=lift*.28;
        if(body<1.5){
          vec2 s=body<.5?vec2(.3,.23):vec2(.55,.258);
          vec2 leg=body<.5?vec2(.228,.162):vec2(.436,.182);
          float foot=1.-smoothstep(.012,.094+blur,length(abs(offset)-leg));
          float center=1.-smoothstep(-.14,.117+blur,rectangle(offset,s));
          a=(.492*center+.47*foot)/(1.+7.*lift);
          b=(1.-smoothstep(-.05,.108+blur,rectangle(offset-drift,s)))*.45;
        }else{
          a=(1.-smoothstep(.013,.084+blur,fork(offset)))*.831/(1.+15.*lift);
          b=(1.-smoothstep(.006,.088+blur,fork(offset-drift)))*.516;
        }
        gl_FragColor=vec4(.107,.069,.045,a+b*(1.-a)/(1.+2.1*lift));
      }`})
  return new T.Mesh(geo,material)
}

export function movableObjects(){
  const root=new T.Group(),pose=[],ground=[]
  for(let i=0;i<3;i++){
    pose.push(new T.Matrix4())
    ground.push(new T.Vector2())
  }
  // One small seamless wash serves every pigment scale and object.
  const rnd=stream(1935)
  const dye=new T.DataTexture(Uint8Array.from({length:64*64*4},()=>rnd()*256),64,64)
  dye.wrapS=dye.wrapT=T.RepeatWrapping
  dye.minFilter=dye.magFilter=T.LinearFilter
  dye.needsUpdate=true
  const uniforms={pose:{value:pose},ground:{value:ground},fibre:{value:dye}}
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  const mesh=new T.Mesh(geometry(),material),shade=shadows(uniforms)
  mesh.frustumCulled=shade.frustumCulled=false
  root.add(mesh,shade)
  root.visible=false
  function update(poses,outdoors=false){
    root.visible=!!poses
    if(!poses)return
    for(let i=0;i<3;i++){
      const p=poses[i]
      pose[i].makeRotationY(p.yaw).setPosition(p.x,p.y,p.z)
      ground[i].set(p.floor,Number(p.outdoors??outdoors))
    }
  }
  function dispose(){
    root.removeFromParent()
    dye.dispose()
    for(const child of [mesh,shade]){
      child.material.dispose()
      child.geometry.dispose()
    }
  }
  return {root,update,dispose}
}
