import * as T from 'three'

const {abs,max,min,exp}=Math
const limit=(x,b)=>max(-b,min(b,x))
const smooth=t=>t*t*(3-2*t)

// Orthographic dolly and tracking without a second scene render. Keep a
// wider frame, including depth, so a crop in the image plane exactly matches
// the projection of animated objects, even in front of overlapping foliage.
// The backdrop gets a softer focus on portrait shots, never the active rig.
export function createFraming(renderer,shore,camera,scene){
  // The cached pass already encodes display RGB. Keep the bytes in RGBA8
  // and avoid a decode and re-encode for every pixel on every frame.
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),samples:2,
    minFilter:T.LinearMipmapNearestFilter,generateMipmaps:true
  })
  const crop=new T.Vector4(.5,.5,1,0)
  const mat=new T.ShaderMaterial({
    uniforms:{rgb:{value:target.texture},z:{value:target.depthTexture},crop:{value:crop}},
    vertexShader:`varying vec2 st;
      uniform vec4 crop;
      void main(){
        st=crop.xy+(uv-.5)*crop.z;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D rgb,z;
      uniform vec4 crop;
      void main(){
        gl_FragDepth=texture2D(z,st).r;
        gl_FragColor=textureLod(rgb,st,0.);
        if(crop.w>0.)gl_FragColor=mix(gl_FragColor,textureLod(rgb,st,1.),crop.w*.42);
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  quad.renderOrder=-1000
  scene.add(quad)
  let aspect=1,width=1,height=1,viewWidth=1,x=0,y=0
  let watching=false,elapsed=0,favourite=0,prevMode=0
  const focus=new T.Vector3()
  function set(cx,cy,span){
    viewWidth=span
    const left=(width-span)/2
    x=limit(cx,left)
    y=limit(cy,left/aspect)
    camera.left=x-span*.5
    camera.right=x+span*.5
    camera.top=y+span*.5/aspect
    camera.bottom=y-span*.5/aspect
    camera.updateProjectionMatrix()
    crop.set(.5+x/width,.5+y/height,span/width,0)
  }
  function resize(w,h,low){
    aspect=w/h
    width=max(5.72,5.1*aspect)
    height=width/aspect
    camera.position.set(0,14,18)
    camera.lookAt(0,aspect<.72?.51:.42,0)
    set(0,0,width)
    camera.updateMatrixWorld()
    target.samples=low?0:2
    // Higher density for the static plates. The cap also bounds the memory
    // of the color, multisample, mip and depth attachments on large screens.
    const k=min(1.24,Math.sqrt((low?790000:2250000)/(w*h)))
    target.setSize(Math.max(2,Math.round(w*k)),Math.max(2,Math.round(h*k)))
    renderer.setRenderTarget(target)
    renderer.render(shore,camera)
    renderer.setRenderTarget(null)
    prevMode=-1
  }
  const pick=i=>{favourite=i}
  function watch(v){watching=v;elapsed=0}
  function update(s,actors,dt,reduced){
    const a=actors[0].root.position,b=actors[1].root.position
    const center=(a.x+b.x)*.5
    // Bounds include horns, dorsal fins and the trailing tail.
    const widthForPair=min(width,max(4.55,4.76*aspect,abs(b.x-a.x)+2.22))
    const pairX=limit(center,(width-widthForPair)*.5)
    const pairY=aspect>.9?0:.115
    let w=widthForPair,cx=pairX,cy=pairY
    const busy=s[4]!==0&&s[4]!==8||s[78]===23||s[78]>=46
    const single=watching&&!busy&&!reduced
    if(single){
      elapsed+=dt
      // A soft cut back to the pair separates each resident's close-up.
      const hold=elapsed%12
      const blend=smooth(min(1,hold/1.95,(12-hold)/1.95))
      const i=s[78]?s[69]:(favourite+Math.floor(elapsed/12))%2
      focus.copy(actors[i].root.position)
      focus.y+=.78
      focus.applyMatrix4(camera.matrixWorldInverse)
      w+=blend*(max(2.49,2.91*aspect)-w)
      cx+=blend*(focus.x+.068*(i?-1:1)-cx)
      cy+=blend*(focus.y-cy)
    }else elapsed=0
    const snap=prevMode<0||reduced||prevMode&&!watching
    const k=snap?1:1-exp(-dt*(busy?8:5))
    set(x+(cx-x)*k,y+(cy-y)*k,viewWidth+(w-viewWidth)*k)
    crop.w=smooth(min(1,max(0,(.72-viewWidth/width)*4)))
    prevMode=watching?1:0
    return viewWidth
  }
  return {resize,watch,pick,update,get span(){return viewWidth}}
}
