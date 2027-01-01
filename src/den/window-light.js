// Transfer under the same roof, shared by painted surfaces, residents and
// movable props. Rays are baked in threshold metres before blurring the
// furniture density grid. Brightness, tint and moving receivers stay live.
import * as T from 'three'
import {daylight} from '../plains/sky-light.js'
import {shell} from '../buildings/plan.js'

const X=35,Y=13,Z=25
export function bakeTransmission(density,w,h,d,range,wick){
  // Reserve 22 cm at the emitting end of a segment so the flame can
  // shine past its own glass. A partially screened ray admits a trace of
  // bounce. Interpolation between samples softens the edge on the wall.
  function ray(x,y,z,u,v,a,skip){
    const dx=u-x,dy=v-y,dz=a-z
    const n=Math.ceil(Math.sqrt(dx*dx+dy*dy+dz*dz)*15)
    if(n<=2+skip)return 255
    // Increment in voxel space. A segment starts inside the convex
    // room so a ray leaving the grid cannot encounter another caster.
    const di=dx*w/(8.5*n),dj=dy*h/(3.02*n),dl=dz*d/(6.1*n)
    let i=x*w/8.5+2*di,j=y*h/3.02+2*dj,l=z*d/6.1+2*dl
    let clear=255
    for(let k=2;k<n-skip;k++,i+=di,j+=dj,l+=dl){
      if(i<0||j<0||l<0||i>=w||j>=h||l>=d)break
      if(density[(i|0)+w*((j|0)+h*(l|0))]){
        clear*=.27
        if(clear<12)return 12
      }
    }
    return clear
  }
  const bytes=new Uint8Array(X*Y*Z*4)
  let k=0
  for(let c=0;c<Z;c++)for(let b=0;b<Y;b++)for(let a=0;a<X;a++){
    const x=(a+.5)*8.5/X,y=(b+.5)*3.02/Y,z=(c+.5)*6.1/Z
    bytes[k++]=ray(x,y,z,4.25+range[0],range[1],6.1+range[2],4)
    bytes[k++]=ray(x,y,z,4.25+wick[0],wick[1],6.1+wick[2],3)
    // West and north transfers follow the oblique rays in windowGLSL.
    bytes[k++]=ray(x,y,z,.05,y+.394*(x-.05),z+.463*(x-.05),0)
    bytes[k++]=ray(x,y,z,x+.25*z,y+.46*z,.05,0)
  }
  const texture=new T.Data3DTexture(bytes,X,Y,Z)
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

export function sunlight(){
  return {localSun:{value:new T.Vector3()},beamPaint:{value:new T.Vector3()},
    skyPaint:{value:new T.Vector3()},solarWash:{value:new T.Vector3()}}
}
export function illuminate(u,day,angle=0){
  const {sun,beam,sky,evening,direct,warm}=day
  const c=Math.cos(angle),s=Math.sin(angle)
  u.localSun.value.set(sun[0]*c-sun[2]*s,sun[1],sun[2]*c+sun[0]*s)
  u.beamPaint.value.fromArray(beam)
  u.skyPaint.value.fromArray(sky)
  u.solarWash.value.set(direct,warm,evening)
}

// Movable materials borrow the active room's fields and drop references
// when the camera leaves. No per-creature copy of the probes or shadow map.
export function receivers(){
  const u={...sunlight(),indoors:{value:0},practical:{value:0},transferGrid:{value:null},raysMap:{value:null},
    opened:{value:0},coal:{value:new T.Vector3()},flame:{value:new T.Vector3()},
    clock:{value:0},kitchen:{value:new T.Vector2(-5,5)}}
  illuminate(u,daylight(0))
  return u
}
export function borrow(u,day,rotation,room,inside=1){
  if(day)illuminate(u,day,rotation)
  u.indoors.value=room?inside:0
  u.practical.value=room?.lamplit.value||0
  u.transferGrid.value=room?.transferGrid.value||null
  u.raysMap.value=room?.raysMap.value||null
  if(!room)return
  u.kitchen.value.copy(room.kitchen.value)
  u.opened.value=room.opened.value
  u.coal.value.copy(room.fireAt.value)
  u.flame.value.copy(room.wick.value)
  u.clock.value=room.clock.value
}

export const windowGLSL=`
  uniform highp sampler3D transferGrid;
  uniform sampler2D raysMap;
  uniform vec3 localSun,beamPaint,skyPaint,solarWash;
  uniform float opened,clock;
  const float jamb=${(shell.entry/2).toFixed(5)};
  const float lintel=${shell.lintel.toFixed(5)};
  float pulse(){
    return .92+.043*sin(clock*7.44)+.031*cos(clock*13.86)+.066*sin(clock*4.71);
  }
  float sash(vec2 p){
    vec2 q=abs(p);
    float pane=(1.-smoothstep(.475,.537,q.x))*(1.-smoothstep(.662,.733,q.y));
    float bar=min(q.x,min(q.y,abs(q.y-.345)));
    return pane*(.16+.84*smoothstep(.009,.058,bar));
  }
  float latch(){
    float a=opened*1.6406095;
    return clamp(.043-jamb+(2.*jamb-.014)*(cos(a)+.212*sin(a)),-jamb,jamb);
  }
  float door(vec2 p){
    return smoothstep(latch()-.079,latch()+.068,p.x)*(1.-smoothstep(jamb-.124,jamb+.045,p.x))
      *(1.-smoothstep(lintel-.12,lintel+.03,p.y))*smoothstep(.014,.28,opened);
  }
  vec2 sideRay(vec3 p){return p.zy+vec2(-.463,.394)*(4.2-p.x);}
  vec2 westRay(vec3 p){return p.zy+vec2(.463,.394)*(4.2+p.x);}
  vec2 rearRay(vec3 p){return p.xy+vec2(.25,.46)*(6.05+p.z);}
  vec2 frontRay(vec3 p){return p.xy-vec2(.212,.346)*p.z;}
  float sideWindow(vec2 q){
    return sash(vec2(abs(q.x+3.07)-1.373,q.y-1.377));
  }
  vec4 transfer(vec3 p){
    return texture(transferGrid,(p+vec3(4.25,0.,6.1))/vec3(8.5,3.02,6.1));
  }
  // Two full resolution shadow atlases and two low frequency transfers.
  // Each aperture has a fixed projection; mix its lobes as the sun moves.
  vec4 flux(){
    return solarWash.x*(vec4(.245,.38,.092,.162)
      +vec4(.885,.76,.91,.79)*max(vec4(localSun.xz,-localSun.xz),vec4(0.)));
  }
  vec4 windows(vec3 p,vec4 grid){
    vec2 side=sideRay(p),entry=frontRay(p),back=rearRay(p);
    vec4 sx=texture2D(raysMap,(side+vec2(6.1,0.))/vec2(6.1,3.02));
    vec4 sz=texture2D(raysMap,(entry+vec2(4.25,0.))/vec2(8.5,3.02));
    float floorMask=1.-smoothstep(.038,.092,p.y);
    float lit=sideWindow(side)*(1.-mix(smoothstep(.005,.016,sx.r-(p.x+4.25)/8.5),sx.b,floorMask));
    float porch=door(entry)*(1.-mix(smoothstep(.006,.019,sz.g-(p.z+6.1)/6.1),sz.a,floorMask));
    float north=sash(vec2(abs(back.x)-2.56,back.y-1.434));
    return vec4(lit,porch,sideWindow(westRay(p))*grid.z,north*grid.w)*flux();
  }
  vec4 incidence(vec3 n){
    return max(vec4(dot(n,normalize(vec3(1.,.394,-.463))),
                    dot(n,normalize(vec3(.212,.346,1.))),
                    dot(n,normalize(vec3(-1.,.394,.463))),
                    dot(n,normalize(vec3(.25,.46,-1.)))),vec4(0.));
  }
  vec3 transmitting(vec4 rays,vec3 n){
    float z=dot(rays,vec4(.25)+incidence(n)*vec4(1.86,1.77,1.89,1.65));
    return beamPaint*vec3(1.107,.971,.772)*z;
  }
  vec3 lamps(vec3 p,vec3 n,vec3 coal,vec3 flame,vec2 bounds,vec4 grid){
    vec3 a=coal-p,b=flame-p;
    float weight=smoothstep(-.1,.12,min(p.x-bounds.x,bounds.y-p.x));
    float stove=(.34+.76*max(0.,dot(normalize(a),n)))/(.34+1.41*dot(a,a));
    float lamp=(.29+.78*max(0.,dot(normalize(b),n)))/(.29+1.51*dot(b,b));
    // Wide warm half-tones continue around the feet of cabinets even
    // when their tops cut the direct beam. Wick and coals pulse apart.
    vec2 glow=.18+.82*grid.xy;
    return (.028+.972*weight)*(1.+.37*solarWash.z)*
      (vec3(1.877,.541,.097)*stove*glow.r*pulse()
      +vec3(1.239,.731,.28)*lamp*glow.g*(1.+.035*sin(4.1*clock)));
  }
`

export const receiverGLSL=windowGLSL+`
  uniform float indoors,practical;
  uniform vec3 coal,flame;
  uniform vec2 kitchen;
  vec3 spill(vec3 p,vec3 n){
    vec4 grid=transfer(p+n*.094);
    return transmitting(windows(p,grid),n)+practical*lamps(p,n,coal,flame,kitchen,grid);
  }
  vec3 outdoorKey(vec3 n,float grain){
    float key=dot(n,localSun)+grain;
    return mix(skyPaint*.924,beamPaint,smoothstep(-.48,.96,key)*(.43+.57*solarWash.x));
  }
`

// The shadow passes use a single direction for an entire rigid body.
// Mix the local practicals into the window light as the sun goes down.
export const shadowGLSL=`
  uniform vec3 localSun,solarWash,coal,flame;
  uniform float opened,practical;
  vec2 castRay(vec3 origin,float outside){
    if(outside>.5)return -localSun.xz/max(.62,localSun.y);
    vec2 a=origin.xz-coal.xz,b=origin.xz-flame.xz;
    vec2 hearth=a/(.36+dot(a,a))+.79*b/(.45+dot(b,b));
    float direct=solarWash.x;
    vec2 source=vec2(localSun.x*.83,.52*localSun.y+localSun.z*.72+opened*.64);
    return practical*(.43+.51*solarWash.z)*hearth-direct*source;
  }
`
