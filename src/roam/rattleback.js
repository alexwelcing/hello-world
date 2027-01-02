// One instanced skin for the colony. Shell rows, ears, snout, tail and the
// diagonal pairs of digging feet have separate hinges. Speed comes from the
// last FTLC displacement, so an animal held in the gate won't run in place.
import * as T from 'three'
import {ink,linen,glint,brass,tailor,sides} from '../traders/forge.js'
import {material as coat} from '../traders/coat.js'
import {dayCoat} from '../character-light.js'

const pelt=0x623529,scute=0x99553c,edge=0xe4a264
const {sin,cos,PI}=Math

function shell(){
  const g=tailor(92104)
  g.loft(pelt,[[.081,.126,.226,-.024],[.167,.214,.305,-.035],[.283,.191,.293,-.051],
    [.356,.117,.191,-.054]],8)
  // The free edge of each plate overlaps the next. Keep its lighter lip
  // and the underside even when the animal arches into the warning pose.
  for(let j=0;j<5;j++){
    g.set(1+j)
    const z=.16-.098*j,r=.76+.24*sin((j+.32)*.717)
    function p(a,b,h){
      const q=a*PI/6
      return [r*.237*cos(q),.19+r*(.211+.061*b)*sin(q)+h,z-.117*b-.049*sin(q)*b]
    }
    for(let k=0;k<6;k++){
      g.poly(k%2?scute:0xaf6640,p(k,0,0),p(k+1,0,0),p(k+1,1,0),p(k,1,0))
      g.poly(edge,p(k,1,0),p(k+1,1,0),p(k+1,1,-.026),p(k,1,-.026))
    }
    for(const s of sides){
      const a=[0,.19+r*.26,z-.152]
      const tip=[.038*s,.19+r*.332,z-.198],u=[s*.08,.19+r*.235,z-.12]
      g.poly(0xf1b174,a,u,tip)
      g.poly(0x703025,u,tip,[0,.19+r*.2,z-.039])
    }
  }
  g.set(6)
  g.loft(pelt,[[.092,.105,.12,.259],[.153,.135,.159,.284],[.219,.172,.119,.208],
    [.307,.159,.126,.18],[.369,.082,.088,.133]],8)
  g.oval(ink,0,.174,.422,.072,.045,.051,6,3)
  g.poly(glint,[-.041,.19,.454],[.006,.207,.451],[.011,.196,.459])
  for(const s of sides){
    g.poly(0xe0a570,[s*.164,.231,.23],[s*.056,.194,.434],[s*.109,.103,.323])
    // Heavy black socket, one hard glint and curved scoop tusks.
    g.oval(ink,s*.121,.259,.288,.046,.046,.044,6,3)
    g.oval(brass,s*.135,.258,.314,.029,.026,.023,5,3)
    g.poly(glint,[s*.144,.269,.334],[s*.119,.26,.337],[s*.148,.247,.334])
    g.poly(0xf5c087,[s*.174,.249,.177],[s*.071,.297,.338],[s*.148,.306,.251])
    g.set(7)
    g.rod(linen,[s*.058,.14,.389],[s*.087,.082,.463],.026,.002,4)
    g.set(8)
    const a=[s*.105,.295,.14],b=[s*.182,.266,.198],d=[s*.252,.408,.088]
    g.poly(ink,a,b,d)
    g.poly(0xce6f4c,[s*.121,.298,.151],[s*.181,.286,.191],[s*.233,.385,.103])
    g.poly(0x734032,a,d,[s*.11,.245,.049],b)
    for(const end of sides){
      g.set(9+(s===1?1:0)+(end===1?2:0))
      const z=end*.175
      g.rod(0x533329,[s*.15,.193,z-.032],[s*.182,.054,z],.07,.043,5)
      g.oval(ink,s*.18,.051,z+.014,.054,.042,.077,5,3)
      for(const k of [-1,0,1]){
        const x=.177+.029*k
        g.poly(linen,[s*(x-.014),.055,z+.066],[s*(x+.016),.054,z+.065],[s*(x+.007),.018,z+.145-.012*k*k])
      }
    }
  }
  g.set(13)
  g.rod(pelt,[0,.16,-.26],[0,.105,-.472],.093,.05,6)
  g.rod(edge,[0,.105,-.47],[0,.167,-.621],.051,.024,6)
  g.rod(ink,[0,.167,-.621],[0,.204,-.688],.03,.001,5)
  return g.finish()
}

// Use the same display-RGB paint and daylight as the household rigs. Only
// the vertex stage differs. All 24 receive a phase in a single small upload.
const vertebrae=/* glsl */`
attribute float link;
attribute vec3 detail, pigment;
attribute vec4 motion;
varying vec3 bind,world,n,feature,tint;
mat2 bend(float a){
  float s=sin(a),c=cos(a);
  return mat2(c,s,-s,c);
}
void main(){
  vec3 p=position;
  int joint=int(link);
  int role=gl_InstanceID%8;
  float stride=motion.x, running=motion.y, raise=motion.z, dig=motion.w;
  float nod=sin(2.*stride)*running;
  float lurch=.018*nod+.008*sin(stride);
  float mark=0.;
  if(joint>=9&&joint<=12){
    float side=(joint==9||joint==12)?1.:-1.;
    float cycle=side*sin(stride)*running;
    p.z+=.101*cycle;
    p.y+=.093*max(0.,side*cos(stride))*running;
  }else{
    if(joint>0&&joint<6){
      float pivot=.16-.098*(link-1.);
      float turn=.14*running*sin(stride*2.+link*.49)+.8*raise;
      p.yz=vec2(.214,pivot)+bend(-turn)*(p.yz-vec2(.214,pivot));
      if(role>5)p.y+=max(0.,p.y-.18)*.26;
      mark=max(0.,raise);
    }else if(joint==13){
      p.x+=(p.z+.26)*(.2*sin(stride)+.33*running*cos(stride));
    }else if(joint>=6){
      if(joint==8&&role<2)p.xy+=vec2(sign(p.x)*.061,.171)*smoothstep(.27,.41,p.y);
      if(joint==7&&role>=2&&role<=5)p.z+=.081*smoothstep(.38,.46,p.z);
      float tilt=.07*nod-.39*raise+.51*dig;
      p.yz=vec2(.19,.111)+bend(tilt)*(p.yz-vec2(.19,.111));
    }
    p.y+=lurch-.046*raise;
  }
  vec4 pt=instanceMatrix*vec4(p,1.);
  world=(modelMatrix*pt).xyz;
  n=mat3(modelMatrix)*mat3(instanceMatrix)*normal;
  bind=position;
  feature=detail;
  vec3 c=(gl_InstanceID<8)?vec3(.94,.89,.89):((gl_InstanceID<16)?vec3(.73,.91,1.14):vec3(1.15,1.12,.96));
  tint=mix(pigment*c,vec3(1.,.67,.23),mark*.69);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

export function colony(){
  const skin=shell(),mat=coat(0)
  mat.vertexShader=vertebrae
  const motion=new T.InstancedBufferAttribute(new Float32Array(24*4),4).setUsage(T.DynamicDrawUsage)
  skin.setAttribute('motion',motion)
  const troop=new T.InstancedMesh(skin,mat,24)
  troop.name='Rattlebacks · three runs'
  troop.frustumCulled=false
  troop.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const pose=new T.Object3D()
  function set(i,b,reduced){
    const scale=(i%8>=6?1.18:i%8<2?.91:1)*(.95+(i*7%13)*.009)
    const coil=b.phase===3?Math.min(1,.42+b.age*.04):0
    const dig=b.phase===7?.55+.39*sin(b.stride*3):0
    // Rock back around the hind feet on impact. A free-flight roll
    // is inappropriate here as the animals still have planted feet.
    const recoil=b.recoil
    pose.position.set(b.x,b.y+.096*recoil*scale,b.z)
    pose.rotation.set(-.444*recoil,b.yaw,b.twist*recoil*.37,'YXZ')
    pose.scale.setScalar(scale)
    pose.updateMatrix()
    troop.setMatrixAt(i,pose.matrix)
    motion.setXYZW(i,b.stride,reduced?0:Math.min(1,b.speed*.73),coil-.49*recoil,dig+.31*recoil)
  }
  function paint(light){
    dayCoat(mat.uniforms,light)
    troop.instanceMatrix.needsUpdate=motion.needsUpdate=true
  }
  return {troop,set,paint}
}
