import * as T from 'three'
import {stream} from './landform.js'

// Both effects move in metres, in a volume centered on the lens. Periodic
// offsets, rather than a simulation restart, keep them stable across cells.
export function windLayer(stage,view,uniforms){
  const phase={value:0},rand=stream(236)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:3*217},()=>rand()),3))
  const tint=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{phase,base:uniforms.base,
      beamPaint:uniforms.beamPaint,sunlight:uniforms.sunlight},
    vertexShader:`uniform float phase;uniform vec2 base;varying float a;
    void main(){
      vec3 w=cameraPosition+vec3(base.x,0.,base.y);
      vec3 p=position*vec3(16.,4.,16.);
      p.x+=phase*(.35+.6*position.y);
      p.y+=sin(.71*phase+position.x*38.)*.21;
      p.z+=.37*sin(.43*phase+position.y*16.);
      vec3 d=mod(p-w+vec3(8.,2.,8.),vec3(16.,4.,16.))-vec3(8.,2.,8.);
      a=.53*(1.-smoothstep(3.,7.5,length(d)))*(1.-smoothstep(1.4,2.,abs(d.y)));
      gl_PointSize=1.5+position.y*3.;
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+d,1.);}`,
    fragmentShader:`varying float a;
      uniform vec3 beamPaint;
      uniform vec4 sunlight;
      void main(){
      float m=length((gl_PointCoord-.5)*vec2(.84,1.32));
      gl_FragColor=vec4(beamPaint*vec3(.86,.80,.72),a*(.34+.76*sunlight.x)*(1.-smoothstep(0.,.5,m)));}`})
  const dust=new T.Points(geometry,tint)
  dust.frustumCulled=false
  stage.add(dust)

  // A single strip per wing, hinged at the shoulder with a distal bend.
  const n=9,flock=new T.BufferGeometry(),poses=[]
  const xyz=new T.BufferAttribute(new Float32Array(n*18*3),3)
  flock.setAttribute('position',xyz.setUsage(T.DynamicDrawUsage))
  for(let i=0;i<n;i++)poses.push([rand()*1.33+1,rand()*2.8,rand()*8,rand()*5])
  const birds=new T.Mesh(flock,new T.MeshBasicMaterial({color:0x453a31,side:T.DoubleSide}))
  birds.frustumCulled=false
  stage.add(birds)
  return (dt,speed)=>{
    const t=phase.value+=dt*speed
    let k=0
    const lens=view.wide.position
    birds.position.set(lens.x,lens.y,lens.z)
    for(let i=0;i<n;i++){
      const [size,h,b,c]=poses[i],a=.113*t-.31+i*.035+.12*Math.sin(.53*t+c)
      const radius=31+b
      const X=radius*Math.sin(a),Z=-radius*Math.cos(a),Y=5.83+h+.73*Math.sin(t*.94+b)
      const ca=Math.cos(a),sa=Math.sin(a)
      const point=(u,v,w)=>xyz.setXYZ(k++,X+size*(ca*u-sa*w),Y+size*v,Z+size*(sa*u+ca*w))
      const stroke=9.1*t+i*3.14
      const beat=.45+.53*Math.sin(t*1.1+c)
      const elbow=.04+.12*beat*Math.cos(stroke)
      for(const s of [-1,1]){
        point(-.13,0,0);point(.14,0,0);point(.014,elbow,.21*s)
        point(.14,0,0);point(.129,elbow,.21*s);point(.014,elbow,.21*s)
        point(.014,elbow,.21*s);point(.129,elbow,.21*s);point(-.058,elbow+.21*beat*Math.cos(stroke-.8),.44*s)
      }
    }
    xyz.needsUpdate=true
  }
}
