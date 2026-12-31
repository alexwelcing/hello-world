// One untextured draw per resident. The surface chart stays in bind space so
// the birthmark, lids and pupil travel with the face through pose and LOD.
export const vertexShader = /* glsl */`
attribute vec3 skin, chart, tint;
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
  vView = cameraPosition-world.xyz;
  // Vertex AO from the moving cranium and trunk. Each shell excludes
  // itself. Only the lower body is darkened underneath the hood.
  float under = i == 0 ? 1.0-smoothstep(-1.0,-.74,chart.y) : 1.0;
  float occlusion = under*.22*(1.0-smoothstep(.244,.419,length(p-skull)));
  if (i != 0) occlusion += .19*(1.0-smoothstep(.126,.312,length(p-chest)));
  occlusion += .19*(1.0-smoothstep(.01,.17,p.y));
  vTint = tint * (1.0-occlusion*vec3(.78,.98,1.0));
  vChart = chart;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

export const fragmentShader = /* glsl */`
varying vec3 vChart, vTint, vWorldNormal, vView;
uniform float fan;
uniform vec2 gaze, muzzle; // sniff, nuzzle
uniform vec4 expression; // lid, delight, hesitation, curiosity

float fill(float d, float aa) { return 1.0-smoothstep(-aa, aa, d); }
float oval(vec2 p, vec2 size, float aa) {
  return fill((length(p/size)-1.0)*min(size.x,size.y),aa);
}

void main(){
  vec3 n=normalize(vWorldNormal);
  vec3 view=normalize(vView);
  vec3 light=normalize(vec3(-.48,.87,.46));
  float sun=dot(n,light);
  float edge=1.0-clamp(dot(n,view),0.0,1.0);
  float wrap=smoothstep(-.68,.94,sun);
  vec3 pigment = vTint;
  vec3 milk = mix(vec3(1.,.961,.83),vec3(.944,1.,1.),fan);
  vec3 ink = mix(vec3(.17,.069,.073),vec3(.083,.101,.232),fan);
  vec2 p=vChart.xy;
  // Both edges of the mantle and the cheek are softly lit even in profile.
  float aa = clamp(length(fwidth(p))*.45,.006,.10);
  float onFace = smoothstep(.05,.125,vChart.z);
  float eyes=0.0, mouth=0.0;
  vec3 detail=ink;
  if (onFace>0.0) {
    vec2 q=vec2(abs(p.x), p.y);
    // A double peak over Pip's eyes, a scalloped, inverted wave on Brin.
    float brow=.399+.14*sin(q.x*4.9+fan*1.15);
    float mask=(q.y-brow)+pow(q.x*1.12,4.0);
    float face = fill(mask,aa) * smoothstep(-.94,-.58,q.y);
    float bib=oval(p+vec2(0.,1.35),vec2(.382,.489),aa);
    pigment=mix(pigment,milk,max(face,bib)*onFace);
    float blush=1.0-smoothstep(.12,1.,length((q-vec2(.598,-.166))/
      (vec2(.21,.131)+muzzle.y*.042)));
    pigment=mix(pigment,vec3(1.,.43,.374),.77*blush*onFace);
    // Fixed asymmetric birthmarks. The warm hood has two cream pips,
    // the water fan has a pale diamond with a smaller dot underneath.
    float pips=max(oval(p-vec2(-.33,.693),vec2(.085,.055),aa),
                   oval(p-vec2(-.124,.724),vec2(.044,.048),aa));
    vec2 delta=abs(p-vec2(.24,.66));
    float star=max(fill(delta.x+.75*delta.y-.10,aa),oval(p-vec2(.428,.55),vec2(.042),aa));
    pigment=mix(pigment,milk,mix(pips,star,fan)*onFace);
    // Eyes close to curved lashes. Both pupils shift independently from
    // the slower head motion, so the gaze gets to a stimulus first.
    float blink=expression.x;
    float joy=expression.y;
    float shy=expression.z;
    float wonder=expression.w;
    vec2 e=vec2(p.x-sign(p.x)*.394,p.y-.064)-gaze;
    e.y+=blink*(e.x*e.x*4.45-.022);
    vec2 radii=vec2(.14-.008*fan, mix(.183+.037*wonder-.025*shy,.032,blink));
    eyes=oval(e,radii,aa)*onFace;
    float iris=smoothstep(-.05,.2,-e.y)*(1.0-blink);
    detail=mix(ink*.64,mix(vec3(.60,.27,.11),vec3(.13,.45,.58),fan),iris*.97);
    float glint=oval(e-vec2(-.042,.062),vec2(.051),aa);
    float spark=oval(e-vec2(.054,-.06),vec2(.022),aa*.6);
    detail=mix(detail,vec3(1.),(1.-blink)*max(glint,spark));
    float bridge=oval(p+vec2(0.,.065-.035*muzzle.x),vec2(.054,.037)*(1.+muzzle.x*.22),aa);
    vec2 lip=vec2(q.x, q.y+.203+.06*wonder-.047*shy);
    float halfWidth=.105+.035*joy-.046*wonder;
    float line=lip.y-3.28*lip.x*lip.x+.027*sin(lip.x*24.)*muzzle.y;
    float smile=fill(length(vec2(max(0.,lip.x-halfWidth),line))-.021,aa);
    mouth=max(bridge, smile*(1.-wonder));
    float open=max(joy*(1.-muzzle.y),wonder);
    mouth=max(mouth,oval(lip,vec2(.061+.058*joy,.012+.084*open),aa)*open);
    mouth*=onFace;
  }
  // Wrapped key, sky fill, warm grazing edge and a quiet bounce off water.
  vec3 lighting=mix(vec3(.735,.674,.735),vec3(1.096,1.063,.98),wrap);
  lighting+=vec3(.032,.088,.105)*max(-n.y,0.0);
  vec3 rgb=pigment*lighting;
  rgb+=vec3(1.,.813,.56)*edge*edge*(.105+.22*wrap);
  rgb+=vec3(.075,.065,.052)*pow(max(dot(normalize(light+view),n),.0),12.);
  rgb=mix(rgb,ink,mouth);
  rgb=mix(rgb,detail,eyes);
  gl_FragColor = sRGBTransferEOTF(vec4(clamp(rgb,0.,1.),1.));
  #include <colorspace_fragment>
}
`
