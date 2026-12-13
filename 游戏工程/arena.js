import * as T from 'three'
import {createWorld} from './world.js'
import {createActor} from './actors.js'
import {createMagic,spellColor} from './magic-skills.js'
import {createLeviathan} from './leviathan.js'
import {createCrystal} from './crystal.js'
import {createEchoVisual} from './echo-visual.js'
import {group,paint,bake,drum,rod,hoop,jewel,glow,mesh,V} from './shapes.js'

const blue=0x37e4ff,red=0xff325c,hi=0xffdf98,gold=0xb68450,dark=0x203458,slate=0x485d81
const teamColor=t=>t?red:blue
const luminous=c=>paint(c,false)
const ring=new T.RingGeometry(.986,1,96)
const thin=new T.CylinderGeometry(1,1,1,6)
const axis=V(0,1,0), d=V(), pos=V(), tail=V()
function circle(g,r,color,alpha,y=.035,geo=ring){
  const c=mesh(g,geo,new T.MeshBasicMaterial({color,opacity:alpha,side:T.DoubleSide,transparent:true,depthWrite:false}),0,y)
  c.rotation.x=-Math.PI/2
  c.scale.setScalar(r)
  return c
}

function fortress(scene,u){
  const core=u.role==='core', k=core?1.48:1, c=teamColor(u.team), light=luminous(c)
  const root=group(scene,u.x,0,u.z), ruin=group(root), body=group(root)
  const tower=group(body)
  for(const [y,r,b,h,m] of [[.11,1.32,1.54,.22,dark],[.25,1.27,1.31,.11,slate],[.34,1.15,1.24,.08,gold]])drum(ruin,m,y,r*k,b*k,h,12)
  for(let i=0;i<8;i++){
    const s=group(ruin)
    s.rotation.y=i*Math.PI/4
    jewel(s,slate,0,.37,k*.75,.26,.16+(i%3)*.129,.36)
  }
  bake(ruin)
  for(const [y,r,b,h,m] of [[.52,1,1.1,.3,dark],[.68,.96,1,.06,light],[.8,.83,1,.19,gold],[1.12,.53,.86,.53,slate],[1.43,.64,.65,.1,hi]])drum(tower,m,y,r*k,b*k,h,8)
  const mid=core?3.19:4.42
  if(!core){
    drum(tower,dark,2.31,.57,.67,1.74,8)
    drum(tower,light,3.18,.61,.6,.12,8)
    drum(tower,gold,3.38,.78,.59,.28,8)
    drum(tower,slate,3.59,.66,.81,.17,8)
  }
  for(let i=0;i<8;i++){
    const s=group(tower)
    s.rotation.y=i*Math.PI/4
    if(!core){
      jewel(s,slate,0,2.31,.605,.21,1.46,.14)
      jewel(s,gold,0,2.34,.717,.11,.84,.062)
      jewel(s,light,0,2.38,.774,.062,.49,.026)
    }
    if(i%2)continue
    const dist=core?1.19:.67, base=core?1.14:3.34
    rod(s,slate,[0,base,dist*.73],[0,mid-.28,dist*1.3],.345,.21,5)
    rod(s,gold,[0,mid-.45,dist*1.29],[0,mid+1.07,dist*1.15],.24,0,5)
    jewel(s,light,0,mid-.27,dist*1.29+.19,.112,.385,.06)
    jewel(s,hi,0,base,.98*k,.116,.53,.08)
  }
  bake(tower)
  const gem=group(body,0,mid), blades=group(gem)
  const len=core?1.65:1.04
  for(let i=0;i<5;i++){
    const s=group(blades)
    s.rotation.y=i*2*Math.PI/5
    jewel(s,light,0,i%2?.22:-.19,.58*len,.089,.23,.081)
    rod(s,luminous(u.team?0xffbac7:0xc8ffff),[0,len,0],[0,0,len*.48],.016)
    rod(s,light,[0,-len,0],[0,0,len*.48],.02)
  }
  drum(blades,u.team?0xff6180:0x7efaff,len*.5,0,len*.48,len,5)
  drum(blades,u.team?0xe61945:0x009fff,-len*.5,len*.48,0,len,5)
  hoop(blades,hi,len*.6,.035).rotation.z=.36
  hoop(blades,light,len*.65,.016).rotation.z=-.36
  bake(blades)
  glow(gem,c,0,0,0,len*4,.9)
  const zone=circle(body,core?12:14,c,.31,.028,new T.RingGeometry(.993,1,96))
  const line=mesh(body,thin,new T.MeshBasicMaterial({color:c,transparent:true,opacity:.6,depthWrite:false}))
  return {root,update(t){
    body.visible=!u.dead
    if(u.dead)return
    gem.position.y=mid+.11*Math.sin(t*2+u.id)
    blades.rotation.y=t*(core?1:1.48)
    zone.visible=u.team===1&&!u.locked
    line.visible=!!u.target&&!u.target.dead
    if(line.visible){
      const a=u.target
      d.set(a.x-u.x,a.y+a.height*.58-gem.position.y,a.z-u.z)
      line.scale.set(.028,d.length(),.028)
      line.position.set(0,gem.position.y,0).addScaledVector(d,.5)
      line.quaternion.setFromUnitVectors(axis,d.normalize())
      zone.material.opacity=.65+.25*Math.sin(t*19)
    }else zone.material.opacity=.33
  }}
}
function relic(scene,a){
  const root=group(scene,a.x,0,a.z)
  const platform=group(root)
  drum(platform,dark,.05,.98,1.12,.1)
  drum(platform,slate,.13,.84,.97,.08)
  hoop(platform,hi,.81,.018,.18)
  bake(platform)
  const item=group(root)
  hoop(item,luminous(0x31ffc4),.7,.036,.19)
  const cross=group(item,0,1.15)
  const emerald=luminous(0x6bffaf)
  mesh(cross,new T.BoxGeometry(.28,1,.22),emerald)
  mesh(cross,new T.BoxGeometry(1,.28,.22),emerald)
  hoop(cross,luminous(0xabffcf),.65,.021).rotation.x=0
  glow(cross,0x57ffa1,0,0,0,3,.9)
  return {root,update(t){
    item.visible=a.cd<=0
    cross.position.y=1.22+Math.sin(t*2.4)*.13
    cross.rotation.y=Math.sin(t*2)*.56
  }}
}

function precipitation(scene){
  const n=2300, a=new Float32Array(n*3), geo=new T.BufferGeometry()
  const flake=document.createElement('canvas')
  flake.width=flake.height=32
  const ctx=flake.getContext('2d'),soft=ctx.createRadialGradient(16,16,0,16,16,16)
  soft.addColorStop(0,'white')
  soft.addColorStop(.49,'#ffffffdd')
  soft.addColorStop(1,'#ffffff00')
  ctx.fillStyle=soft;ctx.fillRect(0,0,32,32)
  for(let i=0;i<a.length;i+=3){
    a[i]=Math.random()*60-30
    a[i+1]=Math.random()*23
    a[i+2]=Math.random()*140-70
  }
  geo.setAttribute('position',new T.BufferAttribute(a,3))
  const snow=new T.Points(geo,new T.PointsMaterial({map:new T.CanvasTexture(flake),color:0xeaffff,size:.083,opacity:.83,transparent:true,depthWrite:false}))
  snow.frustumCulled=false
  scene.add(snow)
  return (t,dt)=>{
    for(let i=0;i<a.length;i+=3){
      a[i]+=dt*(.84+.51*Math.sin(t+i))
      a[i+1]-=dt*(1.14+i%7*.207)
      if(a[i+1]<0)a[i+1]+=23
      if(a[i]>30)a[i]-=60
    }
    geo.attributes.position.needsUpdate=true
  }
}

export function createArena(scene) {
  const world=createWorld(scene),snow=precipitation(scene)
  const objects=new Map(),pools=new Map()
  const shadowGeo=new T.CircleGeometry(1,20)
  const shadowMat=new T.MeshBasicMaterial({color:0x0b1e40,transparent:true,opacity:.46,depthWrite:false})
  const shieldGeo=new T.IcosahedronGeometry(1,1)
  const shieldMat=[blue,red].map(color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.24,depthWrite:false,wireframe:true}))
  const parts=[],ripples=[],flashes=[]
  const dummy=new T.Object3D(), tint=new T.Color()
  function batch(geometry,max){
    const b=new T.InstancedMesh(geometry,new T.MeshBasicMaterial(),max)
    b.instanceMatrix.setUsage(T.DynamicDrawUsage)
    b.frustumCulled=false
    b.count=0
    scene.add(b)
    return b
  }
  const motes=batch(new T.OctahedronGeometry(),1800)
  const trails=batch(new T.CylinderGeometry(1,0,1,7),500)
  function add(b,color){
    if(b.count>=b.instanceMatrix.count)return
    dummy.updateMatrix()
    b.setMatrixAt(b.count,dummy.matrix)
    b.setColorAt(b.count++,tint.set(color))
  }
  function flash(x,y,z,c,s){
    let f=flashes.find(o=>!o.visible)
    if(!f){f=glow(scene,c,0,0,0,s);flashes.push(f)}
    f.material.color.setHex(c)
    f.position.set(x,y,z)
    f.scale.set(s,s,1)
    f.material.opacity=.95
    f.visible=true
  }
  function burst(x,y,z,c,n,v=1,duration=.41){
    for(let i=0;i<n;i++){
      const l=Math.random()*.65+.35
      parts.push({x,y,z,c:i%4?c:0xffffff,vx:(Math.random()-.5)*10*v,vy:(Math.random()*7-1)*v,vz:(Math.random()-.5)*10*v,
        size:l*.066*v,age:0,duration:duration*l})
    }
  }
  function wave(x,z,c,r,l=.55,y=.07){
    let m=ripples.find(o=>!o.visible)
    if(!m){m=circle(scene,r,c,.8,y,new T.RingGeometry(.94,1,64));ripples.push(m)}
    m.material.color.setHex(c)
    m.position.set(x,y,z)
    m.userData={r,l,age:0}
    m.visible=true
  }
  const magic=createMagic(scene,{wave,flash,burst})
  const whale=createLeviathan(scene)
  const crystal=createCrystal(scene)
  const echo=createEchoVisual(scene)
  function event(e){
    const {x,y,z,type,kind,src,dst}=e
    if(!Number.isFinite(x+z+y))return
    const c=src?.cd?spellColor(src.role):teamColor(src?.team)
    if(type==='wind'){
      if(kind==='impact'||kind==='lift'){
        const impact=kind==='impact'
        wave(x,z,0xffe39a,impact?5.3:3.4,.54)
        wave(x,z,0x80fcff,impact?4.7:2.5,.82)
        burst(x,.3,z,0x85f9ff,impact?92:38,1.65,.75)
        flash(x,.5,z,hi,4.5)
        if(impact)magic.event(e)
      }
    }else if(type==='melee'){
      if(kind==='skill'){
        wave(x,z,c,2.56,.37)
        burst(x,.12,z,c,11,1.27)
      }
    }else if(type==='hit'){
      burst(x,y,z,c,kind==='r'?3:7)
      flash(x,y,z,c,1.6)
    }else if(type==='death'){
      const size=dst.structure?3:dst.hero?1.8:.8
      burst(x,y,z,teamColor(dst.team),Math.floor(25*size),size,.88)
      flash(x,y,z,0xffeebb,size*3.4)
      wave(x,z,teamColor(dst.team),size*1.7)
    }else if(type==='heal'||type==='spawn'){
      wave(x,z,0x4dffac,type==='heal'?5.5:1.4)
      burst(x,.24,z,0x64ffb3,22,1,.74)
    }else if(type==='cast'||type==='combo')magic.event(e)
  }
  function take(key,make){
    if(!pools.has(key))pools.set(key,[])
    const a=pools.get(key).pop()||make()
    a.key=key
    a.root.visible=true
    return a
  }
  function retire(u){
    const a=objects.get(u)
    if(a.key){
      a.root.visible=false
      pools.get(a.key).push(a)
    }else{
      scene.remove(a.root)
      a.root.traverse(o=>{
        if(o.geometry&&o.geometry!==thin&&o.geometry!==ring&&!o.isSprite)o.geometry.dispose()
        if(o.material)o.material.dispose()
      })
    }
    objects.delete(u)
  }
  function actor(u){
    const a=createActor(u.role,u.featured?'featured':u.team)
    scene.add(a.root)
    a.shadow=mesh(a.root,shadowGeo,shadowMat)
    a.shadow.rotation.x=-Math.PI/2
    const r=u.hero?.8:.5
    a.shadow.scale.set(r,r*.77,1)
    a.shield=mesh(a.root,shieldGeo,shieldMat[u.team],0,u.height*.48,0)
    a.shield.scale.set(1.07,u.height*.6,1.07)
    return a
  }
  function reset(){
    magic.reset()
    whale.reset()
    echo.reset()
    crystal.reset()
    for(const u of objects.keys())retire(u)
    parts.length=0
    for(const a of [...flashes,...ripples])a.visible=false
  }
  function update(game,t,dt,camPos){
    world(t,dt,camPos)
    snow(t,dt)
    whale.update(game,t,dt,camPos)
    crystal.update(game,t,dt,camPos)
    echo.update(game,t,dt,camPos)
    const live=new Set([...game.units,...game.relics])
    for(const u of objects.keys())if(!live.has(u))retire(u)
    for(const u of game.units){
      if(u===game.player&&!game.replay)continue
      if(!objects.has(u))objects.set(u,u.structure?fortress(scene,u):take(u.role+(u.featured?'featured':u.team),()=>actor(u)))
      const a=objects.get(u)
      if(u.structure){a.update(t);continue}
      a.root.visible=!u.dead
      if(u.dead)continue
      a.root.position.set(u.x,u.y,u.z)
      a.root.rotation.y=u.yaw
      a.animate(t+u.id*.49,dt,Math.min(1,Math.hypot(u.vx,u.vz)/5),u.attack,u.hurt,false)
      a.shadow.position.y=.032-u.y
      a.shield.visible=u.shield>0
    }
    for(const a of game.relics){
      if(!objects.has(a))objects.set(a,relic(scene,a))
      objects.get(a).update(t)
    }
    motes.count=trails.count=0
    for(const a of game.shots){
      const local=a.src===game.player
      const arrow=local&&a.src.role==='archer'
      const c=local?spellColor(a.src.role):teamColor(a.team)
      const q=a.kind==='q',heavy=a.kind==='tower'||a.kind==='skill'
      const r=(arrow?.059:q?.26:heavy?.205:.115)*(local?Math.min(1,camPos.distanceTo(a)*.23):1)
      const len=arrow?1.63:q?3.3:heavy?2.2:1.45
      d.set(a.vx,a.vy,a.vz).normalize()
      pos.set(a.x,a.y,a.z)
      tail.copy(pos).addScaledVector(d,-len)
      // Offset only the near end of local spell trails to meet the first-person focus.
      // Simulation hit tests still use the ray through the crosshair.
      if(a.src===game.player&&!game.replay){
        const dist=camPos.distanceTo(pos)
        if(dist<.7)continue
        if(dist<8){
          const offset=arrow?-.29:q?-.55:.65
          const a1=Math.max(0,1-dist/5), a2=Math.min(1,Math.max(0,1-(dist-len)/5))
          tail.copy(pos).addScaledVector(d,-Math.min(dist-.65,len))
          const shift=(v,k)=>{
            v.x-=d.z*offset*k
            v.z+=d.x*offset*k
            v.y+=(q?-.06:.28)*k
          }
          shift(pos,a1);shift(tail,a2)
        }
      }
      const beamLen=tail.distanceTo(pos)
      d.subVectors(pos,tail).normalize()
      if(local)magic.projectile(a,pos,d,t)
      dummy.quaternion.setFromUnitVectors(axis,d)
      dummy.position.lerpVectors(pos,tail,.5)
      dummy.scale.set(r,beamLen,r)
      add(trails,c)
      dummy.position.copy(pos)
      dummy.scale.set(r*.81,r*(q?4:2.3),r*.81)
      add(motes,a.team?0xffedd1:0xeeffff)
      if(Math.random()<dt*35)burst(pos.x,pos.y,pos.z,c,q?5:1,.65,.29)
    }
    magic.update(game,t,dt)
    for(let i=parts.length-1;i>=0;i--){
      const p=parts[i]
      p.age+=dt
      if(p.age>p.duration||p.y<0){parts.splice(i,1);continue}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=10*dt
      dummy.position.set(p.x,p.y,p.z)
      dummy.rotation.set(p.age*8,p.y,p.z)
      const s=p.size*(1-p.age/p.duration)
      dummy.scale.set(s,2.35*s,s)
      add(motes,p.c)
    }
    for(const b of [trails,motes]){
      b.instanceMatrix.needsUpdate=true
      if(b.instanceColor)b.instanceColor.needsUpdate=true
    }
    for(const m of ripples){
      if(!m.visible)continue
      const a=m.userData, f=Math.min(1,(a.age+=dt)/a.l)
      m.scale.setScalar(a.r*(1-(1-f)**2))
      m.material.opacity=.88*(1-f)
      m.visible=f<1
    }
    for(const f of flashes)if(f.visible){
      f.material.opacity*=Math.exp(-dt*12)
      f.visible=f.material.opacity>.04
    }
  }
  return {update,event,reset,flyby:whale.flyby}
}
