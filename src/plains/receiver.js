// The cached depth stores the solid, static world. Render a bounded
// volume, recover the visible surface and let the final depth test stop
// the shadow at any opaque actor in front. Cropping changes lookup UVs
// but leaves depth and the camera's near and far planes intact.
import * as T from 'three'

export const projectReceiver=`
  uniform mat4 toLocal;
  uniform vec4 crop;
  uniform sampler2D surfaceZ;
  uniform vec2 screenScale;
  vec3 surface(){
    vec2 screen=gl_FragCoord.xy*screenScale;
    float z=texture2D(surfaceZ,crop.xy+(screen-.5)*crop.z).r;
    vec4 q=toLocal*vec4(2.*screen-1.,2.*z-1.,1.);
    gl_FragDepth=max(0.,z-.000001);
    return q.xyz/q.w;
  }`

export function bindReceiver(mesh,plate){
  const uniforms=mesh.material.uniforms
  uniforms.crop={value:plate.crop}
  uniforms.surfaceZ={value:plate.depth}
  uniforms.toLocal={value:new T.Matrix4()}
  uniforms.screenScale={value:new T.Vector2()}
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    uniforms.toLocal.value.copy(mesh.matrixWorld).invert().multiply(camera.matrixWorld)
      .multiply(camera.projectionMatrixInverse)
    const d=renderer.getDrawingBufferSize(uniforms.screenScale.value)
    d.set(1/d.x,1/d.y)
  }
}
