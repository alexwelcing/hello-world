// A bounded four-corner cache samples the district wash just once per
// quadrant of a ground patch. Global interpolation keeps the colours at
// shared vertices identical across rebase, rebuild and LOD.
import {SIZE} from './landform.js'
import {district,pigments} from './district.js'
import {blend} from './mesh.js'
const cache=Array.from({length:4},()=>({}))
export function underpaint(x,z){
  const u=x/SIZE,v=z/SIZE,i=Math.floor(u),j=Math.floor(v)
  const slot=cache[(i&1)+2*(j&1)]
  if(slot.i!==i||slot.j!==j){
    slot.i=i;slot.j=j
    slot.nw=pigments[district(i,j)].soil;slot.ne=pigments[district(i+1,j)].soil
    slot.sw=pigments[district(i,j+1)].soil;slot.se=pigments[district(i+1,j+1)].soil
  }
  const {nw,ne,sw,se}=slot
  if(nw===ne&&sw===se&&nw===sw)return nw
  return blend(blend(nw,ne,u-i),blend(sw,se,u-i),v-j)
}

// Distinct plant silhouettes in the local batch. Pick relatively few
// clumps to flower or set seed. The rest of the turf still responds to
// available water through the common ecology material.
const {sin,cos}=Math
function plume(m,x,y,z,dx,dz,h,r,root,tip){
  const head=[x+dx,y+h,z+dz]
  const stem=[x+dx*.8,y+h*.69,z+dz*.8]
  m.tri([x-.012,y,z],[x+.012,y,z+.004],head,root)
  for(const side of [-1,1]){
    const bar=[head[0]+side*r,head[1]-.11,head[2]+side*r*.59]
    m.tri(stem,bar,head,side<0?tip:blend(tip,root,.42))
  }
}
function disc(m,x,y,z,r,h,angle,col,shade){
  // Segmented pads and nodding flowers share this faceted profile.
  const a=r*cos(angle),b=r*sin(angle)
  const point=t=>[x+a*cos(t),y+h*sin(t),z+b*cos(t)]
  let p=point(0)
  for(let k=1;k<=6;k++){
    const q=point(k*Math.PI/3)
    m.tri(p,q,[x+.12*b,y-.1*h,z-.12*a],k<4?col:shade)
    p=q
  }
}
export function brush(m,d,x,y,z,roll){
  const a=roll*6.283,h=.41+.22*sin(a*3),c=pigments[d]
  y-=.02
  if(d===0||d===7){
    // Prickly pear. Lower pads overlap and the fruit catches the sun.
    const s=d===0?0x747038:0x716133
    disc(m,x,y+.077,z,.091,.141,a,s,0x43412c)
    for(const t of [-1,1]){
      const u=x+t*.084*cos(a),v=z+t*.084*sin(a)
      const l=.087+.087*(.5+.5*sin(a+t))
      disc(m,u,y+.152+l*.71,v,.084,l,a+t*.31,s,0x524c2f)
      if(roll<.68)disc(m,u,y+.152+l*1.71,v,.026,.038,a+t*.31,0xad4326,0x7d2922)
    }
  }else if(d===1||d===5||d===4){
    // Silver sage or a bluestem clump with a few upright flower spikes.
    for(let k=0;k<5;k++){
      const t=a+k*2.4,w=.18+.063*sin(t*3)
      const u=x+cos(t)*w,v=z+sin(t)*w
      m.tri([x-.059,y,z-.016],[x+.076,y+.012,z+.023],[u,y+.24+.087*sin(t*2),v],blend(c.root,c.tip,.5+.36*cos(t)))
    }
    if(d!==4)for(const side of [-1,1])
      plume(m,x,y,z,.2+side*.13,side*.14,h+.19,.041,c.tip,d===5?0xc6b1a5:0x99a56b)
  }else if(d===2){
    // Prairie sunflowers bow over in late summer.
    const u=x+.134,v=z-.064
    m.quad([x-.014,y,z],[x+.014,y,z],[u+.011,y+h,v],[u-.01,y+h,v],0x595632)
    m.tri([x,y+.113,z],[x+.091,y+.218,z],[x-.137,y+.232,z-.103],0x716733)
    disc(m,u,y+h,v,.103,.094,a,0xcc8527,0x95602b)
    for(const side of [-1,1])disc(m,u+.019*side*sin(a),y+h,v-.019*side*cos(a),.064,.055,a,0x573926,0x48301d)
  }else{
    // Surviving bearded wheat. On the exposed ridge it lies almost flat.
    for(let k=0;k<5;k++){
      const t=a+k*2.4
      plume(m,x+.12*sin(t),y,z+.11*cos(t),d===3?.175:.42,.083*sin(t),h*(d===3?1.19:.64)+.11*cos(t),.031,c.root,0xf0c789)
    }
  }
}
