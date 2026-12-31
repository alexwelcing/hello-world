import * as T from 'three'

// Soft value noise in world space. Moving objects keep their own surface
// coordinates. Screen-space color grading is performed separately.
export const pigmentNoise=`
float pigmentHash(vec2 q){
  vec3 x=fract(q.xyx*vec3(.1031,.11369,.13787));
  x+=dot(x,x.yzx+19.19);
  return fract((x.x+x.y)*x.z);
}
float pigmentNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(pigmentHash(i),pigmentHash(i+vec2(1.,0.)),f.x),
             mix(pigmentHash(i+vec2(0.,1.)),pigmentHash(i+1.),f.x),f.y);
}
`

// Stratus cloud, a dirty sun and two thin rows of eroded bluffs. Keep
// vertical weather bands independent of aspect on a rotated phone.
const weatherPaint=`
  ${pigmentNoise}
  vec3 paintSky(vec2 q, vec3 low, vec3 high, vec3 sun, vec3 ridge, vec3 mist, float t, float phase){
    vec2 uv=q*vec2(3.3,12.)+vec2(t*.021,phase*.83);
    float bulk=pigmentNoise(uv);
    float strand=pigmentNoise(uv*vec2(2.8,3.4)+bulk*2.3);
    float feather=pigmentNoise(uv*vec2(10.,15.)+vec2(strand*2.,bulk*4.));
    float n=bulk*.58+strand*.32+feather*.1;
    float dust=smoothstep(.23,.83,n);
    vec3 sky=mix(low,high,smoothstep(-.014,.4,q.y+n*.055));
    float mask=1.-smoothstep(.095,.29,abs(q.y-.107));
    sky=mix(sky,mix(high*.73,low,.16),mask*dust*.64);
    sky+=.055*(strand-.5)+.049*(feather-.5);
    float sunR=length(q-vec2(-.083+.026*sin(phase*8.),.118+.032*cos(phase*2.14)));
    float disc=1.-smoothstep(.022,.024,sunR+.002*(feather-.5));
    sky=mix(sky,sun,(disc+.4*exp(-sunR*9.)*(1.-disc))*(.93-.57*dust));
    q.x+=phase*.168;
    float rough=pigmentHash(vec2(floor(q.x*320.),1.))*.0037;
    float back=.005+.056*pigmentNoise(vec2(q.x*9.,4.))+.011*cos(q.x*27.)+rough;
    float nearLine=.007+.013*sin(q.x*31.)+.029*pigmentNoise(vec2(q.x*15.,2.))+rough;
    sky=mix(sky,mix(ridge,low,.55+.26*strand),1.-smoothstep(back-.001,back+.002,q.y));
    sky=mix(sky,mix(ridge,low,.17+.31*bulk),1.-smoothstep(nearLine-.001,nearLine+.002,q.y));
    // Match the finite mesh to the same suspended dust at the horizon.
    // This also hides the end of a course between two visible banks.
    return mix(mist,sky,smoothstep(-.047,.071,q.y+.013*(strand-.5)));
  }
`

// These shaders and the baked pigments are both in display space.
export const shade=c=>({value:new T.Vector3(c>>16,c>>8&255,c&255).multiplyScalar(1/255)})

// A single weather program serves the stops and the river bends. The
// camera sets the horizon and parallax. Phase selects the cloud field.
export function backdrop(scene,p,time,phase,mist=p.fog){
  const uniforms={clock:time,high:shade(p.sky),low:shade(p.fog),sun:shade(p.sun),
    hills:shade(p.hills),mist:shade(mist),phase:{value:phase},pan:{value:0},aspect:{value:.48},horizon:{value:.645}}
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform float pan,clock,aspect,horizon,phase;
      uniform vec3 low,high,sun,hills,mist;
      ${weatherPaint}
      void main(){
        vec2 q=vec2((st.x-.5)*aspect+pan,st.y-horizon);
        gl_FragColor=vec4(paintSky(q,low,high,sun,hills,mist,clock,phase),1.);
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=-100
  scene.add(sky)
  return uniforms
}

// Bind-space pigment tracks paint as an object moves. A coarse wash
// breaks up terrain while tangential strokes follow the timber grain.
// Two noise octaves plus an anti-aliased stripe fit the mobile path.
export const weatheredSurface=`
  varying vec3 local, pigment;
  varying float distanceFade;
  ${pigmentNoise}
  void main(){
    vec2 uv=local.xz+vec2(.19,.36)*local.y;
    float wash=pigmentNoise(uv*3.4);
    vec2 grain=uv*vec2(14.,31.)+vec2(wash*1.12,wash*2.71);
    float streak=pigmentNoise(grain);
    float contrast=1.-smoothstep(.26,2.74,length(fwidth(grain)));
    float drag=1.-smoothstep(.04,.12,abs(fract(grain.y*.42+wash+.31*streak)-.5));
    float chip=smoothstep(.73,.96,streak);
    float tone=.141*(wash-.5)+contrast*(.21*(streak-.5)+.042*drag+.082*chip);
    vec3 c=pigment*(1.+tone*(1.-distanceFade));
    gl_FragColor=vec4(clamp(c,0.,1.),1.);
  }
`
