import {contactGLSL} from './wild/reaction.js'
import {DataTexture,RedFormat,RepeatWrapping,LinearFilter} from 'three'
import {J} from './resident-geometry.js'
import {receiverGLSL} from './den/window-light.js'
import {fieldVertex,fieldFragment} from './plains/solar.js'
// Tabulate integer samples of the same paint noise as the portrait shader.
// The repeat is larger than the coat, so colour follows its chart across
// changes of season, world seed, pose and detail level. One 128 KiB tile
// per landscape replaces twelve repeated hashes per lit coat fragment.
export function coatPaper(){
  const n=512,m=256,bytes=new Uint8Array(n*m)
  const f=Math.fround,fract=x=>f(x-Math.floor(x))
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const x=i-n/2,y=j-m/2
    const a=fract(f(x*f(.1031))),b=fract(f(y*f(.103))),c=fract(f(x*f(.0973)))
    const k=f(33.33),d=f(f(f(a*f(b+k))+f(b*f(c+k)))+f(c*f(a+k)))
    bytes[j*n+i]=Math.round(255*fract(f(f(f(a+d)+f(b+d))*f(c+d))))
  }
  const paper=new DataTexture(bytes,n,m,RedFormat)
  paper.minFilter=paper.magFilter=LinearFilter
  paper.wrapS=paper.wrapT=RepeatWrapping
  paper.needsUpdate=true
  return paper
}

// Both programs sample the same two seats on each curved horn. Distances
// are in the cylindrical chart so the fittings follow growth and LOD.
const hornFinish=/* glsl */`
uniform vec4 cuffs;
uniform float species;
vec2 fitting(float code,float run){
  vec2 levels=mix(cuffs.xz,cuffs.yw,step(1.1875,code));
  vec2 seats=mix(vec2(.244,.433),vec2(.345,.579),species);
  float outer=step(.5*(seats.x+seats.y),run);
  float center=mix(seats.x,seats.y,outer);
  return vec2(mix(levels.x,levels.y,outer),(run-center)/mix(.048,.078,species));
}
`
// All animal surfaces share one opaque draw and a dual-quaternion palette.
export const vertexShader = /* glsl */`
${hornFinish}
uniform mat4 roomFromWorld;
varying vec3 vRoomPos,vRoomNormal;
attribute vec3 skin, chart, tint;
attribute float kind;
varying float vKind;
uniform vec4 qr[${J.count}], qd[${J.count}];
uniform vec3 skull, chest;
varying vec3 vChart, vTint, vWorldNormal, vView;
${fieldVertex}
${contactGLSL}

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
  vec3 local=position;
  if(cuffs.x>0. && kind>1.0625 && kind<1.375){
    vec2 seat=fitting(kind,chart.z-2.);
    // A shallow rolled lip over the fluting. Stay clear of the socket,
    // broken ends and tips, even on the coarse antler.
    local+=normal*(.006*step(.5,seat.x)*(1.-smoothstep(.72,1.31,abs(seat.y))));
  }
  vec3 p = rotateBy(r,local) + translation;
  vec3 posedNormal=rotateBy(r,normal);
  yieldAtContact(p,posedNormal);
  vec4 world = modelMatrix * vec4(p,1.0);
  sampleField(world.xyz);
  vWorldNormal = mat3(modelMatrix) * posedNormal;
  vRoomPos=(roomFromWorld*world).xyz;
  vRoomNormal=mat3(roomFromWorld)*vWorldNormal;
  vView = isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) :
    cameraPosition-world.xyz;
  float occ=.29*(1.-smoothstep(.02,.19,p.y));
  if(i!=1&&i!=${J.jaw})occ+=.43*(1.-smoothstep(.128,.328,length(p-skull)));
  if(i>3&&i<16)occ+=.38*(1.-smoothstep(.065,.292,length(p-chest)));
  // Shade the underside of the face and the socket below each horn.
  // Use bind coordinates so the brows remain attached through head turns.
  if(i==${J.head}&&kind<.5){
    vec3 h=vec3(abs(position.x),position.yz);
    occ+=.44*(1.-smoothstep(.065,.175,length(h-vec3(.127,.155,.047))));
    occ+=.31*(1.-smoothstep(-.102,.012,h.y));
  }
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
${hornFinish}
uniform vec2 gaze;
uniform vec4 expression;
uniform vec3 sunDir,sunTone,shadeTone,bounceTone,rimTone;
${fieldFragment}

float sat(float v){return clamp(v,0.,1.);}
#ifdef HOME_LIGHT
uniform sampler2D paperTile;
float paper(vec2 p){
  vec2 f=fract(p);
  return texture2D(paperTile,(floor(p)+f*f*(3.-2.*f)+vec2(256.5,128.5))/vec2(512.,256.)).r;
}
#else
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
#endif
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
  // Radial fibres inside a dark limbal ring. Fade the spokes at a
  // distance, retaining a single bright reflection at phone scale.
  vec2 spoke=p/max(r,.001);
  float fibres=paper(16.*spoke+2.*r);
  iris*=1.+.58*(fibres-.5)*(1.-smoothstep(.08,.23,fwidth(r)));
  // A crescent of light inside a much darker upper socket.
  iris+=vec3(.32,.23,.095)*lower*(1.-smoothstep(.02,.1,abs(r-.57)));
  vec3 c=mix(iris,dark,smoothstep(.65,.80,r));
  c=mix(vec3(.022,.026,.029),c,smoothstep(.88,1.08,slit));
  c+=vec3(.17,.21,.22)*exp(-12.*abs(e.y-.24+.36*e.x*e.x));
  c+=vec3(.98,.95,.84)*(1.-smoothstep(.064,.216,length(e-vec2(-.17,.17))));
  c+=vec3(.55,.53,.40)*(1.-smoothstep(.02,.093,length(e-vec2(.31,-.24))));
  float height=1.-lid;
  float aperture=height*(.84-.21*content+.09*interest-.092*stress-.19*e.x*e.x);
  vec3 hide=mix(vec3(.44,.22,.12),vec3(.27,.31,.29),species);
  float crease=abs(e.y+.10+.32*lid-.12*content+.072*stress*e.x*vChart.z);
  vec3 cover=mix(dark,hide,smoothstep(aperture,.31+aperture,crease));
  return mix(cover,c,1.-smoothstep(aperture-.17,aperture,crease));
}
void main(){
  if(vKind>2.5){gl_FragColor=vec4(eye()*fieldFilter(),1.);return;}
  vec3 n=normalize(vWorldNormal),view=normalize(vView);
  float diffuse=dot(n,sunDir);
  float viewDot=sat(dot(view,n)),grazing=1.-viewDot;
  float edge=grazing*grazing*grazing;
  float hard=step(.5,vKind)*(1.-step(1.5,vKind));
  float membrane=step(1.5,vKind);
  float fur=1.-hard-membrane;
  // Three scales, all in the artist's chart. Broad turns of colour
  // carry the form at a distance. Break the edges into parallel
  // strokes on approach. Never attach these lines to the screen.
  vec3 p=vChart;
  vec2 field=vec2(p.z-.51*p.x-.19*p.y,p.y-.29*p.z-.36*p.x);
  float carved=hard*step(1.5,p.z),ear=membrane*step(1.5,p.z);
  // Horn fluting follows the bend of the centreline and around the
  // broken end. Use both circular coordinates to avoid a radial seam.
  float run=p.z-2.;
  field=mix(field,vec2(.094*p.x+.055*p.y,.53*run+.043*p.y),carved);
  field=mix(field,vec2(.084*p.x,.29*p.y),ear);
  vec2 footprint=fwidth(field);
  float width=max(footprint.x,.26*footprint.y);
  float nearInk=1.-smoothstep(.004,.017,width);
  float broad=paper(field*vec2(21.,12.)+p.x*6.);
  float stroke=paper(field*vec2(135.,24.)+p.x*5.+broad*1.29);
  float fine=paper(field*vec2(278.,43.)+broad*1.11+stroke*.21);
  float wash=(smoothstep(.26,.74,broad)-.5)*(1.-smoothstep(.02,.08,length(footprint)));
  float hatch=1.-smoothstep(.002,.007,width);
  // Bleached keratin at the lip of a growth ring, warm accumulated
  // dirt below it. Brin's branches have a longer unbroken grain.
  float cycle=run*mix(18.,7.,species)+.15*p.x+.097*p.y+.31*broad;
  float ridge=1.-smoothstep(.026,.20,abs(fract(cycle)-.51));
  float ring=(smoothstep(.16,.38,fract(cycle))*(1.-smoothstep(.35,.48,fract(cycle)))-ridge)
            *(1.-smoothstep(.21,.67,fwidth(cycle)))*carved*mix(.58,.21,species);
  // Break the sunlit ridge and pool a narrow umber line just below
  // it. Warm planes alternate with cool half-tones on the shaded side.
  float comb=nearInk*(stroke-.5)+hatch*(fine-.5);
  float form=diffuse+wash*.14+comb*(.13+.06*fur)+ring*.16;
  float key=.43*smoothstep(-.53,.93,form)+.21*smoothstep(-.34,-.14,form)
           +.26*smoothstep(.08,.27,form)+.1*smoothstep(.64,.79,form);
  float dry=smoothstep(.54,.73,stroke+.23*hatch*(fine-.5));
  // Fine hatch marks share a direction with the coat, then disappear
  // below the width of two display pixels. Break each mark into dry
  // fragments with the existing noise, without a texture lookup.
  float groove=fract(89.*field.x+4.*field.y+.84*broad+.33*stroke);
  float ink=(1.-smoothstep(.04,.23,abs(groove-.5)))*smoothstep(.28,.63,fine);
  float grain=wash*.155+nearInk*(dry-.31)*(.136+fur*.065)
    +hatch*(.224*(fine-.5)-.32*ink*(1.-.67*key));
  vec3 tint=vTint*(1.+grain+ring*.31);
  tint+=vec3(.047,.025,.004)*max(0.,ring);
  tint+=vec3(.132,.045,.009)*ear*sat(1.-abs(p.x))*(.9+.4*comb);
  // Dull copper, verdigris pooled under the lip, a polished brass
  // inlay at the second milestone. Reuse the existing paint samples.
  float brightMetal=0.;
  float bandPixel=clamp(fwidth(run)*mix(10.4,6.41,species),.018,.44);
  if(cuffs.x>0. && vKind>1.0625 && vKind<1.375){
    vec2 seat=fitting(vKind,run);
    float d=abs(seat.y+.039*p.x-.024*p.y);
    float band=step(.5,seat.x)*(1.-smoothstep(1.-bandPixel,1.+bandPixel,d));
    float wire=step(1.5,seat.x)*(1.-smoothstep(.32-bandPixel,.32+bandPixel,d));
    float lip=smoothstep(.53,.92,d);
    float worn=smoothstep(.48,.83,broad+.17*stroke+.17*lip);
    vec3 copper=mix(vec3(.75,.398,.21),vec3(.237,.42,.36),worn);
    vec3 alloy=mix(copper,vec3(1.,.82,.405),wire);
    // A dark chased groove catches grime along either side of the wire.
    float grooveWear=1.-smoothstep(.025,.122,abs(d-.4));
    alloy*=1.+.23*(stroke-.5)-.58*lip-.29*grooveWear*step(1.5,seat.x)*hatch;
    tint=mix(tint,alloy,band);
    brightMetal=band*(1.-.67*worn+.54*wire);
  }
  vec3 light=mix(shadeTone,sunTone,key)+bounceTone*max(-n.y,0.);
  vec3 rgb=tint*light;
  float cut=(1.-smoothstep(.04,.14,abs(form-.04)))*(.74+.26*nearInk*dry);
  rgb*=1.-.13*cut;
  rgb+=vec3(.018,.021,.035)*(1.-key);
  float spec=sat(dot(normalize(sunDir+view),n));
  float polish=smoothstep(.91,1.,spec)*(.019+hard*.112+membrane*.025);
  polish+=brightMetal*.41*smoothstep(.79,.993,spec);
  rgb+=sunTone*polish*(.91+comb*.7+ring*.27);
  // The ends of the guard hairs turn gold on the sunward rim. Use
  // a broader lobe than the hard glint on exposed horn and claws.
  rgb+=rimTone*fur*grazing*key*(.074+.18*max(0.,comb));
  // A broken dark contour on the leeward side opposite the raking sun.
  rgb=mix(rgb,vec3(.124,.092,.078),(.66-.41*key)*smoothstep(.33,.88,edge));
  rgb+=rimTone*edge*(.027+.225*key+nearInk*grain*.28);
  rgb+=rimTone*(.111*membrane+.104*ear)*max(-diffuse,0.)*(.69+grain);
  // The coat crosses the same window shadows as the floorboards.
  // A little transmitted light shows at the thin edge of an ear.
  if(indoors>.001){
    vec3 local=normalize(vRoomNormal);
    vec3 paint=spill(vRoomPos,local)*indoors;
    rgb+=paint*(tint*.61+(.031+.066*hard+.089*membrane)*edge);
  }
  gl_FragColor=vec4(clamp(rgb*fieldFilter(),0.,1.),1.);
}
`
