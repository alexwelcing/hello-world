import * as T from 'three'
import {backdrop,pigmentNoise,shade} from './habitat-paint.js'

export function weather(world){
  return backdrop(world.scene,world.p,world.time,3+world.level+(world.crossing?3:0))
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
    shine:shade(p.sun),fog:shade(p.fog),boat:{value:new T.Vector2()},sunX:{value:0},beam:{value:world.crossing?.49:.37},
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
      ${pigmentNoise}
      float band(float d,float w){
        float aa=max(.002,fwidth(d));return 1.-smoothstep(w,w+aa,abs(d));
      }
      void main(){
        float bank=1.-abs(st.x);
        vec2 u=vec2(st.x*2.7,st.y-clock*.72);
        float glaze=pigmentNoise(u*vec2(2.4,4.3)+clock*.13);
        float slope=pigmentNoise(u*vec2(1.3,1.1)+.27*glaze);
        float wave=pigmentNoise(u*vec2(3.,15.)+slope*2.5);
        float sparkle=smoothstep(.798,1.,wave+.16*glaze);
        float strand=pigmentNoise(u*vec2(11.,.73)+slope*2.3);
        vec3 water=mix(deep,shallow,clamp(.12+.43*slope+.14*wave+.086*glaze+.57*(1.-smoothstep(.06,.46,bank+.12*strand)),0.,1.));
        // Refracted light nets and thin lines along the current.
        water+=.033*band(strand+.34*slope-.64,.025)*smoothstep(.2,.8,glaze);
        water+=foam*(.032*band(glaze-.46,.027)+.13*smoothstep(.88,.97,strand));
        water*=.86+.14*smoothstep(.01,.18,bank);
        float fleck=bank-.041-.026*wave-.034*strand;
        water=mix(water,foam,.44*band(fleck,.009)+.23*(1.-smoothstep(.02,.10,abs(fleck))));
        water+=foam*.29*band(fleck-.052-.045*slope,.005)*smoothstep(.47,.78,glaze);
        float reflection=1.-smoothstep(.06,1.15,abs(st.x+sunX+.66*slope-.31));
        water+=shine*beam*reflection*(.68*sparkle+.23*wave)*smoothstep(6.,19.,depth);
        water+=foam*sparkle*.191;
        // Along the far bank, ripples turn the dust reflection into
        // short horizontal brush marks and break up the shoreline.
        water=mix(water,fog,.63*smoothstep(7.,23.,depth)*(.37+.63*wave));
        float shadow=1.-smoothstep(.09,.56,bank+.11*glaze+.13*wave);
        float trunks=smoothstep(.53,.81,strand+.13*wave);
        water*=1.-shadow*(.17+.39*trunks);
        water+=.15*shine*wave*smoothstep(.19,.61,bank)*smoothstep(5.,17.,depth);
        vec2 q=(world-boat)/wake;
        float r=length(q*vec2(.95,1.17));
        water*=1.-.47*(1.-smoothstep(.38,.93,r));
        water+=foam*band(r-.86-.024*sin(clock*4.+glaze*9.),.021)*.56;
        water+=foam*.32*band(r-1.01-glaze*.045,.013)*smoothstep(.37,.74,slope);
        float tail=smoothstep(-.27,.48,q.y)*(1.-smoothstep(.63,3.3,q.y));
        water+=tail*foam*(.27+.64*glaze)*(.54*band(abs(q.x)-.59-.246*q.y-.11*glaze,.023)+.27*smoothstep(.41,.92,wave));
        if(eddy.z>.0){
          vec2 v=world-eddy.xy;
          float dist=length(v);
          float crest=fract(dist*2.-clock*.98);
          water+=foam*eddy.z*(.77*band(dist-.71,.021)+.3*band(crest-.4,.033)*(1.-smoothstep(.48,1.36,dist)));
          float side=abs(across-trail.x);
          float ribbon=smoothstep(.55,.98,v.y)*(1.-smoothstep(.13,1.1,world.y-boat.y));
          float repeatAt=fract((v.y-side*.65+clock*.56)*1.28);
          float mark=(1.-smoothstep(.18,.24,side))*(1.-smoothstep(.083,.137,abs(repeatAt-.5)));
          vec3 hue=mix(vec3(.96,.67,.21),vec3(.51,.79,.65),trail.y);
          water=mix(water,deep*.49,ribbon*.54*(1.-smoothstep(.11,.42,side)));
          water=mix(water,mix(hue,vec3(1.),.32),ribbon*mark);
        }
        gl_FragColor=vec4(mix(water,fog,smoothstep(14.,39.,depth)),1.);
      }`
  })))
  return uniforms
}
