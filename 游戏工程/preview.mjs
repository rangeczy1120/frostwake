import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir} from 'node:fs/promises'
const width=+(process.argv[2]||1366),height=+(process.argv[3]||768)
await mkdir('testout',{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']})
try{
const p=await b.newPage({viewport:{width,height}})
p.on('pageerror',e=>console.error(e))
p.on('console',e=>{if(e.type()!=='info')console.log(e.text().substring(0,500))})
await p.goto(pathToFileURL(resolve('qa.html')).href)
await p.waitForTimeout(950)
const shot=name=>p.screenshot({path:'testout/'+name+'.jpg',quality:91})
await shot('home')
await p.click('#start')
await shot('picker')
await p.click('#deploy')
await p.waitForFunction(()=>['intro','game','error'].includes(qa.mode),null,{timeout:15000})
if(await p.evaluate(()=>qa.mode==='intro')){
  await shot('intro')
  if(await p.evaluate(()=>qa.mode==='intro'))await p.keyboard.press('Space')
  await p.waitForFunction(()=>['game','error'].includes(qa.mode))
}
if(await p.evaluate(()=>qa.mode==='error'))throw new Error(await p.innerText('#reason'))
console.log(await p.evaluate(()=>[qa.mode,document.pointerLockElement?.id,document.getElementById('reason').textContent]))
await shot('entry')
await p.keyboard.down('w')
await p.waitForTimeout(1850)
await p.keyboard.up('w')
await p.waitForTimeout(1720)
await shot('combat')
console.log(await p.evaluate(()=>[qa.mode,qa.game.time,qa.calls]))
}finally{await b.close()}
