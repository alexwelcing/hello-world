// Shared by the river runs and the three outlying stops. The wind bends
// all canopy growth in the same direction, including the bare scaffold.
// The geometry uses the same planting coordinates as the navigation mesh.
import {TAU,blend,randomStream} from './habitat-shapes.js'
const {sin,cos,max}=Math

// Grass blades are individually bent in the wind. The darker base settles
// into the earth while a narrow stroke of sunlight catches the dry tips.
export function straw(b,x,y,z,h,c,rng,n=9,w=.016){
  for(let j=0;j<n;j++){
    const a=rng()*TAU,dx=sin(a)*h*.14,dz=cos(a)*h*.14
    const l=h*(.37+.63*rng()),u=.25*l+dx*1.87,v=dz*2.15
    const X=x+dx,Z=z+dz
    const gain=.78+.38*rng(),k=w*(.54+rng()*.71)
    const start=b.v(X-k,y-.037,Z,c,.58*gain)
    b.v(X+k,y-.037,Z,c,.76*gain)
    b.v(X+u*.30-k*.45,y+.55*l,Z+v*.44,c,gain,.026*l)
    b.v(X+u*.30+k*.45,y+.55*l,Z+v*.44,c,gain,.026*l)
    b.v(X+u,y+l,Z+v,c,1.19*gain,.16*l)
    b.quad(start,start+1,start+3,start+2)
    b.tri(start+2,start+3,start+4)
  }
}

// Tapered limbs, cracks and new shoots are a branching skeleton. Only
// a few dead leaves remain clinging to each twig. A separate seed keeps
// world layout independent of the number of twigs on an individual tree.
export function snag(b,x,y,z,h,bark,tint,{twigs=6,leaves=4,fruit,lean=.1}={}){
  const seed=(x*7721+z*84653+h*631)|0
  const r=randomStream(seed)
  const turn=r(0,TAU),flare=r(.83,1.21)
  const root=[x,y-.21,z],fork=[x+h*r(-.082,.046),y+r(.223,.337)*h,z+h*r(-.05,.05)]
  const leader=[fork[0]+h*lean*.9,y+h*.56,fork[2]+h*r(-.12,.11)]
  const end=[x+h*(lean+r(-.08,.12)),y+.84*h,z+h*r(-.14,.16)]
  b.pole(root,fork,h*.053*flare,bark,h*.036,7)
  b.pole(fork,leader,h*.037,bark,h*.022,6)
  b.pole(leader,end,h*.023,bark,h*.008,5)
  for(let i=0;i<4;i++){
    const angle=TAU*i/4+x
    b.pole([x,y+.19*h,z],[x+.16*h*sin(angle),y-.03,z+.16*h*cos(angle)],h*.033,bark,.009,4)
  }
  for(let j=0;j<twigs;j++){
    const a=turn+j*2.41+r(-.31,.31)
    const t=j/max(1,twigs-1)
    const split=t<.61?fork:leader,dest=t<.61?leader:end
    const growth=t===0?0:t===1?1:r(.07,.87)
    const from=split.map((u,i)=>u+(dest[i]-u)*growth)
    const spread=r(.12,.249)*h*(1.11-t*.49)
    const elbow=[from[0]+spread*sin(a),from[1]+r(.065,.246)*h,from[2]+spread*cos(a)]
    b.pole(from,elbow,h*r(.015,.024),bark,.009*h,5)
    for(let n=0;n<3;n++){
      const u=a+(n-1)*r(.47,1.62)
      const length=(.094+r()*.15)*h
      const k=[elbow[0]+(sin(u)+lean)*length,elbow[1]+(.49+.63*r())*length,elbow[2]+cos(u)*length]
      b.pole(elbow,k,h*.0097,bark,h*.0041,4)
      if(fruit&&r()<.31)fruit(k[0],k[1]-.077,k[2])
      for(const s of [-1,1]){
        const angle=u+r(.49,1.09)*s
        const tip=[k[0]+(sin(angle)*.13+lean*.36)*h,k[1]+r(.035,.174)*h,k[2]+.09*h*cos(angle)]
        const pale=blend(bark,0xbda585,r(0,.27))
        b.pole(k,tip,h*.0045,pale,.0025,3)
        if(leaves&&r()>.41){
          const color=blend(tint,0xc08841,r(0,.42))
          for(let i=0;i<leaves;i++){
            const f=r(.24,1.05)
            const u=k[0]+(tip[0]-k[0])*f+r(-.027,.027)*h
            const v=k[1]+(tip[1]-k[1])*f+r(-.031,.031)*h
            const w=k[2]+(tip[2]-k[2])*f+r(-.027,.027)*h
            const radius=r(.012,.029)*h
            const angle=r(-.92,1.68),dx=radius*cos(angle),dy=radius*sin(angle)
            const a=b.v(u-dx,v-dy,w,color,r(.66,.92),.009)
            b.v(u+dx-dy*.62,v+dy+dx*.62,w+.6*radius,color,r(1.02,1.21),.032)
            b.v(u+dx+dy*.57,v+dy-dx*.57,w-.76*radius,color,.87,.031)
            b.tri(a,a+1,a+2)
          }
        }
      }
    }
  }
}

// A single span includes its leading pole. Consecutive spans can be drawn
// independently in separate cells and still meet at their insulators.
export function wireSpan(b,x,y,z,X,Y,Z,height=4.8){
  const dark=0x40392f
  b.pole([x,y-.5,z],[x,y+height,z],.112,dark,.063,6)
  const d=Math.hypot(X-x,Z-z),u=(Z-z)/d,v=(x-X)/d
  const H=y+height-.31
  b.pole([x-u*.79,H,z-v*.79],[x+u*.79,H,z+v*.79],.077,0x68513a,.068,4)
  for(const s of [-.59,.59]){
    const U=u*s,V=v*s
    b.pole([x+U,H,z+V],[x+U,H+.16,z+V],.049,0x777c72,.051,5)
    let from=[x+U,H+.15,z+V]
    for(let j=1;j<=8;j++){
      const t=j/8
      const to=[x+U+t*(X-x),H+.15+t*(Y-y)-d*.167*t*(1-t),z+V+t*(Z-z)]
      b.pole(from,to,.012,dark,.012,3)
      from=to
    }
  }
}
