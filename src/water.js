import * as T from 'three'
// The stream uses the very same cross sections as the shore. UV.x is the
// fraction of the way across, UV.y is distance along the river in metres.
function ribbon(scene,section,n,code,uniforms){
  const p=[],uv=[],indices=[]
  for(let i=0;i<=n;i++){
    const [x,y,z,w,v]=section(i/n)
    p.push(x-w,y,z,x+w,y,z);uv.push(0,v,1,v)
    const a=i*2
    if(i)indices.push(a-2,a-1,a+1,a-2,a+1,a)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
  varying vec2 st; varying vec3 loc;
  void main(){
    st=uv;loc=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,fragmentShader:`
  varying vec2 st; varying vec3 loc;
  uniform float time,flow;
  uniform vec2 pod;
  float hash(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
  ${code}
  gl_FragColor=vec4(col,1.);
  }`})
  scene.add(new T.Mesh(geo,mat))
}
export function stream(scene,edge,time){
  const uniforms={time,flow:{value:0},pod:{value:new T.Vector2()}}
  ribbon(scene,t=>{
    const z=-10+t*21,[x,w]=edge(z)
    return [x,z<-3.78?.9:0,z,w+.115,z]
  },240,`
    vec2 p=vec2(st.x*2.,st.y);
    float d=1.-abs(p.x-1.);
    vec2 q=p-vec2(0.,flow*.45);
    float wave=noise(q*vec2(8.,3.));
    float cloud=noise(p*vec2(2.,1.5)+time*.08);
    float a=noise((q+wave*.055)*vec2(5.,6.));
    float v=noise(vec2(p.x*2.7,p.y*10.-flow*1.2)+a*.55);
    vec3 col=mix(vec3(.063,.54,.568),vec3(.29,.85,.806),clamp(cloud*.9+v*.37-.15,0.,1.));
    col=mix(col,vec3(.68,.93,.706),.88*(1.-smoothstep(.10,.48,d+.093*wave)));
    float web=smoothstep(.46,.49,a)*(1.-smoothstep(.50,.56,a));
    col+=vec3(.097,.088,.065)*web*smoothstep(.23,.74,wave);
    float stripe=sin(27.*p.y+a*4.+p.x*1.3-5.*flow);
    col+=.14*smoothstep(.91,1.,stripe)*smoothstep(.44,.75,v);
    float glint=smoothstep(.77,.94,v+.15*a)*smoothstep(.1,.74,stripe);
    col+=vec3(.59,.56,.49)*glint;
    col+=.43*(1.-smoothstep(.0,.029,abs(d-.105-.036*wave)));
    float r=length(loc.xz-pod);
    col*=1.-.32*(1.-smoothstep(.07,.34,r));
    col+=.58*smoothstep(.87,1.,cos(41.*r-5.*time))*(1.-smoothstep(.2,.55,r))*smoothstep(.14,.19,r);
    col+=.36*smoothstep(-4.,-3.5,p.y)*(1.-smoothstep(-3.31,-2.62,p.y+wave*.21));
    col*=1.-.33*smoothstep(2.7,5.,p.y)-.22*smoothstep(4.,7.,-p.y);
  `,uniforms)
  return uniforms
}
export function waterfall(scene,edge,time){
  const [c,w]=edge(-3.78)
  ribbon(scene,t=>[c,.907*(1-t*t),-3.83+.62*t,w+.04,t],20,`
    float f=noise(vec2(st.x*33.,st.y*1.64-time*2.6));
    float a=smoothstep(.45,.79,f);
    vec3 col=mix(vec3(.33,.8,.81),vec3(.92,1.,.91),.18+.68*a);
    col+=.3*(1.-smoothstep(.02,.17,st.y))+.39*smoothstep(.67,.96,st.y+f*.13);
  `,{time})
  const splash=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial({color:0xeaffec}),46)
  const s=new T.Object3D()
  for(let i=0;i<46;i++){
    const k=Math.sin(i*13)
    s.position.set(c+w*(i/23-1),.034+.064*k,-3.19+.1*Math.cos(i*31))
    s.scale.set(.11+k*.056,.078+k*.045,.115)
    s.updateMatrix();splash.setMatrixAt(i,s.matrix)
  }
  scene.add(splash)
}
