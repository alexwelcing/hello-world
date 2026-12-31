import {createServer} from 'node:http'
import {readFileSync, readdirSync} from 'node:fs'
import {extname} from 'node:path'
import {gzipSync} from 'node:zlib'
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.wasm':'application/wasm','.woff2':'font/woff2','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.txt':'text/plain'}
const files=new Map()
for(const name of readdirSync('dist')){
  const mime=types[extname(name)]
  if(!mime)continue
  const data=readFileSync('dist/'+name)
  files.set('/'+name,{mime,data,gzip:gzipSync(data)})
}
const port=Number(process.env.PORT||4173)
const host=process.env.K_SERVICE?'0.0.0.0':'127.0.0.1'
createServer((req,res)=>{
  const path=req.url.split('?')[0]
  const file=files.get(path==='/'?'/index.html':path)
  if(!file || !['HEAD','GET'].includes(req.method)){res.writeHead(404);res.end();return}
  const compressed=/\bgzip\b/.test(req.headers['accept-encoding'])
  const body=compressed?file.gzip:file.data
  res.writeHead(200,{
    'Content-Type':file.mime,'Content-Length':body.length,'Cache-Control':'private, no-cache',
    'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Accept-Encoding',
    ...(compressed?{'Content-Encoding':'gzip'}:{})
  })
  res.end(req.method==='HEAD'?undefined:body)
}).listen(port,host,()=>console.log('Garden ready on',host,port))
