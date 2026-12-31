import * as T from 'three'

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
      uniform sampler2D grain;
      uniform vec2 base,pod,climate;
      uniform vec3 sun;
      varying vec2 edge;
      varying vec3 p;
      vec3 raw(vec2 v){return texture2D(grain,(v+.5)/256.).rgb;}
      void main(){
        vec2 q=p.xz+base;
        vec3 eye=normalize(cameraPosition-p);
        float edgeDist=edge.y-abs(edge.x);
        vec3 a=raw(q*vec2(3.,6.)-vec2(.31*time,.53*flow));
        vec3 b=raw(q*vec2(8.,18.)+a.xy*1.42-vec2(0.,2.7*flow));
        vec3 c=raw(q*vec2(16.,47.)+b.yz*1.26-vec2(.4*time,4.*flow));
        float chop=.47*a.x+.32*b.y+.21*c.x;
        float angle=clamp(eye.y+.26*(chop-.5),0.,1.);
        float light=pow(1.-angle,3.);
        vec3 bed=mix(vec3(.176,.146,.101),vec3(.396,.317,.193),.12+.68*a.y+.12*c.r);
        float bank=smoothstep(-.12,.26,edgeDist+.044*(a.x-.5));
        vec3 sky=mix(vec3(.35,.39,.38),vec3(.87,.743,.517),b.z*.5+.5*a.r);
        // Broken ribbons reflect the warm horizon and the upper layer
        // of slate cloud. Ripples stretch along the direction of flow.
        vec3 overcast=mix(vec3(.108,.159,.165),vec3(.51,.515,.443),a.r);
        sky=mix(sky,overcast,smoothstep(.35,.85,angle+.17*(b.g-.5)));
        vec3 col=mix(bed,sky,clamp(.66+.72*light-.36*angle,0.,1.)*bank);
        vec3 film=raw(q*vec2(34.,143.)+c.rg*1.26-vec2(.2*time,5.1*flow));
        col+=.16*(b.x-.5)+.105*(c.r-.5)+.083*(film.b-.5);
        col+=.08*pow(film.r,6.)*bank;
        col+=vec3(.49,.411,.273)*smoothstep(.737,.89,chop)*bank;
        col+=.22*(1.-smoothstep(.008,.035,abs(edgeDist+.064*a.r-.039)))*b.z;
        float r=length(p.xz-pod);
        col*=1.-.53*(1.-smoothstep(.05,.28,r));
        col+=.32*(1.-smoothstep(.14,.54,r))*smoothstep(.85,.98,sin(r*48.-time*5.+b.g));
        col*=.67+.33*bank;
        float fog=smoothstep(19.,107.,length(cameraPosition-p));
        vec3 air=mix(vec3(.64,.563,.449),vec3(.926,.744,.515),pow(max(0.,dot(sun,-eye)),3.));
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
