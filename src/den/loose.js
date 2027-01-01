import * as T from 'three'
import {borrow,receivers,receiverGLSL,shadowGLSL} from './window-light.js'

const {PI,sin,cos}=Math
const tau=2*PI
const floor=.04

// Each object has its own unit frame. Keep the panels, the apple's
// dimples and the stripes on those frames through every roll and bounce.
function shapes(){
  const xyz=[],kind=[],indices=[]
  function vertex(part,x,y,z){
    xyz.push(x,y,z)
    return kind.push(part)-1
  }
  // Weld both poles and the closing meridian. The fragment chart is
  // computed from the local position, so it needs no split at longitude 0.
  function shell(part,n,m,profile){
    let last
    for(let j=0;j<=m;j++){
      const base=kind.length,angle=PI*(j/m-.5)
      for(let i=0;i<(j&&j<m?n:1);i++){
        const a=tau*i/n
        const [r,y]=profile(sin(angle),j&&j<m?cos(angle):0,a)
        vertex(part,r*sin(a),y,r*cos(a))
      }
      if(j)for(let i=0;i<n;i++){
        const q=(i+1)%n
        if(j>1)indices.push(last+i,last+q,j===m?base:base+i)
        if(j<m)indices.push(j===1?last:last+q,base+q,base+i)
      }
      last=base
    }
  }
  // Slightly pinched at the joined edges of the six cloth gores.
  shell(0,24,13,(y,r,a)=>[r*(1-.031*cos(6*a)+.016*sin(3*a+5*y)),1.004*y])
  // A few broken cotton fibres along the seams.
  for(let k=0;k<18;k++){
    const a=k*PI/3,v=sin(k*1.71)*1.03,r=cos(v),y=sin(v)
    const tip=(dr,du,dy)=>vertex(5,(r+dr)*sin(a+du),y+dy,(r+dr)*cos(a+du))
    const i=tip(-.075,-.03,0)
    tip(-.038,.012,.057)
    tip(.056,.072,.038+.046*cos(k))
    indices.push(i,i+1,i+2)
  }
  // The crown of the fruit folds back around the stalk. Five shallow
  // ribs broaden at the shoulders and narrow toward the blossom end.
  shell(1,20,15,(y,r,a)=>[
    r*(.98+.103*y+.028*cos(a*5+.24)*(.25+y*y)),
    1.048*y-y**29*(y<0?.079:.34)+.015*cos(a*5)*r*y
  ])
  const stem=kind.length
  for(let j=0;j<3;j++)for(let i=0;i<6;i++){
    const a=i*PI/3
    vertex(3,.041*j*j+.049*cos(a),.684+j*.224,-.04*j+.049*sin(a))
    if(j){
      const b=stem+j*6+i,c=stem+j*6+(i+1)%6
      indices.push(b-6,b,c-6,c-6,b,c)
    }
  }
  indices.push(stem+12,stem+13,stem+14,stem+12,stem+14,stem+15,
    stem+12,stem+15,stem+16,stem+12,stem+16,stem+17)
  // Fold a curling leaf along the vein, then let the tip fall.
  for(let j=0;j<=5;j++){
    const t=j/5
    for(let i=-1;i<=1;i++){
      const z=i*(.013+.192*sin(PI*t))
      const b=vertex(4,.079-.78*t,1.004+.143*sin(3.55*t)-z*.53-.056*Math.abs(i),.18*t+z)
      if(j&&i>-1)indices.push(b-4,b-3,b,b-4,b,b-1)
    }
  }
  shell(2,20,12,(y,r)=>[r,y])
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('part',new T.Uint8BufferAttribute(kind,1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const vertexShader=`
  attribute float part;
  uniform mat4 pose[3];
  uniform vec4 ground[3];
  varying float panel,altitude,outdoors;
  varying vec3 chart,point,N,eye;
  void main(){
    int id=part>4.5?0:part>2.5?1:int(part);
    mat4 object=pose[id];
    point=(object*vec4(position,1.)).xyz;
    N=normalize(mat3(object)*normal);
    eye=inverse(modelViewMatrix)[3].xyz-point;
    panel=part;
    altitude=point.y-ground[id].x-dot(ground[id].zw,point.xz-object[3].xz);
    outdoors=ground[id].y;
    chart=position;
    gl_Position=object[3].w==0.?vec4(0.,0.,2.,1.):projectionMatrix*modelViewMatrix*vec4(point,1.);
  }`

const fragmentShader=`
  ${receiverGLSL}
  varying float panel,altitude,outdoors;
  varying vec3 chart,point,N,eye;
  uniform vec3 lamp,stove;
  uniform vec2 bounds;
  float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float brush(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
      mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
  }
  vec3 cotton(float width,float dry){
    vec3 p=normalize(chart);
    float lane=atan(p.x,p.z+1.e-6)*.95493+3.;
    float u=fract(lane),v=p.y+.042*sin(6.*p.x+2.*p.z);
    float edge=min(u,1.-u)*length(p.xz),join=abs(v-.063);
    // Indigo, flour sack, madder and a piece of checked shirting.
    float scrap=mod(floor(lane)+(v<.063?2.:0.),6.);
    vec3 c=scrap<.5?vec3(.893,.481,.2):scrap<1.5?vec3(.264,.487,.559):
      scrap<2.5?vec3(.907,.792,.512):scrap<3.5?vec3(.811,.277,.147):
      scrap<4.5?vec3(.904,.778,.527):vec3(.193,.339,.402);
    float fine=1.-smoothstep(.028,.126,width);
    float crosshatch=sin(lane*37.699)*sin(v*41.);
    if(scrap>1.5&&scrap<2.5)c*=.8+.17*crosshatch*fine;
    float thread=1.-smoothstep(.005,.027,width);
    c*=.93+thread*.073*sin(178.*v)*cos(144.*lane)+.12*dry;
    float seam=min(edge,join);
    c*=.46+.54*smoothstep(.0,.053+width*.18,seam);
    float along=edge<join?asin(clamp(p.y,-1.,1.))*8.4:lane*8.;
    float stitch=abs(fract(along+.37*(dry-.5))-.5);
    c=mix(c,vec3(.99,.885,.64),fine*(1.-smoothstep(.078,.101,seam))*
      (1.-smoothstep(.083,.174,stitch)));
    return c;
  }
  vec3 apple(float width,float dry){
    float blush=chart.y+.52*chart.x+.2*chart.z+.27*dry;
    // Fine vertical changes in the russet follow the five ribs.
    float streak=brush(vec2((chart.x+.58*chart.z)*18.,chart.y*3.));
    blush+=.51*(streak-.54);
    vec3 c=mix(vec3(.693,.1,.053),vec3(.976,.564,.14),smoothstep(.32,1.6,blush));
    float stem=smoothstep(.12,.56,length(chart.xz));
    c*=(.5+.5*stem)*(.91+.17*streak);
    vec2 p=vec2(chart.x+.62*chart.z,chart.y+.28*chart.z)*19.;
    float fleck=step(.76,hash(floor(p)))*(1.-smoothstep(.03,.18,length(fract(p)-.5)));
    return c+vec3(.309,.24,.16)*fleck*(1.-smoothstep(.015,.066,width));
  }
  vec3 maple(float width,float dry){
    // Worn through to turned maple around the painted rings.
    float d=abs(chart.y+.016*(dry-.5)),w=.012+.33*width;
    float band=smoothstep(.281-w,.281+w,d);
    vec3 c=mix(vec3(.951,.644,.187),vec3(.108,.401,.377),band);
    float line=1.-smoothstep(.031-w,.031+w,abs(d-.423));
    c=mix(c,vec3(.998,.866,.582),line);
    c*=.68+.32*smoothstep(.0,.034+w,abs(d-.281));
    float chip=smoothstep(.717,.852,dry+.24*line);
    c=mix(c,vec3(.721,.454,.218),chip*(1.-smoothstep(.051,.11,width)));
    return c*(.944+.062*cos(91.*d+dry*2.)*(1.-smoothstep(.0,.053,width)));
  }
  vec3 burn(vec3 source,vec3 n,vec3 tint){
    vec3 d=source-point;
    return tint*(.25+.75*max(0.,dot(n,normalize(d))))/(.74+.83*dot(d,d));
  }
  void main(){
    vec3 n=normalize(N),v=normalize(eye);
    if(panel>2.5&&dot(n,v)<0.)n=-n;
    float width=length(fwidth(chart));
    vec2 p=vec2(chart.x-.46*chart.z,chart.y+.31*chart.z);
    float wash=brush(p*vec2(4.,8.));
    float dry=brush(p*vec2(29.,11.)+wash*1.25);
    float ink=1.-smoothstep(.035,.132,width);
    vec3 c=panel<.5?cotton(width,dry):panel<1.5?apple(width,dry):panel<2.5?
      maple(width,dry):panel<3.5?vec3(.395,.26,.127):panel<4.5?
      vec3(.39,.458,.15):vec3(.963,.846,.641);
    c*=.917+.167*wash+.183*(dry-.5)*ink;
    c=mix(c,vec3(dot(c,vec3(.31,.57,.12))),.137);
    vec3 sun=normalize(mix(vec3(.854,.794,.105),localSun,outdoors));
    float diffuse=dot(n,sun)+.184*(wash-.5);
    float key=.64*smoothstep(-.6,.886,diffuse)+.36*smoothstep(-.092,.2,diffuse);
    vec3 ambient=mix(vec3(.432,.461,.534),vec3(1.186,1.058,.917),key);
    vec3 fire=burn(stove,n,vec3(1.362,.423,.117))+burn(lamp,n,vec3(1.,.581,.226));
    fire*=smoothstep(-.087,.075,min(point.x-bounds.x,bounds.y-point.x));
    fire=mix(fire,vec3(.11,.116,.135),outdoors);
    float contact=smoothstep(.006,.107,altitude);
    vec3 paint=ambient+fire;
    if(outdoors>.5)paint=outdoorKey(n,.184*(wash-.5));
    else if(indoors>0.)paint=ambient*skyPaint*1.19+.74*spill(point,n);
    vec3 rgb=c*paint*(.395+.605*contact);
    float shine=panel<.5?.027:panel<1.5?.362:panel<2.5?.187:.041;
    float glint=max(0.,dot(n,normalize(sun+v)))+.012*wash;
    rgb+=shine*vec3(1.,.935,.728)*(.36*smoothstep(.86,1.,glint)+.64*smoothstep(.969,.999,glint));
    float rim=1.-smoothstep(.0,.31,max(0.,dot(n,v)));
    rgb+=rim*(.197*key*vec3(1.,.8,.47)-.23*rgb);
    rgb=min(rgb,vec3(.706))+.29*(1.-exp(-max(rgb-.706,vec3(0.))*3.42));
    gl_FragColor=vec4(rgb,1.);
  }`

function shadows(uniforms){
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,0,1,1,0,1,1,0,-1,-1,0,-1],3))
  geometry.setIndex([0,1,2,0,2,3])
  geometry.instanceCount=3
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      ${shadowGLSL}
      uniform mat4 pose[3];
      uniform vec4 ground[3];
      varying vec2 offset,ray;
      varying float density;
      varying float air;
      void main(){
        mat4 m=pose[gl_InstanceID];
        float r=length(m[0].xyz);
        vec4 g=ground[gl_InstanceID];
        air=max(0.,m[3].y-g.x-r)/r;
        vec2 projection=castRay(m[3].xyz,g.y);
        float span=length(projection);
        ray=span>.001?projection/span:vec2(1.,0.);
        density=mix(smoothstep(.07,.59,span),.34+.66*solarWash.x,g.y);
        offset=position.xz*(2.62+.225*air)+ray*.854;
        vec2 p=m[3].xz+offset*r;
        float y=g.x+dot(offset*r,g.zw)+.004;
        gl_Position=m[3].w==0.?vec4(0.,0.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p.x,y,p.y,1.);
      }`,
    fragmentShader:`
      varying vec2 offset,ray;
      varying float density;
      varying float air;
      void main(){
        float occlusion=(1.-smoothstep(.29,1.59,length(offset)))*.839/(1.+3.3*air);
        vec2 reach=vec2(.735*(dot(offset,ray)-1.28),dot(offset,ray.yx*vec2(-1.,1.)));
        float shade=density*(1.-smoothstep(.632,1.221,length(reach)/(1.+.111*air)))*.444/(1.+.42*air);
        gl_FragColor=vec4(.102,.077,.059,occlusion+shade*(1.-occlusion));
      }`})
  return new T.Mesh(geometry,material)
}

// One opaque draw for all bodies and one transparent draw for their
// grounding. This layer only reads poses. The renderer never advances them.
export function looseObjects(){
  const root=new T.Group()
  const pose=Array.from({length:3},()=>new T.Matrix4())
  const lamp=new T.Vector3(),stove=new T.Vector3(),bounds=new T.Vector2()
  const ground=Array.from({length:3},()=>new T.Vector4())
  const uniforms={...receivers(),pose:{value:pose},ground:{value:ground},lamp:{value:lamp},stove:{value:stove},bounds:{value:bounds}}
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  const objects=new T.Mesh(shapes(),material)
  const shade=shadows(uniforms)
  objects.frustumCulled=shade.frustumCulled=false
  root.add(objects,shade)
  root.visible=false
  // Apply the seeded yaw first so rolling on X or Z follows the floor.
  const turn=new T.Euler(0,0,0,'XZY'),q=new T.Quaternion(),origin=new T.Vector3(),size=new T.Vector3()
  function update(poses,lights){
    root.visible=!!poses
    if(!poses)return
    if(lights){
      lamp.fromArray(lights.lamp)
      stove.fromArray(lights.stove)
    }else{
      lamp.set(.71,1.274,-5)
      stove.set(-1.327,.66,-4.885)
    }
    if(lights?.bounds)bounds.fromArray(lights.bounds)
    else bounds.set(-5,5)
    for(let i=0;i<3;i++){
      const p=poses[i]
      if(!p||p.hidden){pose[i].identity().elements[15]=0;continue}
      const {x,y,z,rx,ry,rz,radius}=p
      ground[i].set(p.floor??floor,Number(!!p.outdoors),p.dx||0,p.dz||0)
      q.setFromEuler(turn.set(rx,ry,rz))
      pose[i].compose(origin.set(x,y+(p.floor??floor),z),q,size.setScalar(radius))
    }
  }
  function dispose(){
    root.removeFromParent()
    for(const item of [objects,shade]){
      item.geometry.dispose()
      item.material.dispose()
    }
  }
  return {root,update,dispose,relight:(day,yaw,room)=>borrow(uniforms,day,yaw,room)}
}
