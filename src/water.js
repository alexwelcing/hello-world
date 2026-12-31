import * as T from 'three'
import {field} from './shade.js'

// The stream uses the bank cross sections, while the spillway samples a
// curved sheet at several positions across its width. Both share the shore's
// projected light field for soft shadows from the rocks, bridge and foliage.
function ribbon(scene,section,n,columns,code,uniforms){
  const p=[],uv=[],indices=[]
  for(let i=0;i<=n;i++){
    const t=i/n
    const point=section(t)
    for(let j=0;j<=columns;j++){
      const u=j/columns
      const [x,y,z,w,v]=point(u)
      const a=p.length/3,b=a-columns-1
      p.push(x,y,z)
      uv.push(u,v,w)
      if(i&&j)indices.push(b-1,b,a,b-1,a,a-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('surface',new T.Float32BufferAttribute(uv,3))
  geo.setIndex(indices)
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
  varying vec3 st,loc;
  attribute vec3 surface;
  void main(){
    st=surface;loc=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,fragmentShader:`
  varying vec3 st,loc;
  uniform float time,flow;
  uniform vec2 pod;
  ${field}
  vec3 swell(vec2 p){
    vec2 f=fract(p);
    return grain(floor(p)+f*f*(3.-2.*f)+.5);
  }
  float line(float d,float w){
    return 1.-smoothstep(w,w+max(.004,fwidth(d)),abs(d));
  }
  float waterShadow(vec3 p){
    float height=textureLod(atlas,projected(p),2.1).r*5.;
    return smoothstep(.02,.41,height-p.y);
  }
  vec3 crest(float x){
    vec3 foam=swell(vec2(x*22.,time*2.7));
    return vec3(.24,.727,.73)+vec3(.52,.27,.25)*smoothstep(.31,.87,.6*foam.r+.46*foam.g);
  }
  void main(){
  ${code}
  gl_FragColor=vec4(col,1.);
  }`})
  scene.add(new T.Mesh(geo,mat))
}

export function stream(scene,edge,time,atlas){
  const uniforms={time,flow:{value:0},pod:{value:new T.Vector2()},atlas:{value:atlas}}
  ribbon(scene,t=>{
    const z=-10+t*21,[x,w]=edge(z)
    return u=>[x+(w+.115)*(u*2-1),z<-3.84?.9:0,z,w+.115,z]
  },240,1,`
    vec2 p=loc.xz;
    vec2 q=p-vec2(0.,flow*.33);
    float bank=st.z*(1.-abs(st.x*2.-1.))-.191;
    vec3 cloud=swell(p*1.71+time*.081);
    vec3 current=swell(q*vec2(6.,3.2)+cloud.rg*.83);
    vec3 wave=swell(q*vec2(5.,13.)+current.xy*1.22);
    vec3 detail=swell(p*vec2(10.,37.)+wave.xy*1.38-vec2(.18,4.)*flow);
    vec2 bend=(wave.xy-.5)*.023+(current.yz-.5)*.065;
    float shade=waterShadow(loc+vec3(bend.x,0.,bend.y));
    float light=clamp(cloud.r*.7+wave.r*.24+current.g*.28-.195,0.,1.);
    float shore=1.-smoothstep(.034,.44,bank+bend.x);
    vec3 col=mix(vec3(.023,.33,.424),vec3(.048,.744,.723),light);
    col=mix(col,vec3(.27,.78,.666),shore*.88);
    // Refracted light nets over a pebbled bed in the shallows.
    vec3 bed=swell((p+bend*.55)*vec2(15.,18.));
    float stone=smoothstep(.46,.57,bed.x*.74+.31*bed.y);
    col=mix(col,vec3(.61,.74,.49)*(.64+.34*bed.g),shore*.58*stone);
    float net=current.r*.56+current.g*.33+wave.y*.14-.52;
    col+=vec3(.097,.115,.081)*line(net,.008)*smoothstep(.24,.85,wave.b);
    col+=vec3(.15,.17,.115)*smoothstep(.75,.96,detail.b)*shore;
    col*=1.-.29*shade-.23*(1.-smoothstep(-.025,.087,bank));
    // Broken reflections, changing width with the current and flow.
    float fleck=smoothstep(.79,.946,.72*wave.x+.38*detail.g+.16*cloud.b);
    col+=vec3(.31,.35,.31)*fleck*(1.-.67*shade);
    col+=vec3(.68,.61,.42)*smoothstep(.8,.99,detail.r)*smoothstep(.62,.897,wave.z);
    float rim=bank-.009-.028*wave.r-.039*current.z;
    col+=vec3(.55,.58,.45)*line(rim,.009)*smoothstep(.14,.78,wave.g);
    col+=vec3(.32,.45,.375)*line(rim-.047-.042*current.y,.006)*smoothstep(.57,.82,detail.b);
    float r=length(loc.xz-pod);
    col*=1.-.41*(1.-smoothstep(.07,.34,r));
    col+=.52*smoothstep(.89,1.,cos(41.*r+.84*wave.z-5.*time))*
       (1.-smoothstep(.19,.55,r))*smoothstep(.14,.19,r);
    // Churn falls away gradually downstream of the cascade.
    float fall=p.y+3.17+.092*sin(p.x*8.8)+.037*sin(21.*p.x);
    float wash=(1.-smoothstep(.02,.67,abs(fall+.076-.22*wave.y)))*smoothstep(-.2,.07,p.x);
    col=mix(col,vec3(.67,.98,.93),wash*(.52+.48*detail.r));
    col+=vec3(.39,.36,.28)*wash*smoothstep(.44,.67,detail.b);
    if(p.y< -3.64)col=mix(col,crest(p.x),smoothstep(-4.14,-3.92,p.y+.061*current.y));
    col*=1.-.21*smoothstep(2.4,5.,p.y)-.16*smoothstep(4.,7.,-p.y);
  `,uniforms)
  return uniforms
}

export function waterfall(scene,edge,time,atlas){
  const [c,w]=edge(-3.78)
  // A nearly level lip, acceleration on the drop, and a corrugated apron.
  // Nearby boulders split the curtain and mask the outside of the lip.
  ribbon(scene,t=>u=>{
    const x=c+(u*2-1)*w*(.99+.027*t)+.069*t*t
    const foot=-3.17-.092*Math.sin(8.8*x)-.037*Math.sin(21*x)
    const z=-3.98+(foot+3.98)*t+.044*Math.sin(14*x+t)*Math.sin(t*Math.PI)
    const y=.905-.947*t*t+.027*Math.sin(13*x+2*t)*t
    return [x,y,z,1,t]
  },12,48,`
    float x=loc.x+.087*st.y*sin(loc.x*8.+st.y*1.6)+.018*sin(14.*loc.y+time*2.+loc.x*5.);
    vec2 p=vec2(x,st.y-time*1.34);
    vec3 spray=swell(p*vec2(11.,3.6));
    vec3 thread=swell(p*vec2(36.,4.2)+spray.xy*.78);
    vec3 shelf=swell(vec2(loc.x*5.,st.y*1.2));
    float shade=waterShadow(loc);
    float depth=.66*shelf.r+.17*spray.b+.22*thread.r;
    vec3 col=mix(vec3(.026,.35,.444),vec3(.37,.836,.848),depth);
    float lip=1.-smoothstep(.025,.137,abs(st.y-.18+.032*spray.g));
    float white=smoothstep(.42,.78,thread.r*.37+shelf.g*.14+spray.r*.37+st.y*.21);
    col=mix(col,vec3(.825,.986,.931),white*.88+lip*.22);
    col+=vec3(.09,.14,.15)*smoothstep(.82,.97,thread.g);
    col*=1.-shade*.15;
    col=mix(crest(loc.x),col,smoothstep(.09,.33,st.y));
    float cap=smoothstep(.74,.98,st.y+.118*spray.g);
    col=mix(col,vec3(.87,1.,.955),cap*.89);
  `,{time,atlas:{value:atlas}})
  // Tiny droplets rise and fall on separate ballistic arcs at the foot.
  const points=new T.BufferGeometry()
  const vertices=[]
  for(let i=0;i<52;i++)vertices.push(c+w*(i/26-1),Math.sin(i*13),Math.cos(i*31))
  points.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  const drops=new T.Points(points,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time},
    vertexShader:`
      uniform float time;
      varying float opacity;
      void main(){
        float t=fract(time*(1.39+position.y*.34)+position.z*7.);
        float x=position.x+.079*t*position.z;
        vec3 p=vec3(x,.055+(.61+.28*position.y)*t*(1.-t),
          -3.15-.092*sin(8.8*x)+t*(.13+.17*position.z));
        opacity=.91*(1.-smoothstep(.61,.985,t));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(3.+position.y*1.85)*opacity;
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        float a=1.-smoothstep(.28,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.86,.99,1.,a*opacity);
      }`
  }))
  drops.frustumCulled=false
  scene.add(drops)
}
