import * as T from 'three'
import {stream} from './landform.js'
import {responseGLSL} from './ecology.js'

// Bake polygonal desiccation cracks into the spare alpha channel. Keep
// displacements periodic but measure the nearest pair in unwrapped space,
// so that the cell on one side of a tile closes on the other side.
function crackPlate(){
  const random=stream(421),stamp=new Uint8Array(256*256)
  const offset=Float32Array.from({length:512},()=>.14+.72*random())
  for(let z=0;z<256;z++)for(let x=0;x<256;x++){
    const u=x/16,v=z/16,i=x>>4,j=z>>4
    let a=Infinity,b=Infinity
    for(let t=j-1;t<=j+1;t++)for(let r=i-1;r<=i+1;r++){
      const k=2*((t&15)*16+(r&15))
      const dx=u-r-offset[k],dz=v-t-offset[k+1],d=dx*dx+dz*dz
      if(d<a){b=a;a=d}
      else if(d<b)b=d
    }
    stamp[256*z+x]=Math.min(255,Math.round(485*(Math.sqrt(b)-Math.sqrt(a))))
  }
  return stamp
}
let cracks

// One locally generated tile supplies multiple scales of coloured earth,
// wind, broken pigment and the cloud field. Mesh colours are display RGB.
// Like the cached plate, this shader writes display values directly.
export function pigment(seed){
  const rnd=stream(seed),n=256,p=new Uint8Array(n*n*4)
  for(let i=0;i<p.length;i++)p[i]=rnd()*256
  cracks??=crackPlate()
  for(let i=0;i<cracks.length;i++)p[4*i+3]=cracks[i]
  const t=new T.DataTexture(p,n,n)
  t.minFilter=t.magFilter=T.LinearFilter
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.needsUpdate=true
  return t
}
export const atmosphereGLSL=`
uniform sampler2D grain;
uniform vec3 sun;
uniform vec2 climate,front;
uniform vec4 ecology;
vec3 dye(vec2 p){return texture2D(grain,(p+.5)/256.).rgb;}
vec3 swell(vec2 p){
  vec2 f=fract(p);
  return dye(floor(p)+f*f*(3.-2.*f));
}
vec3 horizon(vec3 ray){
  vec3 air=mix(vec3(.70,.555,.406),vec3(.98,.747,.449),pow(max(0.,dot(sun,ray)),3.));
  air=mix(air,vec3(.79,.452,.267),.9*smoothstep(.57,1.,ecology.w));
  return mix(air,vec3(.427,.486,.505),ecology.x);
}
float veil(float d){
  float thickness=.645+.57*ecology.w+1.39*ecology.x;
  return mix(1.-exp(-climate.x*thickness*(1.+.49*front.x)*max(d-4.,0.)*(.008+.00006*d)),1.,smoothstep(85.,122.,d));
}
vec3 mist(vec3 c,float d,vec3 ray){
  return mix(c,horizon(ray),veil(d));
}`
export function earthPaint(uniforms){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
    attribute vec4 pigment;
    varying vec4 tone;
    varying vec2 growth;
    varying vec3 point;
    ${responseGLSL}
    void main(){
      point=(modelMatrix*vec4(position,1.)).xyz;
      float bits=mod(pigment.b,8.);
      float soil=step(11.,pigment.a);
      tone=vec4((pigment.rgb+vec3(0.,0.,(3.5-bits)*soil))/255.,pigment.a);
      growth=response(mix(max(0.,pigment.a-3.),bits,soil)/7.);
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,fragmentShader:`
    varying vec3 point;
    varying vec4 tone;
    varying vec2 growth;
    uniform vec2 base;
    uniform mat4 solar;
    uniform sampler2D occluder;
    ${atmosphereGLSL}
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
      float rain=ecology.x,wet=growth.x,live=growth.y;
      float day=climate.y*(1.-.135*front.x-.19*rain);
      vec3 tint=mix(vec3(1.115,1.054,.953),vec3(.912,.991,1.074),rain);
      float incidence=max(dot(n,sun),0.);
      float sunlit=distance<49.?castLight(point):1.;
      float up=clamp(.48+.52*n.y,0.,1.);
      if(tone.w>11.){
        // Draw the long bends first. Texture coordinates and the sine
        // below complete whole cycles at the 1024 m origin wrap.
        vec3 ridge=swell(world*.25);
        float swellX=sin(world.x*.09817477+world.y*.049087385);
        float contour=world.y+8.5*swellX+.74*point.y;
        float plough=contour*3.92699082+world.x*.58904862+1.47*ridge.g;
        vec3 grit=dye(world*14.+ridge.gb*3.);
        vec3 stroke=dye(vec2(world.x*4.,contour*17.)+ridge.bg*3.+grit.bg*.39);
        vec3 sand=dye(world*vec2(60.,94.)+stroke.xy*.85);
        float dust=.32*ridge.r+.32*stroke.g+.22*grit.b+.14*sand.g;
        float row=sin(plough);
        float lip=smoothstep(.26,.72,row+.33*(stroke.r-.5));
        float furrow=1.-smoothstep(-.96,-.41,row);
        float field=smoothstep(.26,.63,ridge.g+.06*grit.b+.23*swellX);
        field*=smoothstep(.24,.58,point.y)*smoothstep(.63,.89,n.y);
        field*=1.-smoothstep(38.,77.,distance);
        float scuff=smoothstep(.64,.8,sand.g+.12*stroke.r);
        float stratum=sin(point.y*14.+grit.r+ridge.g*3.);
        float stone=1.-smoothstep(.52,.87,n.y);
        // Ground darkens as the pores fill. Green-up depends on the
        // established roots and young shoots, so it trails the storm.
        float meadow=smoothstep(.58,1.09,ridge.b+.31*grit.r+.37*live);
        float turf=live*(.36+.8*meadow)*(1.-stone);
        c=mix(c,vec3(.241,.331,.196)*(.68+.61*dust),min(1.,turf));
        c=mix(c,c*vec3(.92,.636,.549)*(.89+.22*stratum),stone);
        c*=.71+.47*dust+.11*smoothstep(.47,.56,dust);
        c+=field*(vec3(.091,.076,.052)*lip-vec3(.127,.117,.076)*furrow);
        c+=vec3(.10,.075,.042)*scuff*(1.-smoothstep(3.,11.,distance));
        c+=vec3(.172,.138,.092)*smoothstep(.67,.79,dust);
        c=mix(c,vec3(.133,.099,.089),.56*(1.-smoothstep(.014,.19,point.y)));
        if(distance<8.){
          vec2 clay=world*vec2(47.,51.)+ridge.bg*7.+grit.xy*.9;
          float seam=texture2D(grain,(clay+.5)/256.).a;
          float crack=1.-smoothstep(.075,.206,seam);
          float rim=1.-smoothstep(.04,.106,abs(seam-.231));
          float dry=(1.-wet)*(1.-live)*(1.-smoothstep(2.,8.,distance));
          c*=1.+(.115*rim-.48*crack)*dry*smoothstep(.18,.62,ridge.r+grit.b*.28);
        }
        float lane=(tone.w-132.)*.0625;
        float across=abs(lane+.075*(stroke.r-.5)+.154*(ridge.b-.5));
        float rut=abs(across-.776);
        if(across<2.48){
          vec3 chalk=mix(vec3(.42,.302,.212),vec3(.78,.677,.531),dust+.19);
          chalk*=1.-.38*(1.-smoothstep(.045,.182,rut));
          chalk+=.125*(1.-smoothstep(.008,.05,abs(rut-.17)));
          chalk*=.77+.41*dust;
          float middle=1.-.34*(1.-smoothstep(.09,.64,across));
          c=mix(c,chalk,middle*(1.-smoothstep(1.45,2.4,across+.31*(grit.r-.5))));
        }
        incidence=mix(incidence,.58,.22);
        c*=mix(vec3(.442,.552,.738),tint,(.246+incidence*.844)*sunlit);
        c*=.84+.26*up;
        float slick=clamp(wet+.38*rain,0.,1.);
        c*=mix(vec3(1.),vec3(.59,.618,.702),slick);
        // Thin pools collect in wheel ruts and flat clay pans. Grazing
        // reflections brighten as a lens approaches ground level.
        float hollow=1.-smoothstep(.046,.189,rut);
        float pan=smoothstep(.72,.92,slick+.28*hollow-.31*ridge.r+.064*stroke.g);
        pan*=smoothstep(.82,.99,n.y)*smoothstep(.1,.47,slick);
        vec3 reflection=mix(vec3(.497,.516,.499),vec3(.372,.409,.438),rain);
        c=mix(c,reflection,pan*(.21+.46*pow(1.-abs(dot(n,ray)),3.)));
      }else if(tone.w<1.5){
        vec2 face=vec2(world.x*.84375+world.y,-point.y);
        vec3 weather=dye(face*vec2(14.,4.));
        vec3 fleck=dye(face*vec2(31.,19.));
        float streak=.82+weather.g*.28+fleck.r*.14;
        c*=streak*mix(vec3(.68,.72,.81),tint,(.24+.76*incidence)*sunlit);
        c*=(.82+.32*up)*(1.-rain*.12);
      }else if(tone.w<2.5){
        // Flint facets on the cut bank catch the same low grazing light.
        c*=mix(vec3(.419,.491,.601),tint,sunlit*incidence)*(1.-wet*.22);
      }else{
        vec3 sage=vec3(.244,.333,.183)*(.57+.97*c.r);
        c=mix(c,sage,live);
        c*=1.-.29*wet-.07*rain;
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
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:true,
    vertexShader:`varying vec3 v;
      void main(){
        v=transpose(mat3(viewMatrix))*(inverse(projectionMatrix)*vec4(position.xy,1.,1.)).xyz;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      varying vec3 v;
      ${atmosphereGLSL}
      void main(){
        vec3 ray=normalize(v);
        float y=max(0.,ray.y);
        // Three silhouettes at different elevations. Hold the low bank
        // against the horizon, then rake light under a dark storm shelf.
        // Keeping the brush curves in ray space avoids an azimuth seam.
        vec2 bearing=ray.xz;
        vec2 p=bearing/(.62+.82*y)+front*.41;
        vec3 body=swell(p*vec2(2.8,5.4)+vec2(4.6,82.));
        vec3 roll=swell(p*vec2(6.2,11.)+.86*body.yz);
        float curl=sin(6.3*bearing.x+2.2*(bearing.y+1.)+2.1*front.y);
        // Where the weather front spreads, pull short curls out into
        // one long shelf. Keep both transitions continuous across tiles.
        float span=smoothstep(.003,.425,length(front));
        float fold=.255-.081*curl+.155*(body.r-.54)+.081*(roll.g-.47);
        float sweep=.276+.086*front.y-.063*bearing.x+.064*(body.r-.5);
        float shape=mix(fold,sweep,span*.697);
        float height=y-shape;
        // The longest strokes follow the roll of the cloud. A smaller
        // counterstroke breaks their edges without dissolving the masses.
        vec2 arc=vec2(p.x*1.08+p.y*.44,height+p.y*(.14-.126*span));
        vec3 wash=swell(arc*vec2(11.,34.)+roll.xz*(1.27-.76*span));
        vec3 drag=dye(arc*vec2(32.,128.)+wash.zy*2.7);
        vec3 tip=dye(arc*vec2(85.,419.)+drag.rg*1.59);
        float bristle=.091*(wash.b-.44)+.035*(drag.r-.55)+.018*(tip.b-.5);
        float wet=ecology.x,blow=smoothstep(.45,.98,ecology.w);
        float ridge=height+bristle+.151*wet;
        float shelf=smoothstep(-.035,.03,ridge);
        float lead=smoothstep(-.023,.002,ridge)*(1.-smoothstep(.004,.058,ridge));
        float glare=pow(max(0.,dot(ray,sun)),5.);
        float lit=clamp(.44+.32*curl+.41*glare,0.,1.);
        vec3 amber=horizon(ray);
        vec3 chalk=mix(vec3(1.,.842,.588),vec3(.531,.628,.637),wet);
        vec3 sky=mix(amber, mix(chalk,vec3(.47,.597,.63),smoothstep(.04,.39,y)),smoothstep(0.,.115,y));
        float mist=.079+.072*body.g+(.050*(roll.r-.4)-.035*curl)*(1.-.67*span);
        float wall=smoothstep(-.045,.016,mist-y+bristle*.49+blow*.127);
        vec3 earth=mix(amber,vec3(.75,.423,.248),.85*blow);
        earth*=.74+.27*roll.b+.14*wash.g;
        sky=mix(sky,earth,wall*(.48+.52*blow));
        float bank=.22*body.r+.42*body.g+.27*roll.r+.12*wash.b+.72*bristle;
        float darkness=smoothstep(.215,.694,bank+.15*wet+.07*min(1.,y*2.));
        vec3 slate=mix(vec3(.496,.554,.566),vec3(.097,.139,.172),darkness);
        slate=mix(slate,vec3(.359,.221,.172),wall*blow);
        vec3 cloud=mix(chalk*.87,slate,smoothstep(-.057,.13,ridge+.1*(roll.y-.5)));
        sky=mix(sky,cloud,shelf);
        sky+=lead*(.21+.58*lit)*(1.-.79*wet)*vec3(.477,.296,.147);
        sky+=vec3(.103,.075,.032)*glare;
        sky+=.061*(tip.g-.5)+.048*(drag.g-.5)+.096*(wash.g-.45);
        sky=mix(amber,sky,smoothstep(-.001,.073,y));
        gl_FragColor=vec4(sky*climate.y,1.);
      }`})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false;mesh.renderOrder=1000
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
