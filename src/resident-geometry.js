// Original forms for the two shoreline residents. Bind space uses +Z forward,
// feet at y=0. Bone 0 and 1 share bind coordinates across the flexible neck.
// All other parts use bone-local positions, including the grasp pads.
import {BufferGeometry, Float32BufferAttribute, Vector3} from 'three'

export const J = {
  body:0, head:1, tail:2, crest:3,
  arm:[4,7], leg:[10,12], ear:[14,15], mantle:[16,17], count:18
}
export const SCALE = 1.34
const {sin,cos,PI,pow,max} = Math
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
  const points=[], tints=[], charts=[], skin=[], indices=[], pads=[]
  const coat = pip ? 0xffa333 : 0x86cdea
  const dark = pip ? 0xdd5521 : 0x5663bb
  const light = pip ? 0xffdf73 : 0xc1fff7
  const cream = pip ? 0xfff2cf : 0xefffff
  function paint(a,b=a,t=0,ao=1) {
    return [16,8,0].map(s=>mix(a>>s&255,b>>s&255,clamp(t))*ao/255)
  }
  function vertex(x,y,z,color,bone,chart=[0,0,-2]) {
    points.push(x,y,z)
    tints.push(...color)
    skin.push(...(typeof bone==='number'?[bone,bone,0]:bone))
    charts.push(...chart)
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
  function oval(bone,center,r,base,tip=base,roll=0) {
    tube(low?8:12, low?5:8, (a,t)=>{
      const phi=(t-.5)*PI*.97
      const x=sin(a)*cos(phi)*r[0], y=sin(phi)*r[1], z=cos(a)*cos(phi)*r[2]
      vertex(center[0]+x*cos(roll)-y*sin(roll), center[1]+x*sin(roll)+y*cos(roll),
        center[2]+z, paint(base,tip,t,.90+.10*t), bone)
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
    const tint = paint(coat,light, clamp(y*1.85-.42)*.68,
      1-.19*Math.exp(-((y+.042)**2)/.005)-.18*clamp(-y-.11)*4)
    vertex(p.x,p.y,p.z,tint,[J.body,J.head,f*f*(3-2*f)],
      [p.x/cheek,(y-.212)/.292,p.z])
  })
  // A ridge that curves away from the head. x and y axes are rotated
  // together (even for the left side) to keep the surface right-handed.
  function blade(joint,s,length,width,depth,angle,curve,base,tip,detail) {
    tube(low?8:12, low?6:12,(a,t)=>{
      const f=pow(.013+sin(PI*t),.55) * (.73+t*.52)
      const w=sin(a)*width*f, h=t*length
      const x=w*cos(angle) + s*(h*sin(angle)+curve*t*(1-t))
      const y=h*cos(angle)-s*w*sin(angle)
      const z=depth*f*cos(a) - .045*t*t
      let color=paint(base,tip,t*t,.81+.22*t)
      if(detail==='inner' && cos(a)>.4 && t>.25 && t<.9)
        color=paint(pip?0xb84c27:0x7462c9,pip?0xffaa63:0xffb4ca,t)
      if(detail==='rib') {
        // Dark base, luminous margin, opaque central rib. No alpha sorting.
        color=paint(0x505bb1,0x82fcff,t*1.54,.9+.10*t)
        if(cos(a)>.99 || cos(a)<-.99) color=paint(0x4a51ad,0x5eafd6,t)
        if(t>.69) color=paint(0x98f8ff,0xffa8ca,(t-.69)/.22)
        if(t>.91) color=paint(0xffdfef)
      }
      if(detail==='pleat') {
        color=paint(0xae3820,0xff892d,t,1-.13*Math.abs(sin(a)))
        if(t>.77) color=paint(0xffb13c,0xffed99,(t-.77)*4)
      }
      vertex(x,y,z,color,joint)
    })
  }
  if(m.sockets[1]===1) {
    blade(J.crest,1,.189*m.crest,.066,.037,.56,-.09,0x338364,0xaed947)
    blade(J.crest,-1,.152*m.crest,.064,.034,.99,-.02,0x0b7e64,0x92d455)
  } else {
    blade(J.crest,1,.152*m.crest,.057,.038,.32,-.18,0x515fa7,0x93e4f8)
    blade(J.crest,-1,.112*m.crest,.05,.029,.81,-.075,0x5066bd,0xd8f5fb)
  }
  oval(J.tail,[0,.041,-.134],[.116,.122,.167*m.tail],dark,light)
  oval(J.tail,[0,.102,-.24],[.088,.095,.114*m.tail],coat,cream)
  for(let i=0;i<2;i++) {
    const s=i?1:-1,arm=J.arm[i],leg=J.leg[i]
    oval(arm,[0,-m.upper/2,0],[.067,m.upper*.77,.071],coat,coat)
    oval(arm+1,[0,-m.lower/2,0],[.063,m.lower*.74,.066],light,coat)
    const start=points.length/3
    oval(arm+2,[0,0,0],[m.pad,m.pad*.94,m.pad],cream,light)
    pads.push([start,points.length/3])
    oval(arm+2,[-s*.045,.04,.032],[.04,.05,.039],cream,cream)
    oval(leg,[0,-.03,0],[.09,.095,.092],coat,dark)
    oval(leg+1,[0,0,.03],[.103,.075,.15],dark,coat)
    if(m.sockets[0]===1) {
      blade(J.ear[i],s,.237,.101,.079,.63,.045,dark,coat,'inner')
    } else {
      blade(J.ear[i],s,.295,.091,.054,.49,.04,0x5563b1,0xb0fff9,'inner')
    }
    const k=m.mantle*(m.split?1.12:1)
    for(let b=0;b<3;b++) {
      if(m.fan || (m.split && b<2)) {
        blade(J.mantle[i],s,(.323+.019*b)*k,.097,.026,.80+.44*b,.035,dark,light,'rib')
      } else {
        blade(J.mantle[i],s,(.223+.064*b)*k,.107,.095,1.44+.49*b,.014,dark,light,'pleat')
      }
    }
  }
  const g=new BufferGeometry()
  for(const [key,data] of Object.entries({position:points,tint:tints,chart:charts,skin})) {
    g.setAttribute(key,new Float32BufferAttribute(data,3))
  }
  g.userData.pads=pads
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
