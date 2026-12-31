// Tiny local light fields are baked once per room, independent of the
// exterior sun map. Their coordinates are relative to the threshold.
import * as T from 'three'
import {pigment} from '../plains/paint.js'
import {stream} from '../plains/landform.js'
import {shell as dimensions} from '../buildings/plan.js'

const W=104,H=38,D=74,N=384
function fields(g,start){
  const p=g.attributes.position.array,ix=g.index.array
  const depth=new Uint8Array(N*N*4),voxels=new Uint8Array(W*H*D)
  const side=new Float32Array(p.length),porch=new Float32Array(p.length)
  for(let i=(ix[start]||0)*3;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    // Orthographic projections along incoming rays onto each aperture.
    side[i]=(z-.463*(4.2-x)+6.1)*N/6.1
    side[i+1]=(y+.394*(4.2-x))*N/3.02
    side[i+2]=(x+4.25)*30
    porch[i]=(x-z*.212+4.25)*N/8.5
    porch[i+1]=(y-z*.346)*N/3.02
    porch[i+2]=(z+6.1)*255/6.1
  }
  function project(a,b,c,q,k){
    const x=q[a],y=q[a+1],u=q[b]-x,v=q[b+1]-y,r=q[c]-x,s=q[c+1]-y
    const det=u*s-v*r
    if(Math.abs(det)<.1)return
    const x0=Math.max(0,Math.floor(Math.min(x,q[b],q[c])))
    const y0=Math.max(0,Math.floor(Math.min(y,q[b+1],q[c+1])))
    const x1=Math.min(N,Math.ceil(Math.max(x,q[b],q[c])))
    const y1=Math.min(N,Math.ceil(Math.max(y,q[b+1],q[c+1])))
    if(x0>=x1||y0>=y1)return
    for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
      const A=((i+.5-x)*s-(j+.5-y)*r)/det,B=((j+.5-y)*u-(i+.5-x)*v)/det
      if(A<0||B<0||A+B>1)continue
      const index=4*(i+N*j)+k
      const z=q[a+2]*(1-A-B)+q[b+2]*A+q[c+2]*B
      if(z>depth[index])depth[index]=Math.min(255,z)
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
  const scratch=new Uint8Array(voxels.length)
  for(let j=0;j<2;j++)for(const [stride,size] of [[1,W],[W,H],[W*H,D]]){
    // Visit contiguous interior spans. The shell shader supplies edge
    // darkening, so retain only existing density at the boundary.
    const span=stride*size
    scratch.set(voxels)
    for(let base=0;base<voxels.length;base+=span){
      const end=base+span-stride
      for(let i=base+stride;i<end;i++)scratch[i]=(voxels[i-stride]+2*voxels[i]+voxels[i+stride])>>2
    }
    voxels.set(scratch)
  }
  const contact=new T.Data3DTexture(voxels,W,H,D)
  contact.format=T.RedFormat
  const shadow=new T.DataTexture(depth,N,N)
  for(const tex of [contact,shadow]){
    tex.minFilter=tex.magFilter=T.LinearFilter
    tex.needsUpdate=true
  }
  return {contact,shadow}
}

const lighting=`
  uniform float opened,clock,occupied;
  const float jamb=${(dimensions.entry/2).toFixed(5)};
  const float lintel=${dimensions.lintel.toFixed(5)};
  float pulse(){
    return .92+.043*sin(clock*7.44)+.031*cos(clock*13.86)+.066*sin(clock*4.71);
  }
  float sash(vec2 p){
    vec2 q=abs(p);
    float pane=(1.-smoothstep(.475,.537,q.x))*(1.-smoothstep(.662,.733,q.y));
    float bar=min(q.x,min(q.y,abs(q.y-.345)));
    return pane*(.24+.76*smoothstep(.015,.051,bar));
  }
  // Sweep the latch about the left hinge, projecting its shadow onto
  // the sill plane. The strip of sky widens as the wooden leaf turns.
  float latch(){
    float a=opened*1.6406095;
    return clamp(.043-jamb+(2.*jamb-.014)*(cos(a)+.212*sin(a)),-jamb,jamb);
  }
  float door(vec2 p){
    return smoothstep(latch()-.047,latch()+.038,p.x)*(1.-smoothstep(jamb-.089,jamb+.014,p.x))
      *(1.-smoothstep(lintel-.12,lintel+.03,p.y))*smoothstep(.014,.28,opened);
  }
  vec2 sideRay(vec3 p){return p.zy+vec2(-.463,.394)*(4.2-p.x);}
  vec2 frontRay(vec3 p){return p.xy-vec2(.212,.346)*p.z;}
  float sideWindow(vec2 q){
    q.y-=1.377;
    return sash(vec2(abs(q.x+3.07)-1.373,q.y));
  }
`

export function finishRoom(geometry,casters,seed,empty){
  const {contact,shadow}=fields(geometry,casters)
  const noise=pigment(seed^2893)
  const uniforms={clock:{value:0},opened:{value:0},occupied:{value:empty?0:1},
    field:{value:contact},raysMap:{value:shadow},fibre:{value:noise}}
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
      uniform sampler2D raysMap,fibre;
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
        return max(0.,min(1.,min(end.x,end.y))-max(0.,max(start.x,start.y)));
      }
      vec3 lamp(vec3 v,vec3 n,vec3 hue){
        float d2=dot(v,v);
        return hue*(.38+.74*max(0.,dot(normalize(v),n)))/(.32+1.45*d2);
      }
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        // The threads scatter light over both sides of a coil. Smooth
        // the geometric normal to approximate this at subpixel sizes.
        if(abs(tone.w-9.)<.48)n=normalize(mix(n,vec3(0.,1.,0.),.74));
        vec3 view=normalize(eye-p);
        vec3 axis=abs(n);
        vec2 st=axis.y>.65?p.xz:vec2(axis.x>.65?p.z:p.x,p.y);
        vec3 wash=dye(st*2.8+p.y*.73);
        vec3 speck=dye(st*47.+wash.gb*2.);
        float k=tone.w;
        vec3 c=tone.rgb;
        if(k<1.5){
          vec2 wood=uvw*vec2(1.4,18.);
          vec3 knot=dye(wood*vec2(2.1,.34));
          float twist=.16*sin(wood.x*4.+wood.y)+1.02*knot.r+.41*knot.g;
          vec3 veins=dye(wood*vec2(2.,3.74)+twist*3.3);
          float annual=sin(wood.y*15.+twist*14.+2.*veins.g);
          float score=smoothstep(.64,.9,veins.r)*.26;
          float grain=.727+.269*knot.b+.193*veins.r+.134*veins.g+.062*annual-score;
          if(k>.5){
            float chip=smoothstep(.62,.78,.54*wash.b+.31*speck.r+.32*veins.r);
            c=mix(c,vec3(.37,.239,.132),chip*.8);
          }
          c*=grain;
          c=mix(c,vec3(dot(c,vec3(.3,.53,.17))),.19);
        }else if(k<2.5){
          float wear=smoothstep(.48,.72,wash.g*.63+speck.b*.21+wash.r*.22);
          c=mix(c,vec3(.51,.34,.221),wear*.57);
          c*=.74+.27*wash.r+.14*speck.r;
        }else if(k>5.5&&k<6.5){
          // Oiled, dusty glass retains a cool reflection of the sky over
          // the darker horizontal scrub on the far bank.
          float line=.53+.013*sin(uvw.x*25.)+.073*dye(uvw*vec2(22.,4.)).r;
          float level=smoothstep(line-.077,line+.03,uvw.y+view.y*.27);
          c=mix(vec3(.72,.539,.282),vec3(1.,.911,.712),level);
          c*=.847+.19*wash.r+.089*speck.b;
          gl_FragColor=vec4(c,1.);return;
        }else if(k>6.5&&k<8.5){
          if(k<7.5){
            vec2 fire=vec2((p.x+1.327)*3.64,(p.y-.573)*3.231);
            float flicker=dye(fire*vec2(8.,3.)-vec2(.173,2.71)*clock).r;
            float stream=dye(fire*vec2(17.,2.)+vec2(flicker*1.35,-clock*4.47)).g;
            float heat=(.72*flicker+.52*stream-.97*fire.y+.19)*pulse();
            c=mix(vec3(.16,.048,.017),vec3(.94,.19,.011),smoothstep(-.132,.34,heat));
            c=mix(c,vec3(1.,.909,.486),smoothstep(.241,1.14,heat));
          }else{
            float flare=dye(st*vec2(16.,8.)-vec2(.13,.94)*clock).g;
            c=c*(.81+.32*flare)*pulse()+vec3(.201,.113,.023);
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
            c*=.84+.21*speck.r+.132*wash.r;
          }
        }else{
          c*=.78+.24*speck.r+.15*wash.g;
        }
        vec2 side=sideRay(p),entry=frontRay(p);
        float lit=sideWindow(side),porch=door(entry);
        float sx=texture2D(raysMap,(side+vec2(6.1,0.))/vec2(6.1,3.02)).r;
        float sz=texture2D(raysMap,(entry+vec2(4.25,0.))/vec2(8.5,3.02)).g;
        lit*=1.-smoothstep(.005,.016,sx-(p.x+4.25)/8.5);
        porch*=1.-smoothstep(.006,.019,sz-(p.z+6.1)/6.1);
        vec3 pos=(p+vec3(4.25,0.,6.1)+n*.112)/vec3(8.5,3.02,6.1);
        float cavity=texture(field,pos).r;
        float contact=clamp(1.1-1.65*cavity,.32,1.);
        vec3 margin=vec3(4.195,1.48,3.)-abs(p-vec3(0.,1.5,-3.05))+axis;
        float seam=min(margin.x,min(margin.y,margin.z));
        contact*=.6+.4*smoothstep(-.025,.31,seam);
        float y=.5+.5*n.y;
        vec3 ambient=mix(vec3(.231,.245,.282),vec3(.472,.477,.482),y);
        vec3 rear=vec3(2.56-abs(p.x),1.434-p.y,-6.05-p.z);
        vec3 west=vec3(4.2-abs(p.x),1.37-p.y,1.373-abs(p.z+3.07));
        float fill=1./(1.+dot(rear,rear))+.68/(1.+dot(west,west));
        ambient+=vec3(.384,.449,.527)*fill;
        vec3 v1=vec3(-1.327,.66,-4.885)-p;
        vec3 v2=vec3(.71,1.274,-5.)-p;
        vec3 v3=vec3(1.15,1.59,-.32)-p;
        vec3 fire=lamp(v1,n,vec3(1.37,.432,.109))*pulse();
        fire+=lamp(v2,n,vec3(.789,.489,.224))+lamp(v3,n,vec3(.769,.477,.241));
        fire+=lamp(vec3(.457,2.272,-3.012)-p,n,vec3(.514,.359,.234));
        vec3 sun=normalize(vec3(1.,.394,-.463)),front=normalize(vec3(.212,.346,1.));
        float direct=lit*(.24+1.84*max(0.,dot(n,sun)))+porch*(.29+1.62*max(0.,dot(n,front)));
        vec3 light=(ambient+occupied*fire)*contact+vec3(1.132,.978,.767)*direct;
        vec3 rgb=c*light;
        if(k>2.5&&k<4.5){
          float rim=pow(1.-max(0.,dot(n,view)),3.);
          vec3 reflection=reflect(-view,n);
          float glint=pow(max(0.,dot(reflection,sun)),14.)+.63*pow(max(0.,dot(reflection,front)),9.);
          rgb+=vec3(.26,.198,.139)*(glint+.34*rim+.5*direct)*contact;
        }
        float rays=shaft(sideRay(eye)+vec2(4.443,-1.377),side+vec2(4.443,-1.377),vec2(.517,.69));
        rays+=shaft(sideRay(eye)+vec2(1.697,-1.377),side+vec2(1.697,-1.377),vec2(.517,.69));
        vec2 middle=vec2((latch()+jamb)*.5,lintel*.5);
        rays+=opened*shaft(frontRay(eye)-middle,entry-middle,vec2((jamb-latch())*.5,lintel*.5-.027));
        float dust=length(p-eye)*(.008+.065*rays);
        rgb=mix(rgb,vec3(1.,.777,.449),clamp(dust,0.,.61));
        rgb=mix(rgb,vec3(dot(rgb,vec3(.272,.613,.115))),.107);
        rgb=min(rgb,vec3(.58))+.407*(1.-exp(-max(rgb-.58,vec3(0.))*2.44));
        gl_FragColor=vec4(rgb,1.);
      }`})
  wall.addEventListener('dispose',()=>{contact.dispose();shadow.dispose();noise.dispose()})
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
        visible=.036+.47*sideWindow(sideRay(p))+.36*door(frontRay(p));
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
export function scattering(uniforms){
  const xyz=[],uv=[],indices=[],size=[]
  for(const [x,y,z,r,strength] of [[-1.327,.712,-4.862,.829,.59],[.71,1.221,-5.061,.581,.57],
    [1.15,1.59,-.451,.558,.61],[.457,2.236,-3.012,.721,.479]]){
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
