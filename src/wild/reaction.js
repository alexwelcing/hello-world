// All distances are metres in the farm frame. Native contact slots 0 and
// 1 belong to Pip and Brin. Slots 2..8 follow the band, including a guest.
// Motion is a function of the saved tick, so a seek does not need a new
// spring history or an inferred collision.
import {Vector4} from 'three'
import {clamp,ramp} from '../plains/landform.js'

const {atan2,sin,cos,max,hypot}=Math
const first=1602,words=16
const JOSTLE=1,GUARD_REBOUND=3,BLOCK=4,DELIVERED=5,INTERRUPTED=6,STUMBLE=7,
  PARRIED=8,WAVE=9,MISSILE=10,COVER=11,SWEEP=12

// A compact displacement field applied after skinning in posed model
// coordinates. Both palettes feed it the same space, including the turn.
// D(v) = v + push * (1 - |v-p|²/r²)². Use the inverse transpose of
// its rank-one gradient to turn the normal along the compressed surface.
// Peak displacement stays below .28r so the map cannot fold over.
export const contactGLSL=/* glsl */`
uniform vec4 contactPoint, contactPush;
void yieldAtContact(inout vec3 v,inout vec3 n){
  if(contactPush.w<=0.)return;
  vec3 delta=v-contactPoint.xyz;
  float r=contactPoint.w;
  float w=max(0.,1.-dot(delta,delta)*r);
  vec3 gradient=(-4.*r*w)*delta;
  vec3 shift=contactPush.xyz;
  v+=shift*w*w;
  n-=gradient*(dot(n,shift)/(1.+dot(gradient,shift)));
}`
export function contactUniforms(){
  return {
    contactPoint:{value:new Vector4(0,0,0,0)},
    contactPush:{value:new Vector4(0,0,0,0)}
  }
}

export function deform(uniforms,hit){
  const push=uniforms.contactPush.value
  if(!hit?.depth){push.w=0;return}
  uniforms.contactPoint.value.set(hit.x,hit.y,hit.z,1/(hit.radius*hit.radius))
  push.set(hit.nx*hit.depth,0,hit.nz*hit.depth,1)
}

export class Response {
  sample(s,prev,slot,sub,reduced,actor=null){
    const k=first+words*slot
    this.native=!!(s[k]||s[k+1])
    this.kind=0
    this.depth=0
    this.hand=0
    if(!this.native)return
    const blend=prev&&(prev[k]||prev[k+1])&&sub<1
    const end=atan2(s[k],s[k+1])
    if(blend){
      const from=atan2(prev[k],prev[k+1])
      this.yaw=from+sub*atan2(sin(end-from),cos(end-from))
      this.lift=.001*(prev[k+2]+sub*(s[k+2]-prev[k+2]))
    }else{
      this.yaw=end
      this.lift=.001*s[k+2]
    }
    const kind=s[k+3],strength=clamp(s[k+5]*.001)
    if(!kind||!strength)return
    // The roots interpolate from the preceding tick. Suppress contact
    // until the displayed bodies reach the tick that owns the impulse.
    const age=s[k+4]-(blend?1-sub:0)
    if(age<0||age>=14)return
    const norm=hypot(s[k+6],s[k+7])
    if(!norm)return
    const c=cos(this.yaw),d=sin(this.yaw)
    const nx=this.nx=(d*s[k+7]-c*s[k+6])/norm
    const nz=this.nz=-(d*s[k+6]+c*s[k+7])/norm
    const scale=actor?.scale||1,unit=.001/scale
    const x=this.x=unit*(c*s[k+8]-d*s[k+10])
    // A resident can land a gesture while riding a raised object. FTLC
    // subtracts the vault lift from the point, leaving the prop height.
    const height=slot<2?clamp(s[266+11*slot],0,7000):0
    const y=this.y=unit*(s[k+9]-height)
    const z=this.z=unit*(d*s[k+8]+c*s[k+10])
    const m=actor?.m,link=this.link=s[k+11]
    const paw=m?link>=14&&link<=17:link>=4&&link<=7
    const face=m?link>=2&&link<=5:link===2
    const shell=m&&(m.armadillo||m.tortoise||m.gator||m.boar)&&link<2
    const leg=m?link>=6&&link<=17:paw
    const wing=m&&link>=21&&link<=24
    const hip=m?.hip??.61
    const front=clamp(z/(m?.length||.35),-1,1)
    const side=clamp(x/(m?.width||.184),-1,1)
    const high=clamp((y-hip)/max(.18,(m?.eye||.91)-hip),-1,1)
    // Torque of the impulse about the hips. An off-centre blow to the
    // chest turns the face away, a blow to the haunches turns it back.
    const twist=clamp((z*nx-x*nz)/.44,-1,1)
    const braced=kind===BLOCK||kind===COVER
    const checked=kind===GUARD_REBOUND||kind===PARRIED||kind===INTERRUPTED
    const swing=kind===DELIVERED||kind===SWEEP
    const jostle=kind===JOSTLE
    const gain=braced?.68:swing?.36:jostle?.46:checked?1.08:1
    const force=strength*gain*(reduced?.33:1)
    const a=age/(jostle?.58:checked?1.08:1)
    const shock=force*ramp(3.4,.32,a)
    const load=force*ramp(0,1.42,a)*ramp(6.74,2.04,a)
    const back=force*ramp(3.2,6.3,a)*ramp(12.8,6.3,a)
    const drag=force*ramp(1.8,4.5,a)*ramp(11.9,5.1,a)
    const lean=load-.34*back
    const lag=drag-.74*load
    const stumble=kind===STUMBLE||checked
    const turn=twist+.24*nx*front
    this.kind=kind
    this.radius=paw?.167:leg||wing?.219:face?.267:.342
    // A pressure wave affects stance without leaving a paw-shaped dent.
    const compliance=shell?.28:wing?.56:face?.72:1
    this.depth=kind===WAVE?0:this.radius*compliance*(.216*shock+.042*load)
    this.side=side
    this.front=front
    this.load=load
    this.shock=shock
    this.heave=-(.036*shock+.053*load+.024*drag)*(braced?1.31:1)
    this.surge=nz*(.053*lean+.019*shock)
    this.sway=nx*(.064*lean+.017*shock)
    this.pitch=nz*lean*(.164+.137*high)+.134*front*shock
    this.bank=-nx*lean*(.204+.137*high)-.063*side*shock
    this.yawKick=turn*(.224*lean+.064*shock)
    this.neck=(face?.232:.088)*(shock-.54*load)*nz+.092*lag
    this.nose=(face?.233:.117)*nz*lean-.151*lag
    this.scan=(.268*nx+.18*turn)*(face?shock+.72*lean:lag)
    this.tilt=nx*(.183*lag-.246*lean)
    this.blink=clamp((face||kind===MISSILE?1.64:1.18)*shock+.61*load)
    this.ears=-.69*load+.284*back
    this.jaw=.264*load+.13*shock
    this.fan=lag*(wing?.77:.32)+.17*shock
    this.tail=(.63*nx-.53*twist)*lag-.33*nx*lean
    this.tip=nx*(.46*drag-.34*back)-turn*.332*load
    this.bend=-.24*nz*lag+.21*load
    this.step=(stumble?.108:leg?.084:.043)*drag
    this.stance=(braced?.052:.032)*load
    this.curl=leg?.42*load:.16*lag
  }
}
