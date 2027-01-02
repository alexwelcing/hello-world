// Project the whole pack onto the same depth plate as their paws. The
// leading edges of a tell are two gouges in the earth, aligned with the
// direction in which the simulation committed the strike.
import * as T from 'three'
import {bindReceiver,projectReceiver} from '../plains/receiver.js'

export function tracks(plate,count){
  const ray=new T.Vector2()
  const material=new T.ShaderMaterial({
    transparent:true,side:T.BackSide,depthWrite:false,
    uniforms:{ray:{value:ray},strength:{value:0}},
    vertexShader:/* glsl */`
      uniform vec2 ray;
      varying vec3 origin;
      varying vec4 track;
      varying vec4 stance;
      varying vec2 action;
      void main(){
        origin=instanceMatrix[0].xyz;
        track=instanceMatrix[1];
        stance=instanceMatrix[2];
        action=instanceMatrix[3].xy;
        vec2 span=vec2(track.x*1.32+.08)+abs(ray)*track.y;
        if(track.w>.0||stance.w>.0)span+=max(1.4,stance.z+.2);
        vec3 p=origin+position*vec3(span.x,.77,span.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      ${projectReceiver}
      uniform vec2 ray;
      uniform float strength;
      varying vec3 origin;
      varying vec4 track;
      varying vec4 stance;
      varying vec2 action;
      void main(){
        vec3 d=surface()-origin;
        if(abs(d.y)>.75)discard;
        vec2 a=d.xz+ray*d.y;
        float t=clamp(dot(a,ray)/max(.001,dot(ray,ray)),0.,track.y);
        float shade=1.-smoothstep(.23,1.24,length(a-ray*t)/track.x);
        vec2 uv=vec2(dot(d.xz,stance.yx*vec2(1.,-1.)),dot(d.xz,stance.xy));
        float r=length(uv*vec2(1.17,.84));
        float closeShade=1.-smoothstep(.1,1.26,r/track.x);
        vec3 pigment=vec3(.077,.048,.04);
        float density=max(.65*closeShade,.54*shade*strength)*track.z;
        // Keep streaks earthy and ragged. Their pressure grows with the
        // wind-up. A separate low ring follows a grounded blow or landing.
        if(track.w>0.||stance.w>0.||action.y>0.){
          vec2 grain=floor(uv*vec2(173.,77.));
          float noise=fract(dot(grain,vec2(.21137,.6301))*fract(.3195*grain.x-.1917*grain.y));
          float cut=abs(abs(uv.x)-(.13+.09*uv.y)+.034*(noise-.5));
          float furrow=(1.-smoothstep(.017,.068,cut))*smoothstep(.13,.44,uv.y)
            *(1.-smoothstep(.71,1.55,uv.y))*track.w;
          float cloud=(1.-smoothstep(.028,.218,abs(length(uv)-stance.z+.12*(noise-.5))))*stance.w;
          if(action.y>.5){
            // Unearthed soil marks the buried body for the whole charge.
            float heave=length(uv*vec2(1.13,.73))-.13*noise;
            cloud=.84*(1.-smoothstep(.019,.15,abs(heave-.263)));
            density=.91*(1.-smoothstep(.15,.37,heave));
          }else if(action.x==8.){
            cloud*=smoothstep(-.035,.035,uv.y-abs(uv.x));
          }else if(action.x==6.){
            cloud*=.73+.27*cos(uv.x*12.+uv.y*7.);
          }else if(action.x==12.||action.x==16.||action.x==17.){
            float wake=abs(abs(uv.x)-.16+.19*uv.y+.039*noise);
            cloud=stance.w*(1.-smoothstep(.016,.147,wake))*(1.-smoothstep(.0,1.16,abs(uv.y+.4)));
          }else if(action.x==15.){
            float middle=(1.-smoothstep(.013,.045,abs(uv.x+.037*(noise-.5))));
            furrow=max(furrow,middle*track.w*smoothstep(.22,.61,uv.y)*(1.-smoothstep(.71,1.6,uv.y)));
          }else if(action.x==11.||action.x==18.){
            float echo=abs(length(uv)-stance.z+.37+.076*(noise-.5));
            cloud=max(cloud,(1.-smoothstep(.016,.09,echo))*stance.w);
          }
          float ochre=(.52+.48*noise)*max(furrow,cloud);
          pigment=mix(pigment,vec3(1.,.67,.32),smoothstep(0.,.24,ochre));
          density=max(ochre,density);
        }
        gl_FragColor=vec4(pigment,density);
      }`
  })
  const mesh=new T.InstancedMesh(new T.BoxGeometry(2,2,2),material,count)
  mesh.name='Hoofprints and warning furrows'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  bindReceiver(mesh,plate)
  function begin(light,rotation){
    const [x,y,z]=light.sun,c=Math.cos(rotation),s=Math.sin(rotation)
    ray.set(z*s-x*c,-x*s-z*c).multiplyScalar(1/Math.max(.58,y))
    material.uniforms.strength.value=light.direct
    mesh.count=0
    mesh.instanceMatrix.needsUpdate=true
  }
  function mark(x,y,z,yaw,size,height,lift,tell,dust,attack=0,buried=false,reach=0,age=-1){
    const a=mesh.instanceMatrix.array,k=16*mesh.count++
    a[k]=x;a[k+1]=y;a[k+2]=z
    a[k+4]=size;a[k+5]=height;a[k+6]=1-Math.min(.71,lift);a[k+7]=tell
    a[k+8]=Math.sin(yaw);a[k+9]=Math.cos(yaw);a[k+10]=.33+1.16*dust;a[k+11]=dust>0?1-dust:0
    // The moving edge is also the native damage surface. Keep it legible
    // in reduced motion. Decorative foot scuffs never extend the attack.
    const period=attack===2?6:attack===5?9:attack===8||attack===13?8:attack===18?10:0
    if(period&&age>=0){
      const t=age>period?age-period:age
      a[k+10]=reach*Math.min(1,t/period)
      a[k+11]=.92-.22*t/period
    }
    a[k+12]=attack;a[k+13]=buried?1:0
  }
  return {mesh,begin,mark}
}
