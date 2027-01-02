import {skin} from '../src/wild/skin.js'
import {animate} from '../src/wild/pose.js'
import {material} from '../src/traders/coat.js'
import {daylight} from '../src/plains/sky-light.js'
import * as T from 'three'
const world=new T.Scene(),hero=document.createElement('canvas')
const render=new T.WebGLRenderer({canvas:hero,alpha:true,antialias:true,preserveDrawingBuffer:true})
render.setSize(650,407)
const cam=new T.OrthographicCamera(-1.58,1.58,1.27,-.709,.1,30)
const poster=document.createElement('canvas')
const W=poster.width=2000
const g=poster.getContext('2d')
let seed=71
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const ink='#33271b',red='#874224',sand='#936f47',faint='rgba(99,73,39,.42)'
function text(str,x,y,size,col,font='F',align='center',space=0,width=1800){
 g.fillStyle=col;g.textAlign=align;g.font=size+'px '+font;g.letterSpacing=space+'px'
 g.fillText(str,x,y,width)
}
function rule(x,y,u,v,w,col=faint){
 g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
function art(card,x,y,j){
 const a=skin(card,(card.id*227)%1000)
 a.mesh=new T.Mesh(a.geometry,material(card.body));world.add(a.mesh)
 const scale=a.scale=.61+.4*card.scale
 a.mesh.scale.setScalar(scale);a.floor=0
 a.yaw=a.mesh.rotation.y=[.74,1.25,.86,1.02][j]
 a.stride=.18
 const s=new Int32Array(23),times=[0,0,.89*card.wind,[4,7,3,3,4,5,6,13,3,3,4,5,6,4,5,3,5,8,6,7][card.attack]]
 s[5]=j;s[6]=times[j];s[19]=a.m.variation*1000
 a.speed=j===1?1.4:0
 animate(a,s,0,2.14*card.id,times[j],()=>0,daylight(146),false)
 // Fit to the actual posed vertices, including the tips of a rack or
 // outstretched wing. Hold the horizon steady during a dive or roll.
 cam.position.set(0,1.73,7);cam.lookAt(0,0,0)
 cam.updateMatrixWorld();a.mesh.updateMatrixWorld()
 const {position,link}=a.geometry.attributes
 const palette=a.mesh.material.uniforms.palette.value
 const v=new T.Vector3(),bounds=new T.Box3()
 for(let k=0;k<position.count;k++){
   v.fromBufferAttribute(position,k).applyMatrix4(palette[link.getX(k)])
   bounds.expandByPoint(v.applyMatrix4(a.mesh.matrixWorld).applyMatrix4(cam.matrixWorldInverse))
 }
 const span=Math.max(1.88*scale,bounds.max.y/.706,-bounds.min.y/.233,bounds.max.x/.657,-bounds.min.x/.657)
 cam.left=-.8*span;cam.right=.8*span
 cam.top=.74*span;cam.bottom=-.26*span
 cam.updateProjectionMatrix()
 render.render(world,cam)
 g.save()
 g.translate(x,y+64)
 g.scale(card.body===1?1.35:1,.16)
 const floor=g.createRadialGradient(0,0,0,0,0,102)
 floor.addColorStop(0,'#57432cb0');floor.addColorStop(.67,'#60472c44');floor.addColorStop(1,'#82674600')
 g.fillStyle=floor;g.fillRect(-110,-110,220,220)
 g.restore()
 for(let j=0;j<48;j++){
   const ax=x+rand()*214-107,b=y+65+rand()*19-9
   rule(ax,b,ax+rand()*13,b-rand()*2,.7,'#61422265')
 }
 g.drawImage(hero,x-214,y-134,428,268)
 world.remove(a.mesh)
 a.geometry.dispose();a.mesh.material.dispose()
}
export async function draw({fonts,rows}){
 const H=poster.height=363+rows.length*359
 for(const [k,bytes] of Object.entries(fonts)){
  const f=new FontFace(k,'url(data:font/woff2;base64,'+bytes+')')
  document.fonts.add(await f.load())
 }
 const paper=g.createLinearGradient(0,0,W,H)
 paper.addColorStop(0,'#e6d4aa');paper.addColorStop(.44,'#f2e7ca');paper.addColorStop(.77,'#f0e3be');paper.addColorStop(1,'#e2cca1')
 g.fillStyle=paper;g.fillRect(0,0,W,H)
 for(let i=0;i<54000;i++){
  const x=W*rand(),y=H*rand()
  rule(x,y,x+rand()*11,y+rand()*3-1.5,.5+rand(),i%2?'#a3876220':'#fffff22a')
 }
 g.strokeStyle=ink;g.lineWidth=3.2;g.strokeRect(33,32,W-66,H-64)
 g.lineWidth=1;g.strokeRect(43,42,W-86,H-84)
 text('FTLC  GARDEN',85,116,29,red,'F','left',4.3)
 text('FIELD   STUDIES',W-85,116,29,red,'F','right',4.3)
 text('Anatomy of a strike',1000,139,82,ink)
 rule(81,192,W-81,192,4,ink)
 rule(81,199,W-81,199,1,ink)
 const col=j=>608+372*j,top=271,row=359
 const phases=['AT REST','RUN','WARNING','STRIKE']
 const verbs=['Rush','Pounce','Stomp','Spit','Hook','Shriek','Wheel','Burrow','Buffet','Ricochet','Siphon','Rally',
  'Ram','Quake','Snare','Fan','Roll','Feint','Howl','Dive']
 text('SPECIMEN',234,247,23,red,'F','center',2.5)
 for(let j=0;j<4;j++)text(phases[j],col(j),247,24,red,'F','center',3.4)
 for(const [i,c] of rows.entries()){
  const y=top+i*row,x=234
  rule(82,y,W-82,y,i===0?2:1.45,i===0?ink:faint)
  text('Nº  '+String(c.id).padStart(3,'0'),x,y+67,28,red,'I')
  text(c.name,x,y+132,39,ink,'F','center',0,317)
  text(c.role,x,y+175,28,sand,'I','center',0,311)
  text(c.move,x,y+246,31,ink,'I','center',0,311)
  text(verbs[c.attack]+'   ·   '+(c.reach/1000).toFixed(2)+' m',x,y+291,25,red)
  const notes=['Nerve  '+c.nerve+'   ·   Appetite  '+c.appetite,
    (c.speed*.02).toFixed(2)+' m/s nominal',(c.wind/20).toFixed(2)+' s to react',
    'Power  '+c.power+'   ·   '+(c.cool/20).toFixed(2)+' s rest']
  for(let j=0;j<4;j++){
   art(c,col(j),y+164,j)
   text(notes[j],col(j),y+306,26,ink,'I')
  }
 }
 rule(421,202,421,top+rows.length*row,1.25,faint)
 rule(82,H-92,W-82,H-92,3,ink)
 rule(82,H-85,W-82,H-85,1,ink)
 const pixels=g.getImageData(0,0,W,H)
 for(let i=0;i<pixels.data.length;i+=4){
  const grain=(rand()-.5)*15
  for(let k=0;k<3;k++)pixels.data[i+k]+=grain
 }
 g.putImageData(pixels,0,0)
 return poster.toDataURL('image/jpeg',.94).split(',')[1]
}
