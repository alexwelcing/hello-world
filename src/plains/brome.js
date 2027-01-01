import * as T from 'three'
import {SIZE,noise} from './landform.js'
import {batch,blend} from './mesh.js'
import {road} from './lines.js'
import {clearings} from './settlement.js'
import {retention,encode,responseGLSL} from './ecology.js'

// Thin seed heads and the first row of cordgrass move independently of the
// cached field. The fourth byte stores the height of a point above its root.
export function seedHeads(world,i,j){
  const X=i*SIZE,Z=j*SIZE,m=batch(X,Z),rnd=world.random(i,j,177)
  const cleared=clearings(world,i,j)
  function clump(x,z,h,count,plume){
    if(cleared(x,z))return
    const r=world.row(x,z),survey=world.drainageAt(x,z,r)
    const y=world.surface(x,z,r,survey)-.048
    const storage=retention(survey,world.exposure(x,z))
    const shade=blend(0x301f1d,0x66422a,rnd()),gold=blend(0xb97227,0xf9dd94,rnd())
    const chaff=plume?blend(gold,0xffe5af,.42):gold
    for(let k=0;k<count;k++){
      const w=(.006+rnd()*.015)*(plume?.67:1)
      const a=rnd()*6.283,dx=Math.cos(a),dz=Math.sin(a)
      const radius=rnd()*.084,l=h*(.48+.6*rnd())
      const lean=plume?.16:.65
      const spread=l*lean*(.23+.77*rnd())
      function point(t,r,lit,tip=gold){
        // The long outer leaf bows. Short inner blades stay upright.
        const run=radius+spread*t*t
        const arc=plume?.026:l>h*.8?.18:.082
        return m.point([x+dx*run+dz*r+l*.225*t*t,y+l*(t-arc*t*t*t),z+dz*run-dx*r],
          encode(blend(shade,tip,lit),storage),Math.min(255,Math.round(t*l*210)))
      }
      const a0=point(0,-w,0),b0=point(0,w,0),a1=point(.54,-w*.73,.82),b1=point(.54,w*.73,.32)
      m.indices.push(a0,b0,b1,a0,b1,a1)
      if(plume&&k%2===0){
        // Alternate the hulls up the stem. Each tapers into its own awn.
        // The root of each pair shares an edge with the previous pair so
        // gusts cannot tear the seed head away from its stalk.
        let left=point(.722,-w*.51,.44),right=point(.722,w*.51,.58)
        m.indices.push(a1,b1,right,a1,right,left)
        for(let n=0;n<4;n++){
          const t=.79+n*.062,s=n%2?1:-1
          const width=w*(3.7-.49*n)
          const barb=point(t+.089,s*width,.82+rnd()*.18,chaff)
          const next=point(t+.041,s*w*.64,.49+rnd()*.29,chaff)
          m.indices.push(left,right,next,s<0?left:right,next,barb)
          if(s<0)left=next
          else right=next
        }
      }else m.indices.push(a1,b1,point(1,0,1))
    }
  }
  for(let k=0;k<223;k++){
    const x=X+(rnd()-.5)*SIZE,z=Z+(rnd()-.5)*SIZE
    const [c,w]=world.row(x,z)
    if(Math.abs(x)<2.46&&Math.abs(z)<4.6)continue
    if(Math.abs(x-c)<w+.25||Math.abs(road(world,x,z))<1.87)continue
    const cover=noise(x*.16,z*.21,world.seed+134)+.26*world.drainageAt(x,z,[c,w]).flow
    if(cover<-.4)continue
    clump(x,z,(.23+.18*cover)*(.67+rnd()),7,rnd()<.21)
  }
  // Keep the interaction corridor open, with a fringe of wild oats
  // where the near bank enters the lens.
  if(!i&&!j)for(const side of [-1,1])for(let k=0;k<32;k++){
    const plume=k%4===0
    const z=(plume?1.6:2.6)+rnd()*1.47,x=side*((plume?.91:1.12)+.57*rnd()+.12*Math.sin(z*4))
    clump(x,z,(plume?.32:.19)+rnd()*.38,7,plume)
  }
  return m.finish()
}

export function breezeMaterial(uniforms){
  return new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 pigment;
      uniform float breezeTime;
      uniform vec2 base,climate;
      uniform vec3 skyPaint,beamPaint,sun;
      uniform vec4 sunlight;
      uniform mat4 solar;
      uniform highp sampler2DShadow occluder;
      varying vec3 paint;
      ${responseGLSL}
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        float d=distance(cameraPosition,p);
        vec2 r=p.xz+base;
        float h=pigment.w/210.;
        float bits=mod(pigment.b,8.);
        vec2 growth=response(bits/7.);
        float gust=sin(dot(r,vec2(.785398,.392699))-1.47*breezeTime);
        gust+=.41*sin(dot(r,vec2(1.570796,2.356194))-3.1*breezeTime);
        float bend=gust*h*h*(.86+.46*ecology.w+.27*ecology.x);
        p.x+=.27*bend;
        p.z+=.056*bend;
        p.y+=h*(.48*growth.y-.21*ecology.w-.09*ecology.x);
        p.y-=.046*abs(bend)+smoothstep(9.,15.,d);
        vec3 straw=(pigment.rgb+vec3(0.,0.,3.5-bits))/255.;
        vec3 green=vec3(.25,.317,.151)+h*vec3(.38,.41,.174);
        paint=mix(straw,green,growth.y)*(.93-.22*growth.x-.11*ecology.x+.28*h+.054*gust)*climate.y;
        // A single depth tap per vertex lets the seed heads lean out
        // from a wall into light without shading every transparent gap.
        vec3 uvz=(solar*vec4(p,1.)).xyz*.5+.5;
        float shadow=texture(occluder,uvz-vec3(0.,0.,.00095));
        float edge=max(abs(uvz.x-.5),abs(uvz.y-.5));
        float direct=sunlight.x*mix(shadow,1.,smoothstep(.43,.5,edge));
        float back=max(0.,dot(normalize(p-cameraPosition),sun));
        paint*=mix(skyPaint,beamPaint,.71*direct);
        paint+=vec3(.58,.39,.17)*back*back*direct*h;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 paint;void main(){gl_FragColor=vec4(paint,1.);}`})
}
