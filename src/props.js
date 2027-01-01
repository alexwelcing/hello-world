import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {sin,cos,PI}=Math

// Author props in a unit frame, then batch by prop so shading and motion stay cheap.
function model(draw){
  const geom=[]
  function ellipsoid(c,x,y,z,sx,sy,sz,rz=0,rx=0,ry=0,g=new T.SphereGeometry(1,10,7)){
    g.scale(sx,sy,sz).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z)
    const rgb=new T.Color(c).lerp(new T.Color(0x6e5235),.23),cols=[]
    for(let j=0;j<g.attributes.position.count;j++){
      const w=.89+.15*sin(71*j+.17*c)
      cols.push(rgb.r*w,rgb.g*w,rgb.b*w)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    geom.push(g)
  }
  draw(ellipsoid)
  return new T.Mesh(mergeGeometries(geom),new T.MeshLambertMaterial({vertexColors:true}))
}
export function twig(brin){
  return model(shape=>{
    const stem=brin?0x888049:0xc5974a
    const tube=(t,h,r,c)=>shape(c,0,t,0,r,h,r,0,0,0,new T.CylinderGeometry(.84,1,1,9))
    tube(.45,1.17,.036,stem)
    for(let j=0;j<4;j++){
      tube(j*.31,.023,.044,brin?0xcebd80:0xf1c874)
      tube(j*.31-.023,.016,.038,brin?0x3b3820:0x754028)
    }
    shape(brin?0x96623a:0x683421,-.004,.92,0,.061,.193,.061)
    shape(0xc1854c,-.021,.94,.048,.013,.156,.01)
    shape(brin?0x9d9557:0xc49138,.116,.46,0,.035,.36,.014,-.47)
    shape(brin?0x645e30:0x87713d,-.091,.61,0,.032,.271,.012,.39)
  })
}
export function pod(){
  return model(shape=>{
    // Five overlapping carpels around the stem, with a dried calyx.
    shape(0x73361d,0,.117,0,.19,.167,.19)
    for(let j=0;j<5;j++){
      const t=2*PI*j/5,x=.065*sin(t),z=.065*cos(t)
      shape([0xb96922,0xaa4b18,0x9c3516,0xbe551b,0xc87631][j],x,.15,z,.139,.168,.139)
      shape(0x5c3826,x*.48,.29,z*.48,.018,.014,.042,0,.51,t)
    }
    shape(0x52321d,.014,.352,.003,.013,.101,.014,-.26)
    shape(0x776234,.079,.386,0,.025,.131,.064,-1.31,-.4,.37)
    shape(0xc8a455,.119,.395,-.024,.005,.092,.009,-1.31,-.4,.37)
  })
}
export function berries(){
  return model(shape=>{
    shape(0x494226,0,.013,.04,.18,.037,.098,-.24,.1,.2)
    shape(0x898243,.075,.014,-.036,.129,.033,.07,.24,0,-.5)
    for(const [x,z] of [[-.044,.079],[.061,.066],[.024,-.035]]){
      shape(0x8c2f20,x,.095,z,.063,.066,.063)
      shape(0xe19e70,x-.028,.135,z+.032,.014,.014,.014)
    }
  })
}
export function barrier(){
  return model(shape=>{
    for(let j=-7;j<=7;j++){
      const x=.60+.033*sin(j),h=.62+.072*cos(j*1.7)
      shape(j%2?0x896433:0x62452f,x,h,j*.119+.24,.068,h+.08,.068,0,0,0,new T.CylinderGeometry(.8,1,2,6))
      shape(j%2?0xb89b60:0x967847,x,h*1.89,j*.119+.24,.092,.245,.06,sin(j)*.6)
    }
  })
}
// Foot, body and head occlusion share one transparent draw. The anchors
// are solved by the live skeleton. A paw in the air leaves a softer mark.
export function shade(){
  const anchors=Array.from({length:6},()=>new T.Vector3())
  const shadowRay=new T.Vector2()
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{anchors:{value:anchors},shadowRay:{value:shadowRay}},
    vertexShader:`varying vec2 p;
      void main(){p=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      uniform vec3 anchors[6];
      uniform vec2 shadowRay;
      float distance2(vec2 a,vec2 b){
        vec2 v=b-a;
        vec2 d=p-a-v*clamp(dot(v,p-a)/max(dot(v,v),.0001),0.,1.);
        return dot(d,d);
      }
      float limb(vec3 foot,vec2 shoulder){
        vec2 d=p-foot.xz;
        float weight=1.-smoothstep(.064,.218,foot.y);
        float pad=(1.-smoothstep(.0006,.021,dot(d,d)))*weight;
        float leg=1.-smoothstep(.0007,.009,distance2(foot.xz+shadowRay*foot.y,shoulder));
        return max(.75*pad,.27*leg);
      }
      void main(){
        vec3 head=anchors[2],chest=anchors[3];
        vec2 hind=(anchors[4].xz+anchors[5].xz)*.5;
        vec2 skull=head.xz+shadowRay*head.y;
        vec2 hip=hind+shadowRay*chest.y;
        vec2 shoulder=chest.xz+shadowRay*chest.y;
        float body=1.-smoothstep(.013,.114,distance2(hip,shoulder));
        float neck=1.-smoothstep(.009,.092,distance2(shoulder,skull));
        float ground=1.-smoothstep(.01,.17,distance2(hind,chest.xz));
        float core=ground*(.61-.36*smoothstep(.18,.62,chest.y));
        float front=max(limb(anchors[0],shoulder),limb(anchors[1],shoulder));
        float back=max(limb(anchors[4],hip),limb(anchors[5],hip));
        float total=1.-(1.-max(front,back))*(1.-core)*(1.-.44*max(body,neck));
        gl_FragColor=vec4(.108,.085,.066,total);
      }`})
  const shadow=new T.Mesh(new T.PlaneGeometry(3.68,3.68),mat)
  shadow.rotation.x=-PI/2
  shadow.userData.fit=resident=>{
    const {root,occluders,mesh}=resident
    const sun=mesh.material.uniforms.sunDir.value
    // A compressed ground projection follows the current room's key light.
    shadowRay.set(-sun.x,-sun.z).multiplyScalar(.47/Math.max(.53,sun.y))
    // The receiver plane is in the farmstead frame, not world axes.
    if(root.parent?.rotation.y){
      const a=root.parent.rotation.y,c=Math.cos(a),s=Math.sin(a)
      shadowRay.set(c*shadowRay.x-s*shadowRay.y,s*shadowRay.x+c*shadowRay.y)
    }
    for(let i=0;i<anchors.length;i++){
      const v=anchors[i].copy(occluders[i]).multiplyScalar(mesh.scale.x*root.scale.x)
      v.applyQuaternion(root.quaternion).add(root.position).sub(shadow.position)
    }
  }
  return shadow
}

// Improvements stay on the banks when the player comes home from a course.
// All flowers on a strand are one mesh, even on a high-detail phone.
export function improvements(scene,bend){
  const garland=model(orb=>{
    for(let i=0;i<37;i++){
      const x=i*.15-2.7,y=1.4+.10*x*x
      orb(0x955636,x,y,-2.35,.106,.022,.024,.18*x)
      if(i%3!==0)continue
      for(let j=0;j<5;j++){
        const a=j*PI*.4
        orb([0xb04e31,0xdfb55b,0xe3d6a7,0xac6353][(i/3)%4],
          x+.084*sin(a),y+.084*cos(a),-2.31,.071,.094,.059,-a)
      }
      orb(0xffc032,x,y,-2.225,.068,.074,.06)
      orb(0x7d7143,x+.11,y-.11,-2.32,.063,.145,.041,.75)
    }
  })
  const chime=model(orb=>{
    orb(0xe67d41,0,.36,0,.25,.13,.25)
    orb(0xffe277,0,.31,0,.26,.048,.26)
    orb(0x623b36,0,.6,0,.022,.25,.022)
    for(let i=-1;i<=1;i++){
      orb(0x825639,i*.144,.1,.03,.01,.18,.012)
      orb(0x698177,i*.144,-.08,.03,.043,.22+.046*i,.043)
      orb(0xffef95,i*.144,-.28-.046*i,.03,.047,.034,.047)
    }
    orb(0xf48c5c,0,-.48,.03,.038,.146,.014,-.14)
  })
  chime.position.set(2.01,1.8,-1.75)
  const lamps=[]
  for(let i=0;i<4;i++){
    const obj=model(orb=>{
      orb(0xa56230,0,0,0,.197,.067,.197)
      orb(0xff9638,0,.135,0,.141,.144,.141)
      orb(0xfff6a9,0,.165,.004,.124,.144,.124)
      orb(0xcf7033,0,.295,0,.09,.031,.09)
    })
    lamps.push(obj)
    scene.add(obj)
  }
  const bed=model(orb=>{
    for(let i=0;i<6;i++){
      const x=i*.127-.31,y=.09*(1+sin(i*5))
      orb(0xae6e30,x,0,0,.08,.07,.27)
      orb(0x646236,x,.12+y,0,.045,.192+y,.034,.25*sin(i))
      orb(0xac9653,x+.075,.17+y,0,.043,.132,.054,-.61)
      orb(0xffcb48,x,.31+y*2,0,.056,.082,.051,.21)
    }
  })
  bed.position.set(-1.24,.16,1.64)
  scene.add(garland,chime,bed)
  let pair
  return (s,t)=>{
    const won=s[75]===7&&s[76]===7
    if(won&&!pair)pair=[koi(scene,0),koi(scene,1)]
    if(pair)for(const swim of pair)swim(t,bend,won)
    garland.visible=!!(s[77]&1)
    chime.visible=!!(s[77]&2)
    chime.rotation.z=.06*sin(2*t)
    bed.visible=!!s[104]
    bed.rotation.z=.04*cos(t*1.3)
    for(let i=0;i<4;i++){
      const v=lamps[i]
      v.visible=!!(s[77]&4)
      v.position.set((i%2?1:-1)*.41+sin(t+i)*.06,.062+.021*sin(t*2+i),i<2?1.73+.25*i:-1.2-.18*(i-2))
      v.rotation.z=sin(t*2+i)*.12
    }
  }
}

export function playball(){
  return model(orb=>{
    orb(0xaa4d2a,0,0,0,.175,.175,.175)
    orb(0xd8b471,0,0,0,.179,.179,.08)
    orb(0xd8b471,0,0,0,.08,.179,.179)
    orb(0x465049,0,.156,0,.09,.036,.09)
    orb(0xe3c99f,-.069,.118,.093,.044,.042,.044)
  })
}

// A pair of koi move into the bend when the six flags are won. Their reward
// is purely visual and derives from the durable wins, with no second award.
function koi(scene,i){
  const shell=i?0xffe5b8:0xff9422,spot=i?0xeb4d36:0xffda42
  const body=model(orb=>{
    orb(shell,0,0,0,.113,.117,.248)
    orb(spot,.014,.083,.086,.083,.042,.081)
    orb(spot,-.02,.064,-.102,.062,.04,.092)
    for(const sign of [-1,1]){
      orb(0xffead1,sign*.119,.008,-.013,.061,.028,.089,0,0,-sign*.67)
      orb(0x331824,sign*.071,.059,.128,.021,.019,.02)
      orb(0xffffff,sign*.073,.072,.135,.009,.01,.008)
    }
  })
  const tail=model(orb=>{
    for(const sign of [-1,1])orb(spot,sign*.057,0,-.079,.057,.026,.119,0,0,-sign*.64)
  })
  tail.position.z=-.19
  body.add(tail)
  const wake=new T.Mesh(new T.RingGeometry(.195,.211,26),
    new T.MeshBasicMaterial({color:0xd8fff7,transparent:true,opacity:.55,depthWrite:false}))
  wake.rotation.x=-PI/2
  scene.add(body,wake)
  return (t,bend,won)=>{
    body.visible=wake.visible=won
    if(!won)return
    const a=.83*t+.21*sin(t*1.65)+i*PI,beat=sin(t*7+i*PI)
    const z=2.64+.96*sin(a),x=bend(z)[0]+.42*cos(a)
    const next=2.64+.96*sin(a+.02)
    body.position.set(x,.005+.026*cos(a*3),z)
    body.rotation.y=Math.atan2(bend(next)[0]+.42*cos(a+.02)-x,next-z)+.108*beat
    tail.rotation.y=.53*beat
    wake.position.set(x,.047,z)
    const age=(t*1.31+i*.5)%1
    wake.scale.setScalar(.65+.86*age)
    wake.material.opacity=(1-age)*.54
  }
}
