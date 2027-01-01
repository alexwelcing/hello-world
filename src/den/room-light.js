// Tiny local light fields are baked once per room, independent of the
// exterior sun map. Their coordinates are relative to the threshold.
import * as T from 'three'
import {horizon} from './horizon.js'
import {pigment} from '../plains/paint.js'
import {stream} from '../plains/landform.js'
import {bakeTransmission,illuminate,sunlight,windowGLSL} from './window-light.js'
import {daylight} from '../plains/sky-light.js'

const W=104,H=38,D=74,N=384,M=256
function fields(g,start,stove,lamp){
  const p=g.attributes.position.array,ix=g.index.array
  const depth=new Uint8Array(N*N*4),voxels=new Uint8Array(W*H*D)
  const floor=new Uint8Array(M*M)
  const side=new Float32Array(p.length),porch=new Float32Array(p.length)
  const firstCaster=start<ix.length?ix[start]*3:p.length
  for(let i=firstCaster;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    // Orthographic projections along incoming rays onto each aperture.
    side[i]=(z-.463*(4.2-x)+6.1)*N/6.1
    side[i+1]=(y+.394*(4.2-x))*N/3.02
    side[i+2]=(x+4.25)*30
    porch[i]=(x-z*.212+4.25)*N/8.5
    porch[i+1]=(y-z*.346)*N/3.02
    porch[i+2]=(z+6.1)*255/6.1
  }
  function project(a,b,c,q,k,map=depth,res=N,stride=4){
    const x=q[a],y=q[a+1],u=q[b]-x,v=q[b+1]-y,r=q[c]-x,s=q[c+1]-y
    const det=u*s-v*r
    if(Math.abs(det)<.1)return
    const x0=Math.max(0,Math.floor(Math.min(x,q[b],q[c])))
    const y0=Math.max(0,Math.floor(Math.min(y,q[b+1],q[c+1])))
    const x1=Math.min(res,Math.ceil(Math.max(x,q[b],q[c])))
    const y1=Math.min(res,Math.ceil(Math.max(y,q[b+1],q[c+1])))
    if(x0>=x1||y0>=y1)return
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
      const A=((i+.5-x)*s-(j+.5-y)*r)/det,B=((j+.5-y)*u-(i+.5-x)*v)/det
      if(A<0||B<0||A+B>1)continue
      const index=stride*(i+res*j)+k
      const z=q[a+2]*(1-A-B)+q[b+2]*A+q[c+2]*B
      if(z>map[index])map[index]=Math.min(255,z)
    }
  }
  function edge(a,b){return Math.max(Math.abs(p[a]-p[b]),Math.abs(p[a+1]-p[b+1]),Math.abs(p[a+2]-p[b+2]))}
  // The density field also covers small fittings, textiles and the
  // back of the cupboards. Two separable tent filters soften contact.
  for(let i=start;i<ix.length;i+=3){
    const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2]
    if(p[a+1]<.044&&p[b+1]<.044&&p[c+1]<.044)continue
    project(a,b,c,side,0);project(a,b,c,porch,1)
    const m=Math.min(40,Math.max(1,Math.ceil(17*Math.max(edge(a,b),edge(a,c),edge(b,c)))))
    for(let j=0;j<=m;j++)for(let l=0;l<=m-j;l++){
      const u=j/m,v=l/m,w=1-u-v
      const x=Math.floor((4.25+w*p[a]+u*p[b]+v*p[c])*W/8.5)
      const y=Math.floor((w*p[a+1]+u*p[b+1]+v*p[c+1])*H/3.02)
      const z=Math.floor((6.1+w*p[a+2]+u*p[b+2]+v*p[c+2])*D/6.1)
      if(x>=0&&x<W&&y>=0&&y<H&&z>=0&&z<D)voxels[x+y*W+z*W*H]=255
    }
  }
  const transferGrid=bakeTransmission(voxels,W,H,D,stove,lamp)
  const scratch=new Uint8Array(Math.max(voxels.length,2*N*N))
  // Reuse the side projection buffer to find the underside closest to
  // the floor. Filter the coverage instead of darkening every surface in
  // a voxel. Thin legs make short dark marks, higher seats a paler wash.
  for(let i=firstCaster;i<p.length;i+=3){
    side[i]=(p[i]+4.25)*M/8.5
    side[i+1]=(p[i+2]+6.1)*M/6.1
    side[i+2]=255*(1.-p[i+1]/1.12)
  }
  for(let i=start;i<ix.length;i+=3){
    const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3
    if(Math.max(p[a+1],p[b+1],p[c+1])<.044||Math.min(p[a+1],p[b+1],p[c+1])>1.12)continue
    project(a,b,c,side,0,floor,M,1)
  }
  for(let row=0;row<floor.length;row+=M)for(let i=row+2;i<row+M-2;i++)
    scratch[i]=(floor[i-2]+4*floor[i-1]+6*floor[i]+4*floor[i+1]+floor[i+2])>>4
  for(let i=2*M;i<floor.length-2*M;i++)
    floor[i]=(scratch[i-2*M]+4*scratch[i-M]+6*scratch[i]+4*scratch[i+M]+scratch[i+2*M])>>4
  for(let j=0;j<2;j++)for(const [stride,size] of [[1,W],[W,H],[W*H,D]]){
    // Visit contiguous interior spans. The shell shader supplies edge
    // darkening, so retain only existing density at the boundary.
    const span=stride*size
    scratch.set(voxels)
    for(let base=0;base<voxels.length;base+=span){
      const end=base+span-stride
      for(let i=base+stride;i<end;i++)scratch[i]=(voxels[i-stride]+2*voxels[i]+voxels[i+stride])>>2
    }
    voxels.set(scratch.subarray(0,voxels.length))
  }
  // Filter visibility, never depth, at floor height. A flat weave
  // crosses several texels of shadow under the cot. Store its penumbra
  // in the two spare channels so movement needs no extra texture reads.
  for(let j=0;j<N;j++){
    const y=(j+.5)*3.02/N-.017
    const sx=(8.45-y/.394)*30+2,sz=(6.1-y/.346)*255/6.1+2
    for(let a=j*N*4,end=a+N*4;a<end;a+=4){
      depth[a+2]=depth[a]>sx?255:0
      depth[a+3]=depth[a+1]>sz?255:0
    }
  }
  for(let pass=0;pass<2;pass++){
    for(let j=0;j<N;j++){
      const first=4*j*N,last=first+4*N-4
      for(let c=2;c<4;c++){
        scratch[first/2+c-2]=depth[first+c]
        scratch[last/2+c-2]=depth[last+c]
        for(let a=first+4;a<last;a+=4)
          scratch[a/2+c-2]=(depth[a+c-4]+2*depth[a+c]+depth[a+c+4])>>2
      }
    }
    for(let a=4*N;a<depth.length-4*N;a+=4)for(let c=2;c<4;c++){
      const i=a/2+c-2
      depth[a+c]=(scratch[i-2*N]+2*scratch[i]+scratch[i+2*N])>>2
    }
  }
  const contact=new T.Data3DTexture(voxels,W,H,D)
  contact.format=T.RedFormat
  const shadow=new T.DataTexture(depth,N,N)
  const underside=new T.DataTexture(floor,M,M,T.RedFormat)
  for(const tex of [contact,shadow,underside]){
    tex.minFilter=tex.magFilter=T.LinearFilter
    tex.needsUpdate=true
  }
  return {contact,shadow,transferGrid,underside}
}

const lighting=windowGLSL+`
  uniform float occupied;
`

export function finishRoom(geometry,casters,seed,empty,lights){
  const noise=pigment(seed^2893),sky=horizon(seed)
  const stove=lights?.stove||[-1.327,.66,-4.885],lamp=lights?.lamp||[.71,1.274,-5.]
  const {contact,shadow,transferGrid,underside}=fields(geometry,casters,stove,lamp)
  const uniforms={...sunlight(),transferGrid:{value:transferGrid},clock:{value:0},opened:{value:0},occupied:{value:empty?0:1},
    kitchen:{value:new T.Vector2(...(lights?.bounds||[-5,5]))},
    horizonMap:{value:sky},lamplit:{value:lights||!empty?1:0},
    fireAt:{value:new T.Vector3(...stove)},wick:{value:new T.Vector3(...lamp)},
    field:{value:contact},raysMap:{value:shadow},fibre:{value:noise},underside:{value:underside}}
  illuminate(uniforms,daylight(0))
  const wall=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 pigment;
      attribute vec2 grainUV;
      varying vec3 p,eye;
      varying vec4 tone;
      varying vec2 uvw;
      void main(){
        p=position;
        eye=inverse(modelViewMatrix)[3].xyz;
        tone=vec4(pigment.rgb/255.,pigment.a);
        uvw=grainUV;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform highp sampler3D field;
      uniform sampler2D fibre,horizonMap,underside;
      uniform vec3 fireAt,wick;
      uniform float lamplit;
      uniform vec2 kitchen;
      varying vec3 p,eye;
      varying vec4 tone;
      varying vec2 uvw;
      ${lighting}
      vec3 dye(vec2 q){return texture2D(fibre,(q+.5)/256.).rgb;}
      // Integral of a sightline inside a prism of suspended dust. Project
      // the eye and the surface onto the same window and clip in 2D.
      float shaft(vec2 a,vec2 b,vec2 size){
        vec2 safe=b-a;
        safe+=mix(vec2(-.0001),vec2(.0001),step(vec2(0.),safe));
        vec2 lo=(-size-a)/safe,hi=(size-a)/safe;
        vec2 start=min(lo,hi),end=max(lo,hi);
        float loT=max(0.,max(start.x,start.y)),hiT=min(1.,min(end.x,end.y));
        float span=max(0.,hiT-loT);
        // Door light has no muntins. In the windows, attenuate the shaft
        // near each bar and soften it over the projected length of the
        // sightline, keeping streaks only when looking along the beam.
        if(size.y>.8||span==0.)return span;
        vec2 q=abs(mix(a,b,.5*(hiT+loT)));
        vec2 extent=.028+.49*span*abs(b-a);
        vec2 bar=1.-smoothstep(vec2(0.),extent,vec2(q.x,min(q.y,abs(q.y-.345))));
        return span*(1.-.48*max(bar.x*.028/extent.x,bar.y*.028/extent.y));
      }
      vec3 lamp(vec3 v,vec3 n,vec3 hue){
        float d2=dot(v,v);
        return hue*(.38+.74*max(0.,dot(normalize(v),n)))/(.32+1.45*d2);
      }
      // Parallax-correct window highlights on the curved pots and iron.
      // Trace to the first wall in room metres. The broad halo stands in
      // for roughness, so there is no environment capture or extra pass.
      float paneReflection(vec3 ray){
        vec2 centre=p.xz+vec2(0.,3.04);
        vec2 dist=(vec2(4.24,3.04)-centre*sign(ray.xz))/max(abs(ray.xz),vec2(.001));
        vec3 hit=p+ray*max(0.,min(dist.x,dist.y));
        vec2 q=dist.x<dist.y?vec2(abs(hit.z+3.07)-1.373,hit.y-1.377):
          vec2(abs(hit.x),hit.y)-(hit.z<-3.?vec2(2.56,1.434):vec2(2.047,1.292));
        float border=max(abs(q.x)-.51,abs(q.y)-.693);
        return .67*(1.-smoothstep(-.31,.46,border))+.33*sash(q);
      }
      // Break soft boundaries into directional paint marks rather than
      // swimming screen noise. The broken colour stays on the boards.
      vec3 glass(vec3 eyeRay,vec3 wash,vec3 speck){
        vec2 sky=vec2(atan(-eyeRay.x,eyeRay.z)*.159155+.251, .504-.89*eyeRay.y);
        vec3 streak=dye(uvw*vec2(71.,3.)+wash.gb*.47);
        sky+=.0023*(wash.rg-.5)+vec2(.00057,.0012)*sin(uvw.yx*13.)+.0012*(streak.rb-.5);
        vec3 ground=texture2D(horizonMap,sky).rgb;
        float haze=clamp(ground.r+.27*wash.g,0.,1.);
        vec3 c=mix(vec3(1.,.886,.641),vec3(.471,.604,.64),smoothstep(.49,1.12,sky.y+.13*haze));
        c=mix(c,vec3(.731,.506,.242)*(.83+.34*haze),ground.g);
        c=mix(c,vec3(.358,.293,.211),ground.b*.88);
        float sill=1.-smoothstep(.02,.32,uvw.y+.077*speck.r);
        // Windblown earth clings to the putty, with narrow wash marks
        // where rain has run down the old drawn panes.
        float dirt=.44*sill+.23*smoothstep(.49,.86,.48*wash.r+.52*speck.g);
        float runs=smoothstep(.59,.84,.63*streak.r+.37*wash.r);
        dirt+=.24*runs*(.31+.69*sill);
        // Old rolled glass holds a wavering band of sky above the sill.
        vec3 evening=vec3(.335,.414,.536)+vec3(.235,.064,-.027)*solarWash.y;
        c=mix(c,c*evening,solarWash.z);
        float ripple=.5+.5*sin(97.*uvw.x+5.*wash.b+1.8*uvw.y);
        return c*(1.075-dirt*.49)+.044*(speck.b-.5)+.028*ripple*skyPaint;
      }
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        // The threads scatter light over both sides of a coil. Smooth
        // the geometric normal to approximate this at subpixel sizes.
        if(abs(tone.w-9.)<.48)n=normalize(mix(n,vec3(0.,1.,0.),.94));
        vec3 view=normalize(eye-p);
        vec3 axis=abs(n);
        vec2 st=axis.y>.65?p.xz:vec2(axis.x>.65?p.z:p.x,p.y);
        vec3 wash=dye(st*2.8+p.y*.73);
        vec2 brush=axis.y>.65?st.yx:st;
        vec3 speck=dye(brush*vec2(13.,56.)+wash.gb*2.);
        float k=tone.w;
        vec3 c=tone.rgb;
        if(k<1.5){
          vec2 wood=uvw*vec2(1.4,18.);
          vec3 knot=dye(wood*vec2(2.1,.34));
          float twist=.16*sin(wood.x*4.+wood.y)+1.02*knot.r+.41*knot.g;
          vec3 veins=dye(wood*vec2(2.,3.74)+twist*3.3);
          float annual=sin(wood.y*10.+twist*14.+2.*veins.g);
          annual*=1.-smoothstep(.08,.31,fwidth(wood.y));
          float score=smoothstep(.64,.9,veins.r)*.26;
          float grain=.698+.288*knot.b+.209*veins.r+.157*veins.g+.077*annual-score;
          if(k>.5){
            float chip=.54*wash.b+.31*speck.r+.32*veins.r;
            c=mix(c,vec3(.694,.525,.339),.57*smoothstep(.667,.718,chip));
            c=mix(c,vec3(.346,.208,.105),.88*smoothstep(.7,.779,chip));
          }
          c*=grain;
          // Boot-polished paths and grey dust at the foot of the walls.
          float floorboard=(1.-step(.012,p.y))*step(.81,n.y);
          float swept=1.-smoothstep(.38,1.09,abs(p.x+.19*sin(p.z*1.47))+.21*(wash.g-.5));
          c=mix(c,vec3(dot(c,vec3(.3,.53,.17))),.11+.22*floorboard*(1.-swept));
          c+=floorboard*(.038+.088*swept)*vec3(1.,.89,.65)*(.32+.89*speck.b);
        }else if(k<2.5){
          float wear=smoothstep(.48,.72,wash.g*.63+speck.b*.21+wash.r*.22);
          float damp=1.-smoothstep(.11,.61,p.y+.27*wash.b);
          c=mix(c,vec3(.46,.34,.241),wear*.53+damp*.34);
          c*=mix(vec3(.775,.858,.86),vec3(1.06,1.01,.934),wash.b);
          c*=.74+.27*wash.r+.14*speck.r;
        }else if(k>5.5&&k<6.5){
          gl_FragColor=vec4(glass(view,wash,speck),1.);return;
        }else if(k>6.5&&k<8.5){
          if(k<7.5){
            vec2 fire=vec2((p.x-fireAt.x)*3.64,(p.y-fireAt.y+.087)*3.231);
            float flicker=dye(fire*vec2(8.,3.)-vec2(.173,2.71)*clock).r;
            float stream=dye(fire*vec2(17.,2.)+vec2(flicker*1.35,-clock*4.47)).g;
            float heat=(.72*flicker+.66*stream-1.07*fire.y+.17-.52*fire.x*fire.x)*pulse();
            c=mix(vec3(.16,.048,.017),vec3(.94,.19,.011),smoothstep(-.132,.34,heat));
            c=mix(c,vec3(1.,.909,.486),smoothstep(.241,1.14,heat));
          }else{
            float flare=dye(st*vec2(16.,8.)-vec2(.13,.94)*clock).g;
            float edge=1.-max(0.,dot(view,n));
            float core=1.-smoothstep(.018,.154,abs(uvw.y+.014));
            c=c*(.73+.17*flare)*pulse()+vec3(.297,.223,.155)*core;
            c+=vec3(.094,-.139,-.163)*edge;
          }
          gl_FragColor=vec4(c,1.);
          return;
        }else if(k>8.5&&k<10.5||abs(k-5.)<.5){
          vec2 cloth=uvw;
          if(k>9.5){
            vec2 q=cloth*4.75;
            vec2 f=fract(q);
            vec2 id=floor(q);
            float selector=mod(id.x+id.y*2.+step(f.x,f.y),5.);
            c=selector<.5?vec3(.51,.199,.107):selector<1.5?vec3(.25,.326,.303):
              selector<2.5?vec3(.722,.566,.345):selector<3.5?c:vec3(.644,.381,.204);
            c*=.78+.22*smoothstep(.0,.072,min(min(f.x,f.y),min(1.-f.x,1.-f.y)));
          }
          float thread=k>8.5&&k<9.5?sin(cloth.x*145.+abs(cloth.y-.031)*153.):sin(cloth.x*239.)*sin(cloth.y*219.);
          float aa=1.-smoothstep(.006,.025,length(fwidth(cloth)));
          c*=.744+.313*speck.b+.142*aa*thread+.19*wash.b;
          if(abs(k-9.)<.5){
            c=mix(c,vec3(.363,.305,.227),.29);
            // Shadows in the return fold and little broken light marks
            // along the two shoulders of each braid.
            float fold=abs(cloth.y-.032);
            c*=.9+.21*speck.r+.132*wash.r-.29*smoothstep(.018,.033,fold);
            c+=vec3(.059,.052,.031)*aa*smoothstep(.45,.92,thread)*speck.r;
          }
        }else if(k>11.5){
          float ring=uvw.y*364.+speck.r*1.4;
          float aa=1.-smoothstep(1.2,4.3,fwidth(ring));
          c*=.83+.22*speck.r+.14*wash.g+.187*aa*sin(ring);
        }else if(k>10.5){
          float grit=dye(st*68.+wash.gb).r;
          c*=.58+.32*speck.r+.21*wash.g+.34*grit;
          c+=vec3(.146,.097,.057)*smoothstep(.81,.93,grit);
        }else{
          c*=.78+.24*speck.r+.15*wash.g;
        }
        // A thin, patchy coating of soot above the range carried up
        // the plaster, over the masonry and across the ceiling.
        vec3 coalRay=fireAt-p;
        vec2 smoke=coalRay.xz-vec2(.22,.46);
        float soot=lamplit*smoothstep(1.42,2.78,p.y)*(.71+.42*wash.b)/(.84+2.08*dot(smoke,smoke));
        c*=1.-soot*vec3(.39,.43,.49);
        vec2 side=sideRay(p),entry=frontRay(p);
        vec4 grid=transfer(p+n*.102);
        vec4 aperture=windows(p,grid);
        vec3 pos=(p+vec3(4.25,0.,6.1)+n*.112)/vec3(8.5,3.02,6.1);
        float cavity=texture(field,pos).r;
        float contact=clamp(1.1-1.65*cavity,.32,1.);
        if(p.y<.044){
          float cover=texture2D(underside,(p.xz+vec2(4.25,6.1))/vec2(8.5,6.1)).r;
          contact*=1.-.62*cover;
        }
        vec3 margin=vec3(4.195,1.48,3.)-abs(p-vec3(0.,1.5,-3.05))+axis;
        float seam=min(margin.x,min(margin.y,margin.z));
        contact*=.6+.4*smoothstep(-.025,.31,seam);
        // Cool skylight keeps pigments alive in the shade. The lower
        // hemisphere returns a much softer wash of red earth.
        float y=.5+.5*n.y;
        vec3 ambient=mix(vec3(.158,.191,.234),vec3(.327,.425,.532),y);
        vec3 rear=vec3(2.56-abs(p.x),1.434-p.y,-6.05-p.z);
        vec3 west=vec3(4.2-abs(p.x),1.37-p.y,1.373-abs(p.z+3.07));
        float fill=1./(1.+dot(rear,rear))+.68/(1.+dot(west,west));
        ambient+=vec3(.327,.483,.659)*fill;
        ambient+=vec3(.076,.039,.021)*(1.-y);
        float opening=1./(1.+.29*dot(p.xz,p.xz));
        ambient+=vec3(.43,.327,.189)*opened*opening;
        ambient*=skyPaint*vec3(1.52,1.48,1.45);
        // Brushed light returned from the side panels and pale floor.
        vec2 rim=p.zy-vec2(-3.07,1.377);
        float splash=1./(1.+.28*pow(abs(abs(rim.x)-1.37),2.)+.6*rim.y*rim.y);
        ambient+=splash*vec3(.172,.107,.038)*solarWash.x*(.73-.51*n.y);
        ambient*=mix(1.,.72,solarWash.z);
        vec3 v2=wick-p;
        vec3 v3=vec3(1.15,1.59,-.32)-p;
        vec3 fire=lamps(p,n,fireAt,wick,kitchen,grid);
        fire+=occupied*lamp(v3,n,vec3(.803,.431,.168));
        // The tin shade sends most of the pendant's light down. Narrow
        // the reflected spill above the bulb so the rafters stay cool.
        vec3 bulb=vec3(.457,2.272,-3.012)-p;
        float shadeCone=smoothstep(-.32,.69,normalize(bulb).y);
        fire+=occupied*lamp(bulb,n,vec3(.422,.286,.127))*(.21+.95*shadeCone);
        vec3 solar=transmitting(aperture,n);
        float direct=dot(solar,vec3(.31,.52,.17));
        vec3 light=(ambient+lamplit*fire)*contact+solar;
        light*=.907+.082*wash.g+.105*speck.b;
        vec3 rgb=c*light;
        if(k>2.5&&k<4.5){
          float rim=pow(1.-max(0.,dot(n,view)),3.);
          vec3 reflection=reflect(-view,n);
          vec3 toWick=normalize(v2);
          float wickGlow=pow(max(0.,dot(reflection,toWick)),19.)*grid.g/(.6+.32*dot(v2,v2));
          float glint=paneReflection(reflection);
          float gloss=mix(.72,1.32,step(3.5,k))*(.64+.57*speck.g+.18*wash.b);
          rgb+=skyPaint*vec3(.49,.56,.61)*(.89*glint+.34*rim+.36*direct)*contact*gloss*(1.-.65*solarWash.z);
          float ember=pow(max(0.,dot(reflection,normalize(coalRay))),8.)*grid.r/(1.+1.47*dot(coalRay,coalRay));
          rgb+=lamplit*(vec3(.936,.612,.179)*wickGlow+vec3(.68,.21,.038)*pulse()*ember)*gloss;
        }else if(k<1.5){
          // Rubbed shellac catches a broken reflection at grazing angles.
          vec3 reflected=reflect(-view,n);
          float crest=pow(max(0.,dot(reflected,normalize(v2))),8.);
          float polish=smoothstep(.19,.81,.73*speck.r+.27*wash.r)*contact;
          float bed=pow(max(0.,dot(reflected,normalize(coalRay))),9.);
          rgb+=lamplit*polish*(vec3(.415,.221,.068)*crest*grid.g/(1.+.23*dot(v2,v2))
            +vec3(.56,.139,.027)*bed*pulse()*grid.r/(1.+.41*dot(coalRay,coalRay)));
        }
        float rays=shaft(sideRay(eye)+vec2(4.443,-1.377),side+vec2(4.443,-1.377),vec2(.517,.69));
        rays+=shaft(sideRay(eye)+vec2(1.697,-1.377),side+vec2(1.697,-1.377),vec2(.517,.69));
        vec4 weights=flux();
        rays*=weights.x;
        vec2 westEye=westRay(eye),westHit=westRay(p);
        rays+=weights.z*grid.z*(
           shaft(westEye+vec2(4.443,-1.377),westHit+vec2(4.443,-1.377),vec2(.517,.69))
          +shaft(westEye+vec2(1.697,-1.377),westHit+vec2(1.697,-1.377),vec2(.517,.69)));
        vec2 rearEye=rearRay(eye),rearHit=rearRay(p);
        rays+=weights.w*grid.w*(
           shaft(rearEye+vec2(2.56,-1.434),rearHit+vec2(2.56,-1.434),vec2(.53,.73))
          +shaft(rearEye-vec2(2.56,1.434),rearHit-vec2(2.56,1.434),vec2(.53,.73)));
        vec2 middle=vec2((latch()+jamb)*.5,lintel*.5);
        rays+=weights.y*opened*shaft(frontRay(eye)-middle,entry-middle,vec2((jamb-latch())*.5,lintel*.5-.027));
        float dust=length(p-eye)*(.003+.117*rays)*(.82+.27*wash.b+.09*speck.g);
        // Cobalt and smoke in the recesses, broken yellow ochre in light.
        float shade=1.-smoothstep(.12,.48,dot(rgb,vec3(.27,.62,.11)));
        rgb+=vec3(-.017,.005,.034)*shade*contact;
        rgb+=vec3(.041,.028,.013)*smoothstep(.57,.88,speck.r)*direct;
        rgb=mix(rgb,beamPaint*vec3(.84,.759,.627),clamp(dust,0.,.61));
        rgb=mix(rgb,vec3(dot(rgb,vec3(.272,.613,.115))),.061);
        rgb=min(rgb,vec3(.58))+.407*(1.-exp(-max(rgb-.58,vec3(0.))*2.44));
        gl_FragColor=vec4(rgb,1.);
      }`})
  wall.addEventListener('dispose',()=>{contact.dispose();shadow.dispose();transferGrid.dispose();underside.dispose();noise.dispose();sky.dispose()})
  return {uniforms,wall}
}

export function motes(seed,uniforms){
  const random=stream(seed^5518),points=[]
  for(let i=0;i<1250;i++)points.push(8*(random()-.5),2.93*random(),-6*random())
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(Array.from({length:points.length/3},(_,i)=>i))
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      ${lighting}
      varying float visible;
      void main(){
        vec3 p=position;
        p.x+=.145*sin(.477*clock+p.y*3.+p.z)+.033*sin(1.11*clock+p.x*4.);
        p.y+=.083*cos(.71*clock+p.x*3.);
        p.z+=.069*cos(.331*clock+p.z);
        visible=.019+.49*dot(windows(p,transfer(p)),vec4(1.));
        vec4 pos=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*pos;
        gl_PointSize=clamp(5.16/max(1.,-pos.z),1.,3.2);
      }`,fragmentShader:`
      varying float visible;
      void main(){
        float a=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.84,.547,a*visible);
      }`})
  return new T.Points(g,mat)
}

// One draw contains the faint scattering close to all four practical
// lights. The quads are depth tested so the glow follows occlusion.
export function scattering(uniforms,lights){
  const xyz=[],uv=[],indices=[],size=[]
  const sources=lights?[[...lights.stove,.894,.65],[...lights.lamp,.702,.68]]:[[-1.327,.712,-4.862,.829,.59],[.71,1.221,-5.061,.581,.57],
    [1.15,1.59,-.451,.558,.61],[.457,2.236,-3.012,.721,.479]]
  for(const [x,y,z,r,strength] of sources){
    const start=xyz.length/3
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      xyz.push(x,y,z);uv.push(i,j);size.push(r,strength)
    }
    indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('radius',new T.Float32BufferAttribute(size,2))
  g.setIndex(indices)
  const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 v;
      varying float gain;
      attribute vec2 radius;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float scale=length(modelMatrix[0].xyz);
        p.z+=.117*scale;
        p.xy+=uv*radius.x*scale;
        gl_Position=projectionMatrix*p;
        v=uv;
        gain=radius.y*smoothstep(.18,1.,-p.z);
      }`,
    fragmentShader:`
      varying vec2 v;
      varying float gain;
      ${lighting}
      void main(){
        float r=length(v);
        float falloff=pow(max(0.,1.-r),3.61);
        gl_FragColor=vec4(1.,.501,.152,gain*falloff*pulse());
      }`})
  const object=new T.Mesh(g,m)
  object.frustumCulled=false
  return object
}
