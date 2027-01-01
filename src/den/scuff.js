import * as T from 'three'

// Two handfuls of loose earth. Sample the last committed contact, so the
// landing cannot run ahead of the resident on a slow display. Analytic
// trajectories let a dropped frame skip straight to the current age.
const grit=40
export function scuffs(parent){
  const origin=[new T.Vector4(),new T.Vector4()]
  const force=[new T.Vector3(),new T.Vector3()]
  const stamp=[-1,-1]
  const geometry=new T.BufferGeometry()
  const points=new Float32Array(6*grit)
  for(let i=0;i<2*grit;i++){
    const a=2.399963*i
    points[3*i]=Math.sin(a)
    points[3*i+1]=(i*31%grit+.5)/grit
    points[3*i+2]=Math.cos(a)
  }
  geometry.setAttribute('position',new T.BufferAttribute(points,3))
  const dust=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{origin:{value:origin},force:{value:force}},
    vertexShader:`
      uniform vec4 origin[2];
      uniform vec3 force[2];
      varying vec3 stain;
      void main(){
        int i=gl_VertexID/${grit};
        vec3 f=force[i];
        float q=position.y;
        bool chaff=q>.53;
        float t=origin[i].w;
        vec2 d=position.xz;
        float u=max(0.,t-.042*q);
        float lift=(chaff?1.24+.92*q:.52+q)*f.x;
        float y=u*(lift-(chaff?4.9:1.35)*u);
        float r=.17+q*.28+f.x*u*(1.13+.72*fract(q*11.));
        vec3 p=origin[i].xyz+vec3(d.x*r+.21*u,.057+y,d.y*r);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float diameter=chaff?.011+.016*q:.079+q*.19+u*.17;
        gl_PointSize=clamp(360.*projectionMatrix[1][1]*diameter*length(modelViewMatrix[0].xyz)/max(.25,-eye.z),1.,56.);
        float alpha=(chaff?.78:.28)*(1.-smoothstep(.08,.48,u))*smoothstep(-.02,.015,y);
        stain=vec3(f.y*alpha,f.z*(.7+q*.52),chaff?1.:0.);
      }`,
    fragmentShader:`
      varying vec3 stain;
      void main(){
        vec2 p=gl_PointCoord-.5;
        p.y+=p.x*.28;
        float r=length(p*vec2(.98,1.6+stain.z));
        float brush=1.-smoothstep(.05+.22*stain.z,.5,r);
        gl_FragColor=vec4(vec3(.83,.654,.432)*stain.y,brush*stain.x);
      }`
  }))
  dust.visible=dust.frustumCulled=false
  parent.add(dust)
  function hide(){dust.visible=false;stamp.fill(-1)}
  function update(s,story,reduced){
    if(reduced||!s[208]||s.length<448||(!s[344]&&!s[359]))return hide()
    dust.visible=false
    for(let i=0;i<2;i++){
      const k=336+56*i,age=s[k+21],kind=s[k+22],f=force[i]
      f.y=0
      if(!kind||age>=29)continue
      const resident=story.cast[i],time=3*s[0]+s[1]-age
      const [x,y,z]=resident.pos
      if(time!==stamp[i]){
        stamp[i]=time
        // A landing on a table sheds less dust and sits at the tabletop.
        origin[i].set(x,y-(resident.altitude||0)+s[266+i*11]*.001,z,0)
        f.x=(kind===4?1.43:kind===2?1.04:kind===3?.84:.74)+.04*Math.min(s[k+5],3)
        f.z=story.site?.outdoors||z>0?1:.73
      }
      if(Math.hypot(origin[i].x-x,origin[i].z-z)>2.5)continue
      f.y=s[268+i*11]?.34:kind===3?.59:1
      origin[i].w=age/60
      dust.visible=true
    }
  }
  return {update,hide}
}
