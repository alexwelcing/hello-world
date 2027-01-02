// Shared woodwork and lots. The draw range follows real inventory at
// farm tables, trader exchanges and Mercy Switch shelves.
import * as T from 'three'
import {stream} from './landform.js'
import {batch,blend} from './mesh.js'

const brass=0xc98d41,paper=0xffdb98,ink=0x2d211e
const tau=2*Math.PI
export function bench(m,x,y,z){
  m.kind=1
  const p=(a,b,c)=>[x+a,y+b,z+c]
  const face=(a,b,h,w,v,c)=>m.quad(p(a-w/2,b,h),p(a+w/2,b,h),p(a+w/2,b+v,h),p(a-w/2,b+v,h),c)
  function box(a,b,h,w,v,d,c){
    const l=a-w/2,r=a+w/2,f=h+d/2,k=h-d/2,t=b+v
    face(a,b,f,w,v,c);face(a,b,k,w,v,c)
    m.quad(p(r,b,f),p(r,b,k),p(r,t,k),p(r,t,f),c)
    m.quad(p(l,b,f),p(l,b,k),p(l,t,k),p(l,t,f),c)
    m.quad(p(l,t,f),p(r,t,f),p(r,t,k),p(l,t,k),c)
    m.quad(p(l,b,f),p(r,b,f),p(r,b,k),p(l,b,k),blend(c,ink,.53))
  }
  function brace(a,b,u,v,h,w,c){
    const length=Math.hypot(u-a,v-b),dx=w*(v-b)/(2*length),dy=w*(a-u)/(2*length)
    m.quad(p(a-dx,b-dy,h),p(a+dx,b+dy,h),p(u+dx,v+dy,h),p(u-dx,v-dy,h),c)
  }
  // Turned vessels and lugs. A zero-radius end means a single cap vertex.
  function turn(a,b,h,c,profile,n=9){
    const v=(i,[dy,r])=>p(a+Math.sin(tau*i/n)*r,b+dy,h+Math.cos(tau*i/n)*r)
    for(let k=1;k<profile.length;k++){
      const l=profile[k-1],u=profile[k]
      for(let i=0;i<n;i++){
        const tint=blend(c,ink,(i+5*k)%5*.03)
        if(!l[1])m.tri(v(i,l),v(i,u),v(i+1,u),tint)
        else if(!u[1])m.tri(v(i,l),v(i,u),v(i+1,l),tint)
        else m.quad(v(i,l),v(i,u),v(i+1,u),v(i+1,l),tint)
      }
    }
  }
  return {p,box,face,brace,turn}
}
export function produce(i,mat,at=[-.99,1.105,.35],m=batch(0,0)){
  const g=bench(m,...at),amount=[m.indices.length]
  const rnd=stream(3517+i)
  for(let j=0;j<9;j++){
    const a=(j%3-1)*.165,h=(Math.floor(j/3)-1)*.13
    if(!i){
      g.turn(a,0,h,blend(0xb83821,0xfda235,rnd()),[[0,.053],[.065,.092],[.132,.071],[.125,0]],7)
      g.brace(a,.12,a+.027,.166,h,.012,ink)
    }else if(i===1){
      g.box(a,0,h,.069,.34+rnd()*.17,.056,blend(0xb2843a,0xffdf87,rnd()))
      g.box(a,.16,h,.071,.043,.073,0x863f30)
    }else if(i===3){
      for(let n=0;n<3;n++)g.turn(a,n*.065,h,0xd2a56d,[[0,.064],[.027,.089],[.062,.068],[.063,0]],8)
      g.box(a,0,h,.019,.197,.174,ink)
    }else{
      g.turn(a,0,h,0x546866,[[0,.071],[.18,.072],[.202,.033],[.254,.032],[.26,0]],7)
      g.face(a,.043,h+.073,.068,.076,paper)
      g.box(a,.244,h,.063,.041,.066,brass)
    }
    amount.push(m.indices.length)
  }
  const mesh=new T.Mesh(m.finish(),mat)
  mesh.userData.amount=amount
  return mesh
}
