import {chapters,compile} from './roads.mjs'
import {stead} from '../src/plains/stead.js'
import {build} from 'esbuild'
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {checkWild} from './wild.mjs'
import {checkWildShapes} from './wild-shapes.mjs'
const wildlife=checkWild()
checkWildShapes()
const post=chapters()
if(compile(post)!==readFileSync('engine/letters.inc','utf8'))throw Error('Run node tools/roads.mjs and rebuild the native engine.')
const digest=b=>createHash('sha256').update(b).digest('hex')
mkdirSync('dist',{recursive:true})
const files=[]
function add(name,src) {
  if(src)copyFileSync(src,'dist/'+name)
  files.push(name)
}
const styles=['trails.css','gesture.css','bank.css','street.css','households.css','letters.css','wild.css']
for(const name of readdirSync('public'))if(!styles.includes(name))add(name,'public/'+name)
// A prior cache-first launcher would silently discard a new trial's query
// on the very first upgrade. Give both resources a path absent in that cache.
add('shipment.js','public/arrival.js')
writeFileSync('dist/shipment.html',readFileSync('public/explore.html','utf8')
  .replace('/arrival.js','/shipment.js').replace('<title>FTLC Garden</title>','<title>One shipment, two visits · FTLC Garden</title>'))
files.push('shipment.html')
add('wild.js','public/arrival.js')
writeFileSync('dist/wild.html',readFileSync('public/explore.html','utf8')
  .replace('/arrival.js','/wild.js').replace('<title>FTLC Garden</title>','<title>Prairie tracks · FTLC Garden</title>'))
files.push('wild.html')
add('rail.js','public/arrival.js')
writeFileSync('dist/rail.html',readFileSync('public/explore.html','utf8')
  .replace('/arrival.js','/rail.js').replace('<title>FTLC Garden</title>','<title>Twelve ranges · FTLC Garden</title>'))
files.push('rail.html')
add('company.js','public/arrival.js')
writeFileSync('dist/company.html',readFileSync('public/explore.html','utf8')
  .replace('/arrival.js','/company.js').replace('<title>FTLC Garden</title>','<title>In good company · FTLC Garden</title>'))
files.push('company.html')
add('contact.js','public/arrival.js')
writeFileSync('dist/contact.html',readFileSync('public/explore.html','utf8')
  .replace('/arrival.js','/contact.js').replace('<title>FTLC Garden</title>','<title>Close quarters · FTLC Garden</title>'))
files.push('contact.html')
writeFileSync('dist/garden.css',['garden.css',...styles].map(f=>readFileSync('public/'+f,'utf8')).join('\n'))
for(const [name,weight] of [['fraunces',600],['nunito',700]]){
  const base='node_modules/@fontsource/'+name+'/'
  add(name+'.woff2',base+'files/'+name+'-latin-'+weight+'-normal.woff2')
  add(name+'.txt',base+'LICENSE')
}
add('three.txt','node_modules/three/LICENSE')
add('garden.wasm','engine/build/garden.wasm')
// One digit per county. Keep names, coordinates and transforms out of JS.
const records=JSON.parse(readFileSync('world/objects/editions/work-01.json')).objects
const directory=records.filter(o=>o.slot===7).map(o=>stead(...o.site)).join('')
if(!/^[0-5]{1000}$/.test(directory))throw Error('Incomplete working farm index')
await build({define:{FTLC_POST:JSON.stringify(post),WORK_DIRECTORY:JSON.stringify(directory)},entryPoints:{garden:'src/main.js',sim:'src/sim.worker.js'},bundle:true,minify:true,outdir:'dist',target:'es2020',legalComments:'none'})
add('garden.js');add('sim.js')
const entries=files.map(f=>[f,readFileSync('dist/'+f)])
const manifest={
  revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  dirty:!!execFileSync('git',['status','--porcelain']).length,
  compiler:'FTLC 0.5.10 / 7233e2ee3a1d51f7301efe9fee13c26480c48b9e',
  target:'wasm32-wasi',policy:'resident utility v1, wildlife Q8',wildSpecies:wildlife.cards.length,renderer:'WebGL 2',schema:1,snapshotSchemas:[1,2,3,4,5,6,7,8,9,10],fixture:42,
  assets:Object.fromEntries(entries.map(([k,b])=>[k,digest(b)]))
}
const meta=JSON.stringify(manifest,null,2)
writeFileSync('dist/release.json',meta)
const release=digest(meta).slice(0,16)
const offline=files.filter(f=>!f.endsWith('.txt')).map(f=>'/'+f).concat('/','/release.json')
const sw=readFileSync('src/sw.js','utf8').replace('__ASSETS__',JSON.stringify(offline)).replace('__RELEASE__',release)
writeFileSync('dist/sw.js',sw)
console.log('Release',release,entries.reduce((s,[,b])=>s+gzipSync(b).length,0)+gzipSync(sw).length+gzipSync(meta).length,'gzip bytes (including licenses)')
