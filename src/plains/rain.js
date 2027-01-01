import * as T from 'three'
import {stream} from './landform.js'

// The drop field repeats over 32 metres, a divisor of the floating-origin
// wrap. Its phase follows the saved clock, including on a return visit.
// One draw during rain. Opaque scene depth occludes strokes behind roofs.
export function precipitate(stage,uniforms){
  const max=2800,rnd=stream(2071),values=new Float32Array(max*4)
  for(let i=0;i<values.length;i++)values[i]=rnd()
  const geometry=new T.InstancedBufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
  geometry.setAttribute('drop',new T.InstancedBufferAttribute(values,4))
  geometry.setIndex([0,1,2,2,1,3])
  const phase={value:0}
  const mat=new T.ShaderMaterial({uniforms:{phase,ecology:uniforms.ecology,base:uniforms.base,skyPaint:uniforms.skyPaint},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float phase;
      uniform vec2 base;
      uniform vec4 ecology;
      attribute vec4 drop;
      varying vec2 wet;
      void main(){
        // Integer turns around the volume make the short phase wrap exact.
        vec3 rate=vec3(3.+floor(drop.w*2.),-12.-floor(drop.w*7.),1.)/32.;
        vec3 center=cameraPosition+vec3(base.x,0.,base.y);
        vec3 delta=32.*(fract(drop.xyz+phase*rate-center/32.)-.5);
        float d=length(delta);
        vec3 ray=delta-rate*(.33+.26*drop.w)*position.y;
        vec4 p=viewMatrix*vec4(cameraPosition+ray,1.);
        p.x+=position.x*(.003+.00079*d);
        gl_Position=projectionMatrix*p;
        float edge=smoothstep(.96,2.3,d)*(1.-smoothstep(11.,16.,d));
        wet=vec2(position.x,edge*(1.-.87*position.y)*(.11+.25*drop.w)*ecology.x);
      }`,
    fragmentShader:`
      varying vec2 wet;
      uniform vec3 skyPaint;
      void main(){
        gl_FragColor=vec4(skyPaint*vec3(1.28,1.16,1.06),wet.y*(1.-abs(wet.x)));
      }`})
  const field=new T.Mesh(geometry,mat)
  field.name='Rain'
  field.frustumCulled=false
  field.visible=false
  stage.add(field)
  return (seconds,reduced)=>{
    const rain=uniforms.ecology.value.x
    field.visible=!reduced&&rain>.025
    geometry.instanceCount=Math.ceil(max*rain)
    phase.value=seconds%32
  }
}
