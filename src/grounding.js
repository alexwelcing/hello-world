// A projected shadow volume uses the depth already cached under the
// residents. Reconstruct each receiver in metres relative to the caster,
// even with a cropped Watch camera or a house on a rotated survey lot.
import * as T from 'three'
import {bindReceiver,projectReceiver} from './plains/receiver.js'
import {J} from './resident-geometry.js'

const vertexShader=`
uniform vec4 bounds;
uniform vec2 shadowRay;
uniform bool platform;
varying vec2 plane;
void main(){
#ifdef PLATE
  vec2 corner=mix(bounds.xy,bounds.zw,position.xz+.5);
  vec3 v=vec3(corner.x,platform?0.:position.y*1.36,corner.y);
  v.xz-=shadowRay*v.y;
  plane=corner;
#else
  plane=mix(bounds.xy,bounds.zw,position.xy+.5);
  vec3 v=vec3(plane.x,0.,plane.y);
#endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
}`

// Both the analytic habitat shadows and the home mask share the same
// skeleton. Each row names two anchors, radius and minimum penumbra.
const segments=[
  [6,3,.208,.047],[3,2,.16,.04],[2,11,.142,.02],
  [6,7,.098,.027],[7,8,.066,.031],[2,9,.063,.02],[2,10,.063,.02],
  [0,3,.058,.032],[1,3,.058,.032],[4,6,.072,.022],[5,6,.072,.022]
]

const fragmentShader=`
  varying vec2 plane;
  uniform vec3 anchors[12];
  uniform vec2 shadowRay;
  uniform float power,size;
#ifdef PLATE
  uniform bool platform;
  uniform vec4 bounds;
  uniform sampler2D silhouette;
  ${projectReceiver}
#endif
  vec2 p,projected;
  float altitude;
#ifndef PLATE
  float pen(vec3 a,vec3 b,float w,float soft){
    vec2 begin=a.xz+a.y*shadowRay;
    vec2 axis=b.xz+b.y*shadowRay-begin;
    vec2 delta=projected-begin;
    float t=clamp(dot(axis,delta)/max(dot(axis,axis),.0001),0.,1.);
    float height=mix(a.y,b.y,t)-altitude;
    float blur=soft+min(.32,.119*max(0.,height));
    float x=length(delta-axis*t);
    return (1.-smoothstep(max(0.,w-blur*.57),w+blur,x))
      *smoothstep(-w-.055,.028,height)*min(1.,1.82*w/blur);
  }
#endif
  float paw(vec3 foot){
    float lift=max(0.,abs(foot.y-altitude)-.045);
    float r=length(p-foot.xz);
    return (1.-smoothstep(.022,.122*size+lift*.51,r))*(1.-smoothstep(0.,.25,lift));
  }
  void main(){
#ifdef PLATE
    // Only the flat threshing deck is drawn after the cache. A movable
    // support receives separate contacts on its own mesh.
    if(platform){
      p=plane;altitude=0.;
      gl_FragDepth=gl_FragCoord.z;
    }else{
      vec3 receiver=surface();
      if(abs(receiver.y)>.68)discard;
      p=receiver.xz;
      altitude=receiver.y;
    }
#else
    p=plane;
    altitude=0.;
#endif
    projected=p+altitude*shadowRay;
    vec3 chest=anchors[3],hip=anchors[6];
#ifdef PLATE
    vec4 mask=texture2D(silhouette,(projected-bounds.xy)/(bounds.zw-bounds.xy));
    float footprint=altitude<0.?mix(mask.g,mask.r,min(1.,-altitude/.56)):
      (altitude<.21?mix(mask.g,mask.b,altitude/.21):mix(mask.b,mask.a,(altitude-.21)/.47));
#else
    float footprint=0.;
    ${segments.map(([a,b,w,soft])=>
      `footprint=max(footprint,pen(anchors[${a}],anchors[${b}],${w}*size,${soft}));`
    ).join('\n    ')}
#endif
    float toes=max(max(paw(anchors[0]),paw(anchors[1])),max(paw(anchors[4]),paw(anchors[5])));
    vec2 center=mix(hip.xz,chest.xz,.58);
    float lift=max(0.,chest.y-altitude);
    float ambient=(1.-smoothstep(.02,.48*size+.13*lift,length(p-center)))*
        (1.-smoothstep(.28,1.19,lift))*smoothstep(-.03,.22,chest.y-altitude);
    float shadow=power*footprint*(1.-.57*smoothstep(.84,2.98,lift));
    float contact=max(.79*toes,.49*ambient);
    float alpha=1.-(1.-contact)*(1.-shadow);
    gl_FragColor=vec4(mix(vec3(.076,.068,.079),vec3(.056,.033,.022),contact),alpha);
  }`

// Orient a local anatomical landmark using the same dual palette the GPU
// uses for skinning. No second mesh, draw, or history-dependent pose.
export function jointPoint(out,q,d,x,y,z){
  const ax=q.y*z-q.z*y,ay=q.z*x-q.x*z,az=q.x*y-q.y*x
  return out.set(
    x+2*(q.w*(ax+d.x)+q.y*(az+d.z)-q.z*(ay+d.y)-d.w*q.x),
    y+2*(q.w*(ay+d.y)+q.z*(ax+d.x)-q.x*(az+d.z)-d.w*q.y),
    z+2*(q.w*(az+d.z)+q.x*(ay+d.y)-q.y*(ax+d.x)-d.w*q.z))
}

// Build the small shadow once per pose in the light's plane. Each channel
// is the silhouette at a receiver elevation. Keep ground level exact and
// interpolate the penumbra on slopes and steps. The depth lookup and paw
// contacts still run at display resolution, independent of camera scale.
const levels=[-.56,0,.21,.68]
function smooth(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
function makeSilhouette(anchors,bounds,ray){
  const n=96,pixels=new Uint8Array(n*n*4)
  const texture=new T.DataTexture(pixels,n,n)
  texture.minFilter=texture.magFilter=T.LinearFilter
  // A held pose can be rendered many times while a camera orbits it.
  // Compare coordinates exactly so a single moving joint invalidates
  // the mask and a replay never inherits a previous frame's rounding.
  const last=anchors.map(()=>new T.Vector3()),direction=new T.Vector2()
  let scale
  function draw(size){
    let dirty=size!==scale||!direction.equals(ray)
    for(let i=0;i<anchors.length;i++){
      if(!last[i].equals(anchors[i]))dirty=true
      last[i].copy(anchors[i])
    }
    if(!dirty)return
    direction.copy(ray)
    scale=size
    pixels.fill(0)
    const dx=(bounds.z-bounds.x)/n,dz=(bounds.w-bounds.y)/n
    for(const segment of segments){
      const a=anchors[segment[0]],b=anchors[segment[1]]
      const w=segment[2]*size,soft=segment[3]
      const x=a.x+a.y*ray.x,z=a.z+a.y*ray.y
      const vx=b.x+b.y*ray.x-x,vz=b.z+b.y*ray.y-z
      const inv=1/Math.max(.0001,vx*vx+vz*vz)
      // Visit only texel centres within this segment's widest penumbra.
      const r=w+soft+Math.min(.32,.119*Math.max(0,a.y-levels[0],b.y-levels[0]))
      const left=Math.max(0,Math.floor((x+Math.min(0,vx)-r-bounds.x)/dx))
      const end=Math.min(n,Math.ceil((x+Math.max(0,vx)+r-bounds.x)/dx))
      const top=Math.max(0,Math.floor((z+Math.min(0,vz)-r-bounds.y)/dz))
      const stop=Math.min(n,Math.ceil((z+Math.max(0,vz)+r-bounds.y)/dz))
      for(let row=top;row<stop;row++){
        const pz=bounds.y+(row+.5)*dz-z
        for(let col=left;col<end;col++){
          const px=bounds.x+(col+.5)*dx-x
          const t=Math.max(0,Math.min(1,(px*vx+pz*vz)*inv))
          const u=px-t*vx,v=pz-t*vz
          if(u*u+v*v>r*r)continue
          const distance=Math.sqrt(u*u+v*v),y=a.y+(b.y-a.y)*t
          const offset=4*(row*n+col)
          for(let k=0;k<4;k++){
            const h=y-levels[k]
            if(h<=-w-.055||pixels[offset+k]===255)continue
            const blur=soft+Math.min(.32,.119*Math.max(0,h))
            if(distance>=w+blur)continue
            const amount=(1-smooth(Math.max(0,w-blur*.57),w+blur,distance))*
              smooth(-w-.055,.028,h)*Math.min(1,1.82*w/blur)
            pixels[offset+k]=Math.max(pixels[offset+k],Math.round(amount*255))
          }
        }
      }
    }
    texture.needsUpdate=true
  }
  return {texture,draw}
}

export function shade(plate){
  const anchors=Array.from({length:12},()=>new T.Vector3())
  const shadowRay=new T.Vector2(),bounds=new T.Vector4(-.55,-.55,.55,.55)
  const uniforms={anchors:{value:anchors},shadowRay:{value:shadowRay},bounds:{value:bounds},
    size:{value:1},power:{value:.4},platform:{value:false}}
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    side:plate?T.BackSide:T.DoubleSide,forceSinglePass:true,defines:plate?{PLATE:1}:{},
    uniforms,vertexShader,fragmentShader})
  const shadow=new T.Mesh(plate?new T.BoxGeometry(1,1,1):new T.PlaneGeometry(1,1),mat)
  shadow.frustumCulled=false
  const mask=plate&&makeSilhouette(anchors,bounds,shadowRay)
  if(plate){
    bindReceiver(shadow,plate)
    uniforms.silhouette={value:mask.texture}
    mat.addEventListener('dispose',()=>mask.texture.dispose())
  }
  shadow.userData.fit=(resident,light=1,indoors=0,platform=false)=>{
    uniforms.platform.value=platform
    const {root,occluders,mesh,measurements:m}=resident
    const {sunDir,qr,qd}=mesh.material.uniforms
    const sun=sunDir.value
    shadowRay.set(-sun.x,-sun.z).multiplyScalar((.93-.34*indoors)/Math.max(.34,sun.y))
    if(root.parent?.rotation.y){
      const a=root.parent.rotation.y,c=Math.cos(a),s=Math.sin(a)
      shadowRay.set(c*shadowRay.x-s*shadowRay.y,s*shadowRay.x+c*shadowRay.y)
    }
    const size=m.size,scale=mesh.scale.x*root.scale.x
    uniforms.size.value=size*scale
    uniforms.power.value=indoors*.34+(1-indoors)*(.052+.505*light)
    for(let i=0;i<6;i++)anchors[i].copy(occluders[i])
    const pick=(i,j,x,y,z)=>{
      const s=j===J.head?m.face:size
      jointPoint(anchors[i],qr.value[j],qd.value[j],x*s,y*s,z*s)
    }
    pick(6,J.body,0,.62,-.376)
    pick(7,J.tailMid,0,.39,-.437-.443*m.tail)
    pick(8,J.tailTip,0,.32,-.437-1.023*m.tail)
    for(const s of [-1,1])pick(s<0?9:10,J.head,s*(m.pip?.422:.296),m.pip?.243:.475,m.pip?-.39:-.249)
    pick(11,J.head,0,-.038,.21)
    let x0=0,z0=0,x1=0,z1=0
    for(const v of anchors){
      v.multiplyScalar(scale).applyQuaternion(root.quaternion).add(root.position).sub(shadow.position)
      const x=v.x+shadowRay.x*v.y,z=v.z+shadowRay.y*v.y
      x0=Math.min(x0,v.x,x);x1=Math.max(x1,v.x,x)
      z0=Math.min(z0,v.z,z);z1=Math.max(z1,v.z,z)
    }
    const r=.52*size*scale
    bounds.set(x0-r,z0-r,x1+r,z1+r)
    if(mask)mask.draw(uniforms.size.value)
  }
  return shadow
}
