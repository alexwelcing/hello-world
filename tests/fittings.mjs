// Seed sweep for the streamed furniture, light apertures and shared mesh.
import assert from 'node:assert/strict'
import {floorPlan,shell} from '../src/buildings/plan.js'
import {fittings} from '../src/buildings/fittings.js'
import {joinery,IRON,GLAZE,PAINT,COALS,FLAME,CLOTH,QUILT} from '../src/den/room-mesh.js'
const count=Number(process.argv[2]||256)
let faces=0,peak=0,peakBytes=0,three=0
const times=[]
for(let i=0;i<count;i++){
 const seed=(i*15485863)>>>0,plan=floorPlan(seed)
 if(plan.rooms.length===3)three++
 const before=performance.now()
 const geo=fittings(plan)
 times.push(performance.now()-before)
 const {position,pigment,grainUV}=geo.attributes,ix=geo.index.array
 const p=position.array,m=pigment.array
 peak=Math.max(peak,position.count);peakBytes=Math.max(peakBytes,ix.byteLength+p.byteLength+m.byteLength+grainUV.array.byteLength)
 assert.ok(position.count<65535)
 assert.ok(ix instanceof Uint16Array && ix.length%3===0)
 assert.ok(grainUV.array.every(Number.isFinite))
 const codes=new Set()
 for(let k=0;k<p.length;k+=3){
   assert.ok(Math.abs(p[k])<=shell.half+1e-5 && p[k+1]>=-1e-5 && p[k+1]<=shell.height+1e-5 && p[k+2]<=1e-5 && p[k+2]>=-shell.depth-1e-5)
   const code=m[k/3*4+3]
   codes.add(code)
   if(code===COALS||code===FLAME){
      const [x,y,z]=code===COALS?geo.userData.lights.stove:geo.userData.lights.lamp
      assert.ok(Math.hypot(x-p[k],y-p[k+1],z-p[k+2])<.274)
   }
 }
 for(const t of [IRON,GLAZE,PAINT,COALS,FLAME,CLOTH])assert.ok(codes.has(t))
 if(plan.furniture.some(p=>p.kind==='cot'))assert.ok(codes.has(QUILT))
 for(let k=0;k<ix.length;k+=3){
   const a=ix[k]*3,b=ix[k+1]*3,c=ix[k+2]*3
   const X=p[a]-p[b],Y=p[a+1]-p[b+1],Z=p[a+2]-p[b+2]
   const A=p[c]-p[b],B=p[c+1]-p[b+1],C=p[c+2]-p[b+2]
   const area=(Y*C-Z*B)**2+(Z*A-X*C)**2+(X*B-Y*A)**2
   assert.ok(area>0,'degenerate triangle '+k/3+' at seed '+seed)
 }
 faces+=ix.length/3
 if(i%41===0){
   const g=joinery(seed)
   g.append(geo)
   const accumulated=g.geometry()
   for(const key of Object.keys(geo.attributes))assert.deepEqual(geo.attributes[key].array,accumulated.attributes[key].array)
   assert.deepEqual(ix,accumulated.index.array)
   accumulated.dispose()
 }
 geo.dispose()
}
times.sort((a,b)=>a-b)
console.log(JSON.stringify({count,twoRooms:count-three,threeRooms:three,faces,peakVertices:peak,peakBytes,p50:times[Math.floor(count*.5)],p95:times[Math.floor(count*.95)]},null,2))
