// All animal surfaces share one opaque draw and a dual-quaternion palette.
export const vertexShader = /* glsl */`
attribute vec3 skin, chart, tint;
attribute float kind;
varying float vKind;
uniform vec4 qr[18], qd[18];
uniform vec3 skull, chest;
varying vec3 vChart, vTint, vWorldNormal, vView;

vec3 rotateBy(vec4 r, vec3 v) {
  return v + 2.0 * cross(r.xyz, cross(r.xyz,v) + r.w*v);
}
void main(){
  int i = int(skin.x), j = int(skin.y);
  float s = dot(qr[i],qr[j]) < 0.0 ? -1.0 : 1.0;
  vec4 r = mix(qr[i],s*qr[j],skin.z);
  vec4 d = mix(qd[i],s*qd[j],skin.z);
  float inv = inversesqrt(dot(r,r));
  r *= inv;
  d *= inv;
  vec3 translation = 2.0 * (r.w*d.xyz - d.w*r.xyz + cross(r.xyz,d.xyz));
  vec3 p = rotateBy(r,position) + translation;
  vec4 world = modelMatrix * vec4(p,1.0);
  vWorldNormal = mat3(modelMatrix) * rotateBy(r,normal);
  vView = isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) :
    cameraPosition-world.xyz;
  float occ=.29*(1.-smoothstep(.02,.19,p.y));
  if(i!=1)occ+=.31*(1.-smoothstep(.128,.325,length(p-skull)));
  if(i>3&&i<16)occ+=.29*(1.-smoothstep(.065,.292,length(p-chest)));
  vTint=tint*(1.-occ*vec3(.78,.83,.82));
  vChart=chart;
  vKind=kind;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`
export const fragmentShader=/* glsl */`
varying vec3 vChart,vTint,vWorldNormal,vView;
varying float vKind;
uniform float species;
uniform vec2 gaze;
uniform vec4 expression;
uniform vec3 sunDir,sunTone,shadeTone,bounceTone,rimTone;

float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float paper(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
vec3 eye(){
  vec2 e=vChart.xy;
  float lid=expression.x;
  float content=expression.y,stress=expression.z,interest=expression.w;
  vec2 p=e-gaze*vec2(.58,.72);
  float r=length(p*vec2(1.47,1.));
  float slit=length(p*vec2(4.23-.61*interest-1.27*stress,1.32));
  vec3 pigment=mix(vec3(.81,.48,.14),vec3(.58,.73,.68),species);
  vec3 dark=vec3(.059,.045,.033);
  float lower=1.-smoothstep(-.6,.43,e.y);
  vec3 iris=mix(pigment*.53,pigment*1.24,lower);
  vec3 c=mix(iris,dark,smoothstep(.59,.81,r));
  c=mix(vec3(.032,.024,.018),c,smoothstep(.88,1.08,slit));
  c+=vec3(.31,.29,.24)*exp(-29.*abs(e.y-.245));
  c+=vec3(.93,.86,.69)*(1.-smoothstep(.019,.18,length(e-vec2(-.16,.16))));
  float height=1.-lid;
  float aperture=height*(.84-.21*content+.09*interest-.092*stress-.19*e.x*e.x);
  vec3 hide=mix(vec3(.44,.22,.12),vec3(.27,.31,.29),species);
  float crease=abs(e.y+.10+.32*lid-.12*content+.072*stress*e.x*vChart.z);
  vec3 cover=mix(dark,hide,smoothstep(aperture,.31+aperture,crease));
  return mix(cover,c,1.-smoothstep(aperture-.17,aperture,crease));
}
void main(){
  if(vKind>2.5){gl_FragColor=vec4(eye(),1.);return;}
  vec3 n=normalize(vWorldNormal),view=normalize(vView);
  float diffuse=dot(n,sunDir);
  float key=smoothstep(-.51,.94,diffuse);
  float viewDot=sat(dot(view,n)),grazing=1.-viewDot;
  float edge=grazing*grazing*grazing;
  // Layer long hair strokes, coarse brushwork and grain in the mesh's bind
  // chart. Derivatives suppress small detail on the distant geometry tier.
  vec3 p=vChart;
  vec2 field=vec2(p.z-.78*p.x-.22*p.y,p.y-.25*p.z-.35*p.x);
  float distanceFade=1.-smoothstep(.003,.028,length(fwidth(field)));
  float broad=paper(field*vec2(25.,17.)+p.x*11.);
  float scratch=paper(field*vec2(163.,49.)+p.x*7.+broad*1.61);
  float fine=paper(field*vec2(347.,61.)+broad*2.27);
  float hard=step(.5,vKind)*(1.-step(1.5,vKind));
  float membrane=step(1.5,vKind);
  float grain=.24*(broad-.5)+distanceFade*(.27*(scratch-.5)+.18*(fine-.5));
  // Broken dapple markings follow the body and fade into horn and fin.
  float mark=paper(vec2(p.y*.82+p.x*.36,p.z-.23*p.x)*15.+broad*.37);
  grain+=(1.-hard-membrane)*(.34*smoothstep(.72,.85,mark)-.24*smoothstep(.52,.77,mark));
  vec3 tint=vTint*(1.+grain);
  vec3 light=mix(shadeTone,sunTone,key)+bounceTone*max(-n.y,0.);
  vec3 rgb=tint*light;
  float spec=sat(dot(normalize(sunDir+view),n));
  rgb+=sunTone*pow(spec,14.+hard*33.)*(.036+hard*.145+membrane*.035)*(.46+.72*scratch);
  rgb+=rimTone*edge*(.07+.23*key+distanceFade*grain*.22);
  rgb+=rimTone*(.131*membrane)*max(-diffuse,0.)*(.69+grain);
  gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
}
`
