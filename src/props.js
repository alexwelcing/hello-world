import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {sin,cos,PI}=Math

// Author props in a unit frame, then batch by prop so shading and motion stay cheap.
function model(draw){
  const geom=[]
  function ellipsoid(c,x,y,z,sx,sy,sz,rz=0,rx=0,ry=0,g=new T.SphereGeometry(1,10,7)){
    g.scale(sx,sy,sz).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z)
    const rgb=new T.Color(c),cols=[]
    for(let j=0;j<g.attributes.position.count;j++)cols.push(rgb.r,rgb.g,rgb.b)
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    geom.push(g)
  }
  draw(ellipsoid)
  return new T.Mesh(mergeGeometries(geom),new T.MeshLambertMaterial({vertexColors:true}))
}
export function twig(brin){
  return model(shape=>{
    const stem=brin?0x69ae3c:0xdf9135
    const tube=(t,h,r,c)=>shape(c,0,t,0,r,h,r,0,0,0,new T.CylinderGeometry(.84,1,1,9))
    tube(.45,1.17,.052,stem)
    for(let j=0;j<4;j++){
      tube(j*.31,.032,.061,brin?0xd1f373:0xffed86)
      tube(j*.31-.023,.014,.056,brin?0x3b7a4a:0xa45631)
    }
    shape(brin?0xf8cc7e:0x994424,-.004,.92,0,.082,.207,.082)
    shape(0xffcc6f,-.021,.94,.061,.029,.156,.018)
    shape(brin?0x94ce5f:0x85b832,.116,.46,0,.07,.294,.03,-.47)
    shape(brin?0x4f9c3f:0xabce38,-.091,.61,0,.068,.248,.032,.39)
  })
}
export function pod(){
  return model(shape=>{
    shape(0x9b4e1e,0,.10,0,.217,.174,.211)
    shape(0xff962f,0,.167,0,.205,.166,.201)
    shape(0xffcf46,0,.22,0,.171,.13,.17)
    shape(0xfff9b7,-.073,.273,.111,.05,.037,.032)
    shape(0x5c7b28,0,.36,0,.022,.111,.022,.12)
    shape(0x95ca33,-.107,.433,0,.061,.138,.066,.95)
    shape(0x4f9c39,.09,.41,0,.058,.131,.071,-1.12)
  })
}
export function berries(){
  return model(shape=>{
    shape(0x519432,0,.013,.04,.18,.037,.098,-.24,.1,.2)
    shape(0x83bc34,.075,.014,-.036,.129,.033,.07,.24,0,-.5)
    for(const [x,z] of [[-.044,.079],[.061,.066],[.024,-.035]]){
      shape(0xf64f54,x,.095,z,.063,.066,.063)
      shape(0xffc194,x-.028,.135,z+.032,.014,.014,.014)
    }
  })
}
export function barrier(){
  return model(shape=>{
    for(let j=-7;j<=7;j++){
      const x=.60+.033*sin(j),h=.62+.072*cos(j*1.7)
      shape(j%2?0x769437:0x547932,x,h,j*.119+.24,.068,h+.08,.068,0,0,0,new T.CylinderGeometry(.8,1,2,6))
      shape(j%2?0xa7c746:0x7cbc3c,x,h*1.89,j*.119+.24,.092,.245,.06,sin(j)*.6)
    }
  })
}
// Foot, body and head occlusion share one transparent draw. The anchors
// are solved by the live skeleton. A paw in the air leaves a softer mark.
export function shade(){
  const anchors=Array.from({length:4},()=>new T.Vector3())
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{anchors:{value:anchors}},
    vertexShader:`varying vec2 p;
      void main(){p=vec2(position.x,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      uniform vec3 anchors[4];
      float contact(vec3 q){
        vec2 d=(p-q.xz)/vec2(.185,.221);
        return (1.-smoothstep(.08,1.36,dot(d,d)))*(1.-smoothstep(.06,.24,q.y));
      }
      void main(){
        vec3 head=anchors[2],chest=anchors[3];
        vec2 projected=(p-head.xz-vec2(.232,-.118)*head.y)*vec2(1.,1.24);
        vec2 base=(p-chest.xz)*vec2(1.,1.14);
        float shade=.36*(1.-smoothstep(.049,.42,dot(projected,projected)));
        float core=.68*(1.-smoothstep(.005,.16,dot(base,base)))*(1.-smoothstep(.19,.65,chest.y));
        float feet=.78*max(contact(anchors[0]),contact(anchors[1]));
        float total=1.-(1.-feet)*(1.-core)*(1.-shade);
        gl_FragColor=vec4(.077,.077,.153,total);
      }`})
  const shadow=new T.Mesh(new T.PlaneGeometry(2.05,1.85),mat)
  shadow.rotation.x=-PI/2
  shadow.userData.fit=resident=>{
    const {root,occluders}=resident
    for(let i=0;i<4;i++){
      const v=anchors[i].copy(occluders[i]).multiplyScalar(resident.mesh.scale.x)
      v.applyQuaternion(root.quaternion).add(root.position).sub(shadow.position)
    }
  }
  return shadow
}

export function life(scene){
  // A few stray pollen grains and butterflies fly independently of the C clock.
  const geometry=new T.BufferGeometry()
  const samples=Float32Array.from({length:450},(_,i)=>((sin(i*1681.13)*1977.7248)%1+1)%1)
  geometry.setAttribute('position',new T.BufferAttribute(samples,3))
  const u={value:0}
  const tint=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{u},
    vertexShader:`uniform float u;varying float a;
    void main(){vec3 p=(position-.5)*vec3(11.,2.,12.);
    p.y+=1.58+.33*sin(u*.88+p.z*3.);p.x+=.35*sin(u*.53+p.y);
    a=pow(.5+.5*cos(u*1.7+p.x*15.+p.z),3.);
    gl_PointSize=4.+position.y*9.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying float a;void main(){vec2 p=abs(gl_PointCoord-.5);
    float d=length(p);float star=1.-smoothstep(.04,.14,sqrt(p.x)+sqrt(p.y)-.5);
    gl_FragColor=vec4(1.,.98,.69,(.34*(1.-smoothstep(0.,.5,d))+star*.92)*a);}`})
  const specks=new T.Points(geometry,tint)
  specks.frustumCulled=false
  scene.add(specks)
  const bugs=[0xffad36,0xff9ab5,0xffffea].map((hue,i)=>{
    const node=new T.Group()
    scene.add(node)
    const wings=[-1,1].map(d=>{
      const wing=model(shape=>{
        shape(hue,d*.091,0,.022,.095,.022,.064,d*.15,.0,d*.4)
        shape(0xffffbe,d*.052,0,-.056,.058,.018,.053,-d*.5)
      })
      node.add(wing)
      return wing
    })
    return (t)=>{
      const a=t*(.47+.081*i)+i*7.3
      node.position.set(sin(a)*2.9+.42*sin(a*2),1.04+sin(a*1.74)*.46+.14*cos(t*4),[-2.71,1.91,-1.5][i]+.74*sin(a*1.4))
      node.rotation.y=cos(a)*1.45
      wings[0].rotation.z=-(wings[1].rotation.z=.57+.77*cos(t*18+i))
    }
  })
  return t=>{u.value=t;bugs.forEach(f=>f(t))}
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
        orb([0xff8275,0xffc642,0xfff3c2,0xff89a0][(i/3)%4],
          x+.084*sin(a),y+.084*cos(a),-2.31,.071,.094,.059,-a)
      }
      orb(0xffc032,x,y,-2.225,.068,.074,.06)
      orb(0x90cd48,x+.11,y-.11,-2.32,.063,.145,.041,.75)
    }
  })
  const chime=model(orb=>{
    orb(0xe67d41,0,.36,0,.25,.13,.25)
    orb(0xffe277,0,.31,0,.26,.048,.26)
    orb(0x623b36,0,.6,0,.022,.25,.022)
    for(let i=-1;i<=1;i++){
      orb(0x825639,i*.144,.1,.03,.01,.18,.012)
      orb(0x72d6c7,i*.144,-.08,.03,.043,.22+.046*i,.043)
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
      orb(0x60a84c,x,.12+y,0,.045,.192+y,.034,.25*sin(i))
      orb(0xc1e953,x+.075,.17+y,0,.043,.132,.054,-.61)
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
    orb(0xff7054,0,0,0,.175,.175,.175)
    orb(0xffe38c,0,0,0,.179,.179,.08)
    orb(0xffe38c,0,0,0,.08,.179,.179)
    orb(0x3bafaa,0,.156,0,.09,.036,.09)
    orb(0xfff6d6,-.069,.118,.093,.044,.042,.044)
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
