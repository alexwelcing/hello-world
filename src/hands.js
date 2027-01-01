// One finger owns a gesture. Release outside a stationary target cancels
// the hold. Drag callers resolve the live target themselves on release.
export function handle(node,{tap,hold,drag,drop,cancel=()=>{},ms=680}){
  let start,timer
  function abort(){
    if(!start)return
    clearTimeout(timer)
    start=null
    node.classList.remove('holding')
    cancel()
  }
  function move(e){
    if(e.pointerId!==start?.id)return
    if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>9)start.moved=true
    if(!start.moved)return
    clearTimeout(timer)
    node.classList.remove('holding')
    if(!start.held)drag?.(e,start)
  }
  node.style.touchAction='none'
  node.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||node.disabled||start)return abort()
    start={x:e.clientX,y:e.clientY,id:e.pointerId}
    node.setPointerCapture(e.pointerId)
    if(hold){
      node.classList.add('holding')
      timer=setTimeout(()=>{
        if(!start||!node.getClientRects().length||node.disabled)return abort()
        start.held=true
        node.classList.remove('holding')
        hold()
      },ms)
    }
  })
  node.addEventListener('pointermove',move)
  node.addEventListener('pointerup',e=>{
    if(e.pointerId!==start?.id)return
    move(e)
    const old=start
    abort()
    if(old.held||node.disabled||!node.getClientRects().length)return
    if(old.moved)drop?.(e,old)
    else tap?.()
  })
  node.addEventListener('contextmenu',e=>e.preventDefault())
  node.addEventListener('click',e=>{
    if(!e.detail&&!node.disabled){
      if(e.shiftKey||!tap)hold?.()
      else tap()
    }
  })
  node.addEventListener('pointercancel',abort)
  node.addEventListener('lostpointercapture',abort)
  window.addEventListener('blur',abort)
  window.addEventListener('pointerdown',e=>{if(!e.isPrimary)abort()},true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)abort()})
  window.addEventListener('keydown',e=>{if(e.key==='Escape')abort()})
  return abort
}
