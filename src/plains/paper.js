import {stream} from './landform.js'

// Generate the dry tooth of paper once at load. This covers every layer
// of the painting, including water and animated subjects. No frame readback.
export function paper(surface){
  const tile=document.createElement('canvas'),size=256
  const random=stream(7369)
  tile.width=tile.height=size
  const ctx=tile.getContext('2d')
  const image=ctx.createImageData(size,size)
  const p=image.data
  for(let k=0;k<p.length;k+=4){
    const x=k/4%size,y=Math.floor(k/4/size)
    const linen=(x%2===0?1:-1)+(y%2===0?1:-1)
    const grain=random()
    const tone=grain>.52?241:38
    p[k]=tone;p[k+1]=tone-5;p[k+2]=tone-12
    p[k+3]=Math.max(0,9*Math.abs(2*grain-1)+linen)
  }
  ctx.putImageData(image,0,0)
  for(let i=0;i<780;i++){
    const x=random()*size,y=random()*size
    ctx.strokeStyle=i%2?'#2418100b':'#fff2d30e'
    ctx.lineWidth=.4+.55*random()
    ctx.beginPath()
    ctx.moveTo(x,y)
    ctx.lineTo(x+2+random()*9,y-1.1-random()*3.6)
    ctx.stroke()
  }
  surface.style.setProperty('--tooth','url('+tile.toDataURL()+')')
}
