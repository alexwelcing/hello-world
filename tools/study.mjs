// Author preview. Read the unmerged JSON directly, leaving both shipping
// tables and the running game alone. Each author gets a private output name.
import {build} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {collect} from './wild.mjs'

const {cards}=collect()
const roles=JSON.parse(readFileSync('world/wild-goals/roles.json','utf8'))
const ids=process.argv.slice(2).map(Number)
if(!ids.length||ids.length>6)throw Error('Usage: node tools/study.mjs ID [ID ...] (one to six species)')
const rows=ids.map(id=>{
  const card=cards.find(c=>c.id===id)
  if(!card)throw Error('Unknown species ID '+id)
  return {...card,role:roles[card.model]}
})
const {outputFiles:[js]}=await build({entryPoints:['tools/specimen.js'],bundle:true,format:'iife',globalName:'study',write:false})
const font=s=>readFileSync('node_modules/@fontsource/fraunces/files/fraunces-latin-'+s+'.woff2').toString('base64')
const fonts={F:font('600-normal'),I:font('500-italic')}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  await page.setContent('<!doctype html><body></body>')
  await page.addScriptTag({content:js.text})
  const result=await page.evaluate(data=>study.draw(data),{fonts,rows})
  mkdirSync('engine/build',{recursive:true})
  const file='engine/build/study-'+ids.join('-')+'.jpg'
  writeFileSync(file,Buffer.from(result,'base64'))
  console.log(file)
}finally{await browser.close()}
