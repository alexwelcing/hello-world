const CACHE = 'ftlc-garden-__RELEASE__'
const ASSETS = __ASSETS__
// Install as a unit. An existing visit can finish on its original worker.
self.addEventListener('install', e => e.waitUntil((async()=>{
  const staged=await caches.open(CACHE)
  for(const path of ASSETS) {
    const r=await fetch(path,{cache:'reload',redirect:'error'})
    if(!r.ok || (r.headers.get('content-type')?.includes('text/html') && !['/','/index.html'].includes(path)))
      throw new Error('Incomplete release')
    await staged.put(path,r)
  }
})()))
self.addEventListener('activate', e=>e.waitUntil((async()=>{
  await self.clients.claim()
  for(const k of await caches.keys())if(k.startsWith('ftlc-garden-') && k!==CACHE)await caches.delete(k)
})()))
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url)
  if(e.request.method!=='GET'||url.origin!==self.location.origin||!ASSETS.includes(url.pathname))return
  e.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(url.pathname))||fetch(e.request)))
})
