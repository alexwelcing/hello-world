// Courses run parallel to the eave. Offset odd rows half a shake and
// clip the outer ones against the bargeboard. Gaps expose black felt.
const {min,max,ceil}=Math
export function shakes(g,at,span,color){
  const {quad,fade,wear,far}=g
  const n=far?5:ceil(span/.438),rows=far?3:11
  for(let i=0;i<n;i++){
    const u=i/n,w=(i+1)/n
    quad(at(u,0,-.012),at(u,1,-.012),at(w,1,-.012),at(w,0,-.012),0x41362f)
  }
  for(let j=0;j<rows;j++){
    const shift=(j%2)*.5
    for(let i=0;i<n+shift;i++){
      const u=max(0,(i-shift)/n),w=min(1,(i-shift+1)/n)
      const b=j/rows,t=(j+1)/rows
      const d=far?0:.00091
      const end=t-(far?0:wear(.001,.008))
      const c=fade(color,wear(far?.87:.77,far?1.12:1.17))
      quad(at(u+d,b,0),at(u+d,end,.021),at(w-d,end-d,.021),at(w-d,b,0),c)
      if(!far&&wear()<.096){
        // Split end with an exposed strip of pale heartwood.
        const x=u+(w-u)*.47
        g.tri(at(x,b+.032,.023),at(x-.004,end,.023),at(x+.002,end,.023),fade(c,1.36))
      }
    }
  }
  if(!far)for(const end of [0,1])quad(at(end,0,.016),at(end,1,.019),at(end,1,-.123),at(end,0,-.12),fade(color,.78))
}

// Sag is shared by the two slopes and all their trimmings. Work in
// normalised roof coordinates to preserve the profile at either LOD.
export function saddle(g){
  const sag=.085+.028*(g.key%7)
  return (u,v)=>-4*sag*u*(1-u)*(1-.739*v)
}

export function coping(g,at,tone){
  const n=g.far?4:12
  const {quad,fade}=g
  for(let k=0;k<n;k++){
    const a=k/n,b=(k+1)/n
    quad(at(a,0,.061),at(a,.044,.029),at(b,.044,.029),at(b,0,.061),tone)
    quad(at(a,1,-.148),at(b,1,-.148),at(b,1,.009),at(a,1,.009),fade(tone,.91))
    if(!g.far)quad(at(a,.97,-.109),at(a,1,-.148),at(b,1,-.148),at(b,.97,-.109),fade(tone,.63))
  }
}

// Farm roofs were often patched with a short length of somebody else's
// tin. The lap is downslope and the upper sheet carries two nail heads.
export function patch(g,at,i,n){
  const {wear,quad,fade}=g
  const x=(i+.165)/n,z=wear(.53,.73),w=.81/n
  const h=wear(.14,.26),t=0x91897a
  const d=x+w
  quad(at(x,z,.033),at(x,z+h,.032),at(d,z+h,.035),at(d,z,.033),fade(t,wear(.83,1.17)))
  quad(at(x,z+h-.006,.037),at(d,z+h-.006,.037),at(d,z+h+.005,.024),at(x,z+h+.005,.024),0x493a30)
  for(const u of [x+.008,d-.009])quad(at(u,z+.015,.037),at(u+.004,z+.015,.037),at(u+.004,z+.028,.037),at(u,z+.028,.037),0x40342e)
}
