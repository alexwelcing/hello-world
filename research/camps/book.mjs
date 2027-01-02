// Optional offline edition. Keep the interactive study free of runtime dependencies.
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join, posix} from 'node:path'

const read=path=>readFileSync(join(import.meta.dirname,path),'utf8')
const chapters=[
  ['design','README.md','Encounter design'],
  ['engine','engine.md','Engine contracts'],
  ['acceptance','camps.feature','Acceptance scenarios'],
  ['roads','legs/README.md','Road survey'],
  ['sizing','sizing/README.md','Crowd measurements']
]
const link=Object.fromEntries(chapters.map(([id,file])=>[file,'#'+id]))
link['field-study.html']='#plate'
function render([id,file,title]){
  if(id==='acceptance'){
    const code=read(file).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return '<details id="'+id+'"><summary>'+title+'</summary><pre>'+code+'</pre></details>'
  }
  const source=read(file).replace('Download the HTML and open it in a browser. Its controls', 'The map controls').replace('Open the offline field study', 'Back to the map')
  const html=execFileSync('pandoc',['--from=gfm','--to=html','--wrap=none','--shift-heading-level-by=1',
    '--id-prefix='+id+'-'],{input:source,encoding:'utf8'})
    .replace(/href="([^"]+)"/g,(original,path)=>{
      if(path.startsWith('https://')||path.startsWith('#'))return original
      const target=posix.join(posix.dirname(file),path)
      return 'href="'+(link[target]||'https://github.com/alexwelcing/hello-world/blob/chao-garden/'+posix.join('research/camps',target))+'"'
    })
    .replaceAll('<table>','<div class="scroll"><table>').replaceAll('</table>','</table></div>')
  return id==='design'?'<article id="design">'+html+'</article>':
    '<details id="'+id+'"><summary>'+title+'</summary><article>'+html+'</article></details>'
}
const style=`
article,pre{max-width:80ch;line-height:1.55;font-size:18px;margin:0 auto 40px;overflow-wrap:anywhere}
article{padding-top:8px}article p,article ul,article ol{margin:1em auto}
article h2,article h3,article h4{line-height:1.1;letter-spacing:-.03em;margin:1.55em 0 .6em}
article h2{font-size:2.5em}article h3{font-size:1.6em}article h4{font-size:1.24em}
article a{color:var(--pine);text-underline-offset:3px}
article strong{color:#642f19}article li{margin-bottom:.55em}
article ul,article ol{padding-left:1.25em}pre,code{font:14px/1.5 'Courier New',monospace}
pre{background:#e6d6b4;padding:14px;white-space:pre-wrap;max-width:100%}
.scroll{overflow-x:auto;padding-bottom:10px}table{border-collapse:collapse;font-size:16px;line-height:1.38;min-width:37em}
th,td{vertical-align:top;text-align:left;padding:9px;border-bottom:1px solid #978960}
th{color:var(--sand);background:var(--pine)}
tr:nth-child(even){background:#c0a26320}
@media(max-width:640px){article{font-size:17px}article h2{font-size:2em}pre,code{font-size:13px}
#design table,#design tbody,#design tr,#design td{display:block;min-width:0}
#design thead{display:none}#design td{border:none;padding:4px 6px}
#design td:first-child{font-size:1.1em;font-weight:bold;color:var(--rust)}
#design tr{border-bottom:1px solid var(--thin);padding:9px 0}
#design td:before{content:attr(data-key);font:700 12px 'Courier New',monospace;display:block;color:var(--pine)}
#design td:first-child:before{display:none}#design td{text-align:left!important}}
`
const behavior=`<script>
for(const table of document.querySelectorAll('article table')){
  const headings=Array.from(table.querySelectorAll('th'),h=>h.textContent)
  for(const row of table.querySelectorAll('tbody tr')){
    Array.from(row.cells).forEach((cell,i)=>cell.dataset.key=headings[i])
  }
}
function openChapter(){
  const chapter=document.querySelector('details:target')
  if(chapter){chapter.open=true;chapter.scrollIntoView()}
}
window.addEventListener('hashchange',openChapter)
openChapter()
</script>`
process.stdout.write(read('field-study.html').replace('<main>','<main id="plate">')
  .replace('</style>',style+'</style>').replace('<footer',chapters.map(render).join('\n')+behavior+'\n<footer'))
