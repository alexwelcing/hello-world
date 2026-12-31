import * as T from 'three'

// The red channel records the highest surface in a projection along the
// sunlight. The other channels are reusable, linearly filtered noise. One
// 1 MiB map serves the cached glade and all of the moving water.
export function shade(p,c,faces) {
  const n=512,scale=n/16
  const rgba=new Uint8Array(n*n*4)
  let seed=1093
  for(let i=0;i<rgba.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    rgba[i+1]=seed>>>24
    rgba[i+2]=seed>>>16
    rgba[i+3]=seed>>>8
  }
  // Rasterize triangles once, including the undersides of bridge planks,
  // instead of rendering a dynamic shadow pass over the static scenery.
  const sun=new Float32Array(p.length)
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2]
    sun[i]=(x+y*.55+8)*scale-.5
    sun[i+1]=(z-y*.28+8)*scale-.5
    sun[i+2]=Math.min(255,y*51)
    const depth=Math.min(1,Math.max(0,(x*x*.13+z*z*.054)-.36))
    c[i]*=1-.14*depth
    c[i+1]*=1-.08*depth
    c[i+2]+=.009*depth
  }
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i]*3,b=faces[i+1]*3,d=faces[i+2]*3
    const x=sun[a],y=sun[a+1],h=sun[a+2]
    const bx=sun[b],by=sun[b+1],dx=sun[d],dy=sun[d+1]
    const left=Math.max(0,Math.ceil(Math.min(x,bx,dx))),right=Math.min(n-1,Math.max(x,bx,dx))
    const top=Math.max(0,Math.ceil(Math.min(y,by,dy))),bottom=Math.min(n-1,Math.max(y,by,dy))
    if(left>right||top>bottom)continue
    const det=(bx-x)*(dy-y)-(by-y)*(dx-x)
    if(Math.abs(det)<.0001)continue
    const ux=(dy-y)/det,uy=(x-dx)/det,vx=(y-by)/det,vy=(bx-x)/det
    const bh=sun[b+2]-h,dh=sun[d+2]-h
    for(let row=top;row<=bottom;row++){
      let u=ux*(left-x)+uy*(row-y),v=vx*(left-x)+vy*(row-y)
      for(let col=left;col<=right;col++,u+=ux,v+=vx){
        if(u<0||v<0||u+v>1)continue
        const k=4*(row*n+col)
        rgba[k]=Math.max(rgba[k],h+bh*u+dh*v)
      }
    }
  }
  const atlas=new T.DataTexture(rgba,n,n)
  // Linear filtering keeps the current moving smoothly. Mip selection
  // here previously repeated derivative work at each warped noise sample.
  atlas.generateMipmaps=false
  atlas.minFilter=T.LinearFilter
  atlas.magFilter=T.LinearFilter
  atlas.wrapS=atlas.wrapT=T.RepeatWrapping
  atlas.needsUpdate=true
  return atlas
}

export const field=`
  uniform sampler2D atlas;
  vec3 grain(vec2 p){return texture2D(atlas,p/512.).gba;}
  float cover(vec2 uv,float y){
    float delta=texture2D(atlas,uv).r*5.-y;
    return smoothstep(.035,.16,delta)*(1.-.85*smoothstep(.76,2.35,delta));
  }
  vec2 projected(vec3 p){return (p.xz+p.y*vec2(.55,-.28))/16.+.5;}
`

// Runs in the single cached colour/depth prepass, never in the animation loop.
export const shoreFragment=`
  varying vec3 tint,loc,detail;
  ${field}
  void main(){
    float kind=detail.x;
    vec2 uv=detail.yz;
    vec2 p=loc.xz+loc.y*vec2(.27,-.77);
    vec2 at=projected(loc);
    vec2 tap=vec2(.0024,.0013);
    float shade=(2.*cover(at,loc.y)+cover(at+tap,loc.y)+cover(at-tap,loc.y)
      +cover(at+vec2(-tap.y,tap.x),loc.y)+cover(at+vec2(tap.y,-tap.x),loc.y))/6.;
    vec3 broad=grain(p*2.25);
    vec3 leaf=grain(p*8.6+broad.xy*1.73);
    vec3 fine=grain(p*32.+leaf.xy*1.27);
    vec3 speck=grain(p*91.);
    float fleck=smoothstep(.51,.64,.47*broad.g+.32*leaf.r+.21*fine.r);
    float dapples=smoothstep(.39,.67,broad.r*.56+leaf.b*.38+fine.y*.15);
    float sun=min(1.,.22+dapples*.62+fleck*.41);
    vec3 color=tint;
    // The encoded material selects illustrated detail at its own scale.
    if(kind<1.5){
      color*=.88+.14*fine.g+.10*leaf.r+.054*speck.r;
      if(kind>.5){ // turf
        color*=.85+.26*broad.b+.18*leaf.r;
        color+=vec3(.11,.068,.004)*smoothstep(.78,.91,fine.r);
        color+=vec3(.14,.12,.05)*smoothstep(.90,.98,speck.b)*leaf.g;
      }
    }else if(kind<2.5){ // folding leaves
      float span=abs(uv.x-.5)*2.;
      float rib=1.-smoothstep(.015,.086,span);
      float edge=smoothstep(.81,1.,span);
      float vein=1.-smoothstep(.02,.15,abs(fract(uv.y*6.-span*1.46)-.5));
      color*=.92+fine.b*.13+.13*vein*span+.17*edge;
      color+=vec3(.13,.18,.025)*rib*uv.y;
    }else if(kind<4.5){ // weathered rocks and moss cushions
      float moss=kind>3.5?1.:smoothstep(.65,.73,.33*leaf.r+.37*fine.g+.21*broad.b+.24*uv.y);
      color=mix(color,color*vec3(.75,1.22,.43),moss);
      color*=.68+.45*leaf.g+.23*fine.r+.12*speck.r;
      color+=vec3(.15,.18,.048)*moss*smoothstep(.67,.96,fine.b);
      color*=1.-.23*(1.-smoothstep(.015,.064,abs(leaf.b*.8+fine.r*.2-.51)));
    }else if(kind<5.5){ // wet sand
      color*=.89+.19*speck.r+.11*fine.g;
      color=mix(color,color*vec3(.33,.54,.61),1.-smoothstep(.008,.091,loc.y));
    }else if(kind<6.5){ // timber
      vec3 grainline=grain(loc.xz*vec2(29.,4.)+.67*leaf.xy);
      color*=.76+.37*grainline.x+.13*fine.g;
    }else if(kind<7.5){ // petals
      color*=1.+.16*smoothstep(.4,.97,uv.y);
    }
    float lift=1.-smoothstep(1.14,3.04,length(loc.xz*vec2(.82,.57)));
    color*=mix(vec3(.51,.73,.84),vec3(1.29,1.20,.94),sun*.91+.09*lift);
    color*=mix(vec3(1.),vec3(.22,.36,.56),shade);
    color+=vec3(.009,.022,.025)*shade+vec3(.04,.027,.004)*fleck*(1.-shade);
    float haze=smoothstep(3.4,10.8,-loc.z);
    color=mix(color,vec3(.15,.42,.37),haze*.54);
    gl_FragColor=sRGBTransferOETF(vec4(color,1.));
  }`
