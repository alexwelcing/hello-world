import * as T from 'three'

// Every wisp is positioned in the same 3D frame as the dancers. Nothing
// in this pass advances the activity or claims a discovery.
export function createRituals(scene){
  const g=new T.BufferGeometry()
  const n=56,coords=new Float32Array(n*3)
  g.setAttribute('position',new T.BufferAttribute(coords,3))
  g.setAttribute('order',new T.Float32BufferAttribute(Array.from({length:n},(_,i)=>i),1))
  const age={value:0},mode={value:0},pixelScale={value:0}
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{age,mode,pixelScale},
    vertexShader:`
      attribute float order;
      uniform float age,mode,pixelScale;
      varying float angle,v,n;
      void main(){
        angle=age*2.+order;
        n=fract(order*.618);
        v=clamp(min(age,6.-age)*2.,0.,1.);
        gl_PointSize=(.55+.72*n)*pixelScale*(mode<.5?.58:1.)*v;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float angle,v,n;
      uniform float mode;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float d=length(p);
        if(d>=1.)discard;
        vec3 c;
        float a;
        if(mode<.5){
          float r=.59+.165*cos(5.*atan(p.y,p.x)+angle);
          c=mix(vec3( .66,.28,.073),vec3(.94,.73,.44),n);
          if(d<.23)c=vec3(1.,.84,.04);
          a=1.-smoothstep(r,r+.08,d);
        }else if(mode<1.5){
          c=mix(vec3(.24,.38,.46),vec3(.86,.71,.48),.5+.5*p.y);
          a=.16+.85*smoothstep(.68,.95,d);
          float glint=1.-smoothstep(.094,.25,length(p+vec2(.37,.48)));
          c=mix(c,vec3(1.),glint);a+=glint;
        }else{
          float l=sqrt(abs(p.x))+sqrt(abs(p.y));
          c=mix(vec3(.52,.63,.61),vec3(1.,.81,.2),n);
          a=.64*(1.-d)+.86*(1.-smoothstep(.71,.96,l));
          c+=vec3(1.-smoothstep(.34,.83,l));
          a*=.67+.33*cos(angle*2.);
        }
        gl_FragColor=vec4(c,clamp(a,0.,1.)*v);
        #include <colorspace_fragment>
      }`})
  const sparks=new T.Points(g,material)
  sparks.frustumCulled=false
  sparks.visible=false
  scene.add(sparks)
  return (s,scale,reduced)=>{
    const id=s[78]-46
    sparks.visible=id>=0&&id<3
    if(!sparks.visible)return
    const t=age.value=s[79]/20
    mode.value=id
    pixelScale.value=scale*.49
    const phase=t*(reduced?.26:1)
    for(let i=0;i<n;i++){
      const j=i*3,a=i*2.399+phase*(i%2?1.25:-1.15),u=(i*.42631+phase*.294)%1
      const who=i%2?48:32,x=s[who]/1000,z=s[who+1]/1000
      if(id===0){
        coords[j]=x+Math.cos(a)*(.74+.62*u);coords[j+1]=.1+u*2.51;coords[j+2]=z+.9*Math.sin(a)
      }else if(id===1){
        coords[j]=x+(.25+u)*Math.sin(a*.83)
        coords[j+1]=4.9*u;coords[j+2]=z+.35+Math.sin(i*2.175)*u
      }else{
        coords[j]=Math.cos(a*.61)*2.5
        coords[j+1]=.73+Math.sin(i*1.72+phase)*.36+u*2.1
        coords[j+2]=Math.sin(a)*1.92-1.14
      }
    }
    g.attributes.position.needsUpdate=true
  }
}
