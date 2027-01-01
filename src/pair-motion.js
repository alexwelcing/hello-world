// FTLC owns the encounter, ground track, decisions and airborne time. This
// layer reads one snapshot for both skeletons. No timers that can complete
// an action in a background tab or carry one through a restore.
import {Vector3} from 'three'
import {SCALE} from './resident-geometry.js'
import {ramp} from './plains/landform.js'

const {sin,cos,min,max,exp,atan2}=Math
const pulse=(t,a,b,c,d)=>ramp(a,b,t)*(1-ramp(c,d,t))
const GIVE=1,PLAY=2,REST=3,NUZZLE=4,TEACH=5,WRESTLE=6,TANDEM=7,REPAIR=8,SPACE=9
const up=new Vector3(0,1,0)
const cue=()=>({
  channels:new Float32Array(24),muzzle:new Vector3(),target:new Vector3(),
  look:new Vector3(),normal:new Vector3(),contact:0,limit:0
})

function express(pair,s,i,actors,p,t,reduced){
  const phase=s[450],kind=s[453],lead=i===s[454],k=464+i*64
  const side=i?-1:1,actor=actors[i],other=actors[1-i]
  const here=actor.root.position,there=other.root.position
  const trust=s[k+5]*.01,delight=s[k+6]*.01,respect=s[k+7]*.01,strain=s[k+8]*.01
  const size=actor.measurements.size,friend=other.measurements.size
  const vigor=reduced?.17:1
  const beat=(i?2.2:3.1)*t+i*1.6
  const glance=trust*.33+max(0,sin(beat*.32))**4*.65
  const invite=phase===2?pulse(p,lead?0:.17,lead?.24:.49,.72,1):0
  const approach=phase===3?sin(p*Math.PI):0
  const action=phase===4?pulse(p,0,.19,.8,1):0
  const refusal=phase===5?pulse(p,lead?.11:0,lead?.43:.24,.68,1):0
  const yielding=kind===SPACE?action:refusal
  const conflict=s[455]===3
  const recoil=yielding*(lead?.48:1)
  const greeting=invite*(lead?1:.27+.38*trust)
  const happy=phase===6&&s[455]!==2&&!conflict?sin(p*Math.PI):0
  const air=ramp(0,.24,s[k+2]*.001)
  const jab=kind===WRESTLE&&phase===4?pulse(p,.27,.44,.5,.65):0
  const stagger=kind===WRESTLE&&phase===4&&s[460]===2-i?pulse(p,.47,.58,.76,1):0
  const nap=kind===REST&&phase===4?pulse(p,lead?0:.08,lead?.21:.32,.76,lead?.92:1):0
  const gentle=kind===NUZZLE||kind===REPAIR
  const soft=gentle&&phase===4?pulse(p,lead?0:.12,.38,.66,.96):0
  const bow=kind===PLAY?(phase===4?pulse(p,lead?0:.08,lead?.12:.22,.26,.37):greeting*.48):0
  const teaching=kind===TEACH&&phase===4
  const prepare=(teaching||kind===TANDEM&&phase===4)?
    pulse(p,0,lead&&teaching?.04:.12,teaching?(lead?.075:.49):.21,teaching?(lead?.12:.54):.26):0
  const chew=kind===GIVE&&phase===4&&!lead?pulse(p,.52,.66,.85,1):0
  const bite=chew*(.5+.5*cos((p-.65)*44))
  const nod=teaching&&!lead?pulse(p,.22,.29,.32,.38)*(.46+.54*respect):0
  const response=teaching&&lead?pulse(p,.59,.72,.86,1):0
  const sing=kind===PLAY||kind===TANDEM
  const joy=.16*delight+.41*happy+.57*response+(sing?.63*action:0)
  // Independent attention in repose. The teacher watches the landing,
  // the student watches the take-off, and either can break eye contact.
  const attention=phase===0?glance:.92-.79*recoil-.68*nap
  pair.look.set(here.x+.18*side,here.y+.92,here.z+1.17)
    .lerp(there,attention)
  pair.look.y+=(.87*friend-.22*nap)*attention-.27*(nod+recoil)
  if(kind===SPACE && phase===4 && s[457]===8){
    pair.target.set(here.x+.21*side,here.y+.09,here.z+.55)
    pair.look.lerp(pair.target,pulse(p,0,.18,.86,1))
  }
  if(teaching)pair.look.y+=.26*(lead?response:nod)
  if(kind===PLAY&&phase===4){
    const yaw=actor.root.rotation.y
    pair.target.set(here.x+sin(yaw),here.y+.71,here.z+cos(yaw))
    pair.look.lerp(pair.target,pulse(p,.21,.36,.79,.96)*.88)
  }
  pair.walk=s[k+4]*.001
  pair.joy=joy*vigor
  pair.shy=min(1,.23*strain+recoil*(conflict?.92:.64)+stagger*.38+(kind===REPAIR?.31*greeting:0))
  pair.rest=nap*.95
  pair.blink=max(.86*soft,nap,bite*.56,stagger*.94)
  pair.curious=min(1,.22*glance+.72*greeting+.43*approach+.49*nod)
  pair.pet=.38*soft
  // One shared target in survey space. Separate the mouths to leave room
  // for the fruit. A slow brush of the noses follows the contact normal.
  const transfer=kind===GIVE
  pair.contact=gentle||transfer||kind===WRESTLE?
    (phase===3?.69*ramp(.53,1,p):phase===4?(1-.31*(1-ramp(0,.25,p)))*(1-ramp(.68,1,p)):0):0
  const f=size/(size+friend)
  const normal=pair.normal.subVectors(there,here).setY(0)
  pair.limit=max(.24,normal.length()*f-(1-pair.contact)*(transfer?.11:.058))/SCALE
  normal.normalize().applyAxisAngle(up,-actor.root.rotation.y)
  if(pair.contact){
    const gap=transfer?.095:kind===WRESTLE?.063-.035*jab:.002
    const brush=gentle&&phase===4?pulse(p,.11,.35,.66,.92):0
    pair.target.lerpVectors(here,there,f)
    pair.target.x-=side*gap
    pair.target.y+=(.401+.012*brush*sin(9*p))*(size+friend)-.061*jab
    pair.target.z+=.047*brush*sin(8*p)*vigor
    pair.target.sub(here).applyAxisAngle(up,-actor.root.rotation.y).multiplyScalar(1/SCALE)
  }
  // PoseChannel order, native units already converted to metres/radians.
  // Leave the stance solver in charge of planted feet. Fold the carpus
  // before the hocks as the feet leave the ground.
  const c=pair.channels
  const wag=(.08*delight+.21*greeting+.23*joy)*vigor
  const flick=sin(beat*3)*wag
  c[0]=air
  c[1]=-.105*bow-.083*prepare-.08*jab-.037*stagger+.034*greeting
  c[2]=.058*greeting-.071*recoil+.042*jab-.06*stagger-.035*prepare
  c[3]=.25*bow+.10*prepare+.12*jab-.105*recoil-.092*air
  c[5]=side*(.13*stagger-.16*nap-.101*soft+.081*greeting)
  c[6]=.10*bow-.16*greeting+.15*recoil+.105*nod+.12*prepare+.073*bite
  c[7]=-.12*bow-.18*greeting+.085*recoil+.10*nod+.092*bite+.052*air
  c[8]=side*(-.49*recoil+.21*nap+.075*soft-.19*stagger)
  c[9]=.14*greeting+.12*air+.17*pair.contact*Number(transfer)+.25*bite+.24*jab
  c[10]=.33*greeting-.42*recoil-.33*air-.21*bow-.17*nap-.28*stagger
  c[11]=.23*greeting+.25*jab-.36*air-.26*nap
  c[12]=.39*bow+.19*jab+.21*greeting-.23*recoil+.31*air
  c[13]=flick-.3*side*air
  c[14]=.29*air-.19*recoil
  c[15]=sin(beat*3-.65)*wag
  c[16]=sin(beat*3-1.25)*wag
  c[17]=.14*air
  c[18]=.135*air
  c[19]=.167*air*air
  c[20]=-.099*air
  c[21]=.052*air
  c[22]=side*.065*air
  c[23]=.46*air
  if(reduced)for(let j=1;j<24;j++)c[j]*=.38
}

export function pairMotion(){
  const pair=[cue(),cue()],goal=new Vector3()
  return {
    position(s,actors,ground,dt,cut){
      const mix=cut?1:1-exp(-dt*27)
      for(let i=0;i<2;i++){
        const root=actors[i].root,k=464+i*64
        const x=s[k]*.001,z=s[k+1]*.001,d=s[k+3]*.001-root.rotation.y
        root.position.lerp(goal.set(x,ground(x,z)+s[k+2]*.001,z),mix)
        root.rotation.set(0,root.rotation.y+atan2(sin(d),cos(d))*mix,0)
      }
    },
    pose(s,actors,ground,t,dt,reduced){
      const phase=s[450],p=min(1,s[451]/max(1,s[452]))
      for(let i=0;i<2;i++){
        const r=actors[i],a=pair[i]
        express(a,s,i,actors,p,t,reduced)
        r.animate({...a,pair:a,t,dt,reduced,ground:s[466+i*64]>0?null:ground})
        r.food.visible=false
      }
      // Pass a single existing fruit mesh, from jaw to jaw. On a refusal
      // it stays with the giver. On acceptance it diminishes with the bite.
      if(s[453]===GIVE&&phase>=2&&phase<=5){
        const from=s[454],food=actors[from].food
        const take=phase===4?ramp(.4,.56,p):0
        const scale=phase===2?ramp(.06,.46,p):phase===4?1-ramp(.64,.91,p):phase===5?1-ramp(.16,.64,p):1
        food.visible=scale>.01
        food.scale.setScalar(scale)
        food.position.lerpVectors(pair[from].muzzle,pair[1-from].muzzle,take)
        food.position.x+=(from?-1:1)*.088*(1-2*take)
        food.position.y-=.064+.09*scale
      }
    }
  }
}
