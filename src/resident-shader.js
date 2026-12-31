// One untextured draw per resident. The surface chart stays in bind space so
// the birthmark, lids and pupil travel with the face through pose and LOD.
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
  // Vertex AO from the moving cranium and trunk. Each shell excludes
  // itself. Only the lower body is darkened underneath the hood.
  float under = i == 0 ? 1.0-smoothstep(-1.0,-.74,chart.y) : 1.0;
  float occlusion = under*.22*(1.0-smoothstep(.244,.419,length(p-skull)));
  if (i != 0) occlusion += .19*(1.0-smoothstep(.126,.312,length(p-chest)));
  occlusion += .19*(1.0-smoothstep(.01,.17,p.y));
  vTint = tint * (1.0-occlusion*vec3(.78,.98,1.0));
  vChart = chart;
  vKind = kind;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const fragmentShader = /* glsl */`
varying vec3 vChart, vTint, vWorldNormal, vView;
varying float vKind;
uniform float species,tension;
uniform vec2 gaze, muzzle;
uniform vec4 expression; // lid, delight, hesitation, curiosity
uniform vec3 sunDir,sunTone,shadeTone,bounceTone,rimTone;

// All markings and their filter widths travel in the same face chart. A wide
// reconstruction kernel in the distance keeps narrow lashes and spots stable.
float fill(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
float oval(vec2 p,vec2 r,float aa){return fill((length(p/r)-1.)*min(r.x,r.y),aa);}
float dotAt(vec2 p,float r,float aa){return fill(length(p)-r,aa);}
float sq(float x){return x*x;}
float line(vec2 p,vec2 a,vec2 b,float w,float aa){
  vec2 d=b-a;
  return fill(length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.))-w,aa);
}

// Iris motion stays inside the aperture. A reflected patch of sky lies on
// the cornea while the iris and the light ring slide underneath it.
vec3 eyes(vec3 fur, vec2 p, vec3 ink, float aa){
  float sea=species;
  float blink=expression.x,joy=expression.y,shy=expression.z,wonder=expression.w;
  float side=sign(p.x);
  vec2 e=vec2(abs(p.x)-.406,p.y-.049);
  float vigor=.23+tension*.69+joy*.16;
  float smile=clamp(joy+blink,0.,1.);
  float slant=mix(.25,.145,sea)+vigor*.31-.32*shy-.21*wonder;
  float halfWidth=.187-sea*.009;
  float halfHeight=.212+.034*wonder-.021*shy-.03*tension;
  float lidY=e.x*slant + (1.-sq(e.x/halfWidth))*(.015+.036*smile);
  float opening=1.-blink;
  e.y-=lidY;
  float taper=clamp(1.-sq(e.x/halfWidth),0.,1.);
  float rim=sqrt(taper);
  float top=rim*halfHeight*opening*(.84+.12*wonder-.19*tension);
  float base=rim*halfHeight*opening*(1.05-.13*joy);
  vec2 d=vec2(abs(e.x)-halfWidth,max(e.y-top,-base-e.y));
  float shape=length(max(d,0.))+min(0.,max(d.x,d.y));
  float stroke=1.-smoothstep(.151,.245,e.x);
  float wing=line(e,vec2(.116,.066*opening),vec2(.246,.126*opening),.028*opening*stroke,aa)*smoothstep(0.,.19,stroke);
  vec3 irisTop=mix(vec3(.59,.095,.048),vec3(.095,.148,.547),sea);
  vec3 irisBase=mix(vec3(1.,.78,.095),vec3(.087,1.,.904),sea);
  vec2 eye=vec2(side*e.x,e.y+lidY*.44+.024)-gaze*.94;
  vec2 v=eye/vec2(.16,.202);
  float r=length(v);
  float dark=smoothstep(-.9,.56,v.y);
  vec3 iris=mix(irisBase,irisTop,dark);
  // Radial flecks are band-limited. At game distance the two highlights,
  // almond aperture and pupil carry the expression alone.
  if(aa<.027){
    float ray=atan(v.y,v.x+.00001);
    iris+=.109*(1.-smoothstep(.01,.027,aa))*smoothstep(.41,.71,r)*
           (sin(23.*ray+r*4.)+.5*cos(39.*ray))*(1.-dark);
  }
  vec3 interior=mix(iris,ink*.49,smoothstep(.80,1.1,r));
  float slit=.084+.02*sea+.025*wonder-.036*tension;
  float pupil=oval(eye-vec2(.0,.015),vec2(slit,.158+.024*wonder),aa*.63);
  interior=mix(interior,ink*.36,pupil);
  interior+=vec3(.18,.27,.39)*smoothstep(.01,.145,e.y)*opening;
  float shine=dotAt(eye-vec2(-.053,.073),.052,aa*.74);
  float spark=dotAt(eye-vec2(.062,-.074),.022,aa*.52);
  float gloss=oval(eye-vec2(.042,.107),vec2(.044,.014),aa*.8);
  interior=mix(interior,vec3(1.,.995,.97),max(shine,max(.6*gloss,.91*spark)));
  float underEye=oval(e+vec2(.0,.015),vec2(.235,.256),aa+.042);
  fur=mix(fur,ink,.20*underEye*opening);
  float liner=fill(shape-(.014+.014*smoothstep(-.014,.05,e.y))*(.36+.64*rim),aa);
  float shut=line(e,vec2(-.139,0.),vec2(.145,0.),.024,aa);
  float socket=mix(shut,liner,smoothstep(.026,.24,opening));
  fur=mix(fur,ink,max(socket,wing*opening));
  fur=mix(fur,interior,fill(shape+.012,aa*.73)*smoothstep(.11,.35,opening));
  float h=.253+.052*wonder-.047*tension-.055*blink+.024*side*(.45+shy);
  float arch=e.y+lidY-h-(slant+.1-.7*shy)*e.x+1.71*sq(e.x);
  float brow=oval(vec2(e.x+.021,arch),vec2(.15,.029+.014*tension),aa);
  return mix(fur,ink,brow*(.82-.4*blink));
}

vec3 snout(vec3 fur,vec2 p,vec3 ink,float aa){
  float joy=expression.y, shyness=expression.z, wonder=expression.w;
  vec2 q=vec2(abs(p.x),p.y);
  float wrinkle=sin(p.x*9.)*.019*(1.-joy);
  float yaw=muzzle.y;
  vec2 nose=p+vec2(0.,.084-.03*muzzle.x);
  float cap=oval(vec2(nose.x,nose.y-.9*nose.x*nose.x),vec2(.08,.048)*(1.+.09*muzzle.x),aa);
  float gleam=oval(nose-vec2(-.015,.018),vec2(.034,.009),aa*.66);
  fur=mix(fur,mix(ink,vec3(.96,.8,.81),.56*gleam),cap);
  float width=.183+.074*joy-.064*wonder-.035*shyness;
  float u=q.x/width;
  float g=clamp(1.-u*u,0.,1.);
  float drop=.034+.088*joy+.079*wonder+.024*tension-.031*shyness;
  float grin=.222+.024*shyness-.018*tension;
  float lip=p.y+grin+wrinkle-.044*u*u+.083*shyness*u*u;
  float jaw=max(q.x-width,max(lip-.027*g,-lip-drop*g));
  float smile=fill(jaw-.017,aa);
  vec3 inside=ink*.59;
  float tongue=oval(vec2(p.x,lip+drop*1.08),vec2(.099+.045*joy,drop*.55),aa);
  inside=mix(inside,vec3(.99,.37,.424),tongue);
  fur=mix(fur,inside,smile);
  // Tapered milk teeth. The smaller fang sits on opposite sides of their
  // faces, even after the two residents have grown the same mantle.
  float shorter=step(.5,abs(step(.0,p.x)-species));
  float fangHeight=(.080+.021*tension+.020*joy)*(1.-.29*shorter);
  vec2 fang=vec2(q.x-width*.655,lip-.013);
  float tooth=max(max(fang.y,-fang.y-fangHeight),abs(fang.x-fang.y*.117)-.036*(1.+fang.y/fangHeight));
  float show=1.-max(yaw,.81*shyness);
  fur=mix(fur,ink,fill(tooth-.011,aa)*show);
  return mix(fur,vec3(1.,.994,.92),fill(tooth,aa*.65)*show);
}

void main(){
  vec3 n=normalize(vWorldNormal),view=normalize(vView);
  float sea=species;
  float lambert=dot(n,sunDir);
  float edge=1.-clamp(dot(n,view),0.,1.);
  float wrap=smoothstep(-.58,.96,lambert);
  vec3 ink=mix(vec3(.202,.049,.066),vec3(.065,.057,.202),sea);
  vec3 milk=mix(vec3(1.,.945,.748),vec3(.868,1.,1.),sea);
  vec3 burnt=mix(vec3(.565,.10,.035),vec3(.137,.163,.517),sea);
  vec3 pigment=vTint;
  vec2 p=vChart.xy;
  p.y+=.082*smoothstep(-.83,-.54,p.y);
  vec2 q=vec2(abs(p.x),p.y);
  float aa=clamp(length(fwidth(p))*.39,.0035,.091);
  float onFace=smoothstep(.045,.152,vChart.z);
  float luminous=0.;
  if(onFace>0.){
    // Angular, asymmetric markings, with the original double spot and diamond.
    float brow=.227+.28*smoothstep(.02,.51,q.x)-.078*sea;
    float tuft=.042*sin(18.*q.x-.65+sea);
    float fold=brow+tuft-sq(sq(q.x*1.21))*.78;
    float cheek=fill(p.y-fold,aa)*smoothstep(-.85,-.47,q.y);
    float muzzlePatch=oval(vec2(q.x,q.y+.237),vec2(.406,.342),aa+.022);
    vec2 bibPoint=p+vec2(0.,1.38);
    float bib=oval(bibPoint,vec2(.356+.034*cos(bibPoint.y*16.),.52),aa);
    float etch=fill(abs(bibPoint.y+.08-.52*q.x)-.024,aa)*bib;
    float scale=fill(abs(bibPoint.y+.212-.54*q.x)-.02,aa)*bib;
    float face=max(muzzlePatch,cheek);
    float stripe=fill(q.x-.66+.6*p.y,aa)*fill(abs(p.y+.98)-.06,aa);
    vec3 primary=mix(pigment,burnt,.31*stripe);
    primary=mix(primary,burnt,(.36+.33*sea)*fill(abs(q.y-fold-.052)-.062,aa));
    vec3 warm=mix(milk,mix(vec3(1.,.648,.25),vec3(.21,.764,.935),sea),
                  .66*smoothstep(.14,.79,q.x)*smoothstep(-.05,.21,p.y));
    primary=mix(primary,warm,face);
    vec3 bibTone=mix(milk,mix(vec3(.83,.44,.1),vec3(.15,.49,.69),sea),.38*max(etch,scale));
    primary=mix(primary,bibTone,bib);
    // Dark tapered cheek stripe over a second, shorter stripe.
    float slash=oval(vec2(q.x-.71,q.y+.148-.38*(q.x-.67)),vec2(.133,.043),aa);
    slash=max(slash,oval(vec2(q.x-.676,q.y+.246-.2*(q.x-.67)),vec2(.088,.025),aa));
    primary=mix(primary,burnt,slash*.83);
    float lower=oval(vec2(q.x-.62,q.y+.328-.20*(q.x-.67)),vec2(.065,.021),aa);
    primary=mix(primary,burnt,lower*.6);
    float flush=1.-smoothstep(.12,1.,length((q-vec2(.472,-.18))/vec2(.165,.089)));
    primary=mix(primary,vec3(1.,.341,.261),.73*flush);
    float freckles=max(dotAt(q-vec2(.408,-.182),.021,aa),dotAt(q-vec2(.493,-.214),.014,aa));
    vec2 delta=abs(p-vec2(.239,.751));
    float specks=max(oval(p-vec2(-.331,.768),vec2(.092,.059),aa),dotAt(p-vec2(-.129,.811),.047,aa));
    float jewel=max(fill(delta.x+.76*delta.y-.109,aa),dotAt(p-vec2(.425,.636),.042,aa));
    luminous=max(mix(specks,jewel,sea),freckles)*onFace;
    pigment=mix(pigment,primary,onFace);
  }
  // Distinct response for soft coat, polished keratin, light passing
  // through fins, and the luminous tips of spines. One material per mesh.
  float hard=1.-step(.4,abs(vKind-1.));
  float thin=1.-step(.4,abs(vKind-2.));
  float ember=step(2.5,vKind);
  vec3 light=mix(shadeTone,sunTone,wrap)+bounceTone*max(-n.y,0.);
  vec3 rgb=pigment*light;
  float spec=clamp(dot(normalize(sunDir+view),n),0.,1.);
  float fresnel=sq(edge)*(.5+.5*edge);
  float hair=.23*sq(edge)*smoothstep(-.22,.81,n.y);
  rgb+=rimTone*(fresnel*(.14+.33*wrap)+hair+thin*.15*max(-lambert,0.));
  rgb+=sunTone*(.078*pow(spec,14.)+hard*(.43*pow(spec,45.)+.088*spec)+thin*.097*pow(spec,21.));
  rgb=mix(rgb,pigment*1.13+.13,ember*.81);
  rgb=mix(rgb,milk,luminous);
  if(onFace>0.&&q.y>-.62&&q.y<.61&&q.x<.74){
    vec3 face=eyes(rgb,p,ink,aa);
    if(q.x<.36&&p.y<.04)face=snout(face,p,ink,aa);
    rgb=mix(rgb,face,onFace);
  }
  gl_FragColor=sRGBTransferEOTF(vec4(clamp(rgb,0.,1.),1.));
  #include <colorspace_fragment>
}
`
