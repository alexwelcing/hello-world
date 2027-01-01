// Coordinates are metres in the caller's ground frame. A planted foot
// remains in that frame even as the pelvis moves, turns or changes height.
// Contact history is pose state only. It cannot steer the native motor.
const {sin,cos,min,max,abs,hypot,atan2,exp,PI}=Math
const clamp=(v,limit)=>min(limit,max(-limit,v))
const smooth=t=>t*t*(3-2*t)
export function gait(m){
  const size=m.size,period=(m.pip?.706:.684)*size
  const pads=Array.from({length:4},(_,i)=>({
    lateral:((i&1)?1:-1)*(m.shoulder+(i<2?.006:.013)*size),
    along:(i<2?.311:-.382)*size,offset:(i&1)*.5+(i<2?0:.54),
    x:0,y:0,z:0,planted:false,clearance:0,contacts:0
  }))
  const pose={pads,phase:m.pip?0:.29,slope:0,bank:0,heave:0,load:0,speed:0,effort:0}
  let last=null,hx,hz,theta,aimX,aimZ
  function solve(p,yaw,ground,dt,walk=1,reduced=false){
    const a=sin(yaw),b=cos(yaw)
    let dx=p.x-hx,dz=p.z-hz,turn=yaw-theta
    const reset=ground!==last||!(dt>0)||hypot(dx,dz)>.63
    if(reset)dx=dz=turn=0
    last=ground;hx=p.x;hz=p.z;theta=yaw
    const travel=hypot(dx,dz)
    const stride=travel+.214*abs(atan2(sin(turn),cos(turn)))
    pose.phase=(pose.phase+stride/period)%1
    const k=reset?1:1-exp(-dt*17)
    pose.speed+=(min(3.6,stride/max(.01,dt))-pose.speed)*k
    const moving=max(min(1,pose.speed*2.65),min(1,walk*1.3))
    if(travel>1e-6){aimX=dx/travel;aimZ=dz/travel}
    else if(reset||moving<.08){aimX=a;aimZ=b}
    const reach=.277*period*moving
    for(const f of pads){
      const phase=(pose.phase+f.offset)%1
      const nx=p.x+b*f.lateral+a*f.along,nz=p.z-a*f.lateral+b*f.along
      if(reset){
        f.wx=nx;f.wz=nz;f.planted=true;f.recover=0
      }
      // On a reversal or a pivot, take a short corrective step instead
      // of dragging a loaded pad along the floor. Resume the diagonal
      // rhythm after the next contact. Keep the last stance at rest.
      if(f.planted&&hypot(nx-f.wx,nz-f.wz)>.309*size)f.recover=.09
      const recovery=f.recover>0
      const swing=recovery||phase<.435&&moving>=.08
      const u=recovery?1-f.recover/.12:phase/.435
      if(recovery)f.recover=max(0,f.recover-dt)
      const reachX=aimX*reach,reachZ=aimZ*reach
      if(swing){
        if(f.planted){f.startX=f.wx;f.startZ=f.wz}
        // Predict where the shoulder will be at contact. Use the current
        // path tangent, including sideways and backward steps.
        const advance=recovery?.48:1+1.57*(1-u)
        const t=smooth(u)
        f.wx=f.startX+(nx+reachX*advance-f.startX)*t
        f.wz=f.startZ+(nz+reachZ*advance-f.startZ)*t
      }else if(!f.planted){
        f.wx=nx+reachX;f.wz=nz+reachZ
        f.contacts++
      }
      f.planted=!swing
      const base=ground(f.wx,f.wz)
      const arc=swing?sin(PI*u)*moving:0
      const edge=swing?max(0,ground(nx+reachX,nz+reachZ)-base):0
      f.clearance=arc*((reduced?.054:.103)*size+min(.17,edge))
      f.x=(f.wx-p.x)*b-(f.wz-p.z)*a
      f.z=(f.wx-p.x)*a+(f.wz-p.z)*b
      f.ground=base
      f.y=base-p.y+f.clearance+m.pad
    }
    const [l,r,bl,br]=pads
    const front=(l.ground+r.ground)*.5,rear=(bl.ground+br.ground)*.5
    // Fit a plane to the actual footprint. A forward step on just one
    // side of a slope must not be interpreted as a change of camber.
    const cx=(l.x+r.x+bl.x+br.x)*.25,cz=(l.z+r.z+bl.z+br.z)*.25
    const cy=(front+rear)*.5
    let xx=0,zz=0,xz=0,xy=0,yz=0
    for(const f of pads){
      const x=f.x-cx,z=f.z-cz,y=f.ground-cy
      xx+=x*x;zz+=z*z;xz+=x*z;xy+=x*y;yz+=z*y
    }
    const det=xx*zz-xz*xz
    const pitch=det<.001?pose.slope:clamp(atan2(xy*xz-yz*xx,det),.49)
    const balance=det<.001?pose.bank:clamp(atan2(xy*zz-yz*xz,det),.26)
    const weight=(l.clearance-r.clearance)*.22+(bl.clearance-br.clearance)*.1
    const damp=reset?1:1-exp(-dt*15)
    pose.load+=(weight-pose.load)*damp
    pose.slope+=(pitch-pose.slope)*damp
    pose.bank+=(balance-pose.bank)*damp
    // Interpolate in absolute height to prevent the root from snapping
    // up a riser. Lower the body a little during weight transfer.
    const floor=(front+rear)*.5-.018*abs(pitch)-.034*moving*size
    pose.center=reset?floor:pose.center+(floor-pose.center)*damp
    pose.heave=clamp(pose.center-p.y,.31)
    const exertion=min(1,pose.speed*(.38+.63*max(0,-pitch)))
    pose.effort+=(exertion-pose.effort)*(1-exp(-dt*(exertion>pose.effort?2.5:.55)))
    return pose
  }
  return {pose,solve,reset(){last=null}}
}
