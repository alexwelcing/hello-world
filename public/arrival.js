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
const enter=()=>location.replace(['seen','unseen','forget'].includes(shipment)?'/?shipment='+shipment:yard==='1'||yard==='practice'?'/?yard='+yard:'/')
arrive().then(enter,enter)
