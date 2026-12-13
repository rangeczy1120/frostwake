/* Run from 游戏工程: node trailer/render.mjs preview  or  node trailer/render.mjs final */
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { resolve } from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const final=process.argv[2]==='final', width=final?1920:Number(process.env.SIZE||832), height=width*9/16
const fps=30, start=+(process.argv[3]||0), end=+(process.argv[4]||120)
const EXE=process.env.FFMPEG||'C:/Users/1/AppData/Roaming/bilibili/ffmpeg/ffmpeg.exe'
const imgs=['frostwake','knight','archer','guardian','rogue','rift']
const board='<!DOCTYPE html><html lang="zh-CN"><meta charset="UTF-8"><body>'+imgs.map((n,i)=>'<img hidden id="art'+(i?'-'+n:'')+'" src="/'+n+'.png">').join('')+'</body></html>'
const bundle=(await build({entryPoints:['trailer/film.js'],bundle:true,format:'iife',write:false,define:{__QA__:'false'},target:'chrome115',logLevel:'silent'})).outputFiles[0].text
let ff,done,frames=0,tail='',t0
const server=createServer(async(req,res)=>{
  if(req.method==='GET'&&req.url==='/'){
    res.setHeader('Content-Type','text/html;charset=utf-8');res.end(board)
  }else if(req.url==='/favicon.ico'){
    res.writeHead(204).end()
  }else if(imgs.some(n=>req.url==='/'+n+'.png')){
    res.setHeader('Content-Type','image/png');res.end(readFileSync(req.url.substring(1)))
  }else if(req.method==='POST'&&req.url==='/image'&&ff){
    const data=[]
    for await(const c of req)data.push(c)
    if(!ff.stdin.write(Buffer.concat(data)))await once(ff.stdin,'drain')
    frames++
    if(frames%150===0) console.log('frame',frames,Math.round((performance.now()-t0)/1000)+'s',(frames*1000/(performance.now()-t0)).toFixed(1)+' fps')
    res.end('OK')
  }else{res.writeHead(404).end()}
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
let browser
try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-angle=d3d11','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-dev-shm-usage','--disable-backgrounding-occluded-windows','--disable-features=CalculateNativeWinOcclusion']})
  const page=await browser.newPage({viewport:{width,height}})
  page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='log')console.log(msg.text().slice(0,900))})
  page.on('pageerror',err=>console.error(err.message.slice(0,450)))
  await page.goto('http://127.0.0.1:'+server.address().port+'/')
  await page.evaluate(()=>Promise.all([...document.images].map(m=>m.decode())))
  await page.addScriptTag({content:bundle})
  if(final){
    const dest='trailer/'+(process.env.CUT||'picture')+'.mp4'
    ff=spawn(EXE,['-hide_banner','-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','6','-crf','15','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',dest],{windowsHide:true})
    ff.stdin.on('error',e=>console.error(e.message))
    ff.stderr.on('data',b=>tail=(tail+b).slice(-1600))
    done=once(ff,'close')
    t0=performance.now()
    await page.evaluate(async({start,end,fps})=>{
      let pending=Promise.resolve()
      for(let i=Math.round(start*fps);i<Math.round(end*fps);i++){
        const cv=window.render(i/fps,1/fps)
        const jpg=await new Promise(r=>cv.toBlob(r,'image/jpeg',.974))
        await pending
        pending=fetch('/image',{method:'POST',body:jpg}).then(r=>{if(!r.ok)throw Error('Frame write failed')})
      }
      await pending
    },{start,end,fps})
    ff.stdin.end()
    const [status]=await done
    if(status!==0||frames!==Math.round((end-start)*fps))throw Error('Encoder status '+status+' frames '+frames+' '+tail)
    console.log(dest,frames,tail)
  }else{
    const points=process.env.FRAMES?process.env.FRAMES.split(',').map(Number):Array.from({length:(end-start)/2},(_,i)=>start+2*i+1)
    const sheet=await page.evaluate(({start,points})=>{
      const cols=Math.min(points.length,4), w=points.length<5?innerWidth:448, h=w*9/16
      const out=document.createElement('canvas')
      out.width=cols*w;out.height=Math.ceil(points.length/cols)*h
      const c=out.getContext('2d')
      let t=start
      for(let j=0;j<points.length;j++){
        const p=points[j]
        if(p-t>9)t=Math.floor(p/8)*8
        while(t<p-.0001){window.render(t,.1,true);t+=.1}
        const cv=window.render(p,.1)
        t=p+.1
        const x=(j%cols)*w,y=Math.floor(j/cols)*h
        c.drawImage(cv,x,y,w,h)
        c.fillStyle='#0009';c.fillRect(x,y,50,19);c.font='15px Consolas';c.fillStyle='#fff';c.fillText(String(p),x+4,y+15)
      }
      return out.toDataURL('image/jpeg',.94).split(',')[1]
    },{start,points})
    const dest='trailer/'+(process.env.CUT||'frames')+'.jpg'
    writeFileSync(dest,Buffer.from(sheet,'base64'))
    console.log(resolve(dest))
  }
} catch(e){console.error(String(e.stack).slice(0,1250));process.exitCode=1}
finally{if(ff&&!ff.stdin.writableEnded)ff.stdin.end();await browser?.close();server.close()}
