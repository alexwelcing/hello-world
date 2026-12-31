import * as T from 'three'
import {stream} from './landform.js'

// One locally generated tile supplies multiple scales of coloured earth,
// wind, broken pigment and the cloud field. Mesh colours are display RGB.
// Like the cached plate, this shader writes display values directly.
export function pigment(seed){
  const rnd=stream(seed),n=256,p=new Uint8Array(n*n*4)
  for(let i=0;i<p.length;i++)p[i]=rnd()*256
  const t=new T.DataTexture(p,n,n)
  t.minFilter=t.magFilter=T.LinearFilter
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.needsUpdate=true
  return t
}
const noise=`
uniform sampler2D grain;
uniform vec3 sun;
uniform vec2 climate,front;
vec3 dye(vec2 p){return texture2D(grain,(p+.5)/256.).rgb;}
vec3 swell(vec2 p){
  vec2 f=fract(p);
  return dye(floor(p)+f*f*(3.-2.*f));
}
float veil(float d){
  return mix(1.-exp(-climate.x*(1.+.49*front.x)*max(d-4.,0.)*(.008+.00006*d)),1.,smoothstep(85.,122.,d));
}
vec3 mist(vec3 c,float d,vec3 ray){
  float dust=veil(d);
  vec3 haze=mix(vec3(.64,.563,.449),vec3(.926,.744,.515),pow(max(0.,dot(sun,ray)),3.));
  return mix(c,haze,dust);
}`
export function earthPaint(uniforms){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
    attribute vec4 pigment;
    varying vec4 tone;
    varying vec3 point;
    void main(){
      point=(modelMatrix*vec4(position,1.)).xyz;
      tone=vec4(pigment.rgb/255.,pigment.a);
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,fragmentShader:`
    varying vec3 point;
    varying vec4 tone;
    uniform vec2 base;
    uniform mat4 solar;
    uniform sampler2D occluder;
    ${noise}
    float castLight(vec3 pos){
      vec3 p=(solar*vec4(pos,1.)).xyz*.5+.5;
      float center=max(abs(p.x-.5),abs(p.y-.5));
      if(center>.50)return 1.;
      vec2 u=vec2(.00057,.00024);
      float s=step(p.z-.00116,texture2D(occluder,p.xy+u).r)
         +step(p.z-.00116,texture2D(occluder,p.xy-u).r)
         +step(p.z-.00116,texture2D(occluder,p.xy+vec2(u.y,-u.x)).r)
         +step(p.z-.00116,texture2D(occluder,p.xy-vec2(u.y,-u.x)).r);
      return mix(s*.25,1.,smoothstep(.43,.5,center));
    }
    void main(){
      vec3 delta=point-cameraPosition;
      float distance=length(delta);
      vec3 ray=normalize(delta);
      vec3 n=normalize(cross(dFdx(point),dFdy(point)));
      vec3 c=tone.rgb;
      vec2 world=point.xz+base;
      float day=climate.y*(1.-.135*front.x);
      vec3 tint=vec3(1.115,1.054,.953);
      float incidence=max(dot(n,sun),0.);
      float sunlit=distance<49.?castLight(point):1.;
      float up=clamp(.48+.52*n.y,0.,1.);
      if(tone.w>3.){
        // Crosswind streaks run through fields and stop at the cut bank.
        vec3 ridge=swell(world*.25);
        vec3 grit=dye(world*14.+ridge.gb*3.);
        vec3 stroke=dye(world*vec2(5.,28.)+ridge.bg*5.+grit.bg*.48);
        vec3 sand=dye(world*vec2(60.,94.)+stroke.xy*.85);
        float field=smoothstep(.56,.72,ridge.g+.27*grit.b);
        float dust=.31*ridge.r+.23*stroke.g+.31*grit.b+.15*sand.g;
        float row=sin(world.y*4.90873852+world.x*1.47262156+2.75*ridge.g);
        float scuff=smoothstep(.67,.8,sand.g+.12*stroke.r);
        float stratum=sin(point.y*19.+grit.r*2.+ridge.g*3.);
        float stone=1.-smoothstep(.61,.88,n.y);
        c=mix(c,c*vec3(.84,.71,.68)*(.94+.15*stratum),stone);
        c+=vec3(.058,.048,.035)*scuff*(1.-smoothstep(3.,13.,distance));
        c*=.54+.85*dust+.14*row*field;
        c+=vec3(.15,.128,.081)*smoothstep(.68,.86,dust);
        c=mix(c,vec3(.19,.135,.10),.48*(1.-smoothstep(.014,.19,point.y)));
        float lane=(tone.w-132.)*.0625;
        float across=abs(lane+.075*(stroke.r-.5)+.154*(ridge.b-.5));
        if(across<2.48){
          vec3 chalk=mix(vec3(.42,.302,.212),vec3(.78,.677,.531),dust+.19);
          float rut=abs(across-.776);
          chalk*=1.-.38*(1.-smoothstep(.045,.182,rut));
          chalk+=.125*(1.-smoothstep(.008,.05,abs(rut-.17)));
          chalk*=.77+.41*dust;
          float middle=1.-.34*(1.-smoothstep(.09,.64,across));
          c=mix(c,chalk,middle*(1.-smoothstep(1.45,2.4,across+.31*(grit.r-.5))));
        }
        incidence=mix(incidence,.58,.33);
        c*=mix(vec3(.66,.71,.81),tint,(.47+incidence*.54)*sunlit);
        c*=.84+.26*up;
      }else if(tone.w<1.5){
        vec2 face=vec2(world.x*.84375+world.y,-point.y);
        vec3 weather=dye(face*vec2(14.,4.));
        vec3 fleck=dye(face*vec2(31.,19.));
        float streak=.82+weather.g*.28+fleck.r*.14;
        c*=streak*mix(vec3(.68,.72,.81),tint,(.24+.76*incidence)*sunlit);
        c*=.82+.32*up;
      }else{
        float back=pow(max(dot(ray,sun),0.),4.);
        c*=mix(vec3(.51,.52,.56),tint,.79*sunlit);
        c+=vec3(.24,.18,.067)*back*sunlit;
      }
      c=mix(c,c*vec3(.67,.707,.759),smoothstep(23.,80.,distance)*.56);
      c=mix(c,c*day,.78);
      gl_FragColor=vec4(mist(c,distance,ray),1.);
    }`})
}

export function storm(uniforms){
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec3 v;
      void main(){
        v=transpose(mat3(viewMatrix))*(inverse(projectionMatrix)*vec4(position.xy,1.,1.)).xyz;
        gl_Position=vec4(position.xy,.99999,1.);
      }`,
    fragmentShader:`
      varying vec3 v;
      ${noise}
      void main(){
        vec3 ray=normalize(v);
        float y=max(0.,ray.y);
        // Ink-dark westerly clouds fray into a thin, bright horizon.
        vec2 p=ray.xz/(.33+y);
        p=p*vec2(2.9,4.78)+vec2(6.7,51.)+front*1.87;
        vec3 a=swell(p*.71);
        vec3 b=swell(p*1.77+a.yz*1.72);
        vec3 d=swell(p*4.8+b.xy*1.67);
        vec3 g=swell(p*12.+d.yz*1.86);
        vec3 f=dye(p*vec2(24.,41.)+d.xy*3.);
        float mass=.114*front.x+.406*a.r+.26*b.b+.18*d.r+.083*g.r+.047*f.r;
        float broken=smoothstep(.28,.66,mass);
        float edge=smoothstep(.42,.625,mass);
        float light=pow(max(0.,dot(ray,sun)),6.);
        vec3 air=mix(vec3(.929,.75,.52),vec3(.25,.345,.37),smoothstep(.016,.52,y));
        vec3 clouds=mix(vec3(.76,.693,.586),vec3(.163,.178,.196),broken);
        clouds+=.115*(b.g-.55)+.064*(d.g-.5)+.038*(f.b-.5);
        clouds+=vec3(.25,.192,.122)*light*(1.-edge);
        vec3 sky=mix(air,clouds,.48+.5*smoothstep(.23,.46,mass));
        float rim=exp(-y*5.9);
        sky+=vec3(.39,.286,.132)*rim*(1.-edge*.78);
        float horizon=smoothstep(.0,.102,ray.y+.023*(d.r-.5));
        vec3 dust=mix(vec3(.64,.563,.449),vec3(.926,.744,.515),pow(max(0.,dot(sun,ray)),3.));
        sky=mix(dust,sky,horizon);
        sky+=vec3(.214,.172,.083)*light*(.54+rim)*horizon;
        gl_FragColor=vec4(sky*climate.y,1.);
      }`})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false;mesh.renderOrder=-1000
  return mesh
}

// Shadow depth is shared by terrain, rushes and structures. It is rebuilt
// only after replacing a nearby tile, changing the light or restoring WebGL.
export function shadowField(renderer,scene,uniforms){
  const target=new T.WebGLRenderTarget(1024,1024,{depthTexture:new T.DepthTexture(1024,1024)})
  const camera=new T.OrthographicCamera(-36,36,36,-36,.1,141)
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide})
  uniforms.occluder.value=target.depthTexture
  return ()=>{
    camera.position.copy(uniforms.sun.value).multiplyScalar(70)
    camera.lookAt(0,0,0)
    camera.updateMatrixWorld()
    uniforms.solar.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    scene.overrideMaterial=depth
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    scene.overrideMaterial=null
    renderer.setRenderTarget(null)
  }
}
