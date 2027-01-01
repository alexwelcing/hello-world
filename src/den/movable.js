// All three pieces share one opaque mesh and one translucent contact pass.
// Geometry is measured from the soles of the feet in the local frame of
// the corresponding native compound. Grain and traces of paint move with it.
import * as T from 'three'
import {borrow,receivers,receiverGLSL,shadowGLSL} from './window-light.js'
import {joinery,blend,TAU,WOOD,PAINT,IRON} from './room-mesh.js'
import {heirlooms} from './heirlooms.js'
import {compounds} from './profiles.js'
import {bindReceiver,projectReceiver} from '../plains/receiver.js'
import {stream} from '../plains/landform.js'

const {sin,cos}=Math
const oxides=[[.23,.42,.43],[.77,.37,.201],[.748,.546,.274],[.406,.467,.346],[.363,.35,.471],[.665,.199,.112]]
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
// One shared random stream for the original patterns. Keep each one's
// geometry and grain identical when another slot changes underneath it.
// The templates stay on the CPU and are never uploaded individually.
const templates=[]
function patterns(){
  const g=joinery(1935,2700)
  for(let i=1;i<=3;i++){
    const start=g.indexCount
    if(i===3)branch(g)
    else seat(g,i===2)
    const part=g.geometry(),first=part.index.array[start]
    if(first){
      part.index.array=part.index.array.slice(start).map(v=>v-first)
      part.index.count=part.index.array.length
      for(const attr of Object.values(part.attributes)){
        attr.array=attr.array.slice(first*attr.itemSize)
        attr.count-=first
      }
    }
    templates[i]=part
  }
}
function pattern(kind){
  if(!templates[kind]){
    const g=joinery(1935+kind,2304)
    heirlooms[kind-4](g)
    templates[kind]=g.geometry()
  }
  return templates[kind]
}
function geometry(kinds){
  if(!templates[1])patterns()
  const parts=kinds.map(pattern)
  const count=parts.reduce((n,g)=>n+g.attributes.position.count,0)
  const merged=new T.BufferGeometry()
  for(const [key,attr] of Object.entries(parts[0].attributes)){
    const array=new attr.array.constructor(count*attr.itemSize)
    let offset=0
    for(const {attributes} of parts){
      array.set(attributes[key].array,offset)
      offset+=attributes[key].array.length
    }
    merged.setAttribute(key,new T.BufferAttribute(array,attr.itemSize))
  }
  const index=new Uint16Array(parts.reduce((n,g)=>n+g.index.count,0))
  const body=new Uint8Array(count)
  let offset=0,k=0
  for(const [i,g] of parts.entries()){
    const end=offset+g.attributes.position.count
    body.fill(i,offset,end)
    for(const n of g.index.array)index[k++]=n+offset
    offset=end
  }
  merged.setIndex(new T.BufferAttribute(index,1))
  merged.setAttribute('body',new T.BufferAttribute(body,1))
  return merged
}
const vertexShader=`
  attribute vec4 pigment;
  attribute vec2 grainUV;
  attribute float body;
  uniform vec4 marks[3];
  uniform vec3 kinds;
  uniform mat4 pose[3];
  uniform vec4 ground[3];
  varying vec4 tint;
  varying vec4 finish;
  varying vec3 timber;
  varying vec2 uvw;
  varying vec3 point,view;
  varying vec4 state;
  void main(){
    int i=int(body);
    timber=position;finish=marks[i];
    point=(pose[i]*vec4(position,1.)).xyz;
    tint=vec4(pigment.rgb/255.,pigment.a);
    float floorY=ground[i].x+dot(ground[i].zw,point.xz-pose[i][3].xz);
    state=vec4(position.y,kinds[i],floorY,ground[i].y);
    uvw=grainUV;
    view=inverse(modelViewMatrix)[3].xyz-point;
    gl_Position=pose[i][3].w==0.?vec4(0.,0.,2.,1.):projectionMatrix*modelViewMatrix*vec4(point,1.);
  }`
const fragmentShader=`
  ${receiverGLSL}
  uniform vec3 feet[8];
  uniform int footCount;
  uniform sampler2D fibre;
  uniform vec3 stove,lamp;
  uniform vec2 bounds;
  varying vec4 tint,state;
  varying vec4 finish;
  varying vec3 timber;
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
    float y=state.x,form=floor(state.y+.5);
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
    }else if(tint.w>14.5){
      // Fibres run along the length of the bundle. Break up the flat
      // faces with chaff and loose stalks at the edge of the paint.
      vec2 fibreUV=uvw*vec2(31.,297.)+1.82*wash.gb;
      if(form==10.&&abs(timber.x)>.348)fibreUV=timber.zy*vec2(186.,96.);
      vec3 stems=dye(fibreUV);
      c*=.49+.51*stems.r+.23*wash.b+.17*flake.r;
      c+=.20*fine*(stems.b-.49);
    }else if(tint.w>13.5){
      c=mix(c,vec3(.61,.39,.19),wear*.52);
      c*=.74+.3*wash.g+.22*flake.b;
    }else if(tint.w>12.5){
      // Dappled galvanizing gives way to iron at the bottom seam.
      c*=.76+.25*wash.g+.2*flake.b+.13*grain.r;
      c=mix(c,vec3(.46,.22,.12),wear*(1.-.65*smoothstep(.02,.085,y)));
    }else if(tint.w>11.5){
      c=mix(c,vec3(.755,.652,.411),wear*.75);
      c*=.45+.52*grain.g+.31*wash.r+.29*flake.r;
    }else if(tint.w>4.5){
      c*=.71+.26*wash.r+.24*flake.b+.14*grain.r;
      c+=.12*wear;
    }
    // County pieces retain their worn oxides, paired milk-paint rings
    // and chipped edges even when they change batch or turn upside down.
    if(finish.a>0.&&(tint.w<2.5||(tint.w>11.5&&tint.w<12.5))){
      float fork=1.-step(.5,mod(form,3.));
      float offset=.131*(finish.a-.5);
      float edge=abs(timber.x+mix(-.091,.233,fork)+offset*(1.+timber.z));
      float stripe=1.-smoothstep(.013,.022,abs(edge-.043));
      float chip=smoothstep(.283,.674,.59*flake.b+.31*wash.g+.25*grain.b);
      float pigment=mix(.29,.59,step(.5,tint.w))*(1.-.55*fork);
      c=mix(c,finish.rgb*(.66+.59*grain.r),pigment*chip);
      c=mix(c,vec3(.947,.794,.515)*(.49+.66*wash.g),stripe*chip*.84);
      c=mix(c,finish.rgb,(1.-smoothstep(.019,.036,edge))*chip*.74);
    }
    // Dyes in the travelling canvas, twine and oxidised metal persist
    // even on pieces without exposed wood.
    if(finish.a>0.&&form>=4.&&tint.w>4.5){
      float patina=.24*smoothstep(.26,.82,.76*wash.g+.41*grain.r);
      c=mix(c,finish.rgb*(.67+.62*grain.r),patina);
    }
    // Soft overhang shadow follows aprons and the inside of open shells.
    float seat=form==1.?.288:form==2.?.46:form==8.?.51:form==11.?.444:0.;
    float ao=seat>0.?.78+.22*smoothstep(-.023,.045,y-seat):1.;
    if(form==4.||form==7.)ao*=.83+.17*smoothstep(.046,.32,y);
    float contact=smoothstep(.001,.13,point.y-state.z);
    vec3 sun=normalize(mix(vec3(1.,.68,-.43),localSun,outside));
    float key=dot(n,sun)+.183*(wash.r-.5);
    vec3 sky=mix(vec3(.466,.444,.461),vec3(1.209,1.126,.987),smoothstep(-.42,.86,key));
    vec3 fire=glow(stove-point,n,vec3(1.389,.517,.161))
      +glow(lamp-point,n,vec3(.878,.543,.148));
    fire*=smoothstep(-.087,.075,min(point.x-bounds.x,bounds.y-point.x));
    vec3 light=sky+mix(fire,vec3(.11,.116,.135),outside);
    if(outside>.5)light=outdoorKey(n,.183*(wash.r-.5));
    else if(indoors>0.)light=sky*skyPaint*1.13+.74*spill(point,n);
    vec3 rgb=c*light*ao*(.47+.53*contact);
    float gloss=dot(normalize(eye+sun),n);
    float spec=tint.w>2.5&&tint.w<3.5?.39:.059;
    if(tint.w>12.5&&tint.w<13.5){
      rgb+=vec3(.31,.33,.35)*smoothstep(.76,.999,gloss)*(.57+.65*wash.r);
    }
    rgb+=spec*smoothstep(.931,.999,gloss)*vec3(.978,.868,.681);
    // A resident standing on a movable object darkens its actual surface.
    // Test in three dimensions so the marks stop at edges and tilted legs.
    float nearPad=1.;
    for(int i=0;i<8;i++){
      if(i>=footCount)break;
      vec3 d=point-feet[i];
      nearPad=min(nearPad,dot(d,d));
    }
    rgb*=.34+.66*smoothstep(.002,.029,nearPad);
    gl_FragColor=vec4(rgb,1.);
  }`

// Clip each pad's vertical probe against every oriented part, including
// an upturned leg. Native support alone decides when a resident lands.
// Limit leg extension over the lip when a paw overhangs the wood.
export function foothold(){
  const inverse=new T.Quaternion(),ray=new T.Ray(),local=new T.Ray(),hit=new T.Vector3()
  let body,sole
  function sample(x,z){
    ray.origin.set(x-body.x,2,z-body.z).applyQuaternion(inverse)
    let y=sole-.095
    for(const {bounds,center,rotation} of compounds[body.kind]){
      local.origin.copy(ray.origin).sub(center).applyQuaternion(rotation)
      local.direction.copy(ray.direction).applyQuaternion(rotation)
      if(local.intersectBox(bounds,hit))y=Math.max(y,body.y+2-local.origin.distanceTo(hit))
    }
    return Math.min(sole+.12,y)
  }
  return (b,y)=>{
    if(!b||b.hidden||!compounds[b.kind]||b.kind%3===0)return null
    body=b;sole=y
    inverse.copy(b.q).invert()
    ray.direction.set(0,-1,0).applyQuaternion(inverse)
    return sample
  }
}

// Project each physical part onto its local ground plane. The three
// projected box axes bound a convex hexagon. Its silhouette stays valid
// as a board tips over, even when a pair of legs lies flat on the dirt.
function shadowGeometry(kinds,plate){
  const geo=new T.InstancedBufferGeometry()
  const corners=plate?new T.BoxGeometry(2,2,2):new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
  geo.setAttribute('position',corners.attributes.position)
  geo.setIndex(corners.index)
  const centers=[],axes=[[],[],[]]
  for(const [i,kind] of kinds.entries()){
    for(const {center,basis} of compounds[kind]){
      centers.push(center.x,center.y,center.z,i)
      for(let k=0;k<3;k++)axes[k].push(...basis[k])
    }
  }
  geo.setAttribute('centerId',new T.InstancedBufferAttribute(new Float32Array(centers),4))
  for(let k=0;k<3;k++)geo.setAttribute('local'+'XYZ'[k],new T.InstancedBufferAttribute(new Float32Array(axes[k]),3))
  geo.instanceCount=centers.length/4
  return geo
}
function shadows(uniforms,kinds,plate){
  const geo=shadowGeometry(kinds,plate)
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    side:plate?T.BackSide:T.FrontSide,defines:plate?{PLATE:1}:{},
    vertexShader:`
      attribute vec4 centerId;
      attribute vec3 localX,localY,localZ;
      ${shadowGLSL}
      uniform mat4 pose[3];
      uniform vec4 ground[3];
      varying vec3 distances,extents;
      varying vec2 fade;
      #ifdef PLATE
        uniform bool terrain;
        varying vec4 wall;
        varying vec2 dir;
        varying vec3 axisX,axisZ;
      #endif
      vec2 side(vec2 v){
        return vec2(-v.y,v.x)*inversesqrt(max(1.e-8,dot(v,v)));
      }
      vec2 projectAxis(vec3 v,vec2 slope,vec2 ray){
        return v.xz+ray*(v.y-dot(v.xz,slope));
      }
      void main(){
        int i=int(centerId.w);
        mat4 m=pose[i];
        vec4 g=ground[i];
        vec2 ray=castRay(m[3].xyz,g.y);
        bool volume=false;
        #ifdef PLATE
          volume=terrain&&g.y>.5;
          if(volume)g.zw=vec2(0.);
        #endif
        ray/=max(.55,1.+dot(ray,g.zw));
        vec3 U=mat3(m)*localX;
        vec3 V=mat3(m)*localY;
        vec3 W=mat3(m)*localZ;
        vec2 u=projectAxis(U,g.zw,ray),v=projectAxis(V,g.zw,ray),w=projectAxis(W,g.zw,ray);
        vec3 mid=(m*vec4(centerId.xyz,1.)).xyz;
        float h=max(0.,mid.y-g.x-dot(mid.xz-m[3].xz,g.zw));
        float lift=max(0.,h-abs(U.y)-abs(V.y)-abs(W.y));
        float blur=.035+.14*h+.07*lift;
        fade=vec2(blur,(.51*mix(1.,.38+.62*solarWash.x,g.y)+.18*(1.-smoothstep(.02,.17,h)))/(1.+mix(3.4,1.44,g.y)*lift));
        vec2 q=position.xz*(abs(u)+abs(v)+abs(w)+blur);
        vec2 a=side(u),b=side(v),d=side(w);
        distances=vec3(dot(a,q),dot(b,q),dot(d,q));
        extents=vec3(abs(dot(a,v))+abs(dot(a,w)),abs(dot(b,u))+abs(dot(b,w)),abs(dot(d,u))+abs(dot(d,v)));
        // A vanishing projected edge imposes no additional constraint.
        extents+=1.-step(vec3(1.e-8),vec3(dot(u,u),dot(v,v),dot(w,w)));
        vec2 p=mid.xz+q+ray*h;
        float y=g.x+dot(p-m[3].xz,g.zw)+.005;
        #ifdef PLATE
          // The plane remains exact on floorboards and on the deck. On
          // a hill, evaluate the three slab distances on the curved land.
          dir=ray;
          axisX=vec3(a.x,b.x,d.x);axisZ=vec3(a.y,b.y,d.y);
          wall=vec4(p.x,g.x,p.y,volume?1.:0.);
          // Extrude along the light ray. Even a pencil-thin leg needs
          // only its own footprint at each height, not a block as wide
          // as the whole projection from the top of the bank to its foot.
          if(volume){
            float dy=position.y*.55;
            y=g.x+dy;
            p-=ray*dy;
          }
        #endif
        gl_Position=m[3].w==0.?vec4(0.,0.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p.x,y,p.y,1.);
      }`,
    fragmentShader:`
      varying vec3 distances,extents;
      varying vec2 fade;
      #ifdef PLATE
        uniform bool terrain;
        varying vec4 wall;
        varying vec2 dir;
        varying vec3 axisX,axisZ;
      #endif
      #ifdef PLATE
        ${projectReceiver}
      #endif
      void main(){
        vec3 d=distances;
        #ifdef PLATE
          if(wall.w>.5){
            vec3 r=surface()-wall.xyz;
            if(abs(r.y)>.55)discard;
            vec2 offset=r.xz+dir*r.y;
            d+=axisX*offset.x+axisZ*offset.y;
          }else gl_FragDepth=gl_FragCoord.z;
        #endif
        vec3 e=abs(d)-extents;
        float edge=max(max(e.x,e.y),e.z);
        float opacity=fade.y*(1.-smoothstep(-fade.x,fade.x,edge));
        gl_FragColor=vec4(.107,.069,.045,opacity);
      }`})
  const mesh=new T.Mesh(geo,material)
  if(plate)bindReceiver(mesh,plate)
  return mesh
}

export function movableObjects(plate){
  const root=new T.Group(),pose=[],ground=[]
  for(let i=0;i<3;i++){
    pose.push(new T.Matrix4())
    ground.push(new T.Vector4())
  }
  // One small seamless wash serves every pigment scale and object.
  const rnd=stream(1935)
  const dye=new T.DataTexture(Uint8Array.from({length:64*64*4},()=>rnd()*256),64,64)
  dye.wrapS=dye.wrapT=T.RepeatWrapping
  dye.minFilter=dye.magFilter=T.LinearFilter
  dye.needsUpdate=true
  const stove=new T.Vector3(),lamp=new T.Vector3(),bounds=new T.Vector2()
  const marks=Array.from({length:3},()=>new T.Vector4())
  const feet=Array.from({length:8},()=>new T.Vector3())
  const uniforms={...receivers(),feet:{value:feet},footCount:{value:0},terrain:{value:false},kinds:{value:new T.Vector3(1,2,3)},marks:{value:marks},pose:{value:pose},ground:{value:ground},fibre:{value:dye},
    stove:{value:stove},lamp:{value:lamp},bounds:{value:bounds}}
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  const kinds=[1,2,3]
  const mesh=new T.Mesh(geometry(kinds),material),shade=shadows(uniforms,kinds,plate)
  mesh.frustumCulled=shade.frustumCulled=false
  root.add(mesh,shade)
  root.visible=false
  function update(poses,lights,terrain=false){
    uniforms.terrain.value=terrain
    root.visible=!!poses
    if(!poses)return
    // Rebuild both buffers together only when a visible profile changes.
    // Transfers between IDs of the same kind just rebind pigment and pose.
    let changed=false
    for(let i=0;i<3;i++){
      const p=poses[i]
      if(!p||p.hidden)continue
      const kind=compounds[p.kind]?p.kind:i+1
      if(kind!==kinds[i]){kinds[i]=kind;changed=true}
    }
    if(changed){
      uniforms.kinds.value.fromArray(kinds)
      mesh.geometry.dispose()
      shade.geometry.dispose()
      mesh.geometry=geometry(kinds)
      shade.geometry=shadowGeometry(kinds,plate)
    }
    if(lights){
      stove.fromArray(lights.stove)
      lamp.fromArray(lights.lamp)
      bounds.fromArray(lights.bounds)
    }else{
      stove.set(-1.327,.66,-4.885)
      lamp.set(.71,1.274,-5)
      bounds.set(-5,5)
    }
    for(let i=0;i<3;i++){
      const p=poses[i]
      const m=pose[i]
      if(!p||p.hidden){m.identity().elements[15]=0;continue}
      if(p.id>=1000000){
        // Scramble once on the CPU rather than hash a 31-bit ID in
        // mediump arithmetic. The wear mark is anchored in board space.
        const h=Math.imul(p.id^(p.id>>>16),0x7feb352d)>>>0
        marks[i].set(...oxides[h%oxides.length],.02+.98*(h>>>8)/16777215)
      }else marks[i].set(0,0,0,0)
      if(p.q)m.makeRotationFromQuaternion(p.q)
      else m.makeRotationY(p.yaw)
      m.setPosition(p.x,p.y,p.z)
      ground[i].set(p.floor,Number(!!p.outdoors),p.dx||0,p.dz||0)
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
  function pads(residents){
    let count=0
    for(const {motion,shadow} of residents)if(motion.onTop){
      const anchors=shadow.material.uniforms.anchors.value
      for(const k of [0,1,4,5])feet[count++].copy(anchors[k]).add(shadow.position)
    }
    uniforms.footCount.value=count
  }
  return {root,update,dispose,pads,relight:(day,yaw,room)=>borrow(uniforms,day,yaw,room)}
}
