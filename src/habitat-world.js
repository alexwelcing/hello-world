import * as T from 'three'
import {Patch,TAU,blend,smooth,clamp,randomStream} from './habitat-shapes.js'
import {appleTree,mill,palm,coral,shell,lantern,mushroom,treehouse} from './habitat-landmarks.js'
const {PI,sin,cos,sqrt,floor,abs,hypot,min,max}=Math

function water(scene,mode,geometry,uniforms) {
  const moon=mode===3, sea=mode===2
  const color=c=>({value:new T.Color(c).convertLinearToSRGB()})
  const mat=new T.ShaderMaterial({side:T.DoubleSide,
    uniforms:{...uniforms, deep:color(moon?0x302363:sea?0x118bc1:0x16888c),
      shoal:color(moon?0x477ec2:sea?0x55eace:0x43d6b2),edge:color(moon?0x9df6ff:0xf7ffe0)},
    vertexShader:`
      attribute float depth;
      varying vec2 p;
      varying float d,dist;
      void main(){
        p=position.xz;
        d=depth;
        vec4 pos=modelViewMatrix*vec4(position,1.);
        dist=-pos.z;
        gl_Position=projectionMatrix*pos;
      }`,fragmentShader:`
      varying vec2 p;
      varying float d,dist;
      uniform float time;
      uniform vec3 deep,shoal,edge,mist;
      void main(){
        vec2 uv=p+vec2(.07*sin(p.y*5.+time),.09*sin(p.x*3.-time));
        float q=.55+.24*sin(uv.y*2.+time*.5)+.19*sin(uv.x*3.4+uv.y*2.);
        float s=sin(uv.x*4.55-uv.y*8.3+time*1.27)+sin(uv.x*7.+uv.y*5.3-time*.73);
        float foam=1.-smoothstep(.0,.075,abs(d-.085-.041*q-.036*sin(uv.x*9.+time)));
        float light=sin(uv.y*23.-time*2.1+sin(uv.x*4.-time*.84)+s);
        float glint=smoothstep(.78,1.,light)*smoothstep(.92,1.72,s);
        vec3 c=mix(deep,shoal,clamp(1.-smoothstep(.11,2.94,d)+.44*q-.12,0.,1.));
        c+=.089*(1.-smoothstep(.02,.12,abs(s)))*q;
        c=mix(c,edge,clamp(.31*(1.-smoothstep(.08,.35,d))+.63*foam+.85*glint,0.,1.));
        c=mix(c,mist,smoothstep(12.,29.,dist));
        gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
        #include <colorspace_fragment>
      }`})
  const surface=new T.Mesh(geometry,mat)
  scene.add(surface)
  return surface
}

function motes(scene,mode,uniforms,lights,rnd){
  const p=[],sizes=[]
  for(const [x,y,z,size] of lights){p.push(x,y,z);sizes.push(size)}
  for(let i=0;i<264;i++) {
    p.push(rnd(-11,11),rnd(.36,3.2),rnd(-10,10));sizes.push(-rnd(.48,1.6))
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('size',new T.Float32BufferAttribute(sizes,1))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms,vertexShader:`
      uniform float time,px;
      attribute float size;
      varying float glow;
      varying float pulse;
      void main(){
        vec3 p=position;
        pulse=.53+.47*sin(p.x*7.+time*1.7+p.z*4.);
        glow=step(0.,size);
        if(size<0.){
          p.x+=.26*cos(time*.44+p.y*4.);
          p.y+=.2*sin(time*.85+p.z*4.);
        }
        vec4 pos=modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(px*abs(size)/max(3.,-pos.z)*(size>0.?19.:.86),1.,158.);
        gl_Position=projectionMatrix*pos;
      }`,fragmentShader:`
      varying float glow,pulse;
      void main(){
        vec2 p=abs(gl_PointCoord-.5);
        float haze=pow(max(0.,1.-length(p)*2.),2.);
        float star=1.-smoothstep(.45,.78,sqrt(p.x)+sqrt(p.y));
        gl_FragColor=vec4(vec3(1.,.78,.34),mix(star*pulse*.74,(.35+.068*pulse)*haze,glow));
      }`})
  scene.add(new T.Points(g,mat))
}

// Group static geometry into rows. Each cell owns a contiguous index range,
// so clipping both ends of a row never uploads indices or adds a draw call.
// Tight, wind-expanded boxes keep a tall canopy visible past its trunk.
const columns=14,rows=7
function drawTiles(scene,tiles,uniforms,strips){
  for(let j=0;j<rows;j++){
    const row=tiles.slice(j*columns,(j+1)*columns).filter(b=>b?.indexCount)
    if(!row.length)continue
    const count=row.reduce((n,b)=>n+b.count,0)
    const xyz=new Float32Array(count*3),rgb=new Float32Array(count*3),wind=new Float32Array(count)
    const Index=count<65535?Uint16Array:Uint32Array
    const indices=new Index(row.reduce((n,b)=>n+b.indexCount,0))
    const cells=[],box=new T.Box3()
    let vertex=0,end=0
    for(const b of row){
      const start=end
      xyz.set(b.xyz.subarray(0,b.count*3),vertex*3)
      rgb.set(b.rgb.subarray(0,b.count*3),vertex*3)
      wind.set(b.wind,vertex)
      for(let i=0;i<b.indexCount;i++)indices[end++]=vertex+b.indices[i]
      const bounds=new T.Box3().setFromArray(xyz.subarray(3*vertex,3*(vertex+b.count)))
      let sway=0
      for(let i=0;i<b.count;i++)sway=max(sway,abs(wind[vertex+i])*1.42)
      bounds.min.x-=sway;bounds.max.x+=sway
      box.union(bounds)
      cells.push({bounds,start,end})
      vertex+=b.count
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(xyz,3))
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    g.setAttribute('wind',new T.BufferAttribute(wind,1))
    g.setIndex(new T.BufferAttribute(indices,1))
    g.boundingSphere=box.getBoundingSphere(new T.Sphere())
    const mesh=new T.Mesh(g,Patch.material(uniforms))
    scene.add(mesh)
    strips.push({mesh,cells})
  }
  for(const strip of strips)strip.mesh.frustumCulled=false
  const frustum=new T.Frustum(),matrix=new T.Matrix4()
  scene.onBeforeRender=(_renderer,_scene,camera)=>{
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const {mesh,cells} of strips){
      let first=Infinity,last=0
      for(const cell of cells)if(frustum.intersectsBox(cell.bounds)){
        first=min(first,cell.start)
        last=cell.end
      }
      mesh.visible=last>first
      if(mesh.visible)mesh.geometry.setDrawRange(first,last-first)
    }
  }
}

export function createWorld(scene,mode,uniforms) {
  const orchard=mode===1, sea=mode===2, moon=mode===3
  const blocks=[]
  const mist=moon?0x583e87:sea?0xb1ebfb:0xc3e897
  uniforms.mist={value:new T.Color(mist).convertLinearToSRGB()}
  scene.background=new T.Color(mist)
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{zenith:{value:new T.Color(moon?0x291450:sea?0x49bce8:0x9ae8ed)},
      horizon:{value:new T.Color(moon?0x966ab3:sea?0xfff8de:0xfff9c2)}},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v; uniform vec3 zenith,horizon;
      void main(){
        vec3 c=mix(horizon,zenith,smoothstep(.71,1.,v.y));
        float w=v.y+.022*sin(v.x*5.4)+.012*sin(v.x*15.1);
        c+=.07*(1.-smoothstep(.0,.044,abs(w-.825)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`}))
  sky.frustumCulled=false;sky.renderOrder=-999;scene.add(sky)
  const pond=(x,z)=>hypot(x*.518,z)-1.56
  function shore(x,z) {
    const wobble=.099*sin(x*3.44+z*.73)+.095*cos(z*3.1+x*.36)
    if(orchard)return min(pond(x+.09,z+3.26),hypot((x-6.37)*.71,z-3.44)-1.31)+wobble
    if(sea)return min(4.56+z+sin(.76*x)*.62,8.22-x+sin(z*.91),
      hypot((x-1.76)*.746,z+2.66)-1.19,hypot(x+4.91,(z-1.26)*.73)-1.47,
      hypot((x-3.38)*.76,z-5.12)-1.15)+wobble
    return min(hypot((x+3.99)*.87,z+2.78)-1.68,hypot((x-5.88)*.73,z-.41)-1.57,
      hypot((x+1.37)*.69,z-5.84)-1.47)+wobble
  }
  function soil(x,z,d=shore(x,z)) {
    if(d<0)return max(-.5,d*.74)
    const wave=.44+.19*sin(x*.66+z*.78)+.18*cos(z*1.1)+.16*sin(2.93*x-z*2)
    const rim=smooth((max(abs(x),abs(z))-7.6)/4)
    return smooth(d*3.03)*(.089+(sea?.121:.282)*wave)+rim*(sea?.218:.89)*(1+.39*cos(x*2+z))
  }
  function bridge(z){return .24+.31*max(0,1-((z+3.22)/2.29)**2)}
  const ground=(x,z)=>orchard&&abs(x+.32)<.91&&abs(z+3.22)<2.31?max(soil(x,z),bridge(z)):soil(x,z)
  // Closed circles mark trunk bases and tall rocks, independently of LOD.
  function valid(x,z){
    if(abs(x)>8.51||abs(z)>7.56)return false
    if(!sea&&z< -5.87&&abs(x-(moon?0:.72))<2.11)return false
    if(shore(x,z)<.41&&!(orchard&&abs(x+.32)<.61&&abs(z+3.22)<2.46))return false
    for(let i=0;i<blocks.length;i++){
      const block=blocks[i],u=block[0]-x,v=block[1]-z
      if(u*u+v*v<block[2]*block[2])return false
    }
    return true
  }
  const {decor,updates,tall}=populate(scene,mode,uniforms,{ground,shore,soil,bridge,blocks})
  return {ground,valid,blocks,update(t,s,center,dt){
    for(const fn of updates)fn(t)
    for(let i=0;i<3;i++)decor[i].visible=!!(s[77]&(1<<i))
    decor[2].position.y=.14*sin(t*2.1)
    for(const c of tall) {
      // Duck the nearest canopy only when it would mask the moving pair.
      const dz=c.z-center.z
      const cut=smooth((dz-.28)/.76)*smooth((c.r+1.6-abs(c.x-center.x))/.71)*smooth((7.55-dz)/2.21)
      c.obj.position.y+=(-4.26*cut-c.obj.position.y)*(t<.18?1:1-Math.exp(-dt*9))
    }
  }}
}

// Keep builders outside the long-lived navigation and animation closures.
// Once uploaded, only the meshes, fixed bounds and landmark handles survive.
function populate(scene,mode,uniforms,{ground,shore,soil,bridge,blocks}) {
  const orchard=mode===1, sea=mode===2, moon=mode===3
  const N=122
  const terrain=new Patch(314159*mode,(N+1)**2), rnd=randomStream(2318*mode),pick=a=>a[floor(rnd(0,a.length))]
  const lights=[],tall=[],updates=[]
  // Stretch the final rows as a low-density horizon for wide viewports.
  const depth=new Float64Array((N+1)**2)
  const wp=[],di=[],wi=[],wet=new Uint16Array(depth.length)
  function waterVertex(i) {
    if(!wet[i]){
      wp.push(terrain.xyz[3*i],0,terrain.xyz[3*i+2])
      wet[i]=di.push(depth[i])
    }
    return wet[i]-1
  }
  const axis=i=>{
    const q=(i-N/2)*.241
    return q+Math.sign(q)*max(0,abs(q)-10.5)**2
  }
  const wetEnds=new Uint32Array(N+1)
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const x=axis(i),z=axis(j),d=shore(x,z),h=soil(x,z,d)
    const light=.52+.23*sin(x*1.21+z*.73+sin(2*z))+.16*cos(z*2.8-x*.88)+rnd(-.11,.11)
    const path=min(abs(x+.36*cos(z*1.24)+.16),abs(z-2.48-sin(x*.86)*.71))
    const road=smooth(1.75-path*1.44)*.83
    const lawn=moon?blend(0x292460,0x7767bd,light):sea?blend(0xe8a35a,0xffeaa2,light*.73+.36):blend(0x5cae37,0xceea54,light)
    const trail=blend(lawn,moon?0xb383d8:sea?0xffedb7:0xf2ce72,road)
    const hue=blend(moon?0x91ceee:0xffecb1,trail,smooth(d*3.32))
    const a=terrain.v(x,h,z,hue,(.98+.042*cos(z*4+x*2)+.023*sin(x*8-z))*(1-.24*smooth((abs(x)+abs(z)-10)/6)))
    depth[a]=-d
    if(i&&j) {
      const k=a-N-1
      terrain.quad(a-1,a,k,k-1)
      // Dry ground needs no duplicate positions or depth on the GPU.
      if(min(d,-depth[a-1],-depth[k],-depth[k-1])<.12){
        const A=waterVertex(a-1),B=waterVertex(a),C=waterVertex(k),D=waterVertex(k-1)
        wi.push(A,B,D,B,C,D)
      }
      if(i===N)wetEnds[j]=wi.length
    }
  }
  const waves=new T.BufferGeometry()
  waves.setAttribute('position',new T.Float32BufferAttribute(wp,3))
  waves.setAttribute('depth',new T.Float32BufferAttribute(di,1))
  waves.setIndex(wi)
  const surface=water(scene,mode,waves,uniforms)
  // Assign whole shapes to a cell by their foot. Their actual geometry
  // (including overhang) determines visibility. All cells consume the same
  // seeded stream in placement order, independent of the grid dimensions.
  const tiles=[]
  function patchAt(x,z){
    const i=clamp(floor(x/1.75+columns/2),0,columns-1)+columns*clamp(floor(z/3.5+rows/2),0,rows-1)
    return tiles[i]??=new Patch(terrain.rand,768)
  }
  function bush(x,z,r) {
    const b=patchAt(x,z),y=soil(x,z)
    for(let j=0;j<7;j++){
      const scale=1-j*.092
      b.leaf(x,y-.019,z,j*2.41+r,r*scale,r*(.81-scale*.62),r*.168,
        pick(moon?[0x4468ae,0x33c2c2,0x9669de,0xe277af]:sea?[0x40ad64,0x29ae93,0x86d83b]:[0x4da340,0x7dc92e,0x289b49]),
        r*.42,r*.057)
    }
  }
  function stone(x,z,r,y=soil(x,z)) {
    const b=patchAt(x,z),c=pick(moon?[0x634784,0x505099,0x2b436e]:sea?[0xb7785e,0xdba16f,0x975d50,0xfece8b]:[0x839578,0x8e8971,0xb4a87d])
    b.ball(x,y,z,r,r*rnd(.53,1.03),r*rnd(.62,1.22),c,.19,7)
    if(r>.42)blocks.push([x,z,r+.19])
  }
  function canopy(x,z,r,build){
    const cb=new Patch(tall.length+3,orchard?2500:sea?1500:800)
    build(cb)
    const obj=cb.mesh(uniforms)
    scene.add(obj)
    tall.push({x,z,r,obj})
    blocks.push([x,z,r*.45+.24])
  }
  // Long shadows projected onto the slope anchor each tree to its clearing.
  function carpet(x,z,r) {
    const b=patchAt(x,z),center=b.v(x,soil(x,z)+.022,z,moon?0x39317a:sea?0xce9b60:0x598e38)
    for(let j=0;j<=14;j++){
      const a=j*TAU/14,X=x+sin(a)*r*(1+.11*sin(a*4)),Z=z+cos(a)*r*.72
      const v=b.v(X,soil(X,Z)+.012,Z,moon?0x594890:sea?0xeec175:0x87ae39)
      if(j)b.tri(center,v-1,v)
    }
  }
  if(orchard) {
    const mx=.72,mz=-6.51,b=patchAt(mx,mz)
    updates.push(mill(b,mx,soil(mx,mz),mz,scene,uniforms))
    blocks.push([mx,mz,1.47])
    for(let j=-9;j<=9;j++){
      const z=-3.22+j*.24,y=bridge(z)
      b.box(-.32,y-.079,z,.866,.074,.117,j%2?0xd78d41:0xfabc62)
      for(const s of [-1,1]){
        const x=-.32+s*.825
        if(j%3===0) {
          b.stick(x,y-.17,z,x,y+.386,z,.068,.066,0x87472e,7)
          b.ball(x,y+.396,z,.09,.064,.086,0xffbf62,0,6)
        }
        if(j<9)b.stick(x,y+.305,z,x,bridge(z+.24)+.305,z+.24,.036,.036,0xb45632,6)
      }
    }
    for(let j=0;j<31;j++){
      const x=rnd(-3,3),z=rnd(-4.61,-1.58)
      if(abs(x+.32)<1||shore(x,z)>-.15)continue
      const r=rnd(.12,.287)
      b.ball(x,.021,z,r,.023,r*.92,0x72c458,0,9)
      if(j%3===0)b.flower(x,.092,z,.158,0xff8aae,0xffb949,8)
    }
    for(const [x,z,k] of [[-3.21,-.81,.956],[3.36,-.91,.965],[-3.86,-5.82,1.26],[4.6,-6.2,1.22],[-7,-4,1],[-7.6,1.73,1.13],
      [7.18,-2.88,1.31],[-5.8,5.6,.87],[2.14,6.3,1.12],[-1.68,7.26,1.17],[8.17,6.4,1.2]]) {
      canopy(x,z,1.7*k,p=>appleTree(p,x,soil(x,z),z,k,pick))
      carpet(x+.15,z,1.137*k)
    }
    for(const [cx,cz] of [[-5.81,-6.8],[5.51,-7.13],[-4.23,4.72],[3.55,4.99]]) {
      for(let j=-2;j<=2;j++){
        const x=cx+j*.92,y=soil(x,cz),b=patchAt(x,cz)
        b.box(x,y+.308,cz,.084,.409,.086,0xcb7534)
        b.box(x,y+.709,cz,.105,.052,.11,0xffcc78)
        if(j<2)for(const dy of [.217,.51]) b.stick(x,y+dy,cz,x+.92,soil(x+.92,cz)+dy,cz,.079,.079,0xf4ae5c,5)
      }
      blocks.push([cx,cz,1.83])
    }
  } else if(sea) {
    for(const [x,z,k] of [[-3.32,-1.27,1.16],[3.36,-1.3,.92],[-7.33,-1.76,1.08],[-2.98,5.54,1.26],[6.18,3.12,1.32],[7.11,6.38,.89]]){
      canopy(x,z,1.58*k,p=>palm(p,x,soil(x,z),z,k,-Math.sign(x)))
      bush(x,z,.88);carpet(x,z,1.02)
    }
    shell(patchAt(.17,-3.07),.17,.033,-3.07,1.36,0xff8b82)
    blocks.push([.17,-3.07,1.03])
    lights.push([.17,.62,-2.73,1.03])
    for(let i=-2;i<=2;i++){
      const x=-1.97+i*.627,z=-3.93+.5*sin(.788*i)
      stone(x,z,.56,.02)
      coral(patchAt(x,z),x,.294,z,rnd(.59,1.71),pick([0xff7940,0xfc5b93,0xd28af9]))
    }
    for(const [x,z] of [[-2.49,-2.76],[2.55,-1.57],[-5.42,3.12],[3.48,6.56],[6.86,.26]]){
      for(const s of [-1,1]){
        const X=x+s*.46,Y=soil(X,z),b=patchAt(X,z)
        b.stick(X,Y-.21,z,X,Y+1.39,z,.077,.062,0x985427)
        b.stick(X,Y+1.27,z,x,Y+1.27,z,.061,.05,0xd08d48)
        lantern(b,X,Y+1.692,z,.75)
        lights.push([X,Y+1.69,z,1.34])
      }
      blocks.push([x,z,.69])
    }
    for(let i=0;i<16;i++){
      const x=rnd(-12,12),z=rnd(-11,-5.63),b=patchAt(x,z)
      b.ball(x,-.02,z,.649,.23,.541,0x96606b,.21)
      lantern(b,x,.5,z,.821)
      lights.push([x,.5,z,1.5])
    }
  } else {
    treehouse(patchAt(.02,-6.02),.02,.16,-6.02)
    blocks.push([.02,-5.88,2.24])
    lights.push([-.83,3.01,-4.86,1.64],[.83,3.01,-4.86,1.64],[.02,2.99,-4.48,1.5])
    for(let j=-11;j<=11;j++){
      const x=j*.39,y=1.73+.082*x*x,z=-3.32-.26*cos(x),b=patchAt(x,z)
      b.stick(x,y,z,x+.39,1.73+.082*(x+.39)**2,-3.32-.26*cos(x+.39),.014,.014,0x702759)
      if(j%2===0) {
        b.ball(x,y-.036,z,.07,.112,.07,0xffdd69)
        lights.push([x,y-.04,z,.654])
      }
    }
    for(const [x,z,k] of [[-3.36,-.92,1.75],[3.11,-1.14,1.83],[-2.91,-4.81,1.87],[4.1,-5.8,2.32],[-6.3,-.49,1.57],[-4.81,4.88,2.14],[3.46,6.72,1.62],[6.14,4.86,2.21]]) {
      const y=soil(x,z)
      canopy(x,z,k*.76,p=>mushroom(p,x,y,z,k,pick([0xff5aa7,0xad56ee,0x54b6f1])))
      lights.push([x,y+.61*k,z+.52*k,1.39*k])
      for(let j=0;j<5;j++){
        const X=x+rnd(-.89,.89),Z=z+rnd(.27,.98)
        mushroom(patchAt(X,Z),X,soil(X,Z),Z,rnd(.189,.73),pick([0xd860ff,0x59dccf,0xff73aa]))
      }
    }
    for(let i=0;i<21;i++){
      const x=rnd(-8,8),z=rnd(-7.8,7)
      if(shore(x,z)<.21||hypot(x,z)<2.82)continue
      for(let j=0;j<3;j++){
        const X=x+rnd(-.21,.21),Z=z+rnd(-.18,.18),Y=soil(X,Z),h=rnd(.17,.54),b=patchAt(X,Z)
        b.stick(X,Y,Z,X,Y+h,Z,.023,.014,0x7affdc,4)
        b.ball(X,Y+h,Z,.074,.099,.074,0x99fffe)
        lights.push([X,Y+h,Z,.63])
      }
    }
  }
  // Beyond the traversable rim are successively lighter stands of trees,
  // or distant sea stacks with small palms.
  for(let i=0;i<42;i++){
    const a=i*2.4,l=rnd(9.98,14.02),x=l*sin(a),z=l*cos(a),r=rnd(1.09,2.43)
    const b=patchAt(x,z),start=b.count*3
    if(sea){
      b.ball(x,0,z,r,r*rnd(.51,1.26),r*.81,0xaa7769,.24)
      b.ball(x,r*.77,z,.82*r,.52*r,r*.77,0x45b37e,.17)
    } else {
      const h=rnd(1.26,3.41)
      b.stick(x,0,z,x+.23,h*1.59,z,.46,.33,moon?0x432858:0x7d462e)
      b.ball(x,h,z,r,r*1.46,r,moon?pick([0x292654,0x623471,0x364398]):pick([0x489748,0x91be41,0x3e9c4c]),.23)
      b.ball(x,soil(x,z),z,r*1.13,r*.87,r,moon?0x502f81:0x5bba41,.28)
    }
    // Keep the southern rim low. A full-height distant canopy here would
    // sit between the camera and a resident at the edge of the meadow.
    if(z>-.8&&abs(x)<10.84){
      const scale=sea?.34:.16
      for(let j=start+1;j<b.count*3;j+=3)b.xyz[j]*=scale
    }
  }
  for(let i=0;i<3700;i++){
    const x=rnd(-10,10),z=rnd(-9,10),d=shore(x,z),y=soil(x,z,d),r=rnd(.047,.176)
    const b=patchAt(x,z)
    if(d<.06) {
      if(i%11===0&&d>-.67)stone(x,z,r,.002)
      if(sea&&i%10===0&&d>-.76&&abs(z)>1.61)
        coral(b,x,.015,z,rnd(.29,.84),pick([0xf5746a,0xea508f,0xed895e,0xac85ed]))
      continue
    }
    const open=hypot(x,z)<2.43||abs(x+.26*cos(z))<.91||abs(z-2.44-sin(x*.86)*.74)<.74
    if(sea||open) {
      const c=sea?pick([0xfff7c3,0xe99a4c,0xffc84d]):moon?0x9174b8:0xffec77
      const a=b.v(x-r*.24,y+.009,z,c)
      b.v(x+r*.5,y+.014,z+r*.22,c);b.v(x,y+.013,z+r*.41,c)
      b.tri(a,a+1,a+2)
      if(sea&&i%55===0) b.flower(x,y+.036,z,r*1.61,0xfe7c4e)
    } else {
      for(let k=0;k<2;k++){
        const c=moon?pick([0x64c7d4,0xac70c7,0x6b60c6]):pick([0xdce546,0x72b82a,0xc3d944,0x61b144])
        const a=b.v(x-.032,y-.016,z,c,.83)
        b.v(x+.032,y-.016,z,c,.87);b.v(x+rnd(-.059,.059),y+r,z-.031,c,1.23,.028)
        b.tri(a,a+1,a+2)
      }
    }
    if(open&&i%87===0)b.ball(x,y+.005,z,.14,.027,.084,moon?0xbc89c8:0xffdb83,.07,6)
    if(!open&&i%41===0)stone(x,z,rnd(.12,.48))
    if(!open&&i%(sea?52:22)===0)bush(x,z,rnd(.25,.75))
    if(!open&&i%(sea?74:37)===0) {
      const color=pick(moon?[0xf877fb,0x8af7fe,0xff68aa]:[0xfff9e7,0xff7661,0xffd735,0xff9bd6])
      for(let k=0;k<3;k++){
        const u=x+rnd(-.183,.183),v=z+rnd(-.263,.263)
        b.flower(u,soil(u,v)+.073,v,rnd(.068,.166),color)
      }
    }
  }
  for(const s of [-1,1]) for(let j=0;j<24;j++){
    const x=s*rnd(1.49,3.95),z=rnd(1.88,4.46)
    if(shore(x,z)<.05)continue
    bush(x,z,rnd(.266,.626))
    patchAt(x,z).flower(x,ground(x,z)+.23,z,rnd(.118,.256),pick(moon?[0x91e8ff,0xff6ce9]:[0xfff5eb,0xffbc36,0xff7a76]))
  }
  // Fallen fruit, shell fragments and luminous reeds give the near shore
  // a different scale and shape from the grass on the path.
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const x=s*rnd(1.74,2.83),z=rnd(.48,2.96),y=soil(x,z),b=patchAt(x,z)
      if(shore(x,z)<.12)continue
      if(orchard) {
        bush(x,z,.317)
        b.flower(x,y+.24,z,.153,i%2?0xffefe5:0xffb523)
      } else if(sea) {
        if(i%2)coral(b,x,y,z,rnd(.34,.74),i%3?0xf4705e:0xdc5597)
        else shell(b,x,y,z,rnd(.16,.25),0xffb292)
      } else {
        mushroom(b,x,y,z,rnd(.17,.45),i%2?0xff66cb:0x63e2fc)
        lights.push([x,y+.32,z,.41])
      }
    }
  }
  const patches=[terrain,...tiles.filter(b=>b?.indexCount)]
  Patch.bake(patches)
  const land=terrain.mesh(uniforms)
  scene.add(land)
  // Both index streams follow z. Clip entire grid rows, including the
  // sparse water rows, with no duplicate vertices at their boundaries.
  const landCells=[],waterCells=[],positions=land.geometry.attributes.position.array
  for(let j=1;j<=N;j++){
    const bounds=new T.Box3().setFromArray(positions.subarray((j-1)*(N+1)*3,(j+1)*(N+1)*3))
    bounds.min.y=min(bounds.min.y,0)
    bounds.max.y=max(bounds.max.y,0)
    landCells.push({bounds,start:(j-1)*N*6,end:j*N*6})
    if(wetEnds[j]>wetEnds[j-1])waterCells.push({bounds,start:wetEnds[j-1],end:wetEnds[j]})
  }
  drawTiles(scene,tiles,uniforms,[{mesh:land,cells:landCells},{mesh:surface,cells:waterCells}])
  motes(scene,mode,uniforms,lights,rnd)
  // Permanent decorations are grouped by the native inventory bit.
  const decor=[]
  for(let j=0;j<3;j++){
    const d=new Patch(400+j)
    for(const s of [-1,1]) {
      const x=s*(2.46+j*.34), z=j===0?1.49:j===1?-.63:-1.98,y=ground(x,z)
      if(j===0)for(let i=0;i<15;i++){
        const X=x+s*sin(i*.32)*.366,Z=z-.166*i
        d.flower(X,ground(X,Z)+.32,Z,.192,i%2?0xff7e98:0xffed94)
      }
      if(j===1){
        d.stick(x,y,z,x,y+1.53,z,.047,.037,0x955123)
        d.stick(x-.24,y+1.53,z,x+.24,y+1.53,z,.04,.04,0xbf8052)
        for(let i=-1;i<=1;i++){
          const X=x+i*.147
          d.stick(X,y+1.52,z,X,y+.92+.128*i,z,.037,.037,0xffc34b)
          d.ball(X,y+.92+.128*i,z,.042,.072,.043,0x82eeff)
        }
      }
      if(j===2)lantern(d,x,y+1.65,z,.865)
    }
    const mesh=d.mesh(uniforms)
    scene.add(mesh);decor.push(mesh)
  }
  return {decor,updates,tall}
}
