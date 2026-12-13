import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile,stat} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
execFileSync(process.execPath,['build.mjs','--qa'],{stdio:'inherit'})
await mkdir('testout',{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:1440,height:810},acceptDownloads:true})
  p.on('console',e=>console.log(e.type(),e.text().slice(0,160)))
  p.on('pageerror',e=>console.log(e.message))
  await p.goto(pathToFileURL(resolve('qa.html')).href)
  // Keep the recording clock aligned with combat time, excluding the picker and intro.
  await p.click('nav .settings')
  await p.uncheck('#cinema')
  await p.click('#settingsPanel .back')
  await p.click('#start')
  await p.evaluate(()=>{
    const c=document.createElement('canvas'),ctx=c.getContext('2d',{alpha:false})
    c.width=innerWidth;c.height=innerHeight
    const stream=c.captureStream(60), bits=[]
    let frames=0,first=0,rec,last=0,yaw=0,pitch=-.037,oldTarget,nextFrame=0
    const down=new Set()
    function key(code,pressed){
      if(down.has(code)===pressed)return
      if(pressed)down.add(code)
      else down.delete(code)
      window.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code}))
    }
    qa.captureFrame=(screen,hud,g)=>{
      const t=g.time,dt=t-last
      last=t
      if(!rec){
        stream.addTrack(qa.captureAudio().getAudioTracks()[0])
        rec=new MediaRecorder(stream,{mimeType:'video/mp4;codecs=avc1,mp4a.40.2',videoBitsPerSecond:14500000,audioBitsPerSecond:192000})
        rec.ondataavailable=e=>{if(e.data.size)bits.push(e.data)}
        rec.onstop=()=>{
          window.clip=new Blob(bits,{type:'video/mp4'})
          console.log(JSON.stringify({frames,seconds:(performance.now()-first)/1000,kills:g.player.kills,level:g.player.level,deaths:g.player.deaths,score:g.score}))
        }
        first=performance.now()
        rec.start()
      }
      if(t>=nextFrame){
        ctx.drawImage(screen,0,0,c.width,c.height)
        ctx.drawImage(hud,0,0,c.width,c.height)
        nextFrame=Math.max(nextFrame+1/60,t)
        frames++
      }
      const player=g.player
      const dist=a=>Math.hypot(player.x-a.x,player.z-a.z)
      const cost=a=>dist(a)+(a.hero?-3:0)+(a===oldTarget?-6:0)+Math.abs(player.x-a.x)*.41
      const target=g.units.filter(a=>a.team===1&&!a.dead&&!a.locked&&a.z<player.z-2).sort((a,b)=>cost(a)-cost(b))[0]
      oldTarget=target
      if(target&&t>1){
        const d=dist(target)
        const goal=Math.atan2(player.x-target.x,player.z-target.z)
        yaw+=(goal-yaw)*Math.min(1,dt*6)
        pitch+=(Math.atan2(target.height*.53-player.y-1.8,d)-pitch)*Math.min(1,dt*7)
        qa.look(yaw,pitch)
        key('KeyW',t<2.45||(d>15&&player.z>1))
        key('KeyS',d<5)
        key('KeyA',t>3&&t<3.51)
        key('KeyD',t>4.5&&t<5.12)
        key('KeyJ',t>1.87&&d<32)
        key('KeyV',t>2.28&&t<2.55)
        key('KeyQ',t>2.05&&t<2.32||t>6.5&&t<6.8||t>10.93&&t<11.21)
        key('KeyR',t>3.96&&t<4.18)
        key('KeyE',t>11.4&&t<11.6)
        key('Digit1',player.points>0)
      }
      if(t>14.2){
        qa.captureFrame=null
        rec.stop()
      }
    }
  })
  await p.click('#deploy')
  await p.waitForFunction(()=>window.clip?.size>0,null,{timeout:50000})
  const dest=resolve('testout/match.mp4')
  const encoded=await p.evaluate(()=>new Promise(resolve=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.split(',').at(-1))
    reader.readAsDataURL(window.clip)
  }))
  await writeFile(dest,Buffer.from(encoded,'base64'))
  assert.ok((await stat(dest)).size>500000)
  console.log((await stat(dest)).size)
  await p.goto(pathToFileURL(dest).href)
  await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
  console.log('Playback',await p.evaluate(()=>{
    const v=document.querySelector('video')
    v.pause();v.controls=false
    return {duration:v.duration,w:v.videoWidth,h:v.videoHeight,audio:v.webkitAudioDecodedByteCount}
  }))
  for(const sec of [1,3,5,7,9.7,13]){
    await p.evaluate(t=>new Promise(res=>{
      const v=document.querySelector('video')
      v.onseeked=()=>res()
      v.currentTime=t
    }),sec)
    await p.waitForTimeout(100)
    await p.screenshot({path:'testout/gameplay-'+sec+'.jpg',quality:94})
  }
}finally{await browser.close()}
