import {SIZE} from './landform.js'

export const cell=x=>Math.floor(x/SIZE+.5)
export const key=(i,j)=>i+','+j
// Square rings give a constant bound, including on diagonals. Promote the
// nearest jobs first. The old LOD remains live up to an atomic replacement.
export function streamGrid({build,retire,relocate,reach=4}){
  const live=new Map()
  let i,j,pending=[],builds=0,evictions=0
  function focus(x,z){
    const a=cell(x),b=cell(z)
    if(a===i&&b===j)return false
    i=a;j=b
    pending=[]
    for(const [id,tile] of live){
      if(Math.max(Math.abs(tile.i-i),Math.abs(tile.j-j))>reach){
        retire(tile.value)
        live.delete(id)
        evictions++
      }else relocate(tile.value,(tile.i-i)*SIZE,(tile.j-j)*SIZE)
    }
    for(let dz=-reach;dz<=reach;dz++)for(let dx=-reach;dx<=reach;dx++){
      const a=i+dx,b=j+dz,r=dx*dx+dz*dz,id=key(a,b)
      const lod=r===0?0:r<=2?1:r<=8?2:3
      if(live.get(id)?.lod!==lod)pending.push({r,id,i:a,j:b,lod})
    }
    pending.sort((a,b)=>a.r-b.r)
    return true
  }
  function pump(budget=2){
    const started=performance.now()
    let done=0
    while(pending.length){
      // Nearest cells cover the camera even on a cold start or teleport.
      if(done&&pending[0].r>2&&performance.now()-started>=budget)break
      const tile=pending.shift()
      const next=build(tile.i,tile.j,tile.lod)
      const prev=live.get(tile.id)
      if(prev){retire(prev.value);evictions++}
      relocate(next,(tile.i-i)*SIZE,(tile.j-j)*SIZE)
      tile.value=next
      live.set(tile.id,tile)
      done++;builds++
    }
    return done
  }
  function dispose(){
    for(const tile of live.values()){retire(tile.value);evictions++}
    live.clear()
    pending=[];i=j=undefined
  }
  return {focus,pump,dispose,live,get x(){return i*SIZE},get z(){return j*SIZE},
    stats:()=>({i,j,pending:pending.length,live:live.size,builds,evictions,limit:(2*reach+1)**2})}
}
