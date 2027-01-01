// Printable motion study. Isolate the production meshes from the landscape,
// without substituting any pose values. Captions count 60 Hz simulation steps.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {instantiate} from '../engine/host.mjs'
import {trainingTrace} from './pose-trace.mjs'

const core=await instantiate(readFileSync('engine/build/garden.wasm'))
const studies=[
  ['Jump',1,125,1.38],
  ['Tail sweep',3,250,-.41],
  ['Double jump',2,98,.47],
  ['Dive',4,345,1.13]
]
const actors=[0,1].map(i=>{
  const {frames,recipe}=trainingTrace(core,i)
  const samples=studies.map(([title,kind,target,view])=>{
    const f=frames.find(f=>f.kind===kind&&f.stage===2&&f.u>=target)
    return {title,view,t:f.t,s:f.s}
  })
  return {i,recipe,samples}
})

const code=`
import * as T from 'three'
import {createResident} from './src/residents.js'
import {paper} from './src/plains/paper.js'
export async function print(actors){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.88,1.88,1.55,-1.55,.01,40)
  const renderer=new T.WebGLRenderer({alpha:true,preserveDrawingBuffer:true,antialias:true})
  renderer.setSize(1128,930)
  renderer.setClearColor(0,0)
  const w=1540,h=1900
  const page=document.querySelector('canvas'),ctx=page.getContext('2d')
  page.width=w;page.height=h
  const body='#312c25',rust='#97452d',fine='#776445'
  function text(str,x,y,font,color=body,align='left'){
    ctx.textAlign=align;ctx.fillStyle=color;ctx.font=font;ctx.fillText(str,x,y)
  }
  function rule(x,y,length,thickness=1,color=fine){
    ctx.fillStyle=color;ctx.fillRect(x,y,length,thickness)
  }
  await document.fonts.load('700 18px Fraunces')
  paper(document.body)
  const dry=new Image()
  dry.src=document.body.style.getPropertyValue('--tooth').slice(4,-1).replaceAll('"','')
  await dry.decode()
  const base=ctx.createRadialGradient(735,811,0,735,811,1315)
  base.addColorStop(0,'#efe3ca');base.addColorStop(1,'#d6bf96')
  ctx.fillStyle=base;ctx.fillRect(0,0,w,h)
  text('F T L C    G A R D E N',62,65,'700 23px Fraunces',rust)
  text('M O T I O N   S T U D Y     /     01',1478,65,'bold 19px monospace',body,'right')
  rule(62,90,1416,3,body)
  text('Pip & Brin in motion',60,181,'700 85px Fraunces')
  text('26 JOINTS   /   24 POSE CHANNELS',1478,176,'bold 21px monospace',fine,'right')
  rule(62,217,1416,1)
  for(const {i,recipe,samples} of actors){
    const x=i?1125:415
    const actor=createResident(i,recipe)
    scene.add(actor.root)
    text(i?'Brin':'Pip',x,274,'700 43px Fraunces',i?'#385655':rust,'center')
    for(const [j,{s,t,title,view}] of samples.entries()){
      const row=300+j*378
      if(!i){
        rule(62,row,1416,1,'#af986e')
        text('0'+(j+1),770,row+42,'bold 20px monospace',rust,'center')
        text(title,770,row+78,'700 30px Fraunces',body,'center')
      }
      const h=266+11*i
      const ground=s[h]&&!s[h+2]?null:()=>0
      actor.root.rotation.y=(i?-view:view)
      actor.animate({t:t/60,dt:1/60,pose:s,ground,flight:s[h+1]/1000})
      camera.position.set(0,1.45,6)
      camera.lookAt(0,.74,0)
      renderer.render(scene,camera)
      if(renderer.info.render.calls!==1)throw Error('Unexpected rig draw count')
      const raw=renderer.domElement,sw=raw.width,sh=raw.height
      const bytes=new Uint8Array(4*sw*sh),gl=renderer.getContext()
      gl.readPixels(0,0,sw,sh,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      let l=sw,r=0,b=sh,a=0
      for(let k=0;k<bytes.length/4;k++)if(bytes[4*k+3]>8){
        const x=k%sw,y=sh-1-Math.floor(k/sw)
        l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);a=Math.max(a,y)
      }
      if(!a||l<2||b<2||r>sw-3||a>sh-3)throw Error('Silhouette outside camera gate')
      const scale=Math.min(634/(r-l+5),298/(a-b+5))
      const width=(r-l+5)*scale,height=(a-b+5)*scale
      ctx.drawImage(raw,l-2,b-2,r-l+5,a-b+5,x-width/2,row+172-height/2,width,height)
      text('STEP  '+String(t+1).padStart(3,'0'),x,row+352,'bold 18px monospace',fine,'center')
    }
    actor.dispose()
    scene.remove(actor.root)
  }
  rule(62,1812,1416,3,body)
  text('Training run   /   Seed 42',62,1864,'700 26px Fraunces')
  text('60 STEPS PER SECOND     •     FTLC  /  WEBGL',1478,1862,'bold 20px monospace',fine,'right')
  ctx.fillStyle=ctx.createPattern(dry,'repeat')
  for(let i=0;i<3;i++)ctx.fillRect(0,0,w,h)
  return page.toDataURL('image/jpeg',.97).split(',')[1]
}`
const bundle=await build({stdin:{contents:code,resolveDir:process.cwd()},format:'iife',globalName:'study',bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage(),errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,700))})
  page.on('pageerror',e=>errors.push(e.message))
  const font=readFileSync('node_modules/@fontsource/fraunces/files/fraunces-latin-700-normal.woff2').toString('base64')
  await page.setContent('<style>@font-face{font-family:Fraunces;font-weight:700;src:url(data:font/woff2;base64,'+font+')}</style><canvas></canvas>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const result=await page.evaluate(data=>study.print(data),actors)
  assert.deepEqual(errors,[])
  mkdirSync('test-results/pose-film',{recursive:true})
  writeFileSync('test-results/pose-film/Motion-study.jpg',Buffer.from(result,'base64'))
  console.log('PASS',actors.length*studies.length,'native poses, one draw per resident')
}finally{await browser.close()}
