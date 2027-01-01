import * as T from 'three'
import {lightSpace} from './plains/solar.js'
import {atmosphereGLSL} from './plains/paint.js'

// A narrow moving strip shares the exact cross-section sampler used to cut
// the land. No screen-space plane cost over dry areas. Relative coordinates
// and wrapped material phase keep ripples stable across origin changes.
export function creek(uniforms,plate){
  const pod={value:new T.Vector2()},flow={value:0},compact={value:false}
  const mat=new T.ShaderMaterial({uniforms:{...uniforms,pod,flow,compact,
    fieldRGB:{value:plate.colour},fieldZ:{value:plate.depth},crop:{value:plate.crop}},side:T.DoubleSide,
    vertexShader:`
      attribute vec2 channel;
      uniform mat4 solar;
      varying vec3 mask;
      varying vec2 edge;
      varying vec3 p;
      varying vec4 origin;
      void main(){
        p=position;
        edge=channel;
        mask=(solar*vec4(position,1.)).xyz*.5+vec3(.5,.5,.4992);
        origin=projectionMatrix*viewMatrix*vec4(position,1.);
        gl_Position=origin;
      }`,fragmentShader:`
      varying vec3 mask;
      uniform float time,flow;
      uniform bool compact;
      uniform vec2 base,pod;
      ${atmosphereGLSL}
      ${lightSpace}
      uniform sampler2D fieldRGB,fieldZ;
      uniform vec4 crop;
      uniform mat4 projectionMatrix;
      varying vec2 edge;
      varying vec3 p;
      varying vec4 origin;
      // Follow a reflected ray across the existing wide colour and depth
      // plate. A short logarithmic march picks up shale, posts and houses.
      // Fade out at disocclusions, the image border and high survey views.
      vec3 mirror(vec3 dir,vec3 fallback,float range){
        if(compact||range>23.||dir.y<.012)return fallback;
        vec4 start=origin;
        vec4 ray=projectionMatrix*vec4(mat3(viewMatrix)*dir,0.);
        float t=.19,weight=0.;
        vec2 uv=vec2(0.);
        for(int i=0;i<6;i++){
          vec4 hit=start+ray*t;
          if(hit.w<.06)return fallback;
          vec3 clip=hit.xyz/hit.w;
          uv=crop.xy+.5*clip.xy*crop.z;
          float edge=max(abs(uv.x-.5),abs(uv.y-.5));
          if(edge>.499)return fallback;
          float d=texture2D(fieldZ,uv).r;
          // Test the ray in device depth. Only the accepted hit needs
          // linear depth for the thickness fade at disocclusions.
          if(d<=.5*clip.z+.5){
            float depth=projectionMatrix[3][2]/(2.*d-1.+projectionMatrix[2][2]);
            float gap=hit.w-depth;
            weight=1.-smoothstep(.09+.23*t,.23+.67*t,gap);
            break;
          }
          t=t*2.38+.135;
        }
        // Beyond the last intersection, take a broad stroke of actual sky.
        if(t>30.){
          vec4 farPoint=start+ray*110.;
          if(farPoint.w<.06)return fallback;
          uv=crop.xy+.5*farPoint.xy/farPoint.w*crop.z;
          weight=.86*smoothstep(.999,.99998,texture2D(fieldZ,uv).r);
        }
        vec2 edge=abs(uv-.5);
        weight*=(1.-smoothstep(.40,.5,max(edge.x,edge.y)))
          *(1.-smoothstep(13.,23.,range))*smoothstep(.012,.076,dir.y);
        return mix(fallback,texture2D(fieldRGB,uv).rgb/climate.y,weight*.72);
      }
      void main(){
        vec2 q=p.xz+base;
        vec3 sight=cameraPosition-p;
        float range=length(sight);
        vec3 eye=sight/range;
        float edgeDist=edge.y-abs(edge.x);
        float rain=ecology.x;
        vec3 a=swell(q*vec2(3.,6.)-vec2(.31*time,.53*flow));
        vec3 b=dye(q*vec2(6.,15.)+a.xy*1.42-vec2(0.,2.7*flow));
        vec3 c=dye(q*vec2(8.,51.)+b.yz*1.63-vec2(.4*time,4.*flow));
        vec3 film=dye(q*vec2(26.,146.)+c.rg*1.71-vec2(.2*time,5.1*flow));
        float direct=fieldTap(mask);
        float key=sunlight.x*direct;
        float chop=.38*a.x+.34*b.y+.28*c.x;
        float angle=clamp(eye.y+.34*(chop-.5)+.12*(film.g-.52),0.,1.);
        float bank=smoothstep(-.08,.26,edgeDist+.102*(a.x-.5));
        vec3 bed=mix(vec3(.133,.091,.079),vec3(.51,.311,.152),.08+.81*a.y+.12*c.r);
        // Paint the shelf of slate and its bright underside as horizontal
        // dashes. Vary their broken edges with the same moving flow field.
        vec2 slope=(b.yz-.5)*vec2(.083,.106)+(c.rg-.5)*vec2(.044,.078);
        slope+=(film.rg-.5)*(.033+.049*rain);
        float r=length(p.xz-pod);
        float swellRing=sin(r*44.-time*5.+.63*b.g)*(1.-smoothstep(.09,.64,r));
        slope+=.075*swellRing*(p.xz-pod)/max(.025,r);
        vec3 normal=normalize(vec3(slope.x,1.,slope.y));
        vec3 reflected=reflect(-eye,normal);
        vec3 air=horizon(reflected);
        vec3 light=underCloud();
        vec3 cloud=mix(vec3(.077,.149,.188),vec3(.374,.508,.541),a.r*.78+.19*film.g);
        float shelf=smoothstep(.18,.49,angle+.2*(b.g-.5)+.14*rain);
        cloud*=mix(vec3(1.),vec3(.49,.637,.868),sunlight.z);
        bed*=mix(skyPaint,beamPaint,.41*key);
        // Fine silt in the shallows, dark mud in the cut under the shelf.
        vec3 silt=dye(q*vec2(23.,39.)+slope*3.);
        bed*=.76+.43*silt.x+.18*smoothstep(.71,.85,silt.b);
        vec3 sky=mix(mix(air,light,b.z),cloud,shelf);
        sky=mirror(reflected,sky,range);
        float f=1.-clamp(dot(normal,eye),0.,1.);
        float fresnel=f*f*f;
        vec3 col=mix(bed,sky,(.78-.35*angle+.29*fresnel)*bank);
        col*=mix(vec3(.63,.73,.86),vec3(1.),1.-sunlight.x*(1.-direct));
        col+=.13*(b.x-.5)+.123*(c.r-.5)+.081*(film.b-.5);
        float dash=smoothstep(.595,.762,.47*film.x+.35*c.y+.18*b.y);
        col=mix(col,light,bank*dash*(.19+.41*key));
        // A ragged column of reflected sun crosses wet gravel and
        // water. The half-vector slips sideways where the creek narrows.
        vec3 halfRay=normalize(sun+eye);
        vec2 tilt=halfRay.xz-slope;
        float glint=1.-smoothstep(.02,.18,length(tilt));
        col+=beamPaint*key*bank*(.19*smoothstep(.683,.779,chop)+glint*(.29+.86*dash));
        float shore=abs(edgeDist+.077*(a.r-.5)+.052*(b.y-.5)-.032);
        float foam=(1.-smoothstep(.004,.052,shore))*smoothstep(.32,.72,.48*b.z+.52*film.r);
        col+=light*(.23+.26*key)*foam;
        col*=1.-.53*(1.-smoothstep(.05,.28,r));
        col+=light*(.14+.25*key)*smoothstep(.55,.94,swellRing);
        col*=(.67+.33*bank)*(1.-rain*.219);
        float fog=veil(range);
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
  return {surface,center,pod,flow,compact}
}
