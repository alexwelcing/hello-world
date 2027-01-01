// The objects stay on their banks. The projection is only a touch target,
// never a second position for the native ball once play has begun.
import * as T from 'three'
import {model,playball} from './props.js'
function bushel(){
  return model(add=>{
    const ring=(y,r,h,c)=>add(c,0,y,0,r,h,r,0,0,0,new T.CylinderGeometry(1,.94,1,14))
    ring(.094,.232,.18,0x5c3923)
    for(let j=0;j<14;j++){
      const a=j*Math.PI/7
      add([0xa77a40,0xc79758,0x92603a][j%3],.215*Math.sin(a),.117,.215*Math.cos(a),
        .092,.22,.022,0,.14,a,new T.BoxGeometry())
    }
    for(const y of [.06,.176,.212])ring(y,.228+y*.066,.017,y>.2?0xd4a459:0x433426)
    for(let j=0;j<6;j++){
      const a=j*1.257,x=j===5?0:.134*Math.sin(a),z=j===5?0:.134*Math.cos(a),y=j===5?.291:.226
      add([0xcd4322,0xb83818,0xde8925][j%3],x,y,z,.083,.082,.081)
      add(0xffb464,x-.035,y+.05,z+.046,.016,.014,.015)
      add(0x57351f,x,y+.085,z,.008,.032,.009,.27)
      add(0x737338,x+.04,y+.08,z,.055,.01,.023,.41,0,a)
    }
  })
}
export function riverbank(scene,ground){
  const root=new T.Group(),points=[{},{}]
  const objects=[bushel(),playball()]
  scene.add(root)
  // Reserve the first instance for the ball. An empty fruit basket can
  // then leave the shore by changing the draw count alone.
  const shadow=new T.InstancedMesh(new T.CircleGeometry(1,15),
    new T.MeshBasicMaterial({color:0x211709,transparent:true,opacity:.42,depthWrite:false}),2)
  root.add(shadow)
  const spots=[[-1.28,2.39],[1.26,2.43]]
  for(const [i,object] of objects.entries()){
    const [x,z]=spots[i],y=ground(x,z)
    const r=i?.22:.275
    shadow.setMatrixAt(1-i,new T.Matrix4().makeRotationX(-Math.PI/2)
      .scale(new T.Vector3(r,r,1)).setPosition(x,y+.009,z))
    object.rotation.y=i?.52:-.4
    object.position.set(x,y+(i?.184:.026),z)
    root.add(object)
  }
  return {root,points,draw(s,place,time,visible){
    root.visible=visible&&!s[78]&&!s[115]&&!s[120]
    if(!root.visible)return
    for(const [i,obj] of objects.entries()){
      const {x,y,z}=obj.position
      obj.visible=!!(i||s[70])
      if(!i)shadow.count=obj.visible?2:1
      place(points[i],x,y+(i?0:.19),z,.25)
    }
  }}
}
