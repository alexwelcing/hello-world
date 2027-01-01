// Metres, Y up. Coordinates used for sampling are doubles. Only differences
// from a nearby cell origin are ever sent to the GPU. A district is a band
// of watershed, not a tile. Nothing about the seed depends on the camera.
import {drainage} from './drainage.js'
export const SIZE=32
// One local frame for the occupied farmhouse, its graded yard and the
// timber crossing. Distances along the approach start at the front sill.
export const site=Object.freeze({
  x:4.61,z:-22.3,rotation:-.36,scale:.96,front:2.23,floor:.444,
  width:1.56,height:2.12,porch:1.82,tread:.35,steps:3,stairWidth:2.12,
  deck:.94,begin:5.45,end:9.25,span:3.32
})
const sin=Math.sin(site.rotation),cos=Math.cos(site.rotation)
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export function ramp(a,b,x){
  const u=clamp((x-a)/(b-a))
  return u*u*(3-2*u)
}
export function hash(x,z,key){
  let v=Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495)^Math.imul(key,0x9e3779b1)
  v=Math.imul(v^v>>>16,0x7feb352d)
  v=Math.imul(v^v>>>15,0x846ca68b)
  return (v^v>>>16)>>>0
}
export function stream(seed){
  let counter=0
  return ()=>hash(counter++,seed,167)/4294967296
}
export function noise(x,z,key){
  const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j
  const u=a*a*(3-2*a),v=b*b*(3-2*b)
  return ((hash(i,j,key)*(1-u)+hash(i+1,j,key)*u)*(1-v)+
     (hash(i,j+1,key)*(1-u)+hash(i+1,j+1,key)*u)*v)/2147483648-1
}
export function landform(seed=42){
  // The surface is pinned at the simulation's shallows. Outside that area
  // each river bends within a shared belt, so two neighbours cannot cross.
  function channel(z,net=0){
    const k=seed+net*257,u=net===0?ramp(1.55,15,Math.abs(z)):1
    const bend=32*noise(.009*z,3,k)+11*noise(.033*z,7,k)+1.9*noise(z*.116,11,k)
    const lock=net===0?1-ramp(14,39,Math.abs(z)):0
    let c=net*228+(1-lock)*bend+lock*(u*3.25*Math.sin(z*.41)+.064*Math.sin(2.42*z))
    let w=.657+.04*Math.cos(z*4.1)+u*(1.12+.88*noise(.072*z,9,k))*(1-.72*lock)
    if(!net&&z>-46&&z< -6){
      // Keep the surveyed crossing in place across terrain seeds. Using
      // the common channel sampler moves the water and both banks together.
      const survey=ramp(-46,-28,z)*(1-ramp(-10,-6,z))
      const course=-5.1-5.7*ramp(22,29,-z)+9.8*ramp(-17.65,-10.85,z)
      c+=(course-c)*survey
      w+=(1.02-w)*survey
    }
    return [c,w]
  }
  const row=(x,z)=>channel(z,Math.round(x/228))
  // Profile coefficients for tableland, exposed shale and grassland.
  // Blend at watershed scale, independently of the streaming grid.
  function exposure(x,z){
    return ramp(-.36,.6,noise(x*.004,z*.006,seed+401)+.37*noise(x*.014,z*.013,seed+431))
  }
  function natural(x,z,r=row(x,z)){
    const d=Math.abs(x-r[0])-r[1],k=seed
    const home=ramp(2.4,15,Math.max(Math.abs(x),Math.abs(z)))
    const foothills=ramp(24,95,Math.abs(x)+Math.abs(z))
    const s=noise(.016*x,.017*z,k+2)
    const g=noise(x*.055,z*.062,k+4)
    const top=1.12+s*.95+.41*g+foothills*(4.7+3.9*noise(x*.006,z*.008,k+7)+s*2.9)
    const rough=.039*noise(x*1.7,z*1.6,k+5)+.089*noise(x*.33,z*.34,k+15)
    // Fluted escarpments give way to long alluvial slopes. Separate
    // shallow creek shoulders survive every ridge and every climate.
    const cut=foothills*exposure(x,z)
    const strike=noise(x*.044,z*.018,k+137)+.28*noise(x*.094,z*.083,k+61)
    const lip=ramp(-.15,.26,strike)*3.6+1.48*strike
    const terrace=Math.max(.075,top*(1-.36*foothills+.42*cut)+cut*lip)
    const width=8.8+foothills*(10.-7.*cut+4.*g)
    const wash=.15+ramp(.5,width,d)*(.24+home*terrace)
    const b=ramp(-.14,.38,d)
    return b*(wash+rough*(.41+.68*home)+.027*Math.sin(x*4+1.2*z))-(1-b)*.074
  }
  const lot=clamp(natural(site.x,site.z),1.09,1.72)
  const basin=drainage(channel,natural)
  // The first survey reserved graded ground for buildings. Its fifth
  // draw is the settlement roll. Keep the same exclusion before and after
  // streaming, without recursively building a parcel to sample its soil.
  let lastI,lastJ,reserved
  function cutting(x,z){
    const i=Math.floor(x/SIZE+.5),j=Math.floor(z/SIZE+.5)
    if(i!==lastI||j!==lastJ){
      lastI=i;lastJ=j
      const key=hash(i,j,seed+92)
      reserved=hash(4,key,167)<.19*4294967296?
        [i*SIZE+14*hash(0,key,167)/4294967296-7,j*SIZE+14*hash(1,key,167)/4294967296-7]:null
    }
    if(!reserved)return 1
    const distance=Math.hypot(x-reserved[0],z-reserved[1])
    return Math.max(ramp(8.56,12,distance),ramp(15,16,Math.max(Math.abs(x-i*SIZE),Math.abs(z-j*SIZE))))
  }
  function drainageAt(x,z,r=row(x,z)){
    const d=Math.abs(x-r[0])-r[1]
    const bank=1-ramp(.17,5.7,d)
    const outside=ramp(36,65,Math.max(Math.abs(x),Math.abs(z)))
    if(!outside||d<0)return {bank,flow:0,change:0}
    const sample=basin.sample(x,z)
    const weight=outside*ramp(.18,2.6,d)
    return {bank,flow:weight*sample.flow,change:weight*cutting(x,z)*sample.change}
  }
  function surface(x,z,r=row(x,z),survey){
    const h=natural(x,z,r)
    if(Math.abs(x)>36||Math.abs(z)>36){
      const change=(survey||drainageAt(x,z,r)).change
      return h+Math.max(change,-Math.max(0,h-.153))
    }
    if(x< -6||x>14||z< -34||z> -6)return h
    const dx=(x-site.x)/site.scale,dz=(z-site.z)/site.scale
    const u=Math.abs(cos*dx-sin*dz),v=sin*dx+cos*dz-site.front
    const width=4.83-2.95*ramp(1.7,5.1,v)
    const mask=(1-ramp(width,width+2.61,u))*ramp(-9.3,-6.58,v)*(1-ramp(10.7,13.3,v))
    if(!mask)return h
    const lip=site.porch+site.steps*site.tread
    const slope=ramp(lip,site.begin,v)
    const under=ramp(site.begin,site.begin+1,v)*(1-ramp(site.end-1,site.end,v))
    const grade=lot+(site.deck-lot)*slope-.55*ramp(site.end,11.9,v)-.58*under
    const d=Math.abs(x-r[0])-r[1]
    return h+(grade-h)*mask*ramp(.04,.72,d)
  }
  // Cells have independent random streams per layer, including scenery.
  function random(i,j,layer){return stream(hash(i,j,seed+layer))}
  return {seed,channel,row,surface,exposure,random,drainageAt,get catchments(){return basin.size}}
}
