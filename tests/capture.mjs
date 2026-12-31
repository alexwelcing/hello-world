// Optional real-time capture of the running page. Requires system ffmpeg.
import {chromium} from 'playwright-core'
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
mkdirSync('test-results',{recursive:true})
const path=mkdtempSync('test-results/frames-')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
const times=[]
try{
  const page=await browser.newPage({viewport:{width:414,height:896},hasTouch:true,isMobile:true})
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:4173')
  await page.waitForFunction(()=>window.gardenProbe?.().ready)
  await page.waitForTimeout(420)
  const client=await page.context().newCDPSession(page)
  client.on('Page.screencastFrame',({sessionId,data,metadata})=>{
    client.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
    writeFileSync(path+'/'+times.length+'.jpg',Buffer.from(data,'base64'))
    times.push(metadata.timestamp)
  })
  await client.send('Page.startScreencast',{format:'jpeg',quality:95,everyNthFrame:1})
  await page.waitForTimeout(920)
  await page.locator('#pip').tap()
  await page.waitForTimeout(1550)
  await page.locator('#action[data-mode="offer"]').tap()
  await page.waitForFunction(()=>gardenProbe().s[14]===1)
  await page.waitForTimeout(2300)
  await page.locator('#action[data-mode="visit"]').tap()
  await page.waitForFunction(()=>gardenProbe().s[13]===3)
  await page.waitForTimeout(2150)
  await client.send('Page.stopScreencast')
}finally{ await browser.close() }
const concat=times.map((t,i)=>"file '"+i+".jpg'\nduration "+((times[i+1]??t+.08)-t).toFixed(5)).join('\n')
writeFileSync(path+'/list.txt',concat+'\n')
console.log(times.length,'frames in',times.at(-1)-times[0],'seconds')
execFileSync('ffmpeg',['-loglevel','error','-y','-f','concat','-i',path+'/list.txt','-vf','fps=30,format=yuv420p','-vcodec','libx264','-preset','fast','-crf','17','-movflags','+faststart','test-results/visits.mp4'],{stdio:'inherit'})
