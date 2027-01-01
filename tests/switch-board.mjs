// Node 24. Clock injection stays inside the test. Run the service in a
// second process so the test driver doesn't share the measured event loop.
import {strict as assert} from 'node:assert'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {Agent,request} from 'node:http'
import {bulletin,createBoard,epoch,period,route,weather} from '../tools/switch-board.mjs'

if(process.argv[2]==='serve'){
  let now=epoch,connections=0,peak=0
  const server=createBoard(()=>now)
  server.on('connection',socket=>{
    peak=Math.max(peak,++connections)
    socket.on('close',()=>connections--)
  })
  server.listen(0,'127.0.0.1',()=>process.send({port:server.address().port}))
  process.on('message',msg=>{
    now=msg.now
    process.send({peak,rss:process.memoryUsage().rss})
  })
  process.on('disconnect',()=>server.close())
}else{
  await test()
}

async function test(){
  const clients=100,waves=50
  const child=fork(import.meta.filename,['serve'],{execArgv:[]})
  const reader=Array.from({length:clients},()=>new Agent({keepAlive:true,maxSockets:1}))
  try{
    const [{port}]=await once(child,'message')
    async function advance(now){
      child.send({now})
      return (await once(child,'message'))[0]
    }
    function get(agent,{path=route,method='GET',headers={}}={}){
      return new Promise((resolve,reject)=>{
        const t=performance.now()
        const req=request({hostname:'127.0.0.1',port,path,agent,method,headers},res=>{
          let body=''
          res.setEncoding('utf8')
          res.on('data',part=>body+=part)
          res.on('error',reject)
          res.on('end',()=>resolve({ms:performance.now()-t,body,headers:res.headers,status:res.statusCode}))
        })
        req.setTimeout(5000,()=>req.destroy(Error('No answer from the siding')))
        req.on('error',reject)
        req.end()
      })
    }
    assert.deepEqual(Array.from({length:10},(_,k)=>weather(k+1)),[0,3,1,0,0,2,2,2,0,0])
    const first=await get(reader[0])
    assert.equal(first.status,200)
    assert.equal(first.headers['cache-control'],'public, max-age=300, must-revalidate')
    assert.equal(first.headers['set-cookie'],undefined)
    assert.equal(JSON.parse(first.body).day,1)
    assert.equal((await get(reader[0],{method:'POST'})).status,405)
    assert.equal((await get(reader[0],{path:'/missing'})).status,404)
    assert.equal((await get(reader[0],{method:'HEAD'})).body,'')
    await advance(epoch+period-1)
    const headers={'If-None-Match':first.headers.etag}
    const hit=await get(reader[0],{headers})
    assert.equal(hit.status,304)
    assert.equal(hit.headers['cache-control'],'public, max-age=0, must-revalidate')
    await advance(epoch+period)
    const fresh=await get(reader[0],{headers})
    assert.equal(fresh.status,200)
    assert.equal(JSON.parse(fresh.body).day,2)
    assert.equal(JSON.parse(first.body).forecast,JSON.parse(fresh.body).weather)
    assert.deepEqual(bulletin(5).nextDawn,{meals:5,freightLit:2,freightDark:0})
    assert.deepEqual(bulletin(8).nextDawn,{meals:3,freightLit:4,freightDark:2})
    if(process.argv.includes('--wasm')){
      const {instantiate}=await import('../engine/host.mjs')
      const sim=await instantiate(readFileSync('engine/build/garden.wasm'))
      sim.garden_init(42,0)
      sim.garden_step(90)
      for(let d=1;d<=waves;d++){
        const b=bulletin(d)
        assert.equal(sim.garden_get(592),d)
        assert.equal(sim.garden_get(593),b.weather,'FTLC weather on day '+d)
        assert.equal(sim.garden_get(594),b.forecast)
        assert.equal(sim.garden_get(616),sim.garden_get(597)?b.nextDawn.freightLit:b.nextDawn.freightDark)
        const demand=()=>sim.garden_get(598)+sim.garden_get(599)
        const before=demand()
        sim.garden_step(91)
        assert.equal(demand()-before,b.nextDawn.meals)
      }
      console.log('PASS FTLC weather, relief and train parity across',waves,'issues')
    }
    const timings=[]
    let largest=0
    const start=performance.now()
    for(let d=1;d<=waves;d++){
      await advance(epoch+(d-1)*period)
      const expected=JSON.stringify(bulletin(d))
      const wave=await Promise.all(reader.map(agent=>get(agent)))
      for(const answer of wave){
        assert.equal(answer.status,200)
        assert.equal(answer.body,expected)
        timings.push(answer.ms)
        largest=Math.max(largest,Buffer.byteLength(answer.body))
      }
    }
    const elapsed=performance.now()-start
    const {peak,rss}=await advance(epoch)
    assert.equal(peak,clients)
    assert(largest<512)
    timings.sort((a,b)=>a-b)
    const percentile=p=>+timings[Math.ceil(timings.length*p)-1].toFixed(2)
    console.log(JSON.stringify({node:process.version,clients,waves,peakConnections:peak,
      responses:timings.length,elapsedMs:+elapsed.toFixed(2),p50ms:percentile(.5),
      p95ms:percentile(.95),p99ms:percentile(.99),largestBytes:largest,
      serverRssMiB:+(rss/1048576).toFixed(2)}))
    console.log('PASS concurrent issues, expiry, revalidation, weather and freight forecasts')
  }finally{
    for(const agent of reader)agent.destroy()
    if(child.connected)child.disconnect()
  }
}
