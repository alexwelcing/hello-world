import * as T from 'three'
import {joinery,blend,WOOD,IRON} from './room-mesh.js'
import {site,stream,clamp} from '../plains/landform.js'

// The leaf and all its fittings share one buffer and one pivot. The pivot
// is on the inside edge of the jamb, not in the centre of the slab.
const pivotX=-site.width/2+.007,pivotZ=-.168
const brass=12

function material(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      attribute vec4 pigment;
      attribute vec2 grainUV;
      varying vec4 dye;
      varying vec2 fibre;
      varying vec3 p,local;
      void main(){
        dye=vec4(pigment.rgb/255.,pigment.w);
        fibre=grainUV;
        local=position;
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 dye;
      varying vec2 fibre;
      varying vec3 p,local;
      float hash(vec2 p){
        vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 v=cameraPosition-p,n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 key=normalize(vec3(.51,.83,.32));
        float direct=.41+.39*max(dot(n,key),0.)+.24*max(dot(n,-key),0.);
        vec3 c=dye.rgb;
        if(dye.w<.5){
          float broad=noise(fibre*vec2(1.97,13.));
          vec2 cut=fibre+vec2(broad*.023,broad*.007);
          float streak=noise(cut*vec2(5.,91.));
          float grain=noise(cut*vec2(28.,216.));
          float detail=1.-smoothstep(.002,.018,fwidth(fibre.y));
          float ring=.5+.5*sin(417.*cut.y+streak*4.);
          float age=.76+.37*broad+detail*(.22*streak+.19*grain+.11*ring-.205);
          float worn=noise(local.xy*vec2(7.,3.))*.64+noise(local.xy*vec2(28.,6.))*.36;
          c*=age*vec3(.93,.90,.83)*(.79+.31*worn);
          c=mix(c,vec3(.31,.281,.213),smoothstep(.68,.85,worn)*.33);
          c=mix(c,vec3(.31,.263,.20),.29*(1.-smoothstep(0.,.29,local.y)));
          c*=.76+direct*.45;
        }else{
          float sheen=max(dot(n,normalize(normalize(v)+key)),0.);
          float rim=pow(1.-abs(dot(n,normalize(v))),3.);
          c*=.39+direct*.82+.21*noise(local.xy*314.);
          c+=vec3(.94,.72,.43)*(.39*pow(sheen,27.)+.19*rim)*(dye.w>11.?1.:.31);
        }
        c*=.75+.25*smoothstep(.02,.47,local.y);
        c*=1.-.18*smoothstep(1.54,2.12,local.y);
        float d=max(0.,length(v)-5.);
        gl_FragColor=vec4(mix(c,vec3(.66,.571,.453),1.-exp(-d*(.008+.00006*d))),1.);
      }`
  })
}

// A recessed panel, a bevel cut all the way round, then a raised centre.
// Its fibres run vertically while the rails over and under it run across.
function panel(m,x,y,w,h,s,c){
  const face=(dx,dy,d)=>[x+dx,y+dy,s*d]
  const l=w*.5,t=h*.5,k=.038,a=l-k,b=t-k
  m.quad(face(-a,-b,.029),face(-a,b,.029),face(a,b,.029),face(a,-b,.029),c,WOOD,h,w,x,y)
  for(const v of [-1,1]){
    const shade=v<0?.19:.05
    m.quad(face(v*l,-t,.016),face(v*l,t,.016),face(v*a,b,.029),face(v*a,-b,.029),
      blend(c,0x211b15,shade),WOOD,h,k)
    m.quad(face(-l,v*t,.016),face(l,v*t,.016),face(a,v*b,.029),face(-a,v*b,.029),
      blend(c,v<0?0x261a10:0xc6a16a,.33),WOOD,w,k)
    m.box(x+v*(l+.013),y,.032*s,.021,h+.044,.018,blend(c,0x3a2719,.39))
    m.box(x,y+v*(t+.013),.032*s,w+.052,.021,.018,blend(c,0xcea46b,.17))
  }
}

function lockset(m,s){
  const x=.674,y=1.047
  const pin=(u,v,r,a,b,c,k=IRON,n=9)=>m.rod([x+u,y+v,s*a],[x+u,y+v,s*b],r,c,k,r,n)
  m.box(x,y-.026,.044*s,.096,.251,.013,0x49382b,IRON)
  m.box(x,y-.026,.051*s,.082,.222,.006,0x805537,brass)
  for(const t of [-1,1]){
    pin(0,-.026+.12*t,.048,.039,.05,0x41342a,IRON,12)
    pin(0,-.026+.127*t,.011,.05,.056,0xa08450,brass)
    m.box(x,y-.026+.127*t,s*.056,.014,.002,.002,0x2e231c,IRON,t*.42)
  }
  pin(0,-.079,.013,.052,.055,0x1c1714)
  m.box(x,y-.097,.055*s,.012,.027,.003,0x211916,IRON)
  // Turned rosette, neck, and a hollow pressed-brass knob.
  pin(0,0,.043,.052,.061,0x352b21,IRON,16)
  pin(0,0,.038,.061,.066,0xca9853,brass,16)
  pin(0,0,.017,.066,.093,0x714730,brass)
  const profile=[[.091,.022],[.102,.041],[.117,.047],[.132,.044],[.143,.034],[.148,.018]]
  for(let i=1;i<profile.length;i++){
    const [a,r]=profile[i-1],[b,R]=profile[i]
    m.rod([x,y,s*a],[x,y,s*b],r,i===2?0xd6aa68:0xb8874a,brass,R,14)
  }
}

export function door(seed=42){
  const root=new T.Group()
  root.name='Entry door'
  const rnd=stream(seed),builder=joinery(seed)
  const m=builder.at(-pivotX,.04)
  const oak=[0x896140,0x845338,0x76543a,0x705845][Math.floor(rnd()*4)]
  const pale=blend(oak,0xd4b27e,.19),dark=blend(oak,0x201c17,.45)
  const half=-pivotX-.002,height=site.height-.05,mid=.042+height/2
  m.box(0,mid,0,2*half,height,.032,dark)
  for(const x of [-.683,0,.683])m.box(x,mid,0,x?.176:.112,height,.077,x?oak:pale)
  for(const [y,h] of [[.151,.218],[.974,.18],[1.682,.121],[2.032,.16]]){
    for(const s of [-1,1])m.box(s*.326,y,0,.538,h,.075,blend(oak,dark,rnd()*.31))
  }
  for(const s of [-1,1]){
    for(const x of [-.326,.326]){
      for(const [y,h] of [[.57,.569],[1.344,.508],[1.847,.158]]){
        panel(m,x,y,.494,h,s,blend(oak,pale,rnd()))
      }
    }
    for(let i=0;i<74;i++){
      const x=(rnd()<.5?-1:1)*(.607+rnd()*.15),y=.077+rnd()*1.86
      const z=s*(.0389+i*.000009)
      m.tri([x,y,z],[x+.004+rnd()*.007,y+.018,z],[x+.005,y+.027+rnd()*.132,z],rnd()<.68?dark:0xb4956b)
    }
    lockset(m,s)
  }
  // Butt hinges inside the room. A riveted iron plate protects the latch
  // on the otherwise exposed end grain when the door stands open.
  for(const y of [.231,1.033,1.911]){
    m.box(-.712,y,-.04,.117,.133,.011,0x493c32,IRON)
    m.rod([pivotX,y-.082,-.04],[pivotX,y+.082,-.04],.016,0x362e28,IRON,.016,9)
    for(const t of [-1,1]){
      m.rod([-.679,y+t*.044,-.043],[-.679,y+t*.044,-.049],.008,0x9a8057,brass,.008,7)
    }
  }
  m.box(half,1.016,0,.006,.189,.045,0x9d7340,brass)
  m.box(half+.002,1.047,0,.007,.024,.018,0x413530,IRON)
  const mesh=new T.Mesh(builder.geometry(),material())
  mesh.name='Hinged oak leaf'
  mesh.position.set(pivotX,0,pivotZ)
  root.add(mesh)
  function pose(openFraction=0){
    mesh.rotation.y=clamp(openFraction)*Math.PI*94/180
  }
  return {root,pose}
}
