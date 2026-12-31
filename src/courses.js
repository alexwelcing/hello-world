// Presentation of native BASKET and CROSSING states. Distances are derived
// from active ticks so reopening mid-course never respawns earlier pickups.
import * as T from 'three'
import { banks, paints, random, smooth } from './course-art.js'
import { river, weather } from './course-water.js'
import { makeBasket, makeCrossing, arch } from './course-props.js'

const palettes=[
  // Willow Run
  {sky:0x59caec,fog:0xffefbd,hills:0x598fa7,sun:0xffffd9,water:[0x087c90,0x41ded1,0xe7ffeb],
    sand:0xeeca8b,light:0xc4ed64,grass:0x81c545,deep:0x175d58,leaf:0x64cb68,wood:0x9b5631,
    gold:0xffcf51,accent:0xf87051,stones:[0x998b76,0x729184,0xb8aa86],
    canopy:[0x489b58,0x68b741,0xb2da4a], blooms:[0xff89b0,0xffc348,0xfaf8bf]},
  // Coral Narrows
  {sky:0x55c8ee,fog:0xffdbb6,hills:0xbd787e,sun:0xffffbe,water:[0x086699,0x39e8da,0xeeffff],
    sand:0xffb896,light:0xf2cb63,grass:0x78bd68,deep:0x245463,leaf:0x35e5ae,wood:0x8f4d40,
    gold:0xffea87,accent:0xff6658,stones:[0xca8277,0xd6a98c,0xf39274],
    canopy:[0xff7c6e,0xffad7b,0x43a479],blooms:[0xff7362,0xff967f,0xfffbef]},
  // Sunset Reach
  {sky:0xf79e82,fog:0xffdf82,hills:0xbf6b71,sun:0xfff9c1,water:[0x367688,0xffb85d,0xffefd2],
    sand:0xfcb564,light:0xffda5d,grass:0xcd8235,deep:0x773b52,leaf:0xffaa55,wood:0x8d4737,
    gold:0xffd348,accent:0xef4d35,stones:[0xab7267,0x91505d,0xc6a38b],
    canopy:[0xff9247,0xee5c33,0xffc136],blooms:[0xffffeb,0xfa5458,0xffbd4f]},
  // Lantern Bend
  {sky:0x934096,fog:0xffb07e,hills:0x7d497d,sun:0xffec9c,water:[0x453474,0xde7891,0xffbf81],
    sand:0xe89d77,light:0xffad65,grass:0xb55157,deep:0x442d62,leaf:0xf0775c,wood:0x6e3940,
    gold:0xffdb61,accent:0xe94741,stones:[0x7d4467,0x93627e,0x996464],
    canopy:[0xbc4267,0xeb5b5c,0xee884e],blooms:[0xffedad,0xff9953,0xff5692]},
  // Starfall Pass
  {sky:0x1e235f,fog:0x9274bd,hills:0x483574,sun:0xffdbcc,water:[0x162451,0x717dd3,0x95ffff],
    sand:0xb27baa,light:0x9776e0,grass:0x604caa,deep:0x1f1d51,leaf:0x74baf0,wood:0x412c54,
    gold:0xffce76,accent:0xdf579c,stones:[0x554876,0x805c9d,0x714985],
    canopy:[0x405195,0x4765a7,0xa55ab7],blooms:[0x81ffdf,0xffca78,0xff90d0]},
  // Aurora Gate
  {sky:0x20366c,fog:0x7cbde8,hills:0x51518f,sun:0xffefbe,water:[0x3e236c,0x159caa,0x83ffe1],
    sand:0x7d9abd,light:0x63ffcb,grass:0x319e9e,deep:0x221952,leaf:0x47e5d4,wood:0x472751,
    gold:0xffdc8c,accent:0x7cfbc6,stones:[0x784dad,0x65419b,0x484c77],
    canopy:[0x764695,0x633998,0x287e8b],blooms:[0x86eaca,0xffba74,0xe698ff]}
]
const {sin,cos,min,PI,atan}=Math
function course(crossing,level,recipe) {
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
  const craft=crossing?makeCrossing(world,recipe):makeBasket(world)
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
  return {render,dispose,lane,lower}
}

export function createCourses(renderer,recipe){
  let active,key,low=false
  return {
    lower(){low=true;active?.lower()},
    render(s,dt,reduced){
      const next=s[64]*4+s[65]
      if(!active||next!==key){
        active?.dispose()
        active=course(s[64]===5,s[65],recipe)
        if(low)active.lower()
        key=next
      }
      active.render(renderer,s,dt,reduced)
    },
    lane(x,y){return active?.lane(renderer.domElement.getBoundingClientRect(),x,y)??null},
    dispose(){active?.dispose();active=null}
  }
}
