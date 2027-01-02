import {contactGLSL,contactUniforms} from '../wild/reaction.js'
import {ShaderMaterial,DoubleSide,Vector2,Vector3,Matrix4} from 'three'
import {lenses} from '../character-light.js'
import {J} from './forge.js'

// A single opaque pass. Grain is sampled in bind space, including on
// the carried load. A moving head never drags its markings over the face.
const vertexShader=/* glsl */`
${contactGLSL}
uniform mat4 palette[${J.count}];
attribute float link;
attribute vec3 detail, pigment;
varying vec3 bind, world, n, feature, tint;
void main(){
  mat4 linkMatrix=palette[int(link)];
  vec3 v=(linkMatrix*vec4(position,1.)).xyz;
  vec3 posedNormal=mat3(linkMatrix)*normal;
  yieldAtContact(v,posedNormal);
  world=(modelMatrix*vec4(v,1.)).xyz;
  n=mat3(modelMatrix)*posedNormal;
  bind=position;
  feature=detail;
  float c=.23*(1.-smoothstep(.0,.18,position.y));
  if(link<2.5)c+=.28*(1.-smoothstep(.19,.39,length(position-vec3(0.,1.42,.09))));
  tint=pigment*(1.-c);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

const fragmentShader=/* glsl */`
uniform vec3 sunDir,sunTone,shadeTone,bounceTone,rimTone;
uniform vec2 eyes;
uniform float species;
varying vec3 bind,world,n,feature,tint;
float ink(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec3 eye(vec2 uv){
  vec2 d=uv-vec2(.21*eyes.y,.035);
  float radius=length(d*vec2(1.24,1.));
  float b=clamp(.6-.46*d.y,.31,1.);
  vec3 gold=mix(vec3(1.,.706,.298),vec3(.738,.427,.158),step(1.5,species));
  vec3 pupil=vec3(.066,.047,.037),rim=vec3(.139,.085,.063);
  vec3 c=mix(gold*b,rim,smoothstep(.78,.92,radius));
  c=mix(pupil,c,smoothstep(.46,.56,radius));
  float spot=length((d-vec2(.19,.34))*vec2(1.28,1.));
  c=mix(c,vec3(1.,.964,.765),1.-smoothstep(.168,.294,spot));
  c+=vec3(.9,.72,.51)*(1.-smoothstep(.04,.109,length(d+vec2(.24,.15))));
  float lid=1.-eyes.x;
  float shape=abs(uv.y+.076)-(.867-.46*uv.x*uv.x)*lid;
  vec3 cover=mix(vec3(.124,.072,.047),vec3(.26,.174,.111),abs(uv.y));
  return mix(c,cover,smoothstep(-.1,.03,shape));
}
void main(){
  vec3 view=normalize(cameraPosition-world);
  vec3 face=normalize(cross(dFdx(world),dFdy(world)));
  vec3 regular=dot(n,n)<.000001?face:normalize(n);
  if(dot(regular,face)<0.)regular=-regular;
  vec3 N=normalize(mix(regular,face,.46));
  vec2 p=vec2(bind.x+.514*bind.z,bind.y+.326*bind.x-.249*bind.z);
  vec2 stroke=p*vec2(71.,199.);
  float grain=(ink(floor(stroke))-.5)*.114+(ink(floor(p*vec2(21.,63.)))-.5)*.048;
  float sky=dot(N,sunDir);
  float lambert=.11+.34*max(0.,sky)+.25*smoothstep(.18,.31,sky)+.25*smoothstep(.54,.72,sky);
  vec3 light=mix(shadeTone+.11,sunTone,lambert)+bounceTone*max(-N.y,0.);
  float wrap=dot(N,normalize(vec3(-.48,.84,.6)));
  // Warm fill from the face of the stall and a broken rim on glancing planes.
  light+=vec3(.102,.084,.059)*max(0.,wrap);
  float rim=1.-max(0.,dot(view,N));
  vec3 paint=tint*(light+grain);
  paint+=rimTone*pow(rim,3.)*(.06+.21*max(0.,sky));
  if(feature.z>.5){
    if(feature.z<1.5)paint=eye(feature.xy);
    else if(feature.z<2.5){
      paint+=rimTone*.356*pow(max(0.,dot(N,normalize(view+sunDir))),9.);
      paint+=vec3(.13,.16,.19)*smoothstep(.22,.28,feature.y);
    }else paint=mix(vec3(1.,.66,.20),vec3(1.,.984,.81),1.-length(feature.xy));
  }
  gl_FragColor=vec4(clamp(paint,0.,1.),1.);
}`
export function material(id){
  const uniforms={...contactUniforms(),species:{value:id},eyes:{value:new Vector2()},palette:{value:Array.from({length:J.count},()=>new Matrix4())}}
  for(const [k,v] of Object.entries(lenses[0]))uniforms[k]={value:new Vector3().copy(v.value)}
  return new ShaderMaterial({vertexShader,fragmentShader,uniforms,side:DoubleSide})
}
