// Mercy Switch, a crib elevator on the east bank. The siding follows a
// level timber bed below the scale office. All parts use the terrain's
// pigment and depth passes, including the stamped letters and the glass.
import {hash,stream,ramp} from './landform.js'
import {blend} from './mesh.js'

// This is a surveyed siding, not one of the randomly generated doorways.
// The creek in alternate test landscapes may pass through this hill.
const X=-3.17,Z=-51.4,deck=4.43,rail=-4.6,bed=1.89
export const hasSwitch=world=>world.seed===42
export function switchClearing(x,z){
  x-=X;z-=Z
  return x>=-3.6&&x<=7.62&&z>=4.45&&z<=10.79 || x>=-6.59&&x<=7.4&&Math.abs(z)<6.48 || Math.abs(x-rail)<2&&Math.abs(z)<12
}
export function switchClearance(x,z){
  x-=X;z-=Z
  const lift=(x,z,w,d,h)=>h*(1-ramp(0,7,Math.max(Math.abs(x)-w,Math.abs(z)-d)))
  return Math.max(lift(x-2.09,z-6.15,5.4,1.6,5.53),lift(x,z,2.94,3.93,16.57),lift(x-4.8,z,2.48,3.59,6),
    lift(x-rail,z+4,1.55,4.56,5.68),lift(x-rail+1.85,z-.83,1,10.78,7.82))
}

const timber=0x716150,tar=0x332b27,iron=0x403b33,rust=0x8d4a32,lead=0x544f49,flour=0xd8be90
const letters={M:'060013233036',E:'30000636 0323',R:'06002031322303 1336',
  C:'3120100105162635',Y:'00132330 1316',S:'30100102132334352606',W:'00061623263630',
  I:'0030 1016 0636',T:'0030 1016',H:'0006 0333 3036'}
function lettering(m,word,y,z,w,h,color){
  const dx=w/(word.length*4),dy=h/6
  for(let i=0;i<word.length;i++){
    const l=-w/2+(4*i+.5)*dx,t=y+h*.5
    for(const path of letters[word[i]].split(' '))for(let k=2;k<path.length;k+=2){
      const a=l+dx*path[k-2],b=t-dy*path[k-1]
      const x=l+dx*path[k],v=t-dy*path[k+1]
      const s=dx*.36/Math.hypot(x-a,v-b),u=(x-a)*s,r=(v-b)*s
      m.quad([a-u-r,b-r+u,z],[a-u+r,b-r-u,z],[x+u+r,v+r-u,z],[x+u-r,v+r+u,z],color)
    }
  }
}

function builder(mesh){
  const w=([x,y,z])=>[x+X,y,z+Z]
  const face=(a,b,c,d,h)=>mesh.quad(w(a),w(b),w(c),w(d),h)
  const tri=(a,b,c,h)=>mesh.tri(w(a),w(b),w(c),h)
  function box(x,y,z,width,h,depth,c){
    const l=x-width/2,r=x+width/2,f=z+depth/2,b=z-depth/2,t=y+h
    const A=[l,y,f],B=[r,y,f],C=[r,y,b],D=[l,y,b]
    const E=[l,t,f],F=[r,t,f],G=[r,t,b],H=[l,t,b]
    face(A,B,F,E,c);face(C,D,H,G,c)
    face(B,C,G,F,c);face(D,A,E,H,c)
    face(E,F,G,H,c);face(D,C,B,A,blend(c,tar,.57))
  }
  function bar([x,y,z],[u,v,a],r,c){
    const d=Math.hypot(u-x,a-z),s=d?r*(a-z)/d:r,t=d?r*(x-u)/d:0
    face([x-s,y,z-t],[x+s,y,z+t],[u+s,v,a+t],[u-s,v,a-t],c)
    const f=r/Math.hypot(v-y,d),h=d*f
    const l=d?(x-u)*(v-y)*f/d:0,k=d?(z-a)*(v-y)*f/d:r
    face([x-l,y-h,z-k],[x+l,y+h,z+k],[u+l,v+h,a+k],[u-l,v-h,a-k],c)
  }
  function paint(x,y,z,w,h,c){
    face([x-w*.5,y,z],[x+w*.5,y,z],[x+w*.5,y+h,z],[x-w*.5,y+h,z],c)
  }
  return {box,bar,paint,tri,quad:face}
}

function gable(g,x,y,w,d,pitch,near){
  const {quad,tri,bar}=g
  for(const s of [-1,1]){
    tri([x-w,y,d*s],[x+w,y,d*s],[x,y+pitch,d*s],timber)
    const l=x+s*(w+.23),f=d+.16
    const edge=y-.23*pitch/w
    quad([l,edge,f],[x,y+pitch,f],[x,y+pitch,-f],[l,edge,-f],lead)
    bar([l,edge,f],[l,edge,-f],.073,tar)
    if(near){
      for(let z=-d;z<d;z+=.46)bar([l,edge+.028,z],[x,y+pitch+.028,z],.017,iron)
      for(const j of [-f,f])bar([l,edge,j],[x,y+pitch,j],.075,timber)
    }
  }
}

function scales(g,lod,rnd){
  const {box,bar,paint,quad,tri}=g
  box(4.62,2.59,0,3.93,5.22,5.86,rust)
  gable(g,4.62,7.81,1.98,2.93,.98,lod<2)
  paint(3.89,4.39,2.98,1.38,2.52,tar)
  paint(5.59,5.47,2.98,1.38,1.44,tar)
  if(lod>1)return
  for(let i=0;i<16;i++){
    const y=3.91+i*.24,c=blend(0x753d2a,0xa75138,rnd())
    paint(4.62,y,2.952,3.91,.224,c)
    quad([6.601,y,-2.93],[6.601,y,2.93],[6.601,y+.22,2.93],[6.601,y+.22,-2.93],c)
  }
  // A broken pane and a nailed-up sash over the ticket window.
  for(const x of [3.89,5.59]){
    paint(x,5.56,3,1.18,1.24,0x504538)
    paint(x,6.14,3.03,1.18,.061,tar)
    paint(x,5.56,3.03,.056,1.24,tar)
    box(x,5.39,3.02,1.43,.08,.24,timber)
    box(x,6.92,3,1.45,.082,.19,timber)
  }
  paint(3.89,4.43,3,1.2,.93,0x5c3727)
  paint(3.48,5.13,3.02,.09,.09,flour)
  tri([5.62,6.21,3.04],[5.97,6.21,3.04],[5.82,6.62,3.04],tar)
  bar([4.85,5.65,3.16],[6.42,6.22,3.16],.118,timber)
  for(let i=0;i<4;i++)box(3.97,4.24-i*.18,3.13+i*.31,1.89,.18,.33,0x948068)
  // A rough crate with shipping marks and spare ties against the sill.
  box(5.67,3.74,3.85,1.06,1.02,.93,0x95744e)
  for(const y of [4.07,4.67])paint(5.67,y,4.33,1.07,.074,timber)
  bar([5.18,4.06,4.34],[6.14,4.72,4.34],.063,timber)
  paint(5.98,4.18,4.33,.28,.096,tar)
  for(let i=0;i<3;i++)bar([6.49+i*.19,3.62,4.27],[6.48+i*.11,5.47+rnd()*.82,2.95],.109,timber)
}

function elevator(mesh,g,lod,rnd){
  const near=lod<2,full=!lod,{box,bar,paint,quad,tri}=g
  const w=2.71,d=3.63,top=12.34
  // Stone cribbing descends into the cut. The crest of the western wall
  // is the sill of the hopper, about a boxcar door above the siding.
  box(0,.55,0,2*w-.06,deck-.55,2*d-.06,0x655441)
  box(0,deck,0,2*w,top-deck,2*d,0x9b805e)
  for(const side of [-1,1]){
    const strips=full?26:near?15:6
    for(let i=0;i<strips;i++){
      const x=-w+(2*i+1)*w/strips
      const shade=blend(0x8f6f50,0xe4c597,rnd())
      paint(x,deck+.062,side*(d+.01),2*w/strips-.017,top-deck-.1,shade)
      if(near){
        const z=d*x/w,k=(2*d/strips-.014)*.5
        const a=side*(w+.012)
        quad([a,deck,z-k],[a,deck,z+k],[a,top,z+k],[a,top,z-k],blend(shade,timber,.46))
        const foot=deck+.11
        tri([x-.10,foot,side*(d+.02)],[x+.1,foot,side*(d+.02)],[x+.025,foot+.3+rnd()*1.48,side*(d+.02)],timber)
        if(full)for(let j=0;j<6;j++){
          const a=x+(rnd()-.5)*.13,b=deck+rnd()*6.8
          tri([a,b,side*(d+.03)],[a+.029,b+.22,side*(d+.03)],[a,b+.27+rnd()*.77,side*(d+.03)],blend(shade,tar,rnd()*.65))
        }
      }
    }
    const x=side*(w+.24),a=side*1.13
    quad([x,top-.18,d+.19],[a,top+1.26,d+.19],[a,top+1.26,-d-.19],[x,top-.18,-d-.19],lead)
    for(const end of [d,-d])quad([side*w,top,end],[0,top,end],[0,top+1.22,end],[a,top+1.22,end],timber)
    bar([x,top-.18,d+.19],[x,top-.18,-d-.19],.097,iron)
    if(near)for(let z=-d;z<=d;z+=.45)bar([x,top-.15,z],[a,top+1.29,z],.019,tar)
  }
  // The narrow cupola encloses the elevator head pulley.
  box(0,13.48,0,2.48,2.29,7.42,0xb8976e)
  gable(g,0,15.77,1.24,3.71,.78,full)
  for(const sign of [-1,1]){
    const f=sign*3.742
    paint(0,14.25,f,1.86,.94,tar)
    for(let i=-1;i<=1;i++){
      mesh.kind=i===sign?1:0
      paint(i*.595,14.31,f+sign*.013,.506,.78,i===sign?tar:0x524739)
      mesh.kind=1
    }
    if(near){
      paint(0,14.72,f+sign*.03,1.86,.055,tar)
      box(0,14.16,f,2,.085,.24,timber)
      for(let i=-2;i<=2;i++){
        const x=sign*1.26,z=i*1.36
        quad([x,14.23,z-.43],[x,14.23,z+.43],[x,15.15,z+.43],[x,15.15,z-.43],tar)
        bar([x,14.17,z],[x,15.19,z],.052,timber)
      }
    }
  }
  // The old name is still legible above the iron roof of the scale room.
  paint(0,9.32,d+.049,5.29,2.49,0xdbbc86)
  lettering(g,'MERCY',10.6,d+.071,4.86,1.42,0x532d22)
  lettering(g,'SWITCH',8.71,d+.071,3.59,.69,0x473429)
  if(near){
    for(const k of [-1,1]){
      box(k*2.67,deck,d+.04,.13,top-deck,.14,timber)
      for(let i=0;i<5;i++)bar([k*w,deck-.7*i,-d],[k*w,deck-.7*i,d],.063,iron)
    }
    for(let i=0;i<55;i++){
      const x=(rnd()-.5)*5.04,y=9.4+rnd()*2.33
      paint(x,y,d+.08,.018+rnd()*.046,.05+rnd()*.3,blend(flour,timber,rnd()))
    }
    // Access ladder and a patched inspection landing.
    const x=-w-.18
    for(const z of [-1.77,-1.26])bar([x,deck,z],[x,12.77,z],.032,iron)
    for(let k=0;k<25;k++)bar([x,deck+k*.33,-1.79],[x,deck+k*.33,-1.24],.024,tar)
    box(-3.2,9.26,-.21,1.14,.14,3.8,lead)
    for(let z=-2;z<=1.6;z+=1.2)bar([-3.7,9.34,z],[-3.7,10.2,z],.033,tar)
    bar([-3.7,10.2,-2],[-3.7,10.2,1.6],.036,tar)
  }
  // Hopper spout and two guy stays.
  const drop=[rail,7.12,1.17]
  bar([-2.68,9.21,.22],drop,.19,tar)
  bar([-1.17,14.01,.3],drop,.029,iron)
  bar([-2.68,11.23,2.1],drop,.033,iron)
  bar([0,16.5,-1.79],[0,17.12,-1.79],.2,iron)
  if(near)box(0,17.09,-1.79,.59,.072,.58,tar)
  // Weigh office, low doors, ventilator and a tin awning.
  scales(g,lod,rnd)
  paint(0,4.4,d+.09,2.81,3.12,tar)
  if(!near){
    bar([-1.3,4.5,d+.12],[1.3,7.27,d+.12],.092,timber)
    bar([-1.3,7.27,d+.12],[1.3,4.5,d+.12],.092,timber)
  }
  if(near){
    for(const s of [-1,1]){
      const x=s*.69
      paint(x,4.5,d+.11,1.34,2.88,0x744431)
      bar([x-.61,4.58,d+.13],[x+.61,7.28,d+.13],.077,0x39231c)
      for(let j=0;j<5;j++)paint(x-.44+j*.22,4.56,d+.12,.015,2.74,tar)
      bar([s*1.81,5.98,d+.13],[s*1.81,7.48,d+1.3],.077,timber)
    }
    box(0,4.23,d+.65,4.82,.23,1.43,timber)
    for(let i=0;i<7;i++)box(.44,4.05-i*.18,d+1.49+i*.28,2.03,.18,.3,0x85705c)
    for(let x=-2.05;x<=2.1;x+=1.02)box(x,1.22,d+1.25,.16,3.01,.17,tar)
  }
  quad([-2.33,7.53,d+1.43],[2.33,7.53,d+1.43],[2.33,7.96,d],[ -2.33,7.96,d],lead)
}

// A stranded forty-ton car sits under the head pulley. Rust and gaps in
// the boards survive changes of viewpoint without a separate decal pass.
function freight(g,lod){
  const {quad,bar,box,paint,tri}=g
  const z=-3.94,w=1.38,f=z+4.14,b=z-4.14
  box(rail,2.91,z,w*2,2.95,8.28,0x873f2c)
  box(rail,2.74,z,2.65,.27,8.56,tar)
  box(rail,5.86,z,2.86,.17,8.42,lead)
  for(const i of [-3,-1,1,3])box(rail,2.18,z+i,1.74,.55,1.67,tar)
  if(lod>1)return
  box(rail,6.04,z,.48,.06,8.57,timber)
  for(const s of [-1,1]){
    const x=rail+s*(w+.021),a=z+4.16*s
    const stripe=(y,u,h,d,c,offset=0)=>{
      const p=x+s*offset
      quad([p,y,u],[p,y,u+d],[p,y+h,u+d],[p,y+h,u],c)
    }
    stripe(3,z-1.24,2.64,2.48,0x693326)
    for(const y of [3.07,5.67])stripe(y,z-1.35,.086,3.37,tar,.032)
    for(const t of [-1,1]){
      const u=z+1.23*t
      bar([x,3,u],[x,5.69,u],.072,tar)
      bar([x,3,z+t*4.09],[x,5.83,z+t*4.09],.05,tar)
      bar([x+s*.02,3.14,u],[x+s*.02,5.59,z+4*t],.063,timber)
    }
    for(let i=0;i<4;i++)stripe(4.03-.12*i,b+.34,.06,i===1?.62:.85,flour,.036)
    for(const r of [-1,1]){
      const u=rail+r*1.27
      paint(u,3,a,.11,2.86,tar)
      bar([u,3.11,a],[rail,4.5,a],.072,timber)
      bar([u,5.79,a],[rail,4.5,a],.072,timber)
    }
    paint(rail,2.94,a,.08,2.92,iron)
    for(const r of [.58,1.12])bar([rail+r,2.76,a+s*.11],[rail+r,6.12,a+s*.11],.04,tar)
    for(let i=0;i<11;i++)bar([rail+.58,2.92+.3*i,a+s*.11],[rail+1.12,2.92+.3*i,a+s*.11],.029,iron)
    box(rail,2.64,a+s*.27,.33,.24,.58,iron)
    if(lod)continue
    for(let i=0;i<20;i++)stripe(3.01+i*.139,b,.014,8.25,tar,.015)
    for(const u of [-3.55,-2.34,2.34,3.55]){
      const point=k=>[rail+s*.81,2.51+.343*Math.sin(k*Math.PI/6),z+u+.343*Math.cos(k*Math.PI/6)]
      for(let i=0;i<12;i++)tri([rail+s*.81,2.51,z+u],point(i),point(i+1),iron)
    }
  }
}

function siding(g,lod){
  const {bar,box,quad}=g,b=-9.84,f=11.49
  box(rail,-.26,(b+f)*.5,3.09,bed+.26,f-b,0x78614a)
  for(const s of [-1,1]){
    const x=rail+s*1.54,u=rail+s*1.96,t=rail+s*.7175
    quad([x,bed,b],[x,bed,f],[u,-.24,f],[u,-.24,b],0x8a735e)
    bar([t,2.08,b],[t,2.08,f],.086,iron)
    if(lod<2){
      bar([t,2.16,b],[t,2.16,f],.041,0xa89475)
      for(let z=b+.3;z<f;z+=1.26)bar([u,-.24,z],[x,bed+.09,z],.082,tar)
    }
  }
  if(lod<2){
    for(const h of [.65,1.18,1.65]){
      const x=rail-1.92+.182*h
      bar([x,h,b],[x,h,f],.065,timber)
    }
    for(let z=b+.2;z<f;z+=.57){
      const l=rail-1.27,r=rail+1.27
      quad([l,2.012,z],[r,2.012,z],[r,2.012,z+.26],[l,2.012,z+.26],timber)
      quad([l,2.012,z+.26],[r,2.012,z+.26],[r,bed,z+.26],[l,bed,z+.26],tar)
    }
    box(rail,2.56,f-.29,2.33,.38,.28,rust)
    for(const x of [rail-.72,rail+.72])bar([x,2.02,f-1.43],[x,2.79,f-.29],.13,tar)
  }
  freight(g,lod)
  // Western Union crossarms and a sag of wire above the tie ends.
  const x=rail-1.85
  for(const z of [b,f]){
    bar([x,0,z],[x,8.04,z],.097,tar)
    bar([x-1,7.67,z],[x+1,7.67,z],.079,timber)
    if(lod<2)for(const k of [-.82,-.43,.43,.82]){
      bar([x+k,7.67,z],[x+k,7.93,z],.064,iron)
      bar([x,7.08,z],[x+k,7.67,z],.028,tar)
    }
  }
  if(lod<2)for(const k of [-.82,.43]){
    const point=t=>[x+k,7.86-3.4*t*(1-t),b+(f-b)*t]
    for(let i=0;i<9;i++)bar(point(i/9),point((i+1)/9),.013,tar)
  }
}

export function switchYard(mesh,lod){
  const g=builder(mesh)
  mesh.kind=1
  siding(g,lod)
  elevator(mesh,g,lod,stream(hash(0,-2,341)))
}
