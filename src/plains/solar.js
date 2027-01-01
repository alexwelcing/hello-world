// One cached solar depth field. The GPU compares the four depth neighbours
// *before* interpolating. Depth is orthographic over a 140.9 m frustum.
// Neither the filter's radius in metres nor its bias depends on canvas DPR.
export const lightSpace=`
  uniform mat4 solar;
  uniform highp sampler2DShadow occluder;
  vec3 solarUV(vec3 point){return (solar*vec4(point,1.)).xyz*.5+.5;}
  float fadeField(vec3 p){
    vec2 r=abs(p.xy-.5);
    return smoothstep(.431,.499,max(r.x,r.y));
  }
  float fieldTap(vec3 p){
    return mix(texture(occluder,p),1.,fadeField(p));
  }
`

// PCF on a tilted receiver. Slide each depth comparison along the local
// receiver plane, limiting the slope at silhouettes and retreated walls.
// The bias only clears a texel footprint, preserving contact at fence posts.
export const penumbra=`
  ${lightSpace}
  uniform float tapScale;
  float castLight(vec3 pos,vec3 normal){
    vec3 p=solarUV(pos);
    if(max(abs(p.x-.5),abs(p.y-.5))>=.5)return 1.;
    vec3 n=mat3(solar)*normal;
    // Convert the normal to a gradient in projected depth per UV.
    float xy=(72./140.9)/tapScale;
    vec2 slope=-n.xy*(xy*xy)*sign(n.z)/max(abs(n.z),.0022);
    vec2 a=vec2(.69,.235)*(.0009765625*tapScale);
    vec2 b=vec2(-a.y,a.x);
    vec3 u=vec3(a,dot(a,slope)),v=vec3(b,dot(b,slope));
    // Each hardware comparison still spans four neighbouring centres.
    // Allow their depth range as well, especially with a low setting sun.
    float span=dot(abs(slope),vec2(.0009765625*tapScale));
    p.z-=clamp(span+.000027,.00027,.0023);
    float light=.25*(texture(occluder,p+u)+texture(occluder,p-u)
                      +texture(occluder,p+v)+texture(occluder,p-v));
    return mix(light,1.,fadeField(p));
  }
`

// Only the two world rigs use this sampler. Portraits, tools, and the
// other habitats do not allocate a depth map or bind a dummy texture.
export const fieldVertex=`
#ifdef HOME_LIGHT
  ${lightSpace}
  uniform float exteriorKey;
  varying float fieldShade;
  void sampleField(vec3 pos){
    fieldShade=0.;
    if(exteriorKey>.001){
      vec3 p=solarUV(pos);
      p.z-=.00085;
      fieldShade=exteriorKey*(1.-fieldTap(p));
    }
  }
#else
  void sampleField(vec3 pos){}
#endif
`
export const fieldFragment=`
#ifdef HOME_LIGHT
  varying float fieldShade;
  vec3 fieldFilter(){return vec3(1.)-fieldShade*vec3(.414,.351,.238);}
#else
  vec3 fieldFilter(){return vec3(1.);}
#endif
`
