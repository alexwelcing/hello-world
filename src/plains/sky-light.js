// One revolution every fifteen minutes of *committed* time. A short blue
// hour bridges sunset to sunrise without ever dropping the exposure to black.
// Columns: seconds, unwrapped bearing and altitude (degrees), direct light,
// warmth, evening, then the three display-RGB paints for sun, sky and soil.
export const dayLength=900
const keys=[
  [  0,  22,26, .96,.76,.00,  1.26,1.106,.903,  .628,.632,.662,  .138,.087,.049],
  [145,  51,43, .99,.42,.00,  1.22,1.135,.985,  .664,.673,.731,  .121,.093,.057],
  [318,  91,61,1.00,.19,.00,  1.17,1.125,1.03,  .679,.703,.765,  .128,.106,.076],
  [466, 126,41, .93,.55,.03,  1.24,1.099,.904,  .661,.659,.708,  .139,.091,.056],
  [605, 161,19, .84,.96,.21,  1.35,1.033,.731,  .586,.576,.662,  .151,.081,.043],
  [678, 179, 9, .48,1.0,.63,  1.29,.847,.618,  .512,.518,.633,  .128,.066,.046],
  [728, 214, 8, .07,.31,.96,   .84,.753,.849,  .421,.474,.603,  .084,.056,.057],
  [774, 272,13, .04,.02,1.0,   .69,.739,.863,  .396,.478,.606,  .062,.057,.073],
  [826, 343, 8, .22,.59,.71,  1.11,.809,.711,  .531,.524,.648,  .102,.069,.063],
  [861, 367,14, .73,.92,.21,  1.32,.995,.732,  .579,.584,.682,  .137,.078,.048],
  [900, 382,26, .96,.76,.00,  1.26,1.106,.903,  .628,.632,.662,  .138,.087,.049]
]
const clamp=x=>Math.max(0,Math.min(1,x))
const mix=(a,b,t)=>a+(b-a)*t

// Join each stroke with a slope-limited cubic. Neighbours straddling
// midnight share a tangent. Peaks turn without an overshoot or a hard cut.
const secants=keys.slice(1).map((row,i)=>row.map((v,k)=>(v-keys[i][k])/(row[0]-keys[i][0])))
const slopes=keys.map((row,i)=>row.map((_,k)=>{
  const n=secants.length
  const a=secants[(i+n-1)%n][k],b=secants[i%n][k]
  return a*b<=0?0:2*a*b/(a+b)
}))
export function daylight(seconds,rain=0,dust=0){
  let at=seconds%dayLength
  if(at<0)at+=dayLength
  let i=0
  while(keys[i+1][0]<=at)i++
  const a=keys[i],b=keys[i+1],span=b[0]-a[0],f=(at-a[0])/span
  const t=f*f*(3-2*f),start=f*(1-f)*(1-f)*span,end=f*f*(f-1)*span
  const v=k=>mix(a[k],b[k],t)+start*slopes[i][k]+end*slopes[i+1][k]
  const az=v(1)*Math.PI/180,alt=v(2)*Math.PI/180,r=Math.cos(alt)
  const sun=[Math.cos(az)*r,Math.sin(alt),-Math.sin(az)*r]
  const wet=clamp(rain),storm=clamp(dust)
  const evening=v(5)
  const direct=v(3)*(1-.81*wet)*(1-.28*storm)
  const warm=clamp(v(4)+.13*storm)*(1-.74*wet)
  const shade=1-.25*evening
  const wash=(index,red,green,blue)=>[
    mix(v(index),red*shade,wet),mix(v(index+1),green*shade,wet),mix(v(index+2),blue*shade,wet)]
  return {sun,direct,warm,evening,phase:at/dayLength,
    beam:wash(6,.91,.993,1.069),sky:wash(9,.599,.658,.724),ground:wash(12,.078,.072,.069)}
}
