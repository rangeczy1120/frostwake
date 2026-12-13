import * as T from 'three'
import {createActor} from './actors.js'
import {roster} from './roster.js'
import {mesh,group,glow,jewel} from './shapes.js'

const tau=Math.PI*2, clamp=x=>Math.max(0,Math.min(1,x))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const mix=T.MathUtils.lerp

// Transparent, emissive line work on two independently revolving planes.
function sealTexture(){
  const cv=document.createElement('canvas')
  cv.width=cv.height=1024
  const c=cv.getContext('2d')
  c.translate(512,512)
  c.strokeStyle=c.fillStyle='white'
  c.lineJoin='round'
  c.shadowColor='#f3ffff';c.shadowBlur=6
  for(const [r,l] of [[498,2],[488,4],[415,2],[407,2],[308,1]]){
    c.beginPath();c.lineWidth=l;c.arc(0,0,r,0,tau);c.stroke()
  }
  for(let i=0;i<72;i++){
    c.rotate(tau/72)
    c.fillRect(-1,422,2,i%3?14:31)
    if(i%3===0){
      c.lineWidth=3
      c.stroke(new Path2D('M-20 458 L0 476 L20 458 M-9 440 L0 455 L9 440'))
    }
    if(i%9===0){
      c.lineWidth=3
      c.stroke(new Path2D('M-288 288 L0 332 L288 288 M-24 341 L0 418 L24 341 L0 278 Z'))
      c.fill(new Path2D('M0 380 L-9 344 L0 306 L9 344 Z M0 266 L-5 253 L0 241 L5 253Z'))
    }
  }
  return new T.CanvasTexture(cv)
}

export function createCinematics(scene,canvas,sound,flyby){
  const ctx=canvas.getContext('2d'),stage=group(scene),cast=new Map()
  stage.visible=false
  const magic=group(stage)
  const rune=new T.MeshBasicMaterial({map:sealTexture(),side:T.DoubleSide,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})
  const plane=new T.PlaneGeometry(2,2)
  const halo=mesh(magic,plane,rune,0,1.38,.69)
  const pool=mesh(magic,plane,rune.clone(),0,.046,0)
  pool.rotation.x=-Math.PI/2
  const flare=glow(magic,0xffffff,0,1.31,.5,5,.9)
  const beam=mesh(magic,new T.CylinderGeometry(.62,.17,15,32,1,true),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,opacity:.16,blending:T.AdditiveBlending,side:T.DoubleSide
  }),0,7.5,.64)
  const shardMat=new T.MeshPhongMaterial({flatShading:true,shininess:68,specular:0xffffff,emissiveIntensity:.68})
  const shards=new T.InstancedMesh(new T.OctahedronGeometry(),shardMat,108)
  shards.frustumCulled=false
  magic.add(shards)
  const dummy=new T.Object3D()
  const gem=jewel(magic,shardMat,0,3.2,0,1.25,2,1.25)
  const spark=(i,x,y,z,size,stretch,ax,ay)=>{
    dummy.position.set(x,y,z)
    dummy.rotation.set(ax,ay,ay*.34)
    dummy.scale.set(size,size*stretch,size)
    dummy.updateMatrix()
    shards.setMatrixAt(i,dummy.matrix)
  }
  let time=0,shot,player,hero,actor,end,core,accent
  function begin(mode,game){
    end=mode==='outro'
    time=game.mode==='rift'&&!end?-2.8:0
    shot=0
    player=game.player
    hero=roster[player.role]
    core=game.structures.find(u=>u.role==='core'&&u.dead)
    accent=end?(core.team?'#ff5976':'#57ccff'):hero.theme
    for(const mat of [rune,pool.material,beam.material,flare.material,shardMat])mat.color.set(accent)
    shardMat.emissive.set(accent)
    stage.visible=true
    if(end){
      stage.position.set(core.x,0,core.z)
    }else{
      stage.position.set(player.x,0,player.z)
      if(!cast.has(player.role)){
        const a=createActor(player.role,'featured')
        cast.set(player.role,a)
        stage.add(a.root)
      }
      actor=cast.get(player.role)
      actor.root.visible=false
      magic.visible=false
      sound.cue(time<0?'whale':'flight',player.role)
    }
  }
  function arrive(cam,dt,fov){
    const {x,z}=player
    const t=time,b=clamp((t-1.39)/2.05),s=ease(b)
    actor.root.visible=t<3.94
    actor.animate(t,dt,0,b>0?1-ease((b-.08)/.84):0,0,false)
    if(t<1.39){
      const a=t/1.39
      cam.position.set(-7+5*a,13-7*a,37-24*a)
      cam.lookAt(1,1,10-22*a)
      cam.rotateZ(.063*(1-a))
      cam.fov=65-9*a
    }else if(t<3.44){
      if(shot===0){shot=1;sound.cue('reveal',player.role)}
      const angle=.51-.94*(.38*b+.62*s),dist=4.16-1.35*(1-(1-b)**2)
      cam.position.set(x+Math.sin(angle)*dist,.69+.52*s,z-Math.cos(angle)*dist)
      const offset=.53*Math.min(1,cam.aspect/1.45)
      cam.lookAt(x+offset*Math.cos(angle),1.16+.12*s,z+offset*Math.sin(angle))
      cam.fov=48-5*b
    }else{
      const a=ease((t-3.44)/1.13)
      cam.position.set(x+1.34*(1-a),1.8+1.24*(1-a),z+4.1*(1-a))
      cam.rotation.set(-.037-.263*(1-a),.18*(1-a),0,'YXZ')
      cam.fov=mix(57,fov,a)
    }
    const intensity=ease((t-1.31)*3.75)*(1-ease((t-3.31)*2.6))
    magic.visible=intensity>0
    if(!magic.visible)return
    pool.scale.setScalar(2.09*intensity)
    pool.material.opacity=.83*intensity
    pool.rotation.z=t*.61
    halo.scale.setScalar(1.49*intensity)
    halo.rotation.set(0,-.1,-t*.39)
    rune.opacity=.82*intensity
    flare.position.set(0,1.27,.34)
    flare.scale.setScalar(4.5*intensity)
    flare.material.opacity=.75+.18*Math.sin(t*4)
    gem.visible=false
    beam.position.set(0,7.5,.64)
    beam.scale.set(1,1,1)
    beam.material.opacity=.35*(1-s)
    for(let i=0;i<shards.count;i++){
      const phase=(i*.61803+t*(.24+.018*(i%13)))%1
      const a=i*2.4+phase*1.75, r=1.2+(i%6)*.16-phase*.3
      const size=(.011+.006*(i%4))*intensity*Math.sin(Math.PI*phase)
      spark(i,Math.sin(a)*r,.045+phase*3.1,Math.cos(a)*r*.63,size,2.7,.15*Math.cos(a),0)
    }
  }
  function shatter(cam){
    const t=time,dir=core.team?1:-1,angle=dir*(.62-t*.43)
    const burst=Math.max(0,t-.88),pull=ease(t/.88)
    const radius=11.4-4.75*pull+3.7*ease(burst/1.85)
    cam.position.set(radius*Math.sin(angle),3.66+1.34*Math.cos(t*2.06),core.z+dir*radius*Math.cos(angle))
    cam.lookAt(0,3.1-.7*ease(burst/1.82),core.z)
    cam.fov=55-10*pull+13*ease(burst*3.4)
    if(burst&&shot===0){shot=1;sound.cue('shatter',player.role)}
    magic.visible=true
    gem.visible=!burst
    gem.scale.set(1.25-.37*pull,1.85+.3*pull,1.25-.37*pull)
    gem.rotation.y=t*2+pull*t*4
    halo.position.set(0,3.2,0)
    halo.rotation.set(.7*Math.sin(t*3),t*2.3,t)
    halo.scale.setScalar(3.3-2*pull+8*burst)
    rune.opacity=1-ease(burst*1.27)
    pool.position.y=.09+1.4*ease(burst*1.6)
    pool.rotation.z=-t
    pool.scale.setScalar(3.8+burst*9)
    pool.material.opacity=1-ease(burst*.96)
    flare.position.set(0,3.26,0)
    flare.scale.setScalar(8+7*pull+burst*13)
    flare.material.opacity=.92*(1-ease(burst*1.1))
    beam.position.set(0,7.5,0)
    beam.scale.setScalar(.43+pull*1.8+burst*2)
    beam.material.opacity=.39*(1-ease(burst*1.6))
    for(let i=0;i<shards.count;i++){
      const a=i*2.4+Math.min(t,.88)*1.71, f=(i%17)/17
      const d=(1.83+.4*Math.sin(i))*(1-.73*pull)+burst*(1.3+f*4.8)
      const y=3.26+Math.sin(i*59+t)*1.15*(1-.75*pull)+burst*((i%9)*1.12-1)-4.8*burst*burst
      const size=(.047+.024*(i%8))*(1-ease((burst-1.18)*2.3))
      spark(i,d*Math.cos(a),Math.max(.06,y),d*Math.sin(a),size,2.51,t*4+i,burst*6+i*.2)
    }
  }
  function overlay(){
    ctx.save()
    const scale=canvas.height/768,w=canvas.width/scale,h=768,t=time
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,w,h)
    const bars=end?1:1-ease((t-3.8)/.77)
    const wash=(col,p)=>{ctx.globalAlpha=clamp(p);ctx.fillStyle=col;ctx.fillRect(0,0,w,h);ctx.globalAlpha=1}
    if(t<0){
      wash('#030b19',1-ease((t+2.8)*2.3))
      wash('#83dffa',.44*ease((t+.25)*4))
    }else wash('#030b19',1-ease(t*3.5))
    if(end){
      wash('#fff4e1',.7*Math.max(0,1-Math.abs(t-.91)*5.3))
      wash('#040d21',.6*ease((t-2.26)*2.4))
    }else{
      const d=Math.min(Math.abs(t-1.39),Math.abs(t-3.44))
      wash(accent,.34*Math.max(0,1-d*7))
    }
    ctx.fillStyle='#030914'
    ctx.fillRect(0,0,w,56*bars);ctx.fillRect(0,h-56*bars,w,56*bars)
    ctx.fillStyle='#dce8f6';ctx.textAlign='right'
    ctx.font='14px "Microsoft YaHei UI",sans-serif'
    ctx.globalAlpha=bars*.91
    ctx.fillText('空格 / 左键   跳过',w-35,h-22)
    if(!end){
      const whale=t<0,opening=t<1.39
      const tick=whale?t+2.8:opening?t:t-1.39
      const visibility=ease(tick*3)*(1-ease((tick-(whale?2.23:opening?1:1.62))*2.9))
      ctx.translate(w*.092-32*(1-visibility),h*.755)
      ctx.globalAlpha=visibility
      ctx.textAlign='left'
      ctx.shadowColor='#021021';ctx.shadowBlur=12
      ctx.fillStyle=whale?'#a5faff':accent
      ctx.font='bold 18px "Microsoft YaHei UI",sans-serif'
      ctx.fillText(whale?'长 夜 之 桥    /    星 潮 来 临':opening?'北 辰   /   先 锋':'北 辰   /   '+hero.title,0,-64)
      ctx.fillStyle='#fff6de'
      ctx.font='64px STXingkai,KaiTi,serif'
      ctx.fillText(whale?'穹鲸裂隙':opening?'长夜之桥':hero.name.split('').join(' '),-4,0)
      ctx.fillStyle=accent
      ctx.fillRect(0,20,visibility*192,2)
    }
    ctx.restore()
  }
  function update(cam,dt,fov){
    if(time<0&&time+dt>=0)sound.cue('flight',player.role)
    time+=dt
    if(time<0)flyby(cam,time+2.8)
    else if(end)shatter(cam)
    else arrive(cam,dt,fov)
    shards.instanceMatrix.needsUpdate=true
    cam.updateProjectionMatrix()
    overlay()
    return time>=(end?2.69:4.57)
  }
  function stop(){
    stage.visible=false
    if(actor)actor.root.visible=false
    halo.position.set(0,1.38,.69)
    pool.position.y=.046
    ctx.save();ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.restore()
  }
  return {begin,update,stop}
}
