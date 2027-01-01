import {J} from './resident-geometry.js'
import {receiverGLSL} from './den/window-light.js'
// All animal surfaces share one opaque draw and a dual-quaternion palette.
export const vertexShader = /* glsl */`
uniform mat4 roomFromWorld;
varying vec3 vRoomPos,vRoomNormal;
attribute vec3 skin, chart, tint;
attribute float kind;
varying float vKind;
uniform vec4 qr[${J.count}], qd[${J.count}];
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
  vRoomPos=(roomFromWorld*world).xyz;
  vRoomNormal=mat3(roomFromWorld)*vWorldNormal;
  vView = isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) :
    cameraPosition-world.xyz;
  float occ=.29*(1.-smoothstep(.02,.19,p.y));
  if(i!=1&&i!=${J.jaw})occ+=.31*(1.-smoothstep(.128,.325,length(p-skull)));
  if(i>3&&i<16)occ+=.29*(1.-smoothstep(.065,.292,length(p-chest)));
  vTint=tint*(1.-occ*vec3(.78,.83,.82));
  // Dust on the pasterns and heels. The grade belongs to the attached
  // chain so the same cuff remains visible when a paw leaves the ground.
  if((i>=4&&i<16)||i>=${J.claws[0]}){
    int joint=i>=${J.claws[0]}?2:(i-4)%3;
    float dust=joint==1?smoothstep(.12,.33,-chart.y):joint==2?.9:0.;
    dust*=.7+.3*smoothstep(-.09,.065,chart.z);
    vTint=mix(vTint,vec3(.69,.50,.32)*(.81+.19*normal.y),dust*.47);
  }
  vChart=chart;
  vKind=kind;
  gl_Position=projectionMatrix*viewMatrix*world;
}
`
export const fragmentShader=/* glsl */`
varying vec3 vChart,vTint,vWorldNormal,vView;
varying float vKind;
${receiverGLSL}
varying vec3 vRoomPos,vRoomNormal;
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
  vec3 pigment=mix(vec3(.93,.55,.14),vec3(.58,.84,.74),species);
  vec3 dark=vec3(.059,.045,.033);
  float lower=1.-smoothstep(-.6,.43,e.y);
  vec3 iris=mix(pigment*.53,pigment*1.24,lower);
  // A crescent of light inside a much darker upper socket.
  iris+=vec3(.27,.19,.082)*lower*(1.-smoothstep(.02,.1,abs(r-.57)));
  vec3 c=mix(iris,dark,smoothstep(.64,.85,r));
  c=mix(vec3(.032,.024,.018),c,smoothstep(.88,1.08,slit));
  c+=vec3(.21,.19,.16)*exp(-19.*abs(e.y-.224+.065*e.x));
  c+=vec3(.98,.91,.78)*(1.-smoothstep(.045,.184,length(e-vec2(-.16,.16))));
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
  float viewDot=sat(dot(view,n)),grazing=1.-viewDot;
  float edge=grazing*grazing*grazing;
  float hard=step(.5,vKind)*(1.-step(1.5,vKind));
  float membrane=step(1.5,vKind);
  // Three scales, all in the artist's chart. Broad turns of colour
  // carry the form at a distance. Break the edges into parallel
  // strokes on approach. Never attach these lines to the screen.
  vec3 p=vChart;
  vec2 field=vec2(p.z-.51*p.x-.19*p.y,p.y-.29*p.z-.36*p.x);
  float width=length(fwidth(field));
  float nearInk=1.-smoothstep(.004,.023,width);
  float broad=paper(field*vec2(21.,12.)+p.x*6.);
  float stroke=paper(field*vec2(142.,24.)+p.x*5.+broad*1.27);
  float fine=paper(field*vec2(306.,63.)+broad*.89);
  float wash=smoothstep(.31,.69,broad)-.5;
  // Break the sunlit ridge and pool a narrow umber line just below
  // it. Warm planes alternate with cool half-tones on the shaded side.
  float form=diffuse+wash*.16+(stroke-.5)*nearInk*.12;
  float key=.43*smoothstep(-.53,.93,form)+.21*smoothstep(-.34,-.14,form)
           +.26*smoothstep(.08,.27,form)+.1*smoothstep(.64,.79,form);
  float dry=smoothstep(.54,.73,stroke+.19*(fine-.5));
  // Fine hatch marks share a direction with the coat, then disappear
  // below the width of two display pixels. Break each mark into dry
  // fragments with the existing noise, without a texture lookup.
  float groove=fract(89.*field.x+4.*field.y+.84*broad+.33*stroke);
  float ink=(1.-smoothstep(.04,.23,abs(groove-.5)))*smoothstep(.28,.63,fine);
  float grain=wash*.194+nearInk*((dry-.28)*.208+.113*(fine-.5)
    -.258*ink*(1.-smoothstep(.002,.007,width))*(1.-.67*key));
  vec3 tint=vTint*(1.+grain);
  vec3 light=mix(shadeTone,sunTone,key)+bounceTone*max(-n.y,0.);
  vec3 rgb=tint*light;
  float cut=(1.-smoothstep(.04,.14,abs(form-.04)))*(.74+.26*nearInk*dry);
  rgb*=1.-.13*cut;
  rgb+=vec3(.018,.021,.035)*(1.-key);
  float spec=sat(dot(normalize(sunDir+view),n));
  rgb+=sunTone*smoothstep(.89,.99,spec)*(.021+hard*.104+membrane*.031)*(.49+.95*stroke);
  // A broken dark contour on the leeward side opposite the raking sun.
  rgb=mix(rgb,vec3(.124,.092,.078),(.66-.41*key)*smoothstep(.33,.88,edge));
  rgb+=rimTone*edge*(.027+.225*key+nearInk*grain*.28);
  rgb+=rimTone*(.111*membrane)*max(-diffuse,0.)*(.69+grain);
  // The coat crosses the same window shadows as the floorboards.
  // A little transmitted light shows at the thin edge of an ear.
  if(indoors>.001){
    vec3 local=normalize(vRoomNormal);
    vec3 paint=spill(vRoomPos,local)*indoors;
    rgb+=paint*(tint*.61+(.031+.066*hard+.089*membrane)*edge);
  }
  gl_FragColor=vec4(clamp(rgb,0.,1.),1.);
}
`
