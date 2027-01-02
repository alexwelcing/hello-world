const CACHE = 'ftlc-garden-__RELEASE__'
const ASSETS = __ASSETS__
async function checked(path,expected){
  const r=await fetch(path,{cache:'reload',redirect:'error'})
  if(r.status!==200||!expected)throw new Error('Incomplete release')
  const bytes=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer())
  const digest=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  if(digest.slice(0,expected.length)!==expected)throw new Error('Release mismatch')
  return r
}
// Verify the manifest against the release ID embedded by tools/build.mjs.
// A partial rollout must never pair an older simulation with a newer UI.
self.addEventListener('install', e => e.waitUntil((async()=>{
  const manifest=await checked('/release.json',CACHE.slice(-16))
  const {assets}=await manifest.clone().json()
  const responses=await Promise.all(ASSETS.map(path=>path==='/release.json'?manifest:
    checked(path,assets[path==='/'?'index.html':path.slice(1)])))
  const staged=await caches.open(CACHE)
  await Promise.all(responses.map((r,i)=>staged.put(ASSETS[i],r)))
})()))
self.addEventListener('message',e=>{
  if(e.data==='garden:arrive'&&e.source?.type==='window'&&
     ['/explore.html','/shipment.html','/wild.html','/rail.html','/company.html','/contact.html'].includes(new URL(e.source.url).pathname))e.waitUntil(self.skipWaiting())
})
self.addEventListener('activate', e=>e.waitUntil((async()=>{
  await self.clients.claim()
  for(const k of await caches.keys())if(k.startsWith('ftlc-garden-') && k!==CACHE)await caches.delete(k)
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==self.location.origin||!ASSETS.includes(url.pathname))return
  e.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(url.pathname))||fetch(e.request)))
})
