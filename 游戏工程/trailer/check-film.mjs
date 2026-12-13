import {chromium} from 'playwright-core'
import {pathToFileURL, fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const file=resolve(process.argv[2]||'../霜烬-穹鲸裂隙-两分钟宣传片.mp4')
const b=await chromium.launch({channel:'chrome',headless:true,args:['--allow-file-access-from-files','--mute-audio']})
try{
  const page=await b.newPage()
  await page.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded'})
  const result=await page.evaluate(async()=>{
    const v=document.querySelector('video')
    v.muted=true;v.pause()
    if(v.readyState<1)await new Promise((resolve,reject)=>{v.onerror=reject;v.onloadedmetadata=resolve})
    const a=document.createElement('canvas')
    a.width=1600;a.height=900
    const c=a.getContext('2d')
    const times=[2,6.8,14.9,17.2,29.8,38.6,51.4,62.98,70.4,77.58,86.94,89.24,98.93,105.44,112.4,117.6]
    for(const [i,t] of times.entries()){
      await new Promise((resolve,reject)=>{v.onseeked=resolve;v.onerror=reject;v.currentTime=t})
      c.drawImage(v,i%4*400,Math.floor(i/4)*225,400,225)
    }
    return {duration:v.duration,width:v.videoWidth,height:v.videoHeight,jpeg:a.toDataURL('image/jpeg',.95).split(',')[1]}
  })
  const {jpeg,...meta}=result
  writeFileSync('trailer/contact.jpg',Buffer.from(jpeg,'base64'))
  console.log(meta)
  if(Math.abs(meta.duration-120)>.04||meta.width!==1920||meta.height!==1080)throw Error('Unexpected video geometry or length')
}finally{await b.close()}
