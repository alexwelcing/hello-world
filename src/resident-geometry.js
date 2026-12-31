// Original forms for the two shoreline residents. Bind space uses +Z forward,
// feet at y=0. Bone 0 and 1 share bind coordinates across the flexible neck.
// All other parts use bone-local positions, including the grasp pads.
import {faceRelief} from './character-light.js'
import {beastForms} from './monster-forms.js'
import {BufferGeometry, Float32BufferAttribute, Vector3} from 'three'

export const J = {
  body:0, head:1, tail:2, crest:3,
  arm:[4,7], leg:[10,12], ear:[14,15], mantle:[16,17], count:18
}
export const SCALE = 1.34
const {sin,cos,PI,max} = Math
const mix = (a,b,f) => a + (b-a)*f
const clamp = x => Math.max(0,Math.min(1,x))

export function measurements(index, raw) {
  const pip = index===0
  const z = raw ? Array.from(raw.slice(0,24), n=>n/1000)
    : [pip ? .82 : .68, .3, pip ? .24 : .90, pip ? .94 : .22, 0,0,
      1,1,1,1,1,1,0,1, .5,.5,pip ? .3 : .9,pip ? .3 : .9,.5,pip ? .3 : .9,.5,.5,.5,pip ? .3 : .9]
  if (z.length!==24 || !z.every(Number.isFinite)) throw Error('Missing morphology')
  const sockets = raw ? Array.from(raw.slice(24,30)) : (pip ? [1,1,1,1,1,1] : [2,2,2,1,1,2])
  const age = clamp(z[1])
  const trunk = .258 + age*.080 + (z[20]-.5)*.04
  const reach = .356 + age*.085 + (z[21]-.5)*.04
  return {
    pip, z, sockets, age, trunk, reach, upper:reach*.47, lower:reach*.53,
    pad:.074+(z[22]-.5)*.025, girth:.195+.04*(z[14]-.5),
    shoulder:.161+.025*(z[15]-.5),
    neck:trunk+.123, cheek:(pip ? .352 : .335) - .024*age,
    crown:trunk+.645, split:sockets[2]===3, fan:sockets[2]===2,
    mantle:(.94+age*.16) * (.94+.10*z[23]),
    crest:.95+.09*z[17], tail:.94+.12*z[18],
  }
}

// Closed 16 × 16 control net. The two end caps converge inside the tiny
// terminal rings. Cubic B-spline interpolation is the regular quad limit.
export function cageFor(m) {
  const c=m.cheek, n=m.neck, a=m.girth
  const profile = [
    [.089,.035,.037,0], [.10,.131,.13,0],
    [.165,a,.192,0], [.26,a*1.04,.20,.01],
    [n-.063,.182,.16,0], [n-.017,.17,.156,-.01],
    [n+.005,.245,.194,.015], [n+.061,c*.934,.27,.033],
    [n+.128,c*1.025,.298,.039], [n+.216,c,.291,.042],
    [n+.303,c*.951,.267,.032], [n+.383,c*.865,.236,.023],
    [n+.457,c*.66,.192,.009], [n+.50,c*.43,.119,0],
    [n+.52,c*.22,.066,0], [n+.524,.026,.021,0]
  ]
  return profile.flatMap(([y,rx,rz,dz]) => Array.from({length:16},(_,i)=>{
    const a = i*PI/8
    return new Vector3(sin(a)*rx, y, dz + cos(a)*rz)
  }))
}

function spline(t) {
  const p=1-t
  return [p*p*p/6,(4-6*t*t+3*t*t*t)/6,(4-6*p*p+3*p*p*p)/6,t*t*t/6]
}

// A single indexed mesh, one set of dual-quaternion uniforms per resident.
// Tint is a pre-baked sRGB triplet. Chart coordinates carry the SDF face,
// with a negative sentinel for parts outside the body.
export function buildResidentGeometry(m, low=false) {
  const {pip,neck,cheek}=m
  const points=[], tints=[], charts=[], skin=[], indices=[], pads=[], kinds=[]
  const coat = pip ? 0xff8524 : 0x4ec1d6
  const dark = pip ? 0x8a2933 : 0x344588
  const light = pip ? 0xffca56 : 0x92fff3
  const cream = pip ? 0xffefc0 : 0xd4fffc
  function paint(a,b=a,t=0,ao=1) {
    t=clamp(t)
    const gain=ao/255
    return [mix(a>>16,b>>16,t)*gain,mix(a>>8&255,b>>8&255,t)*gain,mix(a&255,b&255,t)*gain]
  }
  const offBody=[0,0,-2]
  function vertex(x,y,z,color,bone,chart=offBody,kind=0) {
    points.push(x,y,z)
    tints.push(color[0],color[1],color[2])
    kinds.push(kind)
    if(typeof bone==='number')skin.push(bone,bone,0)
    else skin.push(bone[0],bone[1],bone[2])
    charts.push(chart[0],chart[1],chart[2])
  }
  function tube(n,l,add) {
    const offset=points.length/3
    for(let j=0;j<=l;j++) {
      for(let i=0;i<n;i++) {
        add(i/n*2*PI,j/l)
        if(j<l) {
          const a=offset+j*n+i,b=offset+j*n+((i+1)%n)
          indices.push(a,b,a+n, b,b+n,a+n)
        }
      }
    }
    // Cap the rings with a fan of existing vertices (no unwelded seams).
    const end=offset+l*n
    for(let i=1;i<n-1;i++) indices.push(offset,offset+i+1,offset+i,end,end+i,end+i+1)
  }
  function oval(bone,center,r,base,tip=base,roll=0,kind=0) {
    tube(low?8:12, low?5:8, (a,t)=>{
      const phi=(t-.5)*PI*.97
      const x=sin(a)*cos(phi)*r[0], y=sin(phi)*r[1], z=cos(a)*cos(phi)*r[2]
      vertex(center[0]+x*cos(roll)-y*sin(roll), center[1]+x*sin(roll)+y*cos(roll),
        center[2]+z, paint(base,tip,t,.90+.10*t), bone,undefined,kind)
    })
  }
  const cage=cageFor(m)
  tube(low?16:32,low?15:30,(a,t)=>{
    const p=new Vector3(), u=a*8/PI, v=t*15, i=Math.floor(u), j=Math.floor(v)
    const h=spline(u-i), k=spline(v-j)
    for(let y=0;y<4;y++) for(let x=0;x<4;x++)
      p.addScaledVector(cage[16*max(0,Math.min(15,j+y-1))+((i+x+15)%16)],h[x]*k[y])
    const y=p.y-neck
    const f=clamp((y+.1)/.206)
    // Baked shadows under the roots meet the live AO on the moving
    // appendages. Warm and cool countershading curves around the hindquarters.
    const x=Math.abs(p.x),z=p.z
    const shade=(cx,cy,cz,r)=>Math.exp(-((x-cx)**2+(y-cy)**2+(z-cz)**2)/(r*r))
    const flank=clamp((.166-z)*4.41)
    const bottom=clamp((.106-y)*4.2)
    const root=shade(.13,.47,.045,.105)*.29+shade(.227,.39,-.036,.147)*.24
    const back=shade(.26,.164,-.105,.14)*.29+shade(0,.209,-.243,.144)*.22
    const trunk=shade(.16,-.102,.043,.098)*.36+shade(0,-.232,-.179,.108)*.36
    const shadow=.31*Math.exp(-((y+.042)**2)/.005)+.22*clamp(-y-.11)*4
    const glaze=clamp(y*1.85-.42)*.47
    const sun=paint(coat,light,glaze)
    const deep=paint(pip?0xd54716:0x3969ba,pip?0xffac2d:0x45dcdf,glaze)
    const tint=sun.map((v,i)=>mix(v,deep[i],flank*(.5+.37*bottom))*
      (1-(shadow+root+back+trunk)*[.8,1,.86][i]))
    vertex(p.x,p.y,p.z,tint,[J.body,J.head,f*f*(3-2*f)],
      [p.x/cheek,(y-.212)/.292,p.z])
  })
  beastForms(m,{low,J,tube,paint,vertex,oval,coat,dark,light,cream,
    pad(draw) {
      const start=points.length/3
      draw()
      pads.push([start,points.length/3])
    }
  })
  const g=new BufferGeometry()
  for(const [key,data] of Object.entries({position:points,tint:tints,chart:charts,skin})) {
    g.setAttribute(key,new Float32BufferAttribute(data,3))
  }
  g.setAttribute('kind',new Float32BufferAttribute(kinds,1))
  g.userData.pads=pads
  g.setIndex(indices)
  return faceRelief(g)
}
