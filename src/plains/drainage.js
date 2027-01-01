// A coarser survey than the visible ground. At 4 m per station, 57
// columns cover exactly one 228 m district. The outlets sample the actual
// meander, not a straight line down the middle of a tile.
const cols=57,rows=32,total=cols*rows,spacing=4
const {floor,round,min,max,log2}=Math

// Priority flood from the creek. Popping the lowest available spill level
// first lets a depression drain through its lowest saddle. An epsilon grade
// gives a strictly decreasing route even across a perfectly flat pan.
export function catchment(channel,ground,net,band){
  const native=new Float32Array(total),head=new Float32Array(total)
  const downstream=new Int16Array(total).fill(-2),order=new Uint16Array(total)
  const queue=new Uint16Array(total),area=new Uint16Array(total).fill(1)
  let count=0,n=0
  function add(i,parent){
    downstream[i]=parent
    head[i]=parent<0?native[i]:max(native[i],head[parent]+.001)
    let k=n++
    while(k>0){
      const up=(k-1)>>1
      if(head[queue[up]]<=head[i])break
      queue[k]=queue[up];k=up
    }
    queue[k]=i
  }
  const center=net*228
  for(let v=0;v<rows;v++){
    const z=(band*rows+v)*spacing,r=channel(z,net)
    for(let u=0;u<cols;u++){
      const x=center+(u-28)*spacing
      native[v*cols+u]=ground(x,z,r)
    }
    add(v*cols+28+round((r[0]-center)/spacing),-1)
  }
  while(n){
    const i=queue[0],last=queue[--n]
    let k=0
    while(2*k+1<n){
      let child=2*k+1
      if(child+1<n&&head[queue[child+1]]<head[queue[child]])child++
      if(head[queue[child]]>=head[last])break
      queue[k]=queue[child];k=child
    }
    queue[k]=last
    order[count++]=i
    const u=i%cols
    for(let dz=-cols;dz<=cols;dz+=cols){
      for(let dx=u?-1:0;dx<=(u===cols-1?0:1);dx++){
        const j=i+dz+dx
        if(j>=0&&j<total&&downstream[j]===-2)add(j,i)
      }
    }
  }
  const flow=new Float32Array(total),change=new Float32Array(total)
  // Equal-area stations permit the loose sediment load to be carried as
  // equivalent metres of bed change. What the outlet exports leaves the
  // catchment. Only the two compact fields are kept after the survey.
  const sediment=new Float64Array(total)
  let exported=0
  for(let k=count-1;k>=0;k--){
    const i=order[k],p=downstream[i]
    if(p>=0)area[p]+=area[i]
    // A concave response limits channel depth as tributaries combine.
    // Fast flow exposes a cut bank. Gentle ground collects fine sediment.
    const runoff=min(1,log2(area[i])*.137)
    const slope=p<0?0:max(0,(native[i]-native[p])/spacing)
    const energy=min(1,slope*4.7)
    const incision=runoff*runoff*energy*1.69
    const deposited=min(.31,sediment[i]*(1-energy)*.57)
    flow[i]=runoff
    change[i]=deposited-incision
    const load=sediment[i]+incision-deposited
    if(p>=0)sediment[p]+=load
    else exported+=load
  }
  return {flow,change,downstream,head,area,exported}
}

// Keep only two compact fields, never the flood work arrays. The direct
// access path handles most vertices in a row. Interpolation fetches the
// neighbour on a divide, so both meshes use the same four source samples.
export function drainage(channel,ground){
  const cache=new Map()
  let last
  function survey(i,j){
    const net=floor((i+28)/cols),band=floor(j/rows)
    if(last&&last.net===net&&last.band===band)return last
    const key=net+','+band
    let tile=cache.get(key)
    if(!tile){
      const {flow,change}=catchment(channel,ground,net,band)
      tile={net,band,flow,change,left:net*cols-28,top:band*rows}
      if(cache.size>=24)cache.delete(cache.keys().next().value)
      cache.set(key,tile)
    }
    return last=tile
  }
  function sample(x,z){
    const u=x/spacing,v=z/spacing,i=floor(u),j=floor(v)
    const a=survey(i,j),col=i-a.left,row=j-a.top
    const b=col===cols-1?survey(i+1,j):a,c=row===rows-1?survey(i,j+1):a
    const d=c===a?b:b===a?c:survey(i+1,j+1)
    const A=row*cols+col,B=row*cols+(i+1-b.left)
    const C=(j+1-c.top)*cols+col,D=(j+1-d.top)*cols+(i+1-d.left)
    const s=u-i,t=v-j,h=(1-s)*(1-t),k=s*(1-t),l=(1-s)*t,m=s*t
    const flow=a.flow[A]*h+b.flow[B]*k+c.flow[C]*l+d.flow[D]*m
    const change=a.change[A]*h+b.change[B]*k+c.change[C]*l+d.change[D]*m
    return {flow,change}
  }
  return {sample,get size(){return cache.size}}
}
