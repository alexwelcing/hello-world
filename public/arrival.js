// This page is outside the first release's cache. Only the tab that explicitly
// opens it can request activation, and only that tab navigates afterwards.
async function arrive() {
  if(!('serviceWorker' in navigator))return
  const reg=await navigator.serviceWorker.getRegistration('/')
  if(!reg?.active)return // First visit. The garden registers its own worker.
  document.querySelector('[role=status]').textContent='Checking for a garden update…'
  try { await reg.update() } catch { /* Offline can still have a staged release. */ }
  const next=reg.installing||reg.waiting||reg.active
  if(!next)return
  await new Promise(resolve=>{
    function changed(){
      if(next.state==='installed')next.postMessage('garden:arrive')
      if(next.state==='activated'||next.state==='redundant'){
        next.removeEventListener('statechange',changed)
        resolve()
      }
    }
    next.addEventListener('statechange',changed)
    changed()
  })
}
const yard=new URLSearchParams(location.search).get('yard')
const shipment=new URLSearchParams(location.search).get('shipment')
const contact=location.pathname==='/contact.html'
const company=contact||location.pathname==='/company.html'
const rail=company||location.pathname==='/rail.html'
const tracks=rail||location.pathname==='/wild.html'
const locationKey=new URLSearchParams(location.search).get('wild')
const farm=/^\d{1,4}-\d{1,4}$/.test(locationKey)?locationKey:contact?'54-5':company?'74-5':rail?'684-2':'379-3963'
const enter=()=>location.replace(tracks?'/?wild='+farm+(contact?'&contact=1':''):['seen','unseen','forget'].includes(shipment)?'/?shipment='+shipment:yard==='1'||yard==='practice'?'/?yard='+yard:'/')
arrive().then(enter,enter)
