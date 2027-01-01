// Optional county wire service for Mercy Switch. Same public issue for every
// reader. The date belongs to the wire, never the local save or FTLC clock.
import {createServer} from 'node:http'

export const route='/api/v1/mercy-switch'
export const epoch=Date.UTC(2027,0,1)
export const period=300_000
const seed=42

// Match FTLC's unsigned 32-bit mixer. Day 1 is the calm before the front.
export function weather(day){
  if(day===1)return 0
  let h=seed^Math.imul(day,0x9e3779b9)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  const n=((h^(h>>>15))>>>0)%10
  return n<4?0:n<7?1:n<9?2:3
}

// Send both supply forecasts, so the wire never has to know if the
// player lit the lamp. Stock limits, purchases and spoilage stay local.
export function bulletin(day){
  const forecast=weather(day+1)
  return {
    version:1,station:'mercy-switch',seed,day,
    validFrom:epoch+(day-1)*period,validUntil:epoch+day*period,
    weather:weather(day),forecast,
    nextDawn:{
      meals:forecast===2?5:forecast===1?4:3,
      freightLit:forecast===2?2:4,
      freightDark:forecast===1||forecast===2?0:2
    }
  }
}

export function createBoard(clock=Date.now){
  let issue=0,body,tag
  return createServer({requestTimeout:10000,headersTimeout:8000},(req,res)=>{
    if(req.url!==route||!['GET','HEAD'].includes(req.method)){
      const missing=req.url!==route
      res.writeHead(missing?404:405,{'Cache-Control':'no-store',...(missing?{}:{Allow:'GET, HEAD'})})
      res.end()
      return
    }
    const now=clock(),day=Math.max(1,Math.floor((now-epoch)/period)+1)
    if(day!==issue){
      issue=day
      body=Buffer.from(JSON.stringify(bulletin(day)))
      tag='W/"switch-1-'+seed+'-'+day+'"'
    }
    // Never cache past a boundary, including callers inside the last second.
    const ttl=Math.min(300,Math.floor((epoch+day*period-now)/1000))
    const headers={'Cache-Control':'public, max-age='+ttl+', must-revalidate',
      ETag:tag,'X-Content-Type-Options':'nosniff'}
    if(req.headers['if-none-match']?.split(',').some(v=>v.trim()===tag||v.trim()==='*')){
      res.writeHead(304,headers)
      res.end()
      return
    }
    res.writeHead(200,{...headers,'Content-Type':'application/json; charset=utf-8','Content-Length':body.length})
    res.end(req.method==='HEAD'?undefined:body)
  })
}

if(import.meta.main){
  const server=createBoard()
  const host=process.env.K_SERVICE?'0.0.0.0':'127.0.0.1'
  server.listen(Number(process.env.PORT||8080),host,()=>{
    console.log('Mercy Switch listening on',host,server.address().port)
  })
  process.on('SIGTERM',()=>server.close())
}
