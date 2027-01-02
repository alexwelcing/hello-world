// A tuft is one sample of a drill row. Two culms grow from a common
// crown. Leaf blades unfold around their own nodes, ears emerge from
// the last joint, and the sickle takes everything above the stubble.
// FTLC supplies the condition and progress. Rendering never ages a field.
import * as T from 'three'
import {clamp,noise,stream} from './landform.js'

const apex=[211,174] // packed main stem and tiller heights in 1/255 m

function tuft(){
  const shape=[],joint=[],tri=[]
  function culm(side,h){
    const start=shape.length/3
    // Position is the displacement from a node, in metres. Each corner
    // carries node height, organ, a hand-painted value and main/side stem.
    function corner(node,kind,shade,x,y,z){
      shape.push(x,y,z)
      joint.push(Math.round(node*255),kind,shade,side)
      return shape.length/3-1
    }
    // Thin folded stroke, set across the drill. Whichever way the wind
    // leans the culm, the flag leaf and ear follow the very same point.
    const w=side?.012:.014
    corner(0,0,58,-w,0,0);corner(0,0,115,w,0,0)
    corner(h,0,148,-.66*w,0,0);corner(h,0,229,.66*w,0,0)
    tri.push(start,start+1,start+2,start+2,start+1,start+3)
    function blade(t,x,y,z,kind){
      const width=.035,dx=Math.sin(side?1.7:-.46)*width,dz=Math.cos(side?1.7:-.46)*width
      const a=corner(t,kind,111,-dx*.4,0,-dz*.4)
      corner(t,kind,135,dx*.4,0,dz*.4)
      corner(t,kind,157,x*.41-dx,y*.86,z*.41-dz)
      corner(t,kind,215,x*.41+dx,y*.82,z*.41+dz)
      corner(t,kind,224,x,y,z)
      tri.push(a,a+1,a+3,a,a+3,a+2,a+2,a+3,a+4)
    }
    if(!side){
      blade(.045,-.223,.239,-.135,1)
      blade(.32,.187,.239,.123,2)
    }else blade(.16,.056,.277,-.218,1)
    // A row of overlapping pointed glumes, carrying long light awns.
    const dir=side?-1:1
    const k=corner(h,3,141,0,0,0)
    corner(h,3,142,-.028,.048,.011)
    corner(h,3,210,.034,.070,-.013)
    corner(h,3,139,-.018,.135,.005)
    corner(h,3,236,.021,.15,-.007)
    corner(h,3,251,.012*dir,.242,.01)
    corner(h,3,238,-.052,.186,.016)
    corner(h,3,246,.053,.219,-.018)
    tri.push(k,k+1,k+2,k+1,k+2,k+3,k+2,k+3,k+4,k+3,k+4,k+5,k+1,k+3,k+6,k+2,k+4,k+7)
  }
  apex.forEach((top,side)=>culm(side,top/255))
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(shape,3))
  g.setAttribute('joint',new T.Uint8BufferAttribute(joint,4))
  g.setIndex(tri)
  return g
}

const shader=`
attribute vec3 crown;
attribute vec4 habit,joint;
uniform vec3 crop;
#ifdef FARM_LIGHT
  uniform float breezeTime;
  uniform vec2 base,climate;
  uniform vec3 skyPaint,beamPaint,sun;
  uniform vec4 sunlight,ecology;
  uniform mat4 solar;
  uniform highp sampler2DShadow occluder;
#endif
varying vec3 paint;
void main(){
  float node=joint.x/255.,part=joint.y,side=joint.w;
  float age=crop.x+(.5-habit.y)*.068;
  float dry=crop.y*(.72+.28*habit.w);
  float cut=crop.z;
  float shoot=smoothstep(.006,.18,age);
  float tiller=mix(1.,smoothstep(.158,.343,age),side);
  float stem=(.195*shoot+.805*smoothstep(.211,.69,age))*tiller;
  float head=smoothstep(.59,.77,age-.048*side);
  float stage=part<1.5?shoot:part<2.5?smoothstep(.23,.47,age):head;
  stage*=tiller;
  if(part>2.5)stage*=1.-.66*smoothstep(.71,1.,dry);
  // Premature ripening and smaller ears remain legible as a shorter
  // canopy with irregular bronze patches. Do not erase the crop.
  float size=(.82+.315*habit.y)*(1.-.33*dry);
  float height=mix(stem,.211,cut)*size;
  stage=mix(stage,part<.5?1.:0.,cut);
  float spread=height*node;
  vec3 organ=position*stage;
  float droop=smoothstep(.48,.96,age)+dry*.53;
  if(part>.5&&part<2.5)organ.y-=1.12*dot(position.xz,position.xz)*stage*droop;
  if(part>2.5)organ.x+=position.y*stage*.27*droop;
  vec2 off=organ.xz+vec2(.137-side*.39,side*.164-.036)*spread;
  float yaw=6.2831853*habit.x;
  vec2 turn=vec2(cos(yaw),sin(yaw));
  float h=spread+organ.y*size;
  vec3 p=crown+vec3(dot(off,turn),h,dot(off,vec2(-turn.y,turn.x)));
  p=(modelMatrix*vec4(p,1.)).xyz;
  float turnGold=max(.80*dry,smoothstep(.676,.945,age+.096*dry));
  turnGold=mix(turnGold,1.,cut);
  vec3 blade=mix(vec3(.333,.431,.194),vec3(.826,.544,.197),turnGold);
  if(part>2.5)blade=mix(vec3(.643,.694,.289),vec3(1.,.781,.389),turnGold);
  float value=(joint.z/255.+.137)*(.892+.228*habit.z);
  paint=blade*value;
  #ifdef FARM_LIGHT
    // World-space phase stays still on a floating-origin rebase. Each
    // tuft bends as a unit, with no movement at the soil line.
    vec2 field=(modelMatrix*vec4(crown,1.)).xz+base;
    float wave=sin(dot(field,vec2(.785398,.392699))-1.47*breezeTime);
    wave+=.41*sin(dot(field,vec2(1.570796,2.356194))-3.1*breezeTime);
    // The stem is a single ruled strip. Interpolate its top bend at
    // each leaf node so the base cannot detach in a heavy gust.
    float stemTop=height*mix(${apex[0]}.,${apex[1]}.,side)/255.;
    float bend=wave*(spread*stemTop+h*h-spread*spread)*(.088+.069*ecology.w);
    p.xz+=vec2(bend,.206*bend);
    p.y-=.041*abs(bend);
    vec3 uvz=(solar*vec4(p,1.)).xyz*.5+.5;
    float shade=texture(occluder,uvz-vec3(0.,0.,.00095));
    float edge=max(abs(uvz.x-.5),abs(uvz.y-.5));
    float direct=sunlight.x*mix(shade,1.,smoothstep(.43,.5,edge));
    float rim=max(0.,dot(normalize(p-cameraPosition),sun));
    paint*=mix(skyPaint,beamPaint,.68*direct)*climate.y;
    paint+=vec3(.46,.34,.111)*h*rim*rim*direct;
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

export function wheatPlot({seed=42,width=4,depth=7,ground=()=>0,uniforms}={}){
  if(!(Number.isFinite(width)&&Number.isFinite(depth)&&width>0&&depth>0))throw RangeError('Invalid plot dimensions')
  const g=tuft(),rnd=stream(seed)
  const cols=clamp(Math.round(width/.43),2,12),rows=clamp(Math.round(depth/.39),3,26)
  const crown=[],habit=[],box=new T.Box3()
  for(let i=0;i<cols;i++){
    const bias=rnd()*.37
    for(let j=0;j<rows;j++){
      const x=width*((i+.5+.21*(rnd()-.5))/cols-.5)
      const z=depth*((j+.28+bias+.42*(rnd()-.5))/rows-.5)
      const y=ground(x,z)-.015
      crown.push(x,y,z)
      box.expandByPoint(new T.Vector3(x,y,z))
      const patch=noise(x*.43,z*.37,seed+315)
      habit.push(255*rnd(),255*(rnd()*.68+.16+.16*patch),rnd()*255,255*clamp(.43+.51*patch+rnd()*.19))
    }
  }
  g.setAttribute('crown',new T.InstancedBufferAttribute(new Float32Array(crown),3))
  g.setAttribute('habit',new T.InstancedBufferAttribute(new Uint8Array(habit),4,true))
  g.instanceCount=cols*rows
  g.boundingBox=box.expandByVector(new T.Vector3(.81,1.34,.81))
  g.boundingSphere=box.getBoundingSphere(new T.Sphere())
  const crop={value:new T.Vector3()}
  const mat=new T.ShaderMaterial({side:T.DoubleSide,defines:uniforms?{FARM_LIGHT:1}:{},
    uniforms:{...uniforms,crop},vertexShader:shader,
    fragmentShader:'varying vec3 paint;void main(){gl_FragColor=vec4(paint,1.);}'})
  const mesh=new T.Mesh(g,mat)
  mesh.name='Winter wheat'
  mesh.visible=false
  function update({growth=0,stress=0,cut=false}={}){
    crop.value.set(clamp(growth),clamp(stress),cut?1:0)
    mesh.visible=!!cut||growth>0
  }
  function dispose(){
    mesh.removeFromParent()
    g.dispose()
    mat.dispose()
  }
  return {mesh,update,dispose}
}
