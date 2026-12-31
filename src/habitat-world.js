import * as T from 'three'
import {Patch,TAU,blend,smooth,clamp,randomStream} from './habitat-shapes.js'
import {appleTree,mill,willow,reeds,jetty,lantern,stump,treehouse,orchardFruit} from './habitat-landmarks.js'
import {backdrop,pigmentNoise,shade as color} from './habitat-paint.js'
import {snag,straw,wireSpan} from './habitat-prairie.js'
const {sin,cos,floor,abs,hypot,min,max}=Math

function water(scene,mode,geometry,uniforms) {
  const moon=mode===3, sea=mode===2
  const mat=new T.ShaderMaterial({side:T.DoubleSide,
    uniforms:{...uniforms, deep:color(moon?0x232b2c:sea?0x3a4746:0x49453a),
      shoal:color(moon?0x636452:sea?0x8b8976:0x8f8158),edge:color(moon?0xd5b47b:0xebe1c2)},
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
      ${pigmentNoise}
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
        float gust=pigmentNoise(uv*vec2(3.7,21.)+time*.38);
        c+=.14*(gust-.5)+.081*q;
        c=mix(c,mist,.29*smoothstep(6.,16.,dist)*gust);
        c=mix(c,edge,clamp(.1*(1.-smoothstep(.08,.35,d))+.29*foam+.69*glint*gust,0.,1.));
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
          p.x=mod(p.x+11.+.68*time*abs(size),22.)-11.;
          p.y+=.2*sin(time*.85+p.z*4.);
        }
        vec4 pos=modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(px*abs(size)/max(3.,-pos.z)*(size>0.?19.:.69),1.,96.);
        gl_Position=projectionMatrix*pos;
      }`,fragmentShader:`
      varying float glow,pulse;
      void main(){
        vec2 p=abs(gl_PointCoord-.5);
        float haze=pow(max(0.,1.-length(p)*2.),2.);
        float fleck=1.-smoothstep(.1,.48,length(p*vec2(.87,2.3)));
        gl_FragColor=vec4(vec3(1.,.78,.34),mix(fleck*pulse*.39,(.19+.041*pulse)*haze,glow));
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
  const mist=moon?0x97866e:sea?0xb7b49f:0xc2ac89
  const sky=backdrop(scene,{
    sky:moon?0x3a4446:sea?0x68777a:0x988972,
    fog:moon?0xd3a06e:sea?0xddd4b7:0xf2d8a5,
    sun:moon?0xffc079:0xffefd3,
    hills:moon?0x5f5545:sea?0x706d5f:0x775b3d
  },uniforms.time,mode-1,mist)
  uniforms.mist=sky.mist
  uniforms.aspect=sky.aspect
  uniforms.horizon=sky.horizon
  scene.background=new T.Color(mist)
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
    sky.pan.value=.006*center.x
    for(const fn of updates)fn(t)
    for(let i=0;i<3;i++)decor[i].visible=!!(s[77]&(1<<i))
    decor[2].position.y=.14*sin(t*2.1)
    for(const c of tall) {
      // Duck the nearest canopy only when it would mask the moving pair.
      const dz=c.z-center.z
      const cut=smooth((dz-.28)/.76)*smooth((c.r+1.6-abs(c.x-center.x))/.71)*smooth((10.2-dz)/1.36)
      c.obj.position.y+=(-7.28*cut-c.obj.position.y)*(t<.18?1:1-Math.exp(-dt*9))
    }
  }}
}

// Keep builders outside the long-lived navigation and animation closures.
// Once uploaded, only the meshes, fixed bounds and landmark handles survive.
function populate(scene,mode,uniforms,{ground,shore,soil,bridge,blocks}) {
  const orchard=mode===1, sea=mode===2, moon=mode===3
  const N=122,pitch=.241
  const terrain=new Patch(314159*mode,(N+1)**2), rnd=randomStream(2318*mode),pick=a=>a[floor(rnd(0,a.length))]
  const lights=[],tall=[],updates=[],crowns=[]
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
    const q=(i-N/2)*pitch
    return q+Math.sign(q)*max(0,abs(q)-10.5)**2
  }
  const wetEnds=new Uint32Array(N+1)
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const x=axis(i),z=axis(j),d=shore(x,z),h=soil(x,z,d)
    const light=.52+.23*sin(x*1.21+z*.73+sin(2*z))+.16*cos(z*2.8-x*.88)+rnd(-.11,.11)
    const path=min(abs(x+.36*cos(z*1.24)+.16),abs(z-2.48-sin(x*.86)*.71))
    const road=smooth(1.75-path*1.44)*.83
    const lawn=moon?blend(0x393930,0x85745b,light):sea?blend(0x695641,0xc3ae82,light*.91+.09):blend(0x624b2f,0xc29e5c,light)
    const trail=blend(lawn,moon?0x957757:sea?0xcfb489:0xbf925e,road)
    const hue=blend(moon?0x423a32:0x6e5c43,trail,smooth(d*3.32))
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
  // Sample the two original triangles of an interior cell. Hairline
  // fissures on the trail need to follow the rendered crust exactly,
  // even where soil() turns sharply between two vertex rows.
  function crust(x,z){
    const p=x/pitch+N/2,q=z/pitch+N/2
    const col=floor(p),row=floor(q),u=p-col,v=q-row
    const offset=3*(row*(N+1)+col)+1,stride=(N+1)*3
    const h=terrain.xyz
    const y=u>=v?(1-u)*h[offset]+(u-v)*h[offset+3]+v*h[offset+stride+3]:
      (1-v)*h[offset]+(v-u)*h[offset+stride]+u*h[offset+stride+3]
    return y+.004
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
  // Storm-baked clay splits into short tapering seams where the weeds
  // have worn away. The path is fixed even if the grass count changes.
  const clay=randomStream(mode*2401)
  for(let i=0;i<164;i++){
    const x=clay(-8,8),z=clay(-7,8)
    if(shore(x,z)<.51||min(abs(x+.36*cos(z*1.24)+.16),abs(z-2.48-sin(x*.86)*.71))>1.86)continue
    const b=patchAt(x,z),turn=clay(0,TAU)
    const umber=moon?0x42362a:sea?0x846544:0x754b2b
    const rim=moon?0xa5835c:sea?0xd2b784:0xcba067
    const branches=clay()<.56?2:3
    for(let k=0;k<branches;k++){
      let X=x,Z=z
      const width=clay(.007,.019),l=clay(.029,.101),steps=floor(clay(2,6))
      for(let j=0;j<=steps;j++){
        const a=turn+TAU*k/branches+clay(-.68,.68),u=sin(a),v=cos(a)
        const w=(1-j/steps)*width
        const start=b.v(X-w*v,crust(X-w*v,Z+w*u),Z+w*u,rim)
        b.v(X,crust(X,Z),Z,umber)
        b.v(X+w*v,crust(X+w*v,Z-w*u),Z-w*u,umber)
        if(j){
          b.quad(start-3,start-2,start+1,start)
          b.quad(start-2,start-1,start+2,start+1)
        }
        X+=u*l;Z+=v*l
      }
    }
  }
  const grass=moon?[0x7c744f,0x8a774b,0x95855f,0x6d6f59]:
    sea?[0x818269,0xae955c,0x9b834b,0xab9f7e]:[0xb68542,0xc49e5b,0x998143,0x927a50]
  function bush(x,z,r) {
    const b=patchAt(x,z),y=soil(x,z)
    for(let j=0;j<5;j++){
      const dx=rnd(-.33,.33)*r,dz=rnd(-.33,.33)*r
      straw(b,x+dx,y,z+dz,r*rnd(.49,.97),pick([0x56563a,0x7d8066,0x8b895d,0xa8905d]),rnd,6,.027)
    }
  }
  function stone(x,z,r,y=soil(x,z)) {
    const b=patchAt(x,z),c=pick(moon?[0x584b40,0x555852,0x483d36]:sea?[0x736753,0x7a7064,0x61564b,0xa18f73]:[0x686048,0x7d694d,0xa58157])
    b.ball(x,y,z,r,r*rnd(.53,1.03),r*rnd(.62,1.22),c,.19,7)
    if(r>.42)blocks.push([x,z,r+.19])
  }
  function canopy(x,z,r,build){
    const cb=new Patch(tall.length+3,orchard?2500:sea?1500:800)
    build(cb)
    crowns.push(cb)
    const obj=cb.mesh(uniforms)
    scene.add(obj)
    tall.push({x,z,r,obj})
    blocks.push([x,z,r*.45+.24])
  }
  // Long shadows projected onto the slope anchor each tree to its clearing.
  function carpet(x,z,r) {
    const b=patchAt(x,z),center=b.v(x,soil(x,z)+.022,z,moon?0x302b26:sea?0x5c4835:0x503c2b)
    for(let j=0;j<=14;j++){
      const a=j*TAU/14,X=x+sin(a)*r*(1+.11*sin(a*4)),Z=z+cos(a)*r*.72
      const v=b.v(X,soil(X,Z)+.012,Z,moon?0x4a4337:sea?0x917959:0x856340)
      if(j)b.tri(center,v-1,v)
    }
  }
  if(orchard) {
    const mx=.72,mz=-6.51,b=patchAt(mx,mz)
    updates.push(mill(b,mx,soil(mx,mz),mz,scene,uniforms))
    blocks.push([mx,mz,1.47])
    for(let j=-9;j<=9;j++){
      const z=-3.22+j*.24,y=bridge(z)
      b.box(-.32,y-.079,z,.866,.074,.117,j%2?0x826545:0x917b5c)
      for(const s of [-1,1]){
        const x=-.32+s*.825
        if(j%3===0) {
          b.stick(x,y-.17,z,x,y+.386,z,.068,.066,0x514030,7)
          b.ball(x,y+.396,z,.09,.064,.086,0x70604a,0,6)
        }
        if(j<9)b.stick(x,y+.305,z,x,bridge(z+.24)+.305,z+.24,.036,.036,0x5f4c38,6)
      }
    }
    for(let j=0;j<31;j++){
      const x=rnd(-3,3),z=rnd(-4.61,-1.58)
      if(abs(x+.32)>1&&abs(shore(x,z))<.25)reeds(b,x,0,z,rnd(.53,.79))
    }
    for(const [x,z,k] of [[-3.21,-.81,.956],[3.36,-.91,.965],[-3.86,-5.82,1.26],[4.6,-6.2,1.22],[-7,-4,1],[-7.6,1.73,1.13],
      [7.18,-2.88,1.31],[-5.8,5.6,.87],[2.14,6.3,1.12],[-1.68,7.26,1.17],[8.17,6.4,1.2]]) {
      canopy(x,z,1.7*k,p=>appleTree(p,x,soil(x,z),z,k,pick))
      carpet(x+.15,z,1.137*k)
    }
    for(const [cx,cz] of [[-5.81,-6.8],[5.51,-7.13],[-4.23,4.72],[3.55,4.99]]) {
      for(let j=-2;j<=2;j++){
        const x=cx+j*.92,y=soil(x,cz),b=patchAt(x,cz)
        b.box(x,y+.308,cz,.084,.409,.086,0x675440)
        b.box(x,y+.709,cz,.105,.052,.11,0x9e8f73)
        if(j<2)for(const dy of [.217,.51]) b.stick(x,y+dy,cz,x+.92,soil(x+.92,cz)+dy,cz,.079,.079,0x917858,5)
      }
      blocks.push([cx,cz,1.83])
    }
  } else if(sea) {
    for(const [x,z,k] of [[-3.32,-1.27,1.16],[3.36,-1.3,.92],[-7.33,-1.76,1.08],[-2.98,5.54,1.26],[6.18,3.12,1.32],[7.11,6.38,.89]]){
      canopy(x,z,1.58*k,p=>willow(p,x,soil(x,z),z,k))
      bush(x,z,.88);carpet(x,z,1.02)
    }
    jetty(patchAt(.17,-3.07),.17,.033,-3.07)
    blocks.push([.17,-3.07,1.03])
    lights.push([.85,1.06,-5.22,1.03])
    for(let i=-2;i<=2;i++){
      const x=-1.97+i*.627,z=-3.93+.5*sin(.788*i)
      stone(x,z,.56,.02)
      reeds(patchAt(x,z),x,.069,z,rnd(.59,1.09))
    }
    for(const [x,z] of [[-2.49,-2.76],[2.55,-1.57],[-5.42,3.12],[3.48,6.56],[6.86,.26]]){
      for(const s of [-1,1]){
        const X=x+s*.46,Y=soil(X,z),b=patchAt(X,z)
        b.stick(X,Y-.21,z,X,Y+1.39,z,.077,.062,0x5c4932)
        b.stick(X,Y+1.27,z,x,Y+1.27,z,.061,.05,0x796148)
        lantern(b,X,Y+1.692,z,.75)
        lights.push([X,Y+1.69,z,1.34])
      }
      blocks.push([x,z,.69])
    }
    for(let i=0;i<16;i++){
      const x=rnd(-12,12),z=rnd(-11,-5.63),b=patchAt(x,z)
      b.stick(x,-.4,z,x+.08,rnd(.19,.99),z,.11,.097,0x544b40,7)
    }
  } else {
    treehouse(patchAt(.02,-6.02),.02,.16,-6.02)
    blocks.push([.02,-5.88,2.24])
    lights.push([-1.11,1.63,-4.71,1.13],[1.15,1.63,-4.71,1.13],[.7,1.92,-3.93,1.38])
    for(const [x,z,k] of [[-3.36,-.92,1.75],[3.11,-1.14,1.83],[-2.91,-4.81,1.87],[4.1,-5.8,2.32],[-6.3,-.49,1.57],[-4.81,4.88,2.14],[3.46,6.72,1.62],[6.14,4.86,2.21]]) {
      const y=soil(x,z)
      canopy(x,z,k*.76,p=>snag(p,x,y,z,k*2.48,0x39302a,0x84603c,{twigs:8,leaves:5}))
      for(let j=0;j<3;j++){
        const X=x+rnd(-.89,.89),Z=z+rnd(.27,.98)
        stump(patchAt(X,Z),X,soil(X,Z),Z,rnd(.19,.71))
      }
    }
  }
  // Navigation rocks retain their original scatter seeds. Separate these
  // from the grass pass so changing detail never reshuffles the footpaths.
  // Each seed is the stream state at X. The original scatter consumed two
  // sand samples or five grass samples between Z and the boulder radius.
  const rocks=[
    [0xf50e6502,0x3d33b8cd,0xdd0bc948,0x040c6e88,0x9e84dfe5,0xbffbff74,0x04f67628,0x2d4eb70e,0x0dca140e,0x2b63e5b4],
    [0xd5ea1e63,0xbe397fb4,0x57bc1b02,0x9db63390,0xea4e391c,0xaae0b2cc,0x11878830,0xac1e5dfd,0x47fde0c9,0xa749516f,0x39768519],
    [0x569fad60,0x9a80d33f,0xf9c5270d,0x9b6462dd,0xffdec78b,0xd8acc1c4,0x2f168c1e,0x7348e009,0x394ffb8c,0x8ff03e57,0xc2318364]
  ]
  for(const seed of rocks[mode-1]){
    const stream=randomStream(seed),x=seed*20/4294967296-10,z=stream(-9,10)
    for(let j=0;j<(sea?2:5);j++)stream()
    stone(x,z,stream(.12,.48))
  }
  // The old line follows a low rise beyond the playable bank.
  for(let i=-3;i<=3;i++){
    const x=i*7-2,z=-12-x*.13
    const b=patchAt(x,z)
    wireSpan(b,x,0,z,x+7,0,z-.91,sea?3.63:5.14)
    if(sea){
      // Low railway embankment on the far side of the floodwater.
      for(let j=0;j<4;j++){
        const X=x+j*1.75,Z=z-.228*j
        b.ball(X,-.19,Z,1.71,.87+.11*cos(X),1.34,0x68624d,.28,7)
        b.box(X,.536,Z,.95,.061,.46,0x554535,0,.129)
        b.box(X,.607,Z,.95,.044,.062,0x3e3b32,0,.129)
      }
    }
  }
  for(let i=0;i<(moon?38:22);i++){
    const x=rnd(-16,16),z=rnd(-15,-9.1)
    if(sea&&abs(x)<7)continue
    const y=max(0,soil(x,z)),b=patchAt(x,z)
    if(sea)b.ball(x,y,z,3.03,.85,1.27,0x686557,.36)
    snag(b,x,y,z,rnd(1.9,moon?6.4:4.1),moon?0x39342b:0x544d3c,0x8a7143,{twigs:4,leaves:3})
  }
  // Sparser on hardpack, reed beds on the shallow banks. Keep plants
  // short and tufted on the southern rim to protect sight lines.
  for(let i=0;i<1940;i++){
    const x=rnd(-10,10),z=rnd(-9,10),d=shore(x,z),y=soil(x,z,d),r=rnd(.044,.187)
    const b=patchAt(x,z)
    if(d<.06) {
      if(i%11===0&&d>-.67)stone(x,z,r,.002)
      if(i%3===0&&d>-.36&&abs(x)>1.4)reeds(b,x,.001,z,rnd(.29,.76))
      continue
    }
    const open=hypot(x,z)<2.43||abs(x+.26*cos(z))<.91||abs(z-2.44-sin(x*.86)*.74)<.74
    if(open) {
      const c=pick(moon?[0x503d30,0xab8862]:[0x7c5d37,0xdebc85,0xa37e51])
      const a=b.v(x-r*.24,y+.009,z,c)
      b.v(x+r*.5,y+.014,z+r*.22,c);b.v(x,y+.013,z+r*.41,c)
      b.tri(a,a+1,a+2)
      if(i%15===0)b.ball(x,y+.005,z,.097,.023,.062,c,.14,5)
      if(i%8)continue
    }
    const height=open?.084:r*2.19+(.08+.064*sin(x*2.41-z*1.46))
    straw(b,x,y,z,height,pick(grass),rnd,7,.018)
    if(!open&&i%31===0)stone(x,z,rnd(.12,.4))
    if(!open&&i%18===0)bush(x,z,rnd(.31,.69))
  }
  for(const s of [-1,1]) for(let j=0;j<27;j++){
    const x=s*rnd(1.63,4.1),z=rnd(.42,4.76),y=soil(x,z)
    if(shore(x,z)<.05)continue
    bush(x,z,rnd(.29,.57))
    if(orchard&&j%5===0)orchardFruit(patchAt(x,z),x,y+.061,z,.094)
    if(sea&&j%4===0)reeds(patchAt(x,z),x,y,z,rnd(.33,.79))
    if(moon&&j%6===0)stump(patchAt(x,z),x,y,z,rnd(.26,.73))
  }
  const patches=[terrain,...tiles.filter(b=>b?.indexCount)]
  Patch.bake(patches,crowns)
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
      if(j===0){
        let last
        for(let i=0;i<15;i++){
          const X=x+s*sin(i*.32)*.366,Z=z-.166*i,Y=ground(X,Z)+.29+.07*cos(i*.45)
          if(i===0||i===14)d.stick(X,Y-.52,Z,X,Y+.053,Z,.039,.031,0x634f38)
          if(last)d.pole(last,[X,Y,Z],.023,0x836f49,.021,4)
          last=[X,Y,Z]
          d.flower(X,Y,Z,.143,i%2?0xaf5e31:0xd9b167)
        }
      }
      if(j===1){
        d.stick(x,y,z,x,y+1.53,z,.047,.037,0x5a4634)
        d.stick(x-.24,y+1.53,z,x+.24,y+1.53,z,.04,.04,0x927553)
        for(let i=-1;i<=1;i++){
          const X=x+i*.147
          d.stick(X,y+1.52,z,X,y+.92+.128*i,z,.037,.037,0xb97d39)
          d.ball(X,y+.92+.128*i,z,.042,.072,.043,0x8c906d)
        }
      }
      if(j===2)lantern(d,x,y+1.65,z,.865)
    }
    const mesh=d.mesh(uniforms)
    scene.add(mesh);decor.push(mesh)
  }
  return {decor,updates,tall}
}
