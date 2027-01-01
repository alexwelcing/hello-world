// A pocket landscape print for the county gazette. Six inks per district.
// Drawn only when the selected survey cell changes. No external imagery.
import {hash,stream} from '../plains/landform.js'

const inks=[
  ['#243438','#794336','#235260','#bc5c36','#e0a35c','#ffe5a6'],
  ['#142d2c','#395040','#688674','#9c6037','#d7a567','#f7e3ab'],
  ['#242b31','#50483d','#4a6c79','#a95233','#caa97a','#f5dfaa'],
  ['#302b26','#704737','#58737b','#b57536','#e9b856','#fae9ac'],
  ['#302929','#774e38','#47616a','#c17d4e','#e2af74','#fceab7'],
  ['#17292d','#384c4d','#607b87','#986144','#c5a479','#f9dfaf'],
  ['#2a2725','#674b3b','#53616b','#ac573d','#e7a950','#ffe4b6'],
  ['#27252a','#443843','#505d6e','#a84d38','#d8864c','#ffda95']
]
export function woodcut(canvas,id,i,j){
  const [ink,loam,blue,clay,gold,paper]=inks[id],rand=stream(hash(i,j,1907))
  canvas.width=840;canvas.height=270
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.scale(2,2)
  function slab(color,...xy){
    c.fillStyle=color;c.beginPath()
    for(let k=0;k<xy.length;k+=2)c.lineTo(xy[k],xy[k+1])
    c.closePath();c.fill()
  }
  function line(color,w,...xy){
    c.beginPath();c.strokeStyle=color;c.lineWidth=w
    for(let k=0;k<xy.length;k+=2)c.lineTo(xy[k],xy[k+1])
    c.stroke()
  }
  function oval(color,x,y,w,h){
    c.beginPath();c.ellipse(x,y,w,h,0,0,7);c.fillStyle=color;c.fill()
  }
  const sun=83+rand()*73
  slab(blue,0,0,420,0,420,135,0,135)
  slab(gold,0,38,142,31,290,44,420,28,420,103,0,103)
  for(let n=0;n<33;n++){
    const x=rand()*470-40,y=rand()*48-4,w=rand()*140+20,h=rand()*11+1
    slab(n%4===0?paper:y<25?loam:blue,x-w,y+2,x-w*.32,y-h/2,x,y-h,x+w*.24,y-h*.25,x+w*.49,y-h*.34,x+w,y-1)
  }
  oval(paper,sun,50,21,21)
  for(let k=0;k<14;k++){
    const x=rand()*230
    slab(gold,x-38,53+k,x+8,51+k,x+55,53+k)
  }
  for(let n=0;n<2;n++){
    const mesa=id===7
    const ridge=[-30,140]
    for(let x=-24;x<480;x+=36){
      const h=67+10*n+rand()*(mesa?25:10)-10*Math.sin(x*.017+n)
      if(mesa)ridge.push(x,h+14,x+9,h,x+33,h-2)
      else ridge.push(x,h,x+15,h+rand()*5)
    }
    slab(n?loam:clay,...ridge,452,141)
  }
  slab(gold,0,88,210,84,440,92,440,141,0,141)
  for(let n=-7;n<14;n++){
    const x=19+n*44
    slab(n%3===0?loam:clay,198+(x-198)*.14,86,x+4,135,x+37,135)
    line(paper,.9,198+(x-198)*.19,89,x,135)
  }
  if(id===4||id===1){
    slab(blue,53,86,84,86,52,95,132,97,148,103,60,125,86,140,0,140,0,129,122,102,25,95)
    line(paper,1,47,96,129,100,104,107,38,122)
  }
  function house(x,y,size){
    c.save();c.translate(x,y);c.scale(size,size)
    slab(ink,0,-24,56,-21,56,2,1,0)
    slab(paper,0,0,0,-22,15,-39,31,-23,31,0)
    slab(ink,-5,-21,14,-44,53,-41,70,-19,32,-20,14,-38,0,-21)
    slab(clay,17,-41,53,-40,67,-22,34,-23)
    for(let m=0;m<11;m++)line(loam,.65,18+3*m,-41,34+3*m,-24)
    for(let m=0;m<9;m++)line(loam,.52,1,-2-m*2.2,31,-2-m*2.2)
    slab(ink,11,0,11,-17,19,-17,19,0)
    for(const u of [3,21,38,49]){
      const color=u>32?gold:ink
      slab(color,u,-16,u+6,-16,u+6,-8,u,-8)
      line(u>32?ink:paper,.7,u+3,-16,u+3,-8)
    }
    slab(ink,43,-37,43,-47,48,-47,48,-37)
    line(ink,1.5,-7,0,62,2)
    c.restore()
  }
  function windmill(x,y,size){
    c.save();c.translate(x,y);c.scale(size,size)
    line(ink,1.8,-7,0,0,-64,7,0)
    for(let t=0;t<5;t++){
      const w=7-t*1.3
      line(ink,.85,-w,-t*11,w-1,-11-t*11,1-w,-11-t*11,w,-t*11)
    }
    c.translate(0,-64)
    oval(ink,0,0,3,3)
    for(let t=0;t<16;t++){
      c.rotate(Math.PI/8)
      slab(ink,0,4,3,13,3.5,19,-1,18)
      line(ink,.55,-1,17,7,16)
    }
    c.restore()
  }
  function tree(x,y,s){
    line(ink,s*2,x,y,x+1,y-21*s,x-2*s,y-35*s)
    for(let t=0;t<10;t++){
      const a=(rand()-.5)*26*s,h=s*(16+21*rand())
      line(ink,s,x,y-12*s,x+a*.35,y-h*.85,x+a,y-h)
      if(id===1||id===5||t%3===1)oval(t%4?ink:loam,x+a,y-h,s*(2+rand()*6),s*(4+rand()*5))
    }
  }
  for(let k=0;k<(id===1?22:7);k++)tree(rand()*156-8,87+rand()*3,.25+rand()*.65)
  if(id===6)for(let k=0;k<3;k++)windmill(156+k*22,86,.25+k*.07)
  house(253,91,.94);house(319,92,.51)
  windmill(221,90,.78)
  if(id===2)house(163,88,.63)
  tree(362,94,1.45);tree(398,94,.79)
  for(let n=0;n<5;n++){
    const x=155+n*8+rand()*8,y=18+rand()*16
    line(ink,1,x-4,y-2,x,y,x+3,y-2)
  }
  for(const side of [-1,1]){
    const f=side===1?420:0
    for(let k=0;k<155;k++){
      const x=f-side*rand()*140,y=134-rand()*20,h=rand()*(id===3?36:16)+5
      line(ink,1.1,x,137,x-4,y,x-10,y-h)
      line(k%7===1?paper:loam,2.5,x-9,y-h*.8,x-12,y-h)
    }
  }
  line(ink,1.5,0,104,75,99,142,98,187,94)
  for(let j=0;j<4;j++){
    const x=j*53,h=21-j*3,y=117-j*5
    slab(ink,x-3,y+3,x-7,y-h,x-1,y-h-1,x+2,y)
  }
  const image=c.getImageData(0,0,840,270)
  for(let k=0;k<image.data.length;k+=4){
    const d=(rand()-.5)*24
    for(let n=0;n<3;n++)image.data[k+n]+=d
  }
  c.putImageData(image,0,0)
}
