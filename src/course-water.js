import * as T from 'three'
import {rgb} from './course-art.js'
const shade=hex=>({value:new T.Vector3(...rgb(hex)).multiplyScalar(1/255)})

// Draw a distant painted skyline in camera space. Shapes shift slightly
// through bends, well behind the near field rendered in true perspective.
export function weather(world){
  const {scene,p,time,level,crossing}=world
  const uniforms={clock:time,high:shade(p.sky),low:shade(p.fog),sun:shade(p.sun),
    hills:shade(p.hills),night:{value:crossing?level:0},pan:{value:0},aspect:{value:.48},horizon:{value:.645}}
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform float pan,clock,aspect,horizon,night;
      uniform vec3 low,high,sun,hills;
      float waves(float x){
        return .048*sin(x*9.+.53)+.036*cos(x*19.)+.011*sin(x*48.)+.005*cos(x*116.);
      }
      float shape(vec2 p,vec2 r){
        return 1.-smoothstep(.82,1.,length(p/r));
      }
      void main(){
        vec2 q=vec2((st.x-.5)*aspect+pan,st.y-horizon);
        vec3 sky=mix(low,high,smoothstep(-.04,.4,q.y));
        float s=length(q-vec2(-.035,.152));
        sky+=sun*.54*exp(-s*13.);
        sky=mix(sky,sun,1.-smoothstep(.051,.054,s));
        if(night>0.){
          vec2 cell=floor(q*77.);
          float scint=fract(sin(dot(cell,vec2(17.4,87.13)))*47232.);
          sky+=step(.926,scint)*smoothstep(.015,.21,q.y)*shape(fract(q*77.)-.5,vec2(.063))*vec3(.92,.92,.87);
          if(night>1.){
            float rib=q.x+.016*sin(39.*q.y+q.x*9.+clock*.21);
            float curtain=.19+.061*sin(rib*29.+clock*.29);
            sky+=vec3(.06,.91,.71)*.36*exp(-abs(q.y-curtain)*21.)*(.71+.29*sin(rib*118.));
          }
        }
        for(int i=0;i<4;i++){
          float t=float(i);
          vec2 v=vec2(mod(q.x+.13*t+clock*.006+.33,.66)-.33,q.y-.102-.051*t);
          float cloud=max(max(shape(v,vec2(.097,.009)),shape(v-vec2(.01,.013),vec2(.042,.022))),shape(v+vec2(.036,-.009),vec2(.031,.014)));
          sky=mix(sky,sun,cloud*(night>.5?.14:.44));
        }
        float ridge=.065+waves(q.x);
        float nearRidge=.012+waves(q.x*1.61+1.4)*.74;
        sky=mix(sky,mix(hills,low,.67),1.-smoothstep(ridge-.002,ridge+.002,q.y));
        sky=mix(sky,mix(hills,low,.27),1.-smoothstep(nearRidge-.002,nearRidge+.002,q.y));
        gl_FragColor=vec4(sky,1.);
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=-100
  scene.add(sky)
  return uniforms
}

export function river(world){
  const {scene,centre,width,length,p,time}=world
  const positions=[],uv=[],ix=[]
  for(let i=0;i<=(length+56)*5;i++){
    const d=i*.2-12,c=centre(d),w=width(d)+.09
    positions.push(c-w,0,-d,c+w,0,-d)
    uv.push(-1,d,-w,1,d,w)
    if(i)ix.push(i*2-2,i*2-1,i*2+1,i*2+1,i*2,i*2-2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('course',new T.Float32BufferAttribute(uv,3))
  g.setIndex(ix)
  const uniforms={clock:time,deep:shade(p.water[0]),shallow:shade(p.water[1]),foam:shade(p.water[2]),
    shine:shade(p.sun),fog:shade(p.fog),boat:{value:new T.Vector2()},sunX:{value:0},beam:{value:world.crossing?.73:.34},
    wake:{value:world.crossing?1.34:.76},eddy:{value:new T.Vector3(0,0,0)},trail:{value:new T.Vector2()}}
  scene.add(new T.Mesh(g,new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      varying vec2 st,world;
      varying float depth,across;
      attribute vec3 course;
      void main(){
        st=course.xy;across=course.z;world=position.xz;
        vec4 eye=modelViewMatrix*vec4(position,1.);depth=-eye.z;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec2 st,world;
      varying float depth,across;
      uniform vec2 boat,trail;
      uniform vec3 deep,shallow,foam,shine,fog,eddy;
      uniform float clock,sunX,beam,wake;
      float random(vec2 q){
        vec3 x=fract(q.xyx*vec3(.1031,.11369,.13787));
        x+=dot(x,x.yzx+19.19);return fract((x.x+x.y)*x.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(random(i),random(i+vec2(1,0)),f.x),mix(random(i+vec2(0,1)),random(i+1.),f.x),f.y);
      }
      float band(float d,float w){
        float aa=max(.002,fwidth(d));return 1.-smoothstep(w,w+aa,abs(d));
      }
      void main(){
        float bank=1.-abs(st.x);
        vec2 u=vec2(st.x*2.7,st.y-clock*.72);
        float glaze=noise(u*vec2(2.4,4.3)+clock*.13);
        float slope=noise(u*vec2(1.3,1.1)+.27*glaze);
        float wave=noise(u*vec2(3.,15.)+slope*2.5);
        float sparkle=smoothstep(.73,.96,wave+.17*glaze);
        float strand=noise(u*vec2(11.,.73)+slope*2.3);
        vec3 water=mix(deep,shallow,clamp(.12+.43*slope+.14*wave+.086*glaze+.57*(1.-smoothstep(.06,.46,bank+.12*strand)),0.,1.));
        // Refracted light nets and thin lines along the current.
        water+=.075*band(strand+.34*slope-.64,.025)*smoothstep(.2,.8,glaze);
        water+=foam*(.08*band(glaze-.46,.027)+.13*smoothstep(.88,.97,strand));
        water*=.86+.14*smoothstep(.01,.18,bank);
        float fleck=bank-.041-.026*wave-.034*strand;
        water=mix(water,foam,.95*band(fleck,.009)+.23*(1.-smoothstep(.02,.10,abs(fleck))));
        water+=foam*.55*band(fleck-.052-.045*slope,.005)*smoothstep(.47,.78,glaze);
        float reflection=1.-smoothstep(.06,1.15,abs(st.x+sunX+.66*slope-.31));
        water+=shine*beam*reflection*(.68*sparkle+.23*wave)*smoothstep(6.,19.,depth);
        water+=foam*sparkle*.33;
        vec2 q=(world-boat)/wake;
        float r=length(q*vec2(.95,1.17));
        water*=1.-.47*(1.-smoothstep(.38,.93,r));
        water+=foam*band(r-.86-.024*sin(clock*4.+glaze*9.),.021)*.56;
        water+=foam*.32*band(r-1.01-glaze*.045,.013)*smoothstep(.37,.74,slope);
        float tail=smoothstep(-.27,.48,q.y)*(1.-smoothstep(.63,3.3,q.y));
        water+=tail*foam*(.56*band(abs(q.x)-.59-.246*q.y-.09*glaze,.025)+.22*smoothstep(.41,.92,wave));
        if(eddy.z>.0){
          vec2 v=world-eddy.xy;
          float dist=length(v);
          float crest=fract(dist*2.-clock*.98);
          water+=foam*eddy.z*(.77*band(dist-.71,.021)+.3*band(crest-.4,.033)*(1.-smoothstep(.48,1.36,dist)));
          float side=abs(across-trail.x);
          float ribbon=smoothstep(.55,.98,v.y)*(1.-smoothstep(.13,1.1,world.y-boat.y));
          float repeatAt=fract((v.y-side*.65+clock*.56)*1.28);
          float mark=(1.-smoothstep(.18,.24,side))*(1.-smoothstep(.083,.137,abs(repeatAt-.5)));
          vec3 hue=mix(vec3(1.,.78,.18),vec3(.4,1.,.48),trail.y);
          water=mix(water,deep*.49,ribbon*.54*(1.-smoothstep(.11,.42,side)));
          water=mix(water,mix(hue,vec3(1.),.32),ribbon*mark);
        }
        gl_FragColor=vec4(mix(water,fog,smoothstep(14.,39.,depth)),1.);
      }`
  })))
  return uniforms
}
