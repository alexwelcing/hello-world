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
export function shade(){
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){float d=length(v-.5);gl_FragColor=vec4(.085,.185,.073,.66*(1.-smoothstep(.03,.48,d)));}`})
  const shadow=new T.Mesh(new T.PlaneGeometry(1.57,.99),mat)
  shadow.rotation.x=-PI/2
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
