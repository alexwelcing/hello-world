// Presentation of native BASKET and CROSSING states. Distances are derived
// from active ticks so reopening mid-course never respawns earlier pickups.
import * as T from 'three'
import { banks, paints, random, smooth } from './course-art.js'
import { river, weather } from './course-water.js'
import { makeBasket, makeCrossing, arch } from './course-props.js'

// Oil pigments shared across the day and night courses. The atmosphere
// and reflected light change more strongly than the local materials.
const palettes=[
  // Willow Run, tawny grasses in the wash.
  {sky:0x878a78,fog:0xe5cca1,hills:0x7b6b50,sun:0xffe8b5,water:[0x2b302b,0x7d815f,0xded9bb],
    sand:0x9b7144,light:0xc69d5a,grass:0x947442,deep:0x57452e,leaf:0x7a764e,wood:0x614731,
    stones:[0x716048,0x655541,0x967957],canopy:[0x9c7b40,0x79673f,0xae8143]},
  // Coral Narrows, a shallow cut in the old red beds.
  {sky:0x676e71,fog:0xc5b79c,hills:0x7f5743,sun:0xffedcd,water:[0x2e3a3b,0x817b65,0xddd2bc],
    sand:0xa27654,light:0xb89c69,grass:0x916044,deep:0x593d30,leaf:0x757257,wood:0x533929,
    stones:[0x7f543f,0x9e7052,0x7c6350],canopy:[0x665937,0x8d532c,0x8b6946]},
  // Sunset Reach, a copper glow on the grain elevator.
  {sky:0x68554d,fog:0xe8a66a,hills:0x754530,sun:0xffe499,water:[0x372d29,0x996239,0xd7b67e],
    sand:0xa66b46,light:0xc88a45,grass:0x985f32,deep:0x583627,leaf:0x80582d,wood:0x4d3022,
    stones:[0x78513a,0x775142,0xad8058],canopy:[0x8a5e32,0x8f4827,0xaa6c30]},
  // Lantern Bend, warmth caught in the last of the dust.
  {sky:0x454846,fog:0xd8a16c,hills:0x73503b,sun:0xffda92,water:[0x252728,0x70593f,0xd0ad79],
    sand:0x916748,light:0xac8145,grass:0x765330,deep:0x43342b,leaf:0x78673e,wood:0x49342a,
    stones:[0x684436,0x685348,0x876248],canopy:[0x774627,0x88512c,0x844729]},
  // Starfall Pass, slate and raw umber.
  {sky:0x293338,fog:0x999e99,hills:0x444c4c,sun:0xe9e0be,water:[0x162326,0x515f5b,0xa7b4ad],
    sand:0x7c6a50,light:0x898061,grass:0x61553c,deep:0x323531,leaf:0x656c56,wood:0x36322a,
    stones:[0x55554c,0x4b5254,0x726352],canopy:[0x514d3f,0x696551,0x726240]},
  // Aurora Gate, blue-gray half-light over the winter flats.
  {sky:0x243436,fog:0x8d8973,hills:0x41483f,sun:0xe4d6aa,water:[0x16201f,0x434f46,0xa1a89a],
    sand:0x756047,light:0x887248,grass:0x5e4f36,deep:0x302f27,leaf:0x555c49,wood:0x383028,
    stones:[0x4a473a,0x555447,0x403e36],canopy:[0x584c3b,0x5f5233,0x464539]}
]
const {sin,cos,min,PI,atan}=Math
function course(crossing,level,recipe,low) {
  const p=palettes[level+(crossing?3:0)]
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(78,1,.1,38)
  const time={value:0},material=paints(p,time)
  const speed=crossing?.092+.008*level:.119+.009*level
  const length=speed*(crossing?420:480)
  const centre=d=>(.86+level*.19)*sin(.238*d+level)+(.29+level*.075)*sin(.422*d+2*level)
  const width=d=>2.51+.17*sin(.439*d+level)+.072*cos(d*1.39)+.043*sin(2.69*d)
  const world={scene,camera,level,p,centre,width,speed,length,time,material,crossing,random:random(6031+level*7+(crossing?317:0))}
  const sky=weather(world),stream=world.stream=river(world)
  const showBanks=banks(world)
  const craft=crossing?makeCrossing(world,recipe,low):makeBasket(world)
  const end=arch(world,2.49,true)
  end.position.set(centre(length+.54),0,-length-.54)
  scene.add(end)
  let last=-1,shown=0,drift=0
  function render(renderer,s,dt,reduced){
    const {clientWidth:w,clientHeight:h}=renderer.domElement
    const ratio=w/Math.max(1,h)
    const tanY=Math.min(1.19,Math.max(.58,.46/ratio))
    const wide=smooth((.94-tanY)/.36),pitch=.274+.066*wide
    if(last<0||camera.aspect!==ratio){
      camera.aspect=ratio
      camera.fov=atan(tanY)*360/PI
      camera.updateProjectionMatrix()
    }
    // Filter the most recent two snapshots for smoother 20 Hz pose changes.
    // Jumps from reloads, retries and course switches snap to the committed pose.
    const tick=s[66],first=last<0||last>tick||tick-last>8
    const weight=first||s[68]?1:1-Math.exp(-Math.max(.001,dt)*29)
    shown+=weight*(tick-shown)
    drift+=weight*(s[96]/1000-drift)
    last=tick
    const d=(s[105]&&crossing?min(120*s[105],shown):shown)*speed
    showBanks(d)
    const t=time.value=shown/20*(reduced?.22:1)
    const x=craft(s,t,d,shown,drift,reduced,dt)
    stream.boat.value.set(x,-d)
    const focus=centre(d),look=(centre(d+6)-focus)/6
    const yaw=atan(look)*(reduced?.27:.77)
    const boom=5.86,dx=sin(yaw)*boom,dz=cos(yaw)*boom,height=4.32-.48*wide
    camera.position.set(focus-dx,height,-d+dz)
    camera.lookAt(focus,height-pitch*boom,-d)
    sky.aspect.value=ratio
    sky.pan.value=yaw*.116
    sky.horizon.value=.5+pitch/(2*tanY)
    stream.sunX.value=.043+sin(yaw)*.5
    renderer.render(scene,camera)
  }
  function lower(){world.crew?.forEach(({resident})=>resident.setLowDetail(true))}
  function dispose(){
    for(const {resident} of world.crew||[]){
      resident.root.removeFromParent()
      resident.dispose()
    }
    const geometries=new Set(),materials=new Set()
    scene.traverse(node=>{
      if(node.geometry)geometries.add(node.geometry)
      if(node.material)materials.add(node.material)
    })
    geometries.forEach(g=>g.dispose())
    materials.forEach(m=>m.dispose())
    scene.clear()
  }
  // A supply can project into a different third on a bend. Resolve a direct
  // tap against its screen position before falling back to the three lanes.
  const point=new T.Vector3()
  function lane(rect,x,y){
    let closest=Infinity,result=null
    for(const row of world.pickups||[]){
      if(!row.available)continue
      point.copy(row.prop.position)
      point.y+=.32
      point.project(camera)
      if(Math.abs(point.z)>1)continue
      const dx=x-rect.left-(point.x+1)*rect.width*.5
      const dy=y-rect.top-(1-point.y)*rect.height*.5
      const radius=Math.max(27,.135*Math.min(rect.width,rect.height)/(1+(row.at-shown)*.006))
      const dist=dx*dx+dy*dy
      if(dist<=radius*radius&&dist<closest){
        result=row.lane
        closest=dist
      }
    }
    return result
  }
  function setHabits(masks){
    world.crew?.forEach(({resident},i)=>resident.setHabits(masks[i]))
  }
  return {render,dispose,lane,lower,setHabits}
}

export function createCourses(renderer,recipe,low=false){
  let active,key,habits
  return {
    setHabits(masks){habits=masks;active?.setHabits(masks)},
    lower(){low=true;active?.lower()},
    render(s,dt,reduced){
      const next=s[64]*4+s[65]
      if(!active||next!==key){
        active?.dispose()
        active=course(s[64]===5,s[65],recipe,low)
        if(habits)active.setHabits(habits)
        key=next
      }
      active.render(renderer,s,dt,reduced)
    },
    lane(x,y){return active?.lane(renderer.domElement.getBoundingClientRect(),x,y)??null},
    dispose(){active?.dispose();active=null}
  }
}
