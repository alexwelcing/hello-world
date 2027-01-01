import * as T from 'three'

// Exact off-axis reprojection of colour and depth. At ordinary viewing
// distance, textured 3D terrain, structures and the sky render once. Water,
// moving silhouettes and dust keep their own depth and clocks.
export function plate(renderer,stage,{grain,base,breezeTime,sunlight,beamPaint}){
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),samples:2,minFilter:T.LinearFilter
  })
  const interior={value:false}
  const crop=new T.Vector4(),pixel=new T.Vector2()
  const mat=new T.ShaderMaterial({uniforms:{interior,grain,base,breezeTime,sunlight,beamPaint,rgb:{value:target.texture},z:{value:target.depthTexture},
    crop:{value:crop},pixel:{value:pixel}},vertexShader:`
    varying vec2 st;
    varying vec3 ray;
    uniform vec4 crop;
    void main(){
      st=crop.xy+(uv-.5)*crop.z;
      ray=transpose(mat3(viewMatrix))*(inverse(projectionMatrix)*vec4(position.xy,1.,1.)).xyz;
      gl_Position=vec4(position.xy,0.,1.);
    }`,fragmentShader:`
      varying vec2 st;
    varying vec3 ray;
      uniform bool interior;
      uniform vec2 pixel,base;
      uniform float breezeTime;
      uniform vec4 sunlight;
      uniform vec3 beamPaint;
      uniform sampler2D grain;
      uniform mat4 projectionMatrix;
      uniform sampler2D rgb,z;
      uniform vec4 crop;
      void main(){
        gl_FragDepth=texture2D(z,st).r;
        vec4 c=texture2D(rgb,st);
        if(interior){gl_FragColor=c;return;}
        if(crop.w>0.){
          vec2 d=pixel*vec2(1.2,.6);
          vec4 soft=texture2D(rgb,st+d)+texture2D(rgb,st-d);
          c=mix(c,soft*.5,crop.w*.48);
        }
        // Recover the same point under a moving crop. Broad gusts of
        // dust catch sun on the bank and darken the sky behind it.
        float depth=projectionMatrix[3][2]/(2.*gl_FragDepth-1.+projectionMatrix[2][2]);
        vec3 pos=cameraPosition+ray*min(depth,63.);
        vec2 flow=(pos.xz+base-vec2(1.18,.24)*breezeTime)/1024.;
        vec3 curtain=texture2D(grain,flow).rgb;
        float fog=smoothstep(8.,47.,depth);
        float edge=smoothstep(.29,.91,.72*curtain.r+.28*curtain.b);
        c.rgb*=1.+(.31-edge)*(.067+.082*fog);
        c.rgb+=beamPaint*.042*edge*fog*(1.-smoothstep(.02,.23,ray.y));
        // Animated light shafts over the stationary plate. Express each
        // wave in whole cycles over 1024m, including the time offset.
        vec2 q=(pos.xz+base-vec2(sunlight.w,0.))*.006135923;
        float band=sin(dot(q,vec2(12.,5.))+sin(q.y*9.));
        float mass=sin(dot(q,vec2(5.,-9.)))+.86*band+.18*(curtain.b-.5);
        float shade=smoothstep(-.32,1.18,mass);
        float skyEdge=1.-smoothstep(40.,63.,depth);
        c.rgb*=1.+(.062-shade*vec3(.242,.204,.112))*skyEdge*sunlight.x;
        gl_FragColor=c;
      }`})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false;quad.renderOrder=-1000
  stage.add(quad)
  let moving,doorway,low=false,width=1,height=1,dirty=true,bakes=0
  // The frame interval immediately *after* a stationary repaint includes
  // its GPU fence wait. Require two misses before reducing the next print.
  // Keep this budget independent of the travelling and indoor targets.
  let measure=false,misses=0,compact=false
  const limited=()=>low||misses===2
  const last=new T.Matrix4(),lens=new T.Matrix4()
  function resize(w,h,tier){
    width=w;height=h;low=tier;moving=null;misses=0;measure=false
  }
  // Motion has its own quality budget. Recover the high resolution,
  // multisampled plate on release even after expensive travelling frames.
  let pressure=0,over=0,headroom=0,source,lastOpen
  // The two opaque passes share depth. Clearing the second pass would
  // put the stove in front of the facade or erase the view outside.
  function draw(background,camera,gate){
    renderer.setRenderTarget(target)
    if(!gate){
      renderer.render(background,camera)
      renderer.setRenderTarget(null)
      return
    }
    const auto=renderer.autoClear
    renderer.autoClear=false
    renderer.clear()
    const through=gate.inside?background:gate.backdrop
    const full=gate.inside?gate.backdrop:background
    renderer.render(full,camera)
    if(gate.visible){
      const {x,y,z,w}=gate.rect
      const W=target.width,H=target.height
      const a=Math.max(0,Math.floor(x*W)-2),b=Math.max(0,Math.floor(y*H)-2)
      target.scissor.set(a,b,Math.min(W,Math.ceil(z*W)+2)-a,Math.min(H,Math.ceil(w*H)+2)-b)
      target.scissorTest=true
      renderer.setRenderTarget(target)
      renderer.render(through,camera)
      target.scissorTest=false
      target.scissor.set(0,0,W,H)
      renderer.setRenderTarget(target)
    }
    renderer.autoClear=auto
    renderer.setRenderTarget(null)
  }
  function bake(background,view,dt,gate,threshold=false){
    if(measure&&!gate&&!view.moving&&dt>0&&dt<=.1&&misses<2)
      misses=dt>.068?misses+1:0
    measure=false
    const next=gate?.backdrop||background
    const indoors=!!gate?.inside
    if(next!==source||interior.value!==indoors||gate?.open!==lastOpen){
      if(next!==source)moving=null
      source=next;interior.value=indoors;lastOpen=gate?.open
      dirty=true
    }
    // A slow frame can be shader compilation. Only sustained pressure
    // changes the travelling target. Restoration is deliberately slower.
    if(view.moving){
      over=dt>(pressure?.046:.038)?Math.min(over+1,4):Math.max(0,over-1)
      headroom=dt<.036?headroom+1:0
      if(over>=3&&pressure<2){pressure++;over=0;moving=null}
      if(headroom>=48&&pressure){pressure--;headroom=0;moving=null}
    }
    const camera=view.wide
    // A paused open door is often only a few frames long. Avoid a
    // supersampled resolve while the hand-off to the next shot is live.
    // Recover print resolution for the stationary, closed hearth.
    const passage=threshold||!!gate&&(!gate.inside||gate.open>0)
    // Resize on a required repaint only. Avoid introducing a new pass
    // just to switch tiers or churning allocations between weather ticks.
    const lightPrint=!gate&&!passage&&!view.moving&&limited()
    if(view.moving!==moving||doorway!==passage||dirty&&compact!==lightPrint){
      compact=lightPrint
      doorway=passage
      moving=view.moving
      const cap=pressure===2?90000:low||pressure?152000:310000
      const active=gate?[286000,134000,86000][low?2:pressure]:cap
      const budget=moving?active:passage?(pressure||low?236000:510000):low||compact?630000:1840000
      // A large MSAA resolve at the first still frame can stall a
      // constrained phone. Keep a fine single-sample plate there.
      const strained=indoors&&pressure===2
      const k=Math.min(moving||passage?1:compact?1.05:strained?1.13:1.35,Math.sqrt(budget/(width*height)))
      const w=Math.max(2,Math.round(k*width)),h=Math.max(2,Math.round(k*height))
      const samples=moving||low||compact||passage||strained?0:2
      if(target.samples!==samples)target.dispose()
      target.samples=samples
      target.setSize(w,h)
      pixel.set(1/w,1/h)
      dirty=true
    }
    if(dirty||!last.equals(camera.matrixWorld)||!lens.equals(camera.projectionMatrix)){
      measure=!gate&&!moving&&!passage&&!limited()&&bakes>0
      draw(background,camera,gate)
      last.copy(camera.matrixWorld)
      lens.copy(camera.projectionMatrix)
      bakes++;dirty=false
    }
    view.crop(crop)
  }
  return {receiver:{depth:target.depthTexture,colour:target.texture,crop},bake,resize,limited,invalidate:()=>{dirty=true},stats:()=>({bakes,compact,pressured:pressure>0,pressure,plate:[target.width,target.height]})}
}
