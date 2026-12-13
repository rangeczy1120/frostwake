import * as T from 'three'
import {Game} from './sim.js'
import {createHands} from './hands.js'
import {createArena} from './arena.js'
import {createHUD,clock} from './hud.js'
import {createAudio} from './audio.js'
import {createPicker,guide} from './picker.js'
import {createCinematics} from './cutscene.js'
import {roster} from './roster.js'
import {Highlights,playMoment} from './highlights.js'

const $=id=>document.getElementById(id)
const screen=$('game'),overlay=$('overlay'), nav=document.querySelector('nav')
const sound=createAudio(),rigs=new Map()
let mode='home', panel='',game,arena,renderer,scene,camera,hands,cinematics
let highlights,replay,returnMode,tilt=0
let prev=performance.now(),elapsed=0,yaw=0,pitch=0,shake=0,dash=0,bob=0,stride=0,sx=0,sy=0
let input={},keys=new Set(),pressed=new Set(),buttons=new Set(),lastBoard=0,locked=false
const cfg={sensitivity:100,fov:70,volumeBar:55,quality:1,shake:true,cinema:true}
try{
  const saved=JSON.parse(localStorage.getItem('frostwake-1'))
  const ranges={sensitivity:[25,230],fov:[55,92],volumeBar:[0,100]}
  for(const [name,[min,max]] of Object.entries(ranges)){
    const value=saved?.[name]
    if(Number.isFinite(value))cfg[name]=T.MathUtils.clamp(value,min,max)
  }
  if([.72,1,1.5].includes(saved?.quality))cfg.quality=saved.quality
  if(typeof saved?.shake==='boolean')cfg.shake=saved.shake
  if(typeof saved?.cinema==='boolean')cfg.cinema=saved.cinema
}catch{}
const hud=createHUD($('hud'),cfg),picker=createPicker(sound)
const sky=$('flakes'),brush=sky.getContext('2d')
const flakes=Array.from({length:154},()=>[Math.random(),Math.random(),Math.random(),Math.random()*8])
function menuSky(dt,t){
  const w=sky.width,h=sky.height
  brush.clearRect(0,0,w,h)
  brush.fillStyle='#cefcff'
  for(const a of flakes){
    a[0]=(a[0]+dt*(.011*a[2]+Math.sin(t*.57+a[3])*.009)+1)%1
    a[1]=(a[1]+dt*(.011+a[2]*.06))%1
    brush.globalAlpha=(.35+.24*Math.sin(t*1.19+a[3]))*(a[2]+.3)
    brush.beginPath()
    brush.arc(w*a[0],h*a[1],.42+1.67*a[2]**4,0,Math.PI*2)
    brush.fill()
  }
}
function resize(){
  sky.width=innerWidth;sky.height=innerHeight
  hud.resize()
  if(!renderer)return
  renderer.setPixelRatio(Math.min(devicePixelRatio*cfg.quality,2304/innerWidth,1536/innerHeight))
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
window.addEventListener('resize',resize)
function save(){
  try{localStorage.setItem('frostwake-1',JSON.stringify(cfg))}catch{}
  sound.volumeTo(cfg.volumeBar/100)
  $('sound').firstElementChild.firstElementChild.setAttribute('href',cfg.volumeBar?'#volume':'#mute')
  for(const k in cfg){
    const el=$(k)
    if(el.type==='checkbox')el.checked=cfg[k]
    else{
      el.value=cfg[k]
      if(el.type==='range')el.nextElementSibling.value=cfg[k]+(k==='fov'?'°':'%')
    }
  }
}
for(const k in cfg)$(k).oninput=()=>{
  cfg[k]=$(k).type==='checkbox'?$(k).checked:Number($(k).value)
  save()
  if(k==='quality')resize()
}
save();resize()
function show(next=''){
  panel=next
  overlay.hidden=!panel
  for(const el of overlay.children)el.hidden=el.id!==panel+'Panel'
  nav.hidden=['game','loading','intro','outro','replay'].includes(mode)||(panel!==''&&panel!=='pause'&&panel!=='over')
  for(const button of document.querySelectorAll('.highlight'))button.hidden=!highlights?.ready
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
}
function clearInput(){
  keys.clear();buttons.clear();pressed.clear();$('stats').hidden=true
}
function lock(){
  if(document.pointerLockElement===screen)return
  try{screen.requestPointerLock()?.catch(()=>{})}catch{}
}
function unlock(){
  locked=false
  if(document.pointerLockElement)document.exitPointerLock()
}
function pause(){
  if(mode==='replay'){endReplay();return}
  if(inMovie())skipMovie()
  if(mode!=='game')return
  mode='pause';clearInput();unlock();show('pause')
}
function resume(){
  if(mode!=='pause')return
  sound.open();lock();clearInput();mode='game';show()
  prev=performance.now()
}
function home(select=false){
  highlights=null
  mode=select?'select':'home';clearInput();unlock();show()
  $('home').hidden=false
  screen.hidden=$('hud').hidden=true
  if(select)picker.show()
  else picker.hide()
}
function fail(error){
  console.error(error)
  mode='error';unlock();$('loading').hidden=true
  $('reason').textContent='请在开启硬件加速的 Chrome 或 Edge 中打开。 '+(error?.message||'')
  show('error')
}
function init(){
  renderer=new T.WebGLRenderer({canvas:screen,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.autoClear=false
  renderer.info.autoReset=false
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(cfg.fov,innerWidth/innerHeight,.28,450)
  arena=createArena(scene)
  cinematics=createCinematics(scene,$('hud'),sound,arena.flyby)
  screen.addEventListener('webglcontextlost',()=>fail(new Error('图形上下文中断。')))
  resize()
}
function start(){
  if(mode!=='select'&&mode!=='over')return
  sound.open()
  const role=picker.role
  sound.chime(roster[role].notes,.13)
  mode='loading';show();clearInput()
  $('loading').hidden=false
  screen.hidden=false
  lock()
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    try{
      if(!renderer)init()
      game=new Game(__QA__?2:undefined,role,picker.playlist)
      highlights=new Highlights()
      tilt=0
      if(!rigs.has(role))rigs.set(role,createHands(role))
      hands=rigs.get(role)
      hands.reset()
      hud.reset()
      arena.reset()
      yaw=0;pitch=-.037;shake=0;dash=0;stride=0;bob=0;sx=0;sy=0
      $('home').hidden=true
      $('hud').hidden=false
      if(cfg.cinema)beginMovie('intro')
      else {mode='game';paint(0)}
      $('loading').hidden=true
      prev=performance.now()
      if(document.hidden)pause()
    }catch(e){fail(e)}
  }))
}
const inMovie=()=>mode==='intro'||mode==='outro'
function beginMovie(next){
  mode=next
  clearInput()
  cinematics.begin(next,game)
  movieFrame(0)
}
function movieFrame(dt){
  const done=cinematics.update(camera,dt,cfg.fov)
  arena.update(game,elapsed,dt,camera.position)
  renderer.info.reset()
  renderer.clear()
  renderer.render(scene,camera)
  if(done)skipMovie()
}
function skipMovie(){
  if(!inMovie())return
  cinematics.stop()
  clearInput()
  prev=performance.now()
  if(mode==='outro'){finish();return}
  mode='game'
  paint(0)
}
function finish(){
  mode='over';unlock();clearInput()
  const won=game.winner===0,p=game.player
  sound.chime(won?[293,440,587,740,880,1174]:[392,330,294,196],.21)
  $('verdict').textContent=won?'胜利':'战败'
  $('verdict').style.color=won?'var(--gold)':'#ff869c'
  $('post').innerHTML=(won?'敌方':'我方')+'星核被摧毁 · '+clock(game.time)+'<br>北辰 '+game.score[0]+'　∶　'+game.score[1]+' 赤曜<br>'+p.kills+' 击杀　'+p.deaths+' 阵亡　'+p.assists+' 助攻'
  if(game.siege){
    const [blue,red]=game.siege.deliveries
    $('post').innerHTML+='<br>晶核送达　'+blue+' ∶ '+red+'　·　俯冲击飞 '+game.wind.hits+' 人次'
  }
  show('over')
}
function startReplay(){
  if(!highlights?.ready||!['pause','over'].includes(mode))return
  returnMode=mode
  mode='replay'
  show()
  arena.reset()
  sound.open()
  replay=playMoment(highlights.best,arena,sound,$('hud'))
  replayFrame(0)
  prev=performance.now()
}
function replayFrame(dt){
  const done=replay(camera,dt)
  renderer.info.reset()
  renderer.clear()
  renderer.render(scene,camera)
  if(done)endReplay()
}
function endReplay(){
  mode=returnMode
  replay=null
  arena.reset()
  paint(0)
  show(mode)
}
for(const button of document.querySelectorAll('.highlight'))button.onclick=startReplay
function closePanel(){
  if(panel==='guide'||panel==='settings')show(mode==='pause'?'pause':mode==='over'?'over':'')
  else if(mode==='pause')resume()
  else if(mode==='select')home()
}
$('start').onclick=()=>home(true)
$('returnHome').onclick=()=>home()
for(const el of document.querySelectorAll('.repick'))el.onclick=()=>home(true)
$('deploy').onclick=$('again').onclick=start
$('continue').onclick=resume
$('reload').onclick=()=>location.reload()
for(const el of document.querySelectorAll('.help'))el.onclick=()=>{guide(mode==='home'?'mage':picker.role);show('guide')}
for(const el of document.querySelectorAll('.settings'))el.onclick=()=>show('settings')
for(const el of document.querySelectorAll('.back,.close'))el.onclick=closePanel
for(const el of document.querySelectorAll('.home'))el.onclick=()=>home()
overlay.onclick=e=>{if(e.target===overlay&&['settings','guide'].includes(panel))closePanel()}
let savedVolume=cfg.volumeBar||55
$('sound').onclick=()=>{
  if(cfg.volumeBar)savedVolume=cfg.volumeBar
  cfg.volumeBar=cfg.volumeBar?0:savedVolume
  save();sound.open();sound.chime([494])
}
$('full').onclick=()=>{
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  else document.documentElement.requestFullscreen?.().catch(()=>{})
}
document.addEventListener('pointerlockchange',()=>{
  const was=locked
  locked=document.pointerLockElement===screen
  if(was&&!locked)pause()
})
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('contextmenu',e=>{if(mode==='game'||inMovie())e.preventDefault()})
screen.addEventListener('mousedown',e=>{
  if(mode==='replay'&&e.button===0){e.preventDefault();endReplay();return}
  if(inMovie()&&e.button===0){e.preventDefault();skipMovie();return}
  if(mode!=='game')return
  e.preventDefault()
  if(!locked)lock()
  buttons.add(e.button)
  pressed.add(e.button)
})
window.addEventListener('mouseup',e=>buttons.delete(e.button))
window.addEventListener('mousemove',e=>{
  if(mode!=='game'||game.player.dead||(!locked&&!e.buttons))return
  const m=.000022*cfg.sensitivity,dx=e.movementX*m,dy=e.movementY*m
  yaw-=dx;pitch=T.MathUtils.clamp(pitch-dy,-1.32,1.32)
  sx=T.MathUtils.clamp(sx-dx*.07,-.032,.032)
  sy=T.MathUtils.clamp(sy+dy*.06,-.026,.026)
})
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const k=e.code
  if(mode==='replay'&&['Space','Escape','KeyP'].includes(k)){
    e.preventDefault()
    if(!e.repeat)endReplay()
    return
  }
  if(k==='Escape'||k==='KeyP'){
    if(!e.repeat){if(mode==='game'||inMovie())pause();else closePanel()}
    return
  }
  if(k==='KeyM'&&!e.repeat){$('sound').click();return}
  if(k==='KeyF'&&!e.repeat){$('full').click();return}
  if(mode==='select'&&!panel){
    if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();picker.cycle(k==='ArrowLeft'?-1:1)}
    if(k==='Enter'&&!e.repeat&&(!e.target.closest('button')||e.target.closest('.champion'))){e.preventDefault();start()}
    return
  }
  if(inMovie()&&k==='Space'){e.preventDefault();if(!e.repeat)skipMovie();return}
  if(mode!=='game')return
  if(k==='Tab'||k==='Space'||k.startsWith('Arrow'))e.preventDefault()
  if(!e.repeat)pressed.add(k)
  keys.add(k)
})
window.addEventListener('keyup',e=>{
  keys.delete(e.code)
  if(e.code==='Tab')$('stats').hidden=true
})
const key=k=>+keys.has(k),once=k=>pressed.has(k)
const sightPitch=()=>T.MathUtils.clamp(pitch+tilt,-1.44,1.32)
function readInput(dt){
  yaw+=(key('ArrowLeft')-key('ArrowRight'))*dt*1.94
  pitch=T.MathUtils.clamp(pitch+(key('ArrowUp')-key('ArrowDown'))*dt*1.39,-1.32,1.32)
  const target=game.wind?.flying?-Math.min(.68,game.player.y*.119):0
  tilt+=(target-tilt)*(1-Math.exp(-dt*9))
  input={yaw,pitch:sightPitch(),echo:once('KeyT'),forward:key('KeyW')-key('KeyS'),right:key('KeyD')-key('KeyA'),jump:once('Space'),
    fire:buttons.has(0)||once(0)||key('KeyJ'),q:once('KeyQ'),w:once(2)||once('KeyV'),e:once('KeyE')||once('ShiftLeft'),r:once('KeyR')}
}
function scoreboard(){
  if(!keys.has('Tab'))return
  if(!$('stats').hidden&&elapsed-lastBoard<.18)return
  lastBoard=elapsed
  $('stats').hidden=false
  $('stats').innerHTML='<div class="board">'+[0,1].map(t=>'<table><caption>'+['北辰','赤曜'][t]+'　'+game.score[t]+'</caption><tr><th>英雄</th><th>等级</th><th>击杀</th><th>阵亡</th><th>助攻</th></tr>'+
    game.heroes.filter(u=>u.team===t).map(u=>'<tr class="'+(u===game.player?'you':'')+'"><td>'+u.name+(u.dead?' · '+Math.ceil(u.respawn)+'s':'')+'</td><td>'+u.level+'</td><td>'+u.kills+'</td><td>'+u.deaths+'</td><td>'+u.assists+'</td></tr>').join('')+'</table>').join('')+'</div>'
}
function tick(dt){
  readInput(dt)
  if(game.player.points)for(let i=0;i<3;i++)if(pressed.has('Digit'+(i+1))||pressed.has('Numpad'+(i+1))){
    game.upgrade(i)
    sound.chime([587,880,1174])
    hud.tell(['霜火  ·  伤害提升','坚冰  ·  生命提升','潮汐  ·  技能冷却缩短'][i])
    break
  }
  pressed.clear()
  const p=game.player,n=Math.max(1,Math.ceil(dt*80))
  for(let i=0;i<n;i++)game.step(dt/n,input)
  const events=game.drainEvents()
  highlights.record(game,events)
  for(const e of events){
    if(e.type==='wind'&&e.kind==='impact'){
      shake=.043
      dash=.85
      hands.trigger('w',e)
    }
    if(e.type==='objective'&&e.kind==='breach')shake=.026
    if(e.type==='cast'){
      hands.trigger(e.kind,e)
      if(e.kind==='e')dash=1
      if(e.kind==='r')shake=.023
    }
    if(e.type==='hit'&&e.dst===p)shake=Math.min(.024,shake+e.amount*.000104)
    if(e.type==='spawn'&&e.dst===p){yaw=0;pitch=-.037;tilt=0;clearInput()}
    arena.event(e)
    sound.event(e,p)
    hud.event(e,p)
  }
  sound.update(dt)
  scoreboard()
}
function paint(dt){
  const p=game.player
  const speed=p.dead?0:Math.min(1,Math.hypot(p.vx,p.vz)/7.5)
  bob=T.MathUtils.lerp(bob,p.y>.1?0:speed,Math.min(1,dt*12))
  stride+=dt*speed*10.4
  dash*=Math.exp(-dt*7.4);shake*=Math.exp(-dt*10)
  sx*=Math.exp(-dt*9);sy*=Math.exp(-dt*9)
  camera.fov=cfg.fov+dash*15+(game.wind?.drop?12:Math.abs(tilt)*9)
  camera.updateProjectionMatrix()
  if(p.dead){
    const track=game.heroes.find(u=>u.team===0&&!u.dead)||p
    camera.position.set(track.x,6.8,track.z+6.8)
    camera.rotation.set(-.52,0,0,'YXZ')
  }else{
    const wobble=cfg.shake?shake:0
    camera.position.set(p.x,p.y+1.8+(cfg.shake?.033*bob*Math.sin(stride*2):0),p.z)
    camera.rotation.set(sightPitch()+Math.sin(elapsed*103)*wobble,yaw+Math.sin(elapsed*72)*wobble,0,'YXZ')
  }
  arena.update(game,elapsed,dt,camera.position)
  renderer.info.reset()
  renderer.clear()
  renderer.render(scene,camera)
  if(!p.dead){
    hands.update(elapsed,dt,camera.aspect,stride,cfg.shake?bob:0,sx,sy)
    renderer.clearDepth()
    renderer.render(hands.scene,hands.camera)
  }
  hud.draw(game,camera,dt,yaw,sightPitch(),dash,locked)
  if(__QA__)window.qa.captureFrame?.(screen,$('hud'),game)
}
function frame(now){
  const dt=Math.max(0,Math.min(.085,(now-prev)/1000))
  prev=now
  try{
    if(mode==='home'||mode==='select'){elapsed+=dt;menuSky(dt,elapsed)}
    else if(mode==='replay')replayFrame(dt)
    else if(inMovie()){elapsed+=dt;movieFrame(dt)}
    else if(mode==='game'){
      elapsed+=dt
      tick(dt)
      paint(dt)
      if(game.winner!==null){
        if(cfg.cinema)beginMovie('outro')
        else {sound.cue('shatter',game.player.role);finish()}
      }
    }
  }catch(e){fail(e)}
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
if(__QA__)window.qa={get game(){return game},get mode(){return mode},get calls(){return renderer.info.render},get camera(){return camera},pause,resume,paint,captureAudio:sound.capture,
  look(a,b){yaw=a;pitch=b},
  advance(sec,control){for(let i=0;i<sec*60&&game.winner===null;i++){
    game.step(1/60,control?.(game)||{yaw,pitch})
    game.drainEvents()
  }}}
