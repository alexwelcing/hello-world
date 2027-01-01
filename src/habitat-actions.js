import * as T from 'three'
import {Patch,TAU,clamp,smooth} from './habitat-shapes.js'
import {orchardFruit} from './habitat-landmarks.js'
const {cos,sin,max}=Math

// The C simulation owns the ball, inventory debit,
// eligibility, timers and award, including a rejection for a full resident.
export function createActions(scene,uniforms,ground){
  function object(draw){
    const b=new Patch()
    draw(b)
    const item=b.mesh(uniforms)
    scene.add(item)
    return item
  }
  const apple=object(b=>orchardFruit(b,0,0,0,.181))
  const fruits=[apple,apple.clone(),apple.clone()]
  scene.add(fruits[1],fruits[2])
  const ball=object(b=>{
    b.ball(0,0,0,.254,.25,.254,0x954326,0,14)
    for(const s of [-1,1])
      b.lathe(0,0,0,[[s*.031,.254,0xd09f62],[s*.076,.24,0xc39968]],14)
    b.ball(0,.243,0,.069,.017,.069,0xd5b779)
  })
  const radius=.175
  ball.scale.setScalar(radius/.254)
  // A ball's footprint broadens and fades as it rises off the field.
  const opacity={value:0}
  const ballShade=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{opacity},
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      uniform float opacity;
      void main(){gl_FragColor=vec4(.108,.085,.066,opacity*(1.-smoothstep(.034,.25,dot(p,p))));}`
  }))
  ballShade.rotation.x=-Math.PI/2
  scene.add(ballShade)
  const shelter=object(b=>{
    // Sloped loom with woven willow slats and a rawhide lashing.
    for(const s of [-1,1]){
      for(const dz of [-.37,.37])
        b.stick(.683*s,0,dz,0,.81,dz,.041,.04,0x766047)
      for(let i=0;i<8;i++){
        const f=i/8
        b.box(.65*f*s,.797*(1-f),0,.072,.031,.526,i%2?0x878366:0x726846,-s*.873)
      }
      b.stick(.69*s,0,-.512,.69*s,0,.512,.059,.059,0x684934)
    }
    b.stick(0,.819,-.543,0,.819,.543,.052,.052,0x9a7147)
    for(let i=0;i<4;i++)b.stick(0,.819,.371+i*.04,0,.819,.399+i*.04,.067,.067,0x503e2a)
  })
  shelter.visible=false
  const bed=object(b=>{
    b.box(0,.078,0,.569,.087,.365,0x5d4630)
    for(let i=0;i<6;i++){
      const x=(i%3-1)*.34,z=i>2?.16:-.16
      for(const s of [-1,1])b.leaf(x,.17,z,s*1.57,.155,.213,.072,0x726b42)
      b.flower(x,.433,z,.13,i%2?0xb36e2b:0xdcc496)
    }
  })
  bed.position.set(1.84,ground(1.84,1.84),1.84)
  const straw=object(b=>{
    b.stick(-.058,-.015,0,.054,.021,.012,.016,.009,0xd9a65e,4)
    b.stick(.054,.021,.012,.092,.044,.021,.009,.002,0xecd29a,4)
  })
  const sparks=Array.from({length:12},(_,i)=>i?straw.clone():straw)
  scene.add(...sparks.slice(1))
  const pad=new T.Vector3()
  return (s,actors,t,dt)=>{
    const task=s[78],i=s[69],age=s[79]/20
    const u=clamp(age/([3,5,6,4,5,5][task-22]||1))
    const r=actors[i],p=r.body.root.position
    const side=i?-1:1
    r.body.hand.getWorldPosition(pad)
    bed.visible=!!s[104]
    for(const f of fruits)f.visible=false
    if(task===22) {
      apple.visible=true
      apple.position.copy(pad)
      apple.position.x+=.145*side
      apple.position.z+=.16
      apple.position.y+=.31*(.5-.5*cos(u*TAU*3))
      apple.scale.setScalar(smooth(u*11)*(1-.8*smooth(u))*smooth((1-u)*9))
    }
    if(task===25)for(let j=0;j<3;j++){
      const v=smooth((u-.13*j)/.46),f=fruits[j]
      f.visible=true
      f.position.set(pad.x+side*(1.92+j*.41)*(1-v),pad.y+(2.09+j*.14)*(1-v*v)+.14*v,pad.z+.15)
      f.scale.setScalar(smooth((u-.13*j)*9)*smooth((1-v)*4))
      f.rotation.z=t*2
    }
    ball.visible=ballShade.visible=task===23&&s[144]===3
    if(ball.visible) {
      // Map the simulation's two-metre baseline to the current pair,
      // preserving overshoot and the independent depth of the throw.
      ball.position.lerpVectors(actors[0].body.root.position,actors[1].body.root.position,
        (s[145]+1000)/2000)
      ball.position.z+=s[147]/1000
      const {x,z}=ball.position,g=ground(x,z),height=s[146]/1000
      ball.position.y=g+height
      ball.rotation.set(s[151]/1000,s[152]/1000,s[153]/1000,'XZY')
      const gap=max(0,height-radius)
      ballShade.position.set(x,g+.035,z)
      ballShade.scale.setScalar(.57+.25*gap)
      opacity.value=.71/(1+2.82*gap)
    }
    if(task===27) {
      shelter.visible=true
      shelter.position.set(p.x+side*.811,ground(p.x+side*.811,p.z+.46)+.027,p.z+.46)
      shelter.scale.set(.47+.57*u,.09+.89*smooth(u),.86)
    } else if(shelter.visible) {
      shelter.scale.multiplyScalar(Math.exp(-6.3*dt))
      if(shelter.scale.x<.025)shelter.visible=false
    }
    const done=s[i?50:34]===9&&!task
    for(let j=0;j<sparks.length;j++){
      const star=sparks[j],a=j*2.399+t*.77
      const v=(u*2.16+j*.147)%1
      star.visible=task===26||done||task===27
      if(!star.visible)continue
      if(task===26) {
        const k=1.44*(1-v)+.12
        star.position.set(pad.x+k*sin(a),pad.y+1.99*(1-v)+.17*sin(t*3+j),pad.z+.52*k*cos(a))
        star.scale.setScalar(sin(v*Math.PI)*1.26)
      } else {
        const base=done?p:shelter.position
        star.position.set(base.x+.745*sin(a),base.y+.912+.68*cos(j*1.68+t),base.z+.51*cos(a))
        star.scale.setScalar(.49+.38*cos(t*6+j))
      }
      star.rotation.z=a
    }
  }
}
