import * as T from 'three'
import {atmosphereGLSL} from './plains/paint.js'

// A narrow moving strip shares the exact cross-section sampler used to cut
// the land. No screen-space plane cost over dry areas. Relative coordinates
// and wrapped material phase keep ripples stable across origin changes.
export function creek(uniforms){
  const pod={value:new T.Vector2()},flow={value:0}
  const mat=new T.ShaderMaterial({uniforms:{...uniforms,pod,flow},side:T.DoubleSide,
    vertexShader:`
      attribute vec2 channel;
      varying vec2 edge;
      varying vec3 p;
      void main(){
        p=position;
        edge=channel;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,fragmentShader:`
      uniform float time,flow;
      uniform vec2 base,pod;
      ${atmosphereGLSL}
      varying vec2 edge;
      varying vec3 p;
      void main(){
        vec2 q=p.xz+base;
        vec3 eye=normalize(cameraPosition-p);
        float edgeDist=edge.y-abs(edge.x);
        float rain=ecology.x;
        vec3 a=swell(q*vec2(3.,6.)-vec2(.31*time,.53*flow));
        vec3 b=dye(q*vec2(6.,15.)+a.xy*1.42-vec2(0.,2.7*flow));
        vec3 c=dye(q*vec2(8.,51.)+b.yz*1.63-vec2(.4*time,4.*flow));
        vec3 film=dye(q*vec2(26.,146.)+c.rg*1.71-vec2(.2*time,5.1*flow));
        float chop=.38*a.x+.34*b.y+.28*c.x;
        float angle=clamp(eye.y+.34*(chop-.5)+.12*(film.g-.52),0.,1.);
        float bank=smoothstep(-.08,.26,edgeDist+.102*(a.x-.5));
        vec3 bed=mix(vec3(.133,.091,.079),vec3(.51,.311,.152),.08+.81*a.y+.12*c.r);
        // Paint the shelf of slate and its bright underside as horizontal
        // dashes. Vary their broken edges with the same moving flow field.
        vec3 air=horizon(-eye);
        vec3 light=underCloud();
        vec3 cloud=mix(vec3(.077,.149,.188),vec3(.374,.508,.541),a.r*.78+.19*film.g);
        float shelf=smoothstep(.18,.49,angle+.2*(b.g-.5)+.14*rain);
        cloud*=mix(vec3(1.),vec3(.49,.637,.868),sunlight.z);
        bed*=mix(skyPaint,beamPaint,.45*sunlight.x);
        vec3 sky=mix(mix(air,light,b.z),cloud,shelf);
        vec3 col=mix(bed,sky,(1.-.51*angle)*bank);
        col+=.13*(b.x-.5)+.123*(c.r-.5)+.081*(film.b-.5);
        float dash=smoothstep(.595,.762,.47*film.x+.35*c.y+.18*b.y);
        col=mix(col,light,bank*dash*.61);
        // A ragged column of reflected sun crosses wet gravel and
        // water. The half-vector slips sideways where the creek narrows.
        vec3 halfRay=normalize(sun+eye);
        vec2 tilt=halfRay.xz+.106*(c.rg-.5)+.161*(b.yz-.5);
        float glint=1.-smoothstep(.02,.18,length(tilt));
        col+=beamPaint*sunlight.x*bank*(.19*smoothstep(.683,.779,chop)+glint*(.29+.86*dash));
        col+=.28*(1.-smoothstep(.008,.035,abs(edgeDist+.064*a.r-.039)))*b.z;
        float r=length(p.xz-pod);
        col*=1.-.53*(1.-smoothstep(.05,.28,r));
        col+=.32*(1.-smoothstep(.14,.54,r))*smoothstep(.85,.98,sin(r*48.-time*5.+b.g));
        col*=(.67+.33*bank)*(1.-rain*.219);
        float fog=veil(length(cameraPosition-p));
        gl_FragColor=vec4(mix(col,air,fog)*climate.y,1.);
      }`})
  const surface=new T.Mesh(new T.BufferGeometry(),mat)
  function center(world,x,z){
    surface.geometry.dispose()
    const p=[],uv=[],f=[]
    for(let band=-1;band<=1;band++){
      const id=Math.round(x/228)+band
      if(Math.abs(id*228-x)>188)continue
      for(let i=0;i<=1024;i++){
        const v=(i-512)*.25
        const [c,w]=world.channel(z+v,id)
        const side=p.length/3
        p.push(c-x-w-.274,.006,v,c-x+w+.274,.006,v)
        uv.push(-w-.274,w,w+.274,w)
        if(i)f.push(side-2,side-1,side,side,side-1,side+1)
      }
    }
    surface.geometry=new T.BufferGeometry()
    surface.geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    surface.geometry.setAttribute('channel',new T.Float32BufferAttribute(uv,2))
    surface.geometry.setIndex(f)
  }
  return {surface,center,pod,flow}
}
