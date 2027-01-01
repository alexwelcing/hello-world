// Project directly onto the cached world depth. A flat painted oval
// floats on the steps or sinks into the ruts when the road climbs.
import * as T from 'three'
import {bindReceiver,projectReceiver} from '../plains/receiver.js'

export function contact(plate){
  const ray=new T.Vector2()
  const uniforms={ray:{value:ray},power:{value:0},height:{value:1}}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.BackSide,uniforms,
    vertexShader:`
      uniform vec2 ray;
      void main(){
        vec3 p=position;
        // Enclose the swept shadow on both uphill and downhill grades.
        p.xz+=ray*(.86-p.y)+abs(ray)*p.xz*.82;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${projectReceiver}
      uniform vec2 ray;
      uniform float power,height;
      void main(){
        vec3 p=surface();
        if(abs(p.y)>.65)discard;
        vec2 v=p.xz+ray*p.y;
        float along=clamp(dot(v,ray)/max(.0001,dot(ray,ray)),.22,height);
        float shade=1.-smoothstep(.16,.57+along*.056,length(v-ray*along));
        float contact=(1.-smoothstep(.13,.69,length(p.xz)))*(1.-smoothstep(.065,.39,abs(p.y)));
        gl_FragColor=vec4(.079,.048,.041,max(.63*contact,power*shade));
      }`
  })
  const mesh=new T.Mesh(new T.BoxGeometry(2.12,1.33,2.12),material)
  mesh.frustumCulled=false
  bindReceiver(mesh,plate)
  mesh.userData.fit=(pose,light)=>{
    const [a,b,c]=light.sun
    ray.set(-a,-c).multiplyScalar(1/Math.max(.59,b))
    uniforms.power.value=light.direct*(pose.place==='switch'?.21:.48)
    uniforms.height.value=pose.action==='rest'?1.24:1.72
  }
  return mesh
}
