import {batch,blend} from '../plains/mesh.js'
import {stream} from '../plains/landform.js'
import {shell} from './plan.js'

// One cell-local mesh for partitions, joinery and contents. The narrow
// top and end faces use different cuts of the same timber.
export function fittings(plan){
  const m=batch(0,0),rand=stream(plan.seed+74)
  const oak=0x795138,iron=0x37312c,linen=0xbb976a
  const dark=c=>blend(c,0x201718,.32),light=c=>blend(c,0xffda99,.19)
  function box(x,y,z,w,h,d,c){
    const a=x-w*.5,b=x+w*.5,u=z-d*.5,v=z+d*.5,l=y-h*.5,t=y+h*.5
    m.quad([a,l,v],[b,l,v],[b,t,v],[a,t,v],c)
    m.quad([b,l,u],[a,l,u],[a,t,u],[b,t,u],dark(c))
    m.quad([a,l,u],[a,l,v],[a,t,v],[a,t,u],dark(c))
    m.quad([b,l,v],[b,l,u],[b,t,u],[b,t,v],light(c))
    m.quad([a,t,v],[b,t,v],[b,t,u],[a,t,u],light(c))
    m.quad([a,l,u],[b,l,u],[b,l,v],[a,l,v],dark(c))
  }
  for(const {partition,x,z,width,depth,height} of plan.walls){
    if(!partition)continue
    const n=Math.ceil(depth/.182),d=depth/n
    box(x,height/2,z,width-.02,height,depth,0x4b392d)
    for(let i=0;i<n;i++)box(x,height/2,z+(i+.5)*d-depth/2,width,height,d-.008,
      blend(0x67513d,0xa68b65,.19+.71*rand()))
    for(const y of [.136,2.73])box(x,y,z,width+.072,.148,depth,oak)
  }
  for(const p of plan.portals)if(p.axis==='x'){
    const h=shell.height-p.height
    box(p.x,p.height+h/2,p.z,.129,h,p.width,0x947658)
    for(const s of [-1,1])box(p.x,p.height/2,p.z+s*(p.width/2+.045),.189,p.height,.09,oak)
    box(p.x,p.height+.055,p.z,.193,.11,p.width+.14,light(oak))
  }
  for(const {kind,x,z,width:w,depth:d,height:h} of plan.furniture){
    const side=w<d
    const wood=blend(oak,0x433a31,rand()*.68)
    if(kind==='runner'){
      box(x,.029,z,w,.009,d,0x67422d)
      for(const s of [-1,1])for(const b of [.08,.14,.19]){
        box(x+s*(w/2-b),.036,z,.025,.002,d-.08,linen)
        box(x,.037,z+s*(d/2-b),w-.08,.002,.025,linen)
      }
      for(let k=-2;k<3;k++)for(let i=-6;i<=6;i++){
        box(x,.037,z+k*.582+i*.036,.096+.062*(6-Math.abs(i)),.004,.035,Math.abs(i)%4===1?0xb68a53:0x7d452d)
      }
    }else if(kind==='stove'){
      box(x,.61,z,w,.85,d,iron)
      box(x,1.06,z,w+.09,.074,d+.06,0x473732)
      box(x,1.99,z-.15,.24,2,.24,iron)
      for(let i=0;i<3;i++)box(x,1.2+.75*i,z-.15,.255,.075,.255,0x62503e)
      for(const s of [-1,1])box(x+s*.31,.16,z,.105,.32,d-.09,iron)
      box(x,.64,z+d/2,.63,.47,.07,0x171416)
      for(let k=-2;k<=2;k++)box(x+k*.105,.59,z+d/2+.038,.058,.18+rand()*.14,.01,0xe78231)
      box(x,.886,z+d/2+.06,.181,.032,.06,0xad7b48)
    }else if(kind==='crate'){
      for(let i=0;i<5;i++)box(x,(i+.5)*h/5,z,w,h/5-.01,d,wood)
      for(const s of [-1,1])box(x+s*(w*.5-.06),h/2,z,.083,h,d+.04,light(wood))
    }else{
      const shelf=kind==='shelves',cot=kind==='cot'
      for(const a of [-1,1])for(const b of [-1,1])
        box(x+a*(w/2-.061),h/2,z+b*(d/2-.06),.071,h,.071,wood)
      const count=shelf?5:1
      for(let i=0;i<count;i++){
        const y=shelf?.18+(h-.18)*i/(count-1):h
        box(x,y,z,w,.069,d,wood)
        if(cot){
          box(x,y+.115,z,w-.062,.16,d-.06,linen)
          box(x+w*.13,y+.198,z,w*.68,.111,d+.03,0x72503b)
          box(x-w*.36,y+.224,z,w*.208,.145,d-.23,0xc1aa81)
          for(let n=0;n<8;n++)box(x+w*(.42-n*.082),y+.255,z,.038,.009,d,0xb68651)
        }else if(!shelf||i<count-1){
          for(let j=-2;j<=2;j++){
            if(rand()<.26)continue
            const xx=x+(side?0:j*w*.16),zz=z+(side?j*d*.16:0),h=.141+rand()*.127
            box(xx,y+.041+h/2,zz,.121,h,.127,blend(0x46372a,0x948864,rand()))
            box(xx,y+.064+h,zz,.093,.051,.093,iron)
          }
        }
      }
    }
  }
  return m.finish()
}
