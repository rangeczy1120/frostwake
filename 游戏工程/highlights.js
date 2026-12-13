import {MathUtils,Vector3} from 'three'
import {snapshotEcho} from './echo.js'
import {roster} from './roster.js'
import {clock} from './hud.js'

const {clamp,lerp,smoothstep}=MathUtils
const lead=3.25,tail=1.65
const sampleRate=24

// Keep animation data only. Gameplay objects contain hit maps, references to
// each other and timers which must never be advanced by the replay camera.
function pose(u){
  const {id,team,hero,structure,role,height,radius,x,y,z,vx,vz,yaw,attack,hurt,dead,shield,locked,mark,stun}=u
  return {id,team,hero,structure,role,height,radius,x,y,z,vx,vz,yaw,attack,hurt,dead,shield,locked,mark,stun,targetId:u.target?.id}
}
function capture(game,events){
  const {siege,wind}=game
  const units=game.units.map(pose)
  const player=units.find(u=>u.id===game.player.id)
  player.featured=true
  player.cd=true
  if(events.some(e=>e.type==='cast'))player.attack=1
  const shots=game.shots.map(({id,x,y,z,vx,vy,vz,team,kind,src})=>({id,x,y,z,vx,vy,vz,team,kind,srcId:src.id}))
  return {
    time:game.time,mode:game.mode,units,shots,events,
    relics:game.relics.map(r=>({...r})),
    zones:game.zones.map(({id,role,radius,x,z,duration,life})=>({id,role,radius,x,z,duration,life})),
    siege:siege&&{...siege,deliveries:[...siege.deliveries],count:[...siege.count],target:siege.target&&pose(siege.target)},
    wind:wind&&{...wind,drop:wind.drop&&{...wind.drop},target:wind.target&&{...wind.target}},
    echo:snapshotEcho(game.echo)
  }
}

function candidate(e,player){
  if(e.type==='objective'&&e.kind==='breach'&&e.team===0)return [6,'晶核破阵']
  if(e.src!==player)return null
  if(e.type==='death'){
    if(e.dst.hero)return [e.kind==='echo'?12:8,e.kind==='echo'?'双影合击':'击败 '+e.dst.name]
    if(e.dst.structure)return [5,'攻破 '+e.dst.name]
  }
  if(e.type==='combo')return [4,e.text]
  if(e.type==='wind'&&e.kind==='impact')return [e.amount?8+e.amount:3,'星落俯冲']
  if(e.type==='cast'&&e.kind==='r')return [3,roster[player.role].skills[3][0]]
  if(e.type==='echo')return [2,'时光分身']
  if(e.type==='hit'&&e.dst.hero)return [1,'初次交锋']
  return null
}

export class Highlights {
  constructor(){
    this.history=[]
    this.pending=[]
    this.nextSample=0
    this.best=null
    this.kills=[]
  }
  get ready(){return (this.best?.frames.length??0)>3}
  record(game,events){
    let moment=null
    const time=game.time
    for(const e of events){
      // Snapshot event endpoints by id, keeping the coordinates at impact.
      this.pending.push({...e,src:e.src?.id,dst:e.dst?.id})
      const choice=candidate(e,game.player)
      if(!choice)continue
      let [score,title]=choice
      if(e.type==='death'&&e.dst.hero){
        this.kills=this.kills.filter(t=>time-t<3)
        this.kills.push(time)
        if(this.kills.length>1){
          score+=this.kills.length*5
          title=this.kills.length+' 连破'
        }
      }
      if(!moment||score>moment.score)moment={score,title,time,x:e.x,z:e.z}
    }
    if(time<this.nextSample&&!moment&&game.winner===null)return
    this.nextSample=time+1/sampleRate
    const frame=capture(game,this.pending)
    this.pending=[]
    this.history.push(frame)
    while(this.history[0].time<time-lead)this.history.shift()
    if(moment&&(!this.best||moment.score>this.best.score)){
      this.best={...moment,frames:this.history.slice()}
    }else if(this.best&&time<=this.best.time+tail){
      this.best.frames.push(frame)
    }
  }
}

// Reuse the same unit objects for the whole clip. The arena associates a rig,
// a shadow and a structure's animated materials with each object's identity.
export function playMoment(best,arena,sound,canvas){
  const frames=best.frames
  const start=frames[0].time,end=frames.at(-1).time
  const objects=new Map()
  const ctx=canvas.getContext('2d')
  const scene={replay:true,mode:frames[0].mode,winner:null,relics:frames[0].relics.map(r=>({...r}))}
  const eye=new Vector3(),look=new Vector3()
  let index=0,lastEventFrame=-1,time=start
  let nextUnits,nextShots
  const side=best.x>0?-1:1
  const hits=frames.find(frame=>frame.time>=best.time)
  const playerAtHit=hits.units.find(unit=>unit.featured)
  const framing=clamp(Math.hypot(best.x-playerAtHit.x,best.z-playerAtHit.z)*.37,0,8)

  function interpolate(unit,next,k){
    let item=objects.get(unit.id)
    if(!item){
      item={}
      objects.set(unit.id,item)
    }
    Object.assign(item,unit)
    if(next&&Math.hypot(next.x-unit.x,next.z-unit.z)<5){
      item.x=lerp(unit.x,next.x,k)
      item.y=lerp(unit.y,next.y,k)
      item.z=lerp(unit.z,next.z,k)
      if(unit.yaw!=null){
        const angle=next.yaw-unit.yaw
        item.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*k
      }
    }
    return item
  }
  function sample(){
    while(index+1<frames.length&&frames[index+1].time<=time)index++
    const frame=frames[index],next=frames[index+1]||frame
    if(lastEventFrame!==index){
      nextUnits=new Map(next.units.map(u=>[u.id,u]))
      nextShots=new Map(next.shots.map(s=>[s.id,s]))
    }
    const k=clamp((time-frame.time)/Math.max(.001,next.time-frame.time),0,1)
    scene.time=time
    scene.units=frame.units.map(u=>interpolate(u,nextUnits.get(u.id),k))
    for(const u of scene.units)u.target=objects.get(u.targetId)
    scene.player=scene.units.find(u=>u.featured)
    scene.shots=frame.shots.map(s=>{
      const shot=interpolate(s,nextShots.get(s.id),k)
      shot.src=objects.get(s.srcId)
      return shot
    })
    scene.zones=frame.zones.map(z=>interpolate(z,null,0))
    scene.wind=frame.wind
    scene.siege=frame.siege
    scene.echo=frame.echo
    scene.relics.forEach((r,i)=>r.cd=frame.relics[i].cd)
    while(lastEventFrame<index){
      const current=frames[++lastEventFrame]
      for(const e of current.events){
        const src=objects.get(e.src),dst=objects.get(e.dst)
        if(e.src&&!src||e.dst&&!dst)continue
        const event={...e,src,dst}
        arena.event(event)
        if(e.type!=='level'&&e.type!=='spawn')sound.event(event,scene.player)
      }
    }
  }
  function frameCamera(camera,progress,dt){
    const p=scene.player
    const effect=smoothstep(time-best.time,-2.3,.25)
    const weight=effect*.71
    const distance=8.6+framing-1.7*effect
    const a=.39+progress*1.37
    const x=lerp(p.x,best.x,weight)
    const z=lerp(p.z,best.z,weight)
    const smoothing=lastEventFrame===0?1:1-Math.exp(-dt*10)
    look.lerp({x,y:1.3+p.y*(1-weight),z},smoothing)
    const eyeX=clamp(x+side*distance*Math.sin(a),-8.6,8.6)
    const eyeZ=clamp(z+distance*Math.cos(a),-58,58)
    eye.lerp({x:eyeX,y:5.9+p.y*.53+framing*.65+Math.cos(a*1.7),z:eyeZ},smoothing)
    camera.position.copy(eye)
    camera.lookAt(look)
    camera.fov=55+framing*1.45-6*effect
    camera.updateProjectionMatrix()
  }
  function legend(progress){
    ctx.save()
    const scale=canvas.height/768,w=canvas.width/scale
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,w,768)
    ctx.fillStyle='#030b19'
    ctx.fillRect(0,0,w,50)
    ctx.fillRect(0,690,w,78)
    ctx.textAlign='left'
    ctx.fillStyle='#e6cb95'
    ctx.font='bold 16px "Microsoft YaHei",sans-serif'
    ctx.fillText('本 局 高 光　 /　'+roster[scene.player.role].name,34,31)
    ctx.fillStyle='#f9f3dc'
    ctx.font='bold 28px KaiTi,serif'
    ctx.fillText(best.title,34,739)
    ctx.textAlign='right'
    ctx.font='15px "Microsoft YaHei",sans-serif'
    ctx.fillText(clock(time),w-34,31)
    ctx.fillText('空格 / 左键　返回',w-34,737)
    ctx.fillStyle='#74e5ff'
    ctx.fillRect(0,688,w*progress,2)
    ctx.restore()
  }
  return function draw(camera,dt){
    const speed=.38+.62*smoothstep(Math.abs(time-best.time),.08,.74)
    const step=dt*speed
    time=Math.min(end,time+step)
    const progress=(time-start)/Math.max(.001,end-start)
    sample()
    frameCamera(camera,progress,dt)
    arena.update(scene,time,step,camera.position)
    legend(progress)
    return time>=end
  }
}
