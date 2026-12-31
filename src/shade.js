// Bake a tiny, transient directional height atlas. Multiple offsets also shade
// contact patches. Only RGB at each vertex survives the bake.
export function shade(p, c) {
  const n=512,k=27,atlas=new Float32Array(n*n)
  const project=(x,y,z)=>Math.floor((x+y*.65)*k+256)+Math.floor((z-y*.28)*k+256)*n
  for(let i=0;i<p.length;i+=3){
    const j=project(p[i],p[i+1],p[i+2])
    if(atlas[j]<p[i+1])atlas[j]=p[i+1]
  }
  const offsets=[-1,0,1,n,-n,n-1,n+1,-n-1,-n+1,-2*n+1,2*n-1,2,-2]
  for(let i=0;i<p.length;i+=3){
    let x=p[i],y=p[i+1],z=p[i+2],j=project(x,y,z),a=0
    for(let t of offsets)if(atlas[j+t]>y+.08)a++
    const s=Math.min(1,a/8)
    const depth=Math.min(1,Math.max(0,(Math.hypot(x,z*.69)-1.65)*.45))
    const gold=Math.max(0,1-(.2*(x+1.55)**2+.22*(z+1.4)**2))
    c[i]*=(1-.64*s)*(1-.29*depth)*(1+gold*.34)
    c[i+1]*=(1-.44*s)*(1-.13*depth)*(1+gold*.14)
    c[i+2]=c[i+2]*(1-.14*s)+.024*depth+.008*s
  }
}
