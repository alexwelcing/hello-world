import * as T from 'three'
import {stream} from '../plains/landform.js'

// Distant shapes seen through the wavy sash glass. Draw once for all
// windows in a house. The shader samples by the outgoing view direction.
// Red is the wash, green the foreground ground plane and blue the ink.
export function horizon(seed){
  const w=512,h=128,data=new Uint8Array(w*h*4),rnd=stream(seed^0x1c33)
  const {sin,cos,floor,ceil,max,min,hypot}=Math
  const offset=rnd()*6
  const roll=x=>60+4*sin(x*.0368155+offset)+1.28*sin(x*.09817)+.52*sin(x*.23316)
  for(let i=0;i<w;i++){
    const base=roll(i)
    for(let y=0;y<h;y++){
      const q=(y*w+i)*4,d=y-base
      const wash=sin(.121*y+.77*sin(i*.024544))+sin(.37*y+.049087*i)+sin(y*1.8+.171806*i)
      data[q]=min(255,max(0,floor(149+15*wash+18*(rnd()-.5))))
      data[q+1]=d<0?min(255,132-d*4):0
      data[q+3]=255
    }
  }
  function ink(x,y,s){
    if(y<0||y>=h)return
    const k=4*(y*w+(x&(w-1)))+2
    data[k]=max(data[k],min(255,s))
  }
  function stroke(x,y,u,v,r,s){
    const dx=u-x,dy=v-y,d=dx*dx+dy*dy||1
    for(let j=floor(min(y,v)-r);j<=ceil(max(y,v)+r);j++)
      for(let i=floor(min(x,u)-r);i<=ceil(max(x,u)+r);i++){
        const t=min(1,max(0,((i-x)*dx+(j-y)*dy)/d))
        const f=min(1,r+.58-hypot(i-x-dx*t,j-y-dy*t))
        if(f>0)ink(i,j,s*f)
      }
  }
  function limb(x,y,angle,length,r,n){
    const u=x+sin(angle)*length,v=y+cos(angle)*length
    stroke(x,y,u,v,r,204)
    if(n>0)for(const side of [-1,1])
      limb(u,v,angle+side*(.19+rnd()*.62),length*(.56+.25*rnd()),r*.67,n-1)
  }
  for(let i=0;i<260;i++){
    const x=floor(rnd()*w),y=roll(x),r=rnd()*2
    stroke(x,y-1,x+1.4,y+r,.9,61+97*rnd())
  }
  for(let i=0;i<9;i++){
    const x=16+i*57+rnd()*21
    limb(x,roll(x)-1,.14+rnd()*.16,3+rnd()*6,.91,4)
  }
  // Open wire on cross-arms, gently sagging between cedar poles.
  let last
  for(let j=0;j<6;j++){
    const x=44+j*29,y=roll(x)-2,t=y+10+j*1.41
    stroke(x,y,x-.65,t,.67,203)
    stroke(x-3.36,t-1,x+2.12,t-1,.56,201)
    if(last)for(let k=0;k<29;k++){
      const d=k/29
      ink(x+k-29,Math.round(last+d*(t-last)-6*d*(1-d)),108)
    }
    last=t
  }
  const texture=new T.DataTexture(data,w,h)
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.wrapS=T.RepeatWrapping
  texture.needsUpdate=true
  return texture
}
