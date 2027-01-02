// One set of projected volumes for the yard. Reconstruct positions from
// the landscape's depth plate so prints stay on the slope, behind actors.
import * as T from 'three'
import {bindReceiver,projectReceiver} from '../plains/receiver.js'

export function yardPrints(plate){
  const root=new T.Group()
  const sun=new T.Vector2()
  const mat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,side:T.BackSide,uniforms:{ray:{value:sun},direct:{value:1}},
    vertexShader:/* glsl */`
      uniform vec2 ray;
      varying vec3 center;
      varying vec4 shape;
      varying vec3 field;
      void main(){
        center=instanceMatrix[0].xyz;
        shape=instanceMatrix[1];
        field=instanceMatrix[2].xyz;
        vec2 span=shape.xy+abs(ray)*shape.z+.14;
        span+=vec2(1.28)*step(.01,field.z);
        vec3 p=center+position*vec3(span.x,.77,span.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      ${projectReceiver}
      uniform vec2 ray;
      uniform float direct;
      varying vec3 center;
      varying vec4 shape;
      varying vec3 field;
      void main(){
        vec3 delta=surface()-center;
        if(abs(delta.y)>.75)discard;
        vec2 flatPos=delta.xz/shape.xy;
        float shade=1.-smoothstep(.36,1.19,length(flatPos));
        vec2 at=delta.xz+ray*delta.y;
        float t=clamp(dot(at,ray)/max(.001,dot(ray,ray)),0.,shape.z);
        float projected=1.-smoothstep(.49,1.19,length((at-ray*t)/shape.xy));
        float strength=max(.68*shade,.55*projected*direct)*shape.w;
        vec3 pigment=vec3(.088,.054,.043);
        if(field.z>.01){
          // A charging animal scuffs two strips of loose yellow soil.
          // The native aim fixes the direction even if the partner dodges.
          float front=dot(delta.xz,field.xy);
          float across=abs(dot(delta.xz,vec2(-field.y,field.x)));
          float furrow=1.-smoothstep(.018,.071,abs(across-.195-.045*front));
          float dust=furrow*smoothstep(.1,.41,front)*(1.-smoothstep(.82,1.42,front))*field.z;
          pigment=mix(pigment,vec3(1.,.71,.32),dust);
          strength=max(strength,dust);
        }
        gl_FragColor=vec4(pigment,strength);
      }`
  })
  const mesh=new T.InstancedMesh(new T.BoxGeometry(2,2,2),mat,40)
  mesh.frustumCulled=false
  mesh.name='Live tracks and ground shadows'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  bindReceiver(mesh,plate)
  root.add(mesh)
  function add(x,y,z,w,d,h,strength=1,yaw=0,rake=0){
    const v=mesh.instanceMatrix.array,k=16*mesh.count++
    v[k]=x;v[k+1]=y;v[k+2]=z
    v[k+4]=w;v[k+5]=d;v[k+6]=h;v[k+7]=strength
    v[k+8]=Math.sin(yaw);v[k+9]=Math.cos(yaw);v[k+10]=rake
  }
  function begin(light){
    mesh.count=0
    const [x,y,z]=light.sun
    sun.set(-x,-z).multiplyScalar(1/Math.max(.58,y))
    mat.uniforms.direct.value=light.direct
  }
  function body(b,crew){
    const rake=b.phase===3?Math.min(1,.43+b.age*.059):0
    const size=crew?.52:.335
    add(b.x,b.y,b.z,size,size,crew?1.53:.39,1,b.yaw,rake)
  }
  function finish(s,ground,crate){
    const {x,z}=crate.position
    if(crate.visible)add(x,ground(x,z),z,.64,.78,.65,.93)
    if(s[985])add(16,ground(16,23.5),23.5,.24,.24,.26)
    add(16,ground(16,7.5),7.5,2.5,1.52,1.54,.83)
    add(23.5,ground(23.5,12),12,3.14,2.61,1.96,.88)
    add(10.25,ground(10.25,18.55),18.55,.19,.65,1.28,.8)
    for(const [a,b] of [[9,15],[18.3,21.5]]){
      const mid=(a+b)*.5
      add(12.75,ground(12.75,mid),mid,.24,(b-a)*.55,.78,.9)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  return {root,begin,body,finish}
}

// The same wheel gauge as the dray. Project in local metres so a retrace
// keeps every mark. Four scales of the landscape grain break up clay,
// pressed tyre tracks, straw and the patches worked bare under the fly.
export function turnout(plains){
  const paint=plains.propMaterial.uniforms
  const material=new T.ShaderMaterial({
    transparent:true,side:T.BackSide,depthWrite:false,
    uniforms:{grain:paint.grain,sky:paint.skyPaint,beam:paint.beamPaint,sunlight:paint.sunlight,sun:paint.sun},
    vertexShader:/* glsl */`
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:/* glsl */`
      ${projectReceiver}
      uniform vec3 sky,beam,sun;
      uniform vec4 sunlight;
      uniform sampler2D grain;
      vec3 fleck(vec2 p){return texture2D(grain,(p+.5)/256.).rgb;}
      void main(){
        vec3 p=surface();
        if(abs(p.y)>1.84)discard;
        vec2 q=p.xz+vec2(15.);
        float t=clamp((q.y-8.)/18.,0.,1.);
        float lane=16.-12.*t*t*(3.-2.*t);
        float road=abs(q.x-4.);
        float turn=abs(q.x-lane)*inversesqrt(1.+16.*t*t*(1.-t)*(1.-t));
        float trail=min(turn,road);
        float yard=length((q-vec2(18.5,11.8))*vec2(.83,1.));
        float gate=length((q-vec2(12.8,16.5))*vec2(.84,.89));
        float side=abs(q.x-12.75)+max(abs(q.y-15.25)-6.35,0.);
        vec3 clay=fleck(q*1.56),press=fleck(q*vec2(7.,13.)+clay.rg);
        vec3 dust=fleck(q*vec2(53.,48.)+press.rb*.4);
        vec3 straw=fleck(q*vec2(24.,164.)+p.y*3.);
        float noise=.49*(clay.r-.5)+.28*(press.r-.5)+.23*(dust.g-.5);
        float width=1.6+1.4*noise;
        float traffic=1.-smoothstep(width-.43,width+.41,trail);
        float worn=1.-smoothstep(3.25,6.45,min(yard*.82,gate*1.68)+3.27*noise);
        float fence=1.-smoothstep(.15,1.08,side+noise);
        float foot=max(max(traffic,worn),fence*.74);
        if(foot<.005)discard;
        float ruts=min(abs(road-1.08),abs(turn-1.08))+.12*noise;
        float groove=1.-smoothstep(.006,.11,ruts);
        float ridge=1.-smoothstep(.069,.184,ruts);
        float scrape=smoothstep(.65,.85,.61*straw.r+.39*press.b);
        vec3 ground=mix(vec3(.44,.295,.182),vec3(.805,.616,.38),.68+noise);
        ground*=.83+.32*dust.r-.23*press.g+.197*ridge-.481*groove;
        ground+=scrape*vec3(.222,.164,.07);
        vec3 tint=mix(sky,beam,sunlight.x*(.23+.71*max(0.,sun.y)));
        float fade=smoothstep(0.,2.7,min(q.y,30.-q.y));
        gl_FragColor=vec4(ground*tint,fade*foot*(.74+.17*dust.b));
      }`
  })
  const mesh=new T.Mesh(new T.BoxGeometry(30,4,30),material)
  mesh.position.set(15,5.25,15)
  mesh.renderOrder=-10
  mesh.name='Turnout · trampled clay and wheel tracks'
  bindReceiver(mesh,plains.backplate)
  return mesh
}

// Dirt at a digging paw, traces of an actual charge, and flakes breaking
// from struck iron. Positions are seekable from the same committed clock.
// One point batch, with zero submissions when the colony is quiet.
export function grit(){
  const geo=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(3*(27*6+16)),3).setUsage(T.DynamicDrawUsage)
  const weight=new T.BufferAttribute(new Float32Array(points.count*3),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',points)
  geo.setAttribute('weight',weight)
  const dust=new T.Points(geo,new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    uniforms:{lit:{value:1}},
    vertexShader:/* glsl */`
      attribute vec3 weight;
      varying vec2 pressure;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(390.*projectionMatrix[1][1]*weight.x/max(.1,-eye.z),1.,45.);
        pressure=weight.yz;
      }`,fragmentShader:/* glsl */`
      uniform float lit;
      varying vec2 pressure;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.y+=q.x*.28;
        float radius=length(q*vec2(1.,1.43+pressure.y));
        float fleck=1.-smoothstep(.075+.23*pressure.y,.5,radius);
        vec3 tone=mix(vec3(.91,.704,.46)*lit,vec3(1.,.835,.48),pressure.y);
        gl_FragColor=vec4(tone,pressure.x*fleck);
      }`
  }))
  dust.name='Charge grit and iron scale'
  dust.frustumCulled=false
  function update(bodies,s,t,ground,light,reduced){
    let count=0
    dust.visible=false
    if(reduced)return
    const put=(x,y,z,width,opacity,hue)=>{
      points.setXYZ(count,x,y,z)
      weight.setXYZ(count++,width,opacity,hue)
    }
    const time=s[982]+t
    for(let i=0;i<bodies.length;i++){
      const b=bodies[i],kick=b.phase===3||b.phase===4||b.hit>0
      if(!kick&&b.speed<1.02)continue
      const sx=Math.sin(b.yaw),sz=Math.cos(b.yaw)
      for(let n=0;n<6;n++){
        const q=((time+i*1.642+n*1.717)%11)/11
        const rise=4*q*(1-q),dir=n%2?1:-1
        const drift=(.12+q*.29)*dir
        const back=.24+q*Math.min(1.2,.27*b.speed)
        const x=b.x-sx*back+sz*drift,z=b.z-sz*back-sx*drift
        const lift=.041+rise*(kick?.25:.12)
        put(x,b.y+lift,z,.126+.34*q,(kick?.47:.24)*(1-q),0)
      }
    }
    if(s[984]>0&&s[984]<13){
      const d=(s[984]+t-1)*.05,origin=ground(10.25,18.55)+1.02
      for(let i=0;i<16;i++){
        const v=1.92+.44*Math.cos(i*3.3),r=(1.62+i*.066)*d
        put(10.13+r*Math.sin(i*2.4),origin+v*d-4.9*d*d,18.69+r*Math.cos(i*2.4),.074,1-d*1.49,1)
      }
    }
    if(!count)return
    geo.setDrawRange(0,count)
    points.needsUpdate=weight.needsUpdate=true
    dust.material.uniforms.lit.value=.65+.35*light.direct
    dust.visible=true
  }
  return {dust,update}
}
