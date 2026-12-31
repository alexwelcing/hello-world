import * as T from 'three'
import {Patch,TAU} from './habitat-shapes.js'
import {shade} from './props.js'
const {sin,cos,hypot,max}=Math

const spots=[
  [[-2.04,1.08],[5.8,-1.38],[-6.62,3.81]],
  [[2.11,1.16],[-5.84,-1.42],[4.87,6.16]],
  [[-2.14,.89],[4.88,-3.23],[-6.16,2.89]]
]

function prize(uniforms){
  const b=new Patch()
  // Five pointed star with faceted sides, raised gold rim and inset heart.
  for (const [z,k,c] of [[-.14,0,0xffb632],[-.075,.89,0xff9c00],[-.043,1,0xd7640a],
    [.043,1,0xda7107],[.066,.952,0xfffcad],[.097,.803,0xffdf4e],[.117,.612,0xffac03],[.171,0,0xfff865]]) {
    const start=b.wind.length
    for(let i=0;i<10;i++){
      const a=TAU*i/10,r=k*(i%2?.224:.417)
      b.v(r*sin(a),r*cos(a),z,c,1-.122*sin(a)+.072*cos(a))
    }
    if(start)b.stitch(start,10)
  }
  return b.mesh(uniforms)
}

// Snap each location to an actual path endpoint. A treasure can never end
// up in a disconnected pocket of land as a result of a new obstacle.
export function createTreasure(scene,uniforms,mode,route,home){
  const gem=prize(uniforms)
  const aura=new T.Mesh(new T.PlaneGeometry(1.8,1.8),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`varying vec2 p;
      void main(){
        p=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,fragmentShader:`varying vec2 p; uniform float time;
      void main(){
        float a=smoothstep(0.,1.,max(0.,1.-length(p)*2.));
        float glint=0.;
        for(int j=0;j<3;j++){
          float f=time*1.56+float(j)*2.0944;
          vec2 q=abs(p-vec2(cos(f),sin(f))*.273);
          glint+=max(0.,1.-pow(sqrt(q.x)+sqrt(q.y),2.)*14.)*(.6+.4*cos(f*4.));
        }
        gl_FragColor=vec4(vec3(1.,.75,.22),.62*a+2.1*glint);
      }`}))
  const pickups=spots[mode-1].map(([x,z],index)=>{
    const p=route(home,x,z).at(-1),star=gem.clone(),shadow=shade(),halo=aura.clone()
    shadow.position.copy(p)
    shadow.position.y+=.047
    shadow.scale.setScalar(.55)
    scene.add(star,shadow,halo)
    return {id:(mode-1)*3+index,p,star,shadow,halo}
  })
  let cursor=0
  const screen=new T.Vector3()
  function seek(){
    for(let i=0;i<3;i++){
      const pick=pickups[cursor++%3]
      if(pick.star.visible)return pick.p
    }
  }
  function hit(x,y,camera,w,h,scale){
    for(const pick of pickups) {
      if(!pick.star.visible)continue
      screen.copy(pick.star.position).project(camera)
      if(screen.z<1&&hypot(x-w*(1+screen.x)/2,y-h*(1-screen.y)/2)<max(25,scale*.56))
        return pick
    }
  }
  function update(t,s){
    for(const {id,p,star,shadow,halo} of pickups) {
      star.visible=shadow.visible=halo.visible=!(s[114]&(1<<id))
      if(!star.visible)continue
      const f=t*1.78+id*.61
      star.position.copy(p)
      star.position.y+=.81+.111*sin(f*1.37)
      star.rotation.set(-.54,f-.78*sin(2*f),.094*sin(f))
      halo.rotation.x=-.54
      halo.position.copy(star.position)
      halo.position.z+=.13
      halo.scale.setScalar(.96+.12*cos(f*1.72))
    }
  }
  return {update,hit,seek}
}
