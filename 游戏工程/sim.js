import {SiegeObjective} from './objectives.js'
import {TimeEcho} from './echo.js'
import {Slipstream} from './wind.js'

// Coordinates are in metres, +Z is home for team 0. Time is in seconds.
export const COOLDOWNS = { q: 4, w: 11, e: 5, r: 28, fire: .24 }
export const HERO_COOLDOWNS = {
  mage: COOLDOWNS,
  knight: { q: 4, w: 10, e: 6, r: 24, fire: .42 },
  archer: { q: 5, w: 10, e: 6, r: 26, fire: .34 },
  guardian: { q: 5, w: 11, e: 7, r: 27, fire: .56 },
  rogue: { q: 4, w: 9, e: 6, r: 23, fire: .23 }
}
const playerStats = {
  mage:     { speed:7.5, range:32,  damage:59 },
  knight:   { speed:7.8, range:4,   damage:122 },
  archer:   { speed:7.5, range:39,  damage:88 },
  guardian: { speed:6.9, range:4.5, damage:156 },
  rogue:    { speed:8.5, range:3.5, damage:79 }
}
// All persistent effects have an explicit lifetime. The knight's warning
// circle is a single delayed hit, the other four effects pulse immediately.
const ultimates = {
  mage:     { radius:7,   duration:3.2, interval:.4, damage:61, range:29 },
  knight:   { radius:6.5, duration:.75, interval:1,  damage:435, range:8, delay:.4 },
  archer:   { radius:7.5, duration:3.6, interval:.4, damage:53, range:34 },
  guardian: { radius:7,   duration:3,   interval:.5, damage:62, range:0 },
  rogue:    { radius:6,   duration:1.6, interval:.2, damage:71, range:0 }
}

const kits = {
  mage:     { hp: 1050, speed: 6.5, range: 14,  dmg: 64,  period: .93, radius: .51, height: 2.2 },
  knight:   { hp: 1390, speed: 6.3, range: 1.8, dmg: 94,  period: .93, radius: .62, height: 2.2 },
  archer:   { hp: 940,  speed: 6.4, range: 16,  dmg: 53,  period: .67, radius: .48, height: 2.2 },
  guardian: { hp: 1740, speed: 5.9, range: 2,   dmg: 92,  period: 1.1, radius: .71, height: 2.6 },
  rogue:    { hp: 1070, speed: 7.6, range: 1.6, dmg: 64,  period: .57, radius: .49, height: 2.2 },
  minion:   { hp: 350,  speed: 4.6, range: 1.2, dmg: 29,  period: 1,   radius: .43, height: 1.25 },
  caster:   { hp: 247,  speed: 4.6, range: 9,   dmg: 27,  period: 1.2, radius: .41, height: 1.45 },
  tower:    { hp: 4800, speed: 0,   range: 14,  dmg: 227, period: .94, radius: 1.42, height: 6 },
  core:     { hp: 6800, speed: 0,   range: 12,  dmg: 185, period: .94, radius: 2.25, height: 5.2 }
}
const heroes = ['mage','knight','archer','guardian','rogue']
const titles = [['霜语','凛锋','逐风','岩盾','暮刃'], ['赤炎','烬卫','弦月','铁壁','夜行']]
const names = { tower:'守望塔', core:'星核', minion:'雪卫', caster:'符师' }
const lanes = [-2.9, -3.8, 3.2, 1.6, -6.2]
const sq = n => n*n
const clamp = (n,min,max) => Math.max(min,Math.min(max,n))
const d2 = (a,b) => sq(a.x-b.x) + sq(a.z-b.z)
const withinCombatHeight = (unit,y) => unit.y<=y+2.8 && y<=unit.y+unit.height+1.25
const home = team => team === 0 ? 1 : -1
const face = (dx,dz) => Math.atan2(-dx,-dz)
const tickDown = (n,dt) => n<=dt+1e-9 ? 0 : n-dt

export class Game {
  constructor(seed = Math.random() * 0xffffffff, role = 'mage', mode = 'classic') {
    this.mode=mode
    if(mode==='rift'){
      this.siege=new SiegeObjective()
      this.echo=new TimeEcho()
      this.wind=new Slipstream()
    }
    this.seed = seed >>> 0
    this.time = 0
    this.uid = 0
    this.units = []
    this.shots = []
    this.zones = []
    this.relics = []
    this.events = []
    this.score = [0,0]
    this.winner = null
    this.nextWave = 8
    const allies = [...heroes]
    const slot = heroes.indexOf(role)
    if (slot > 0) {
      allies[0] = role
      allies[slot] = 'mage'
    }
    for (let team=0; team<2; team++) {
      const h = home(team)
      const roster = team === 0 ? allies : heroes
      for (let i=0; i<heroes.length; i++) {
        this.add(roster[i], team, lanes[i]*h, [26,20,22,19,21][i]*h)
      }
      this.add('tower',team,0,18*h)
      this.add('tower',team,0,38*h)
      this.add('core',team,0,55*h)
      for (const x of [-7.7,7.7]) this.relics.push({ x, z:12.5*h, cd:0 })
    }
    this.structures = this.units.filter(u=>u.structure)
    this.heroes = this.units.filter(u=>u.hero)
    this.player = this.heroes[0]
    this.player.cd = {q:0,w:0,e:0,r:0,fire:0}
    this.player.points = 0
    this.player.perks = [0,0,0]
    this.player.range = playerStats[this.player.role].range
    this.player.buff = 0
    this.player.counterReady = false
    this.player.stage = 0
    this.player.chainTime = 0
    this.wave(14)
    this.updateTowers()
  }

  random() {
    this.seed = (Math.imul(this.seed,1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  add(role,team,x,z) {
    const k = kits[role], index = heroes.indexOf(role)
    const u = {
      id: ++this.uid, role, team, name: names[role] || titles[team][index],
      x, y:0, z, vx:0, vy:0, vz:0, yaw:team ? Math.PI : 0,
      hero:index>=0, structure:!k.speed, radius:k.radius, height:k.height,
      lane:x, hp:k.hp, maxHp:k.hp, shield:0, shieldTime:0,
      level:1, xp:0, nextXp:100, kills:0, deaths:0, assists:0,
      dead:false, respawn:0, attack:0, hurt:0, slow:0, mark:0, stun:0, lastHit:-10, hits:new Map(),
      ready:0, power:1, special:1+this.random()*3, healMode:false,
      target:null, locked:false, fortified:false, aggroUntil:0
    }
    this.units.push(u)
    return u
  }

  wave(start) {
    // Stronger late waves can close out even a stalemate.
    const strength = 1 + Math.min(2.4, this.time*.0017 + Math.max(0,this.time-150)*.009)
    for (let team=0; team<2; team++) {
      for (const [x,z] of [[-3,0],[.7,0],[3,0],[-2,2],[2,2]]) {
        const u = this.add(z?'caster':'minion',team,x*home(team),(start+z)*home(team))
        u.hp = u.maxHp = Math.round(u.hp * strength)
        u.power = strength
      }
    }
  }

  emit(type,src,dst,kind,amount=0,x=dst.x,y=dst.y+dst.height*.55,z=dst.z) {
    this.events.push({type,src,dst,x,y,z,kind,amount})
  }
  drainEvents() {
    const events = this.events
    this.events = []
    return events
  }

  get cooldowns() {
    const factor = .85 ** this.player.perks[2]
    const {q,w,e,r,fire} = HERO_COOLDOWNS[this.player.role]
    const rapid = this.player.role==='archer' && this.player.buff>0
    return {q:q*factor,w:w*factor,e:e*factor,r:r*factor,fire:rapid ? fire*.52 : fire}
  }

  upgrade(i) {
    const p=this.player
    if (this.winner!==null || !p.points || !Number.isInteger(i) || i<0 || i>=p.perks.length) return false
    p.points--
    p.perks[i]++
    if (i===1) {
      p.maxHp+=200
      if (!p.dead) p.hp+=200
    } else if (i===2) {
      // Keep the same fraction of progress for spells already cooling down.
      for (const k of ['q','w','e','r']) p.cd[k]*=.85
    }
    return true
  }

  gain(u,xp) {
    if (u.level >= 10) return
    u.xp += xp
    if (u.xp < u.nextXp) return
    u.xp -= u.nextXp
    u.level++
    if (u===this.player && u.level%3===0) u.points++
    u.nextXp += 24
    if (u.level === 10) u.xp = u.nextXp
    u.power += .085
    const extra = Math.round(kits[u.role].hp * .065)
    u.maxHp += extra
    if (!u.dead) u.hp = Math.min(u.maxHp,u.hp+extra*2)
    this.emit('level',u,u,'level',u.level)
  }

  damage(src,dst,base,kind) {
    if (dst.dead || dst.locked || this.winner !== null) return
    if (dst===this.player && dst.role==='knight' && dst.buff>0) {
      if (dst.counterReady) {
        dst.counterReady = false
        this.combo(dst,'w','招架反击')
        this.areaHit(dst,5.5,'w',185)
      }
      return
    }
    let dmg = src===this.player ? base * (1.15 ** src.perks[0]) : base
    if (dst.structure) {
      dmg *= src.hero ? .5 : 1.55
      // Both sides gain siege pressure after the third minute.
      dmg *= 1 + clamp((this.time-180)/105,0,1.6)
      if (dst.role==='core') dmg *= 1.35
      if (dst.fortified) dmg *= .1
    }
    if (src.hero && dst.hero) {
      dst.hits.set(src,this.time)
      for (const t of this.structures) {
        if (!t.dead && t.team===dst.team && d2(t,src)<sq(kits[t.role].range) && d2(t,dst)<225 &&
            this.time >= t.aggroUntil && !src.dead) {
          t.target = src
          t.aggroUntil = this.time+2.3
        }
      }
    }
    dmg = Math.min(dst.hp+dst.shield,Math.max(1, Math.round(dmg)))
    const absorbed = Math.min(dst.shield,dmg)
    dst.shield -= absorbed
    dst.hp = Math.max(0,dst.hp+absorbed-dmg)
    if (dst.hp<.0001) dst.hp=0
    dst.hurt = 1
    dst.lastHit = this.time
    this.emit('hit',src,dst,kind,dmg)
    if (dst.hp>0) return
    dst.dead = true
    dst.shield = dst.slow = dst.vx = dst.vz = dst.vy = 0
    dst.stun = dst.mark = 0
    if (dst===this.player) {
      this.wind?.stop()
      dst.buff = dst.stage = dst.chainTime = 0
      dst.counterReady = false
    }
    dst.deaths++
    let killer = src
    if (dst.hero) {
      dst.respawn = Math.min(21, 5+Math.floor(this.time/19))
      this.score[src.team]++
      // Credit the last participating hero for a tower or minion finish.
      let last = this.time-7
      if (!src.hero) {
        for (const [u,at] of dst.hits) if (at>=last) { killer=u; last=at }
      }
      killer.kills++
      if (killer.hero) this.gain(killer,55)
      for (const [u,at] of dst.hits) {
        if (u!==killer && this.time-at<7) {
          u.assists++
          this.gain(u,30)
        }
      }
      dst.hits.clear()
    } else if (dst.structure) {
      dst.target = null
      if (dst.role==='core') this.winner = src.team
      for (const u of this.heroes) if (u.team===src.team) this.gain(u,46)
      this.updateTowers()
    } else {
      dst.respawn = .48 // short death animation, then remove
      for (const u of this.heroes) {
        if (u.team===src.team && !u.dead && d2(u,dst)<484) this.gain(u,src===u?12:5)
      }
    }
    this.emit('death',killer,dst,kind)
  }

  revive(u) {
    u.dead = false
    u.hp = u.maxHp
    u.vx = u.vy = u.vz = u.y = u.hurt = u.attack = 0
    u.x = u.lane
    u.z = home(u.team)*49
    u.yaw = u.team ? Math.PI : 0
    u.healMode = false
    this.emit('spawn',u,u,'spawn')
  }

  updateTowers() {
    for (const t of this.structures) {
      if (t.dead) continue
      t.locked = this.structures.some(a => !a.dead && a.team===t.team && Math.abs(a.z)<Math.abs(t.z))
      t.fortified = !t.locked && !this.siege?.exposed(t) && !this.units.some(a => !a.dead && a.team!==t.team && !a.hero &&
        !a.structure && d2(t,a)<sq(kits[t.role].range+1))
    }
  }

  tower(t) {
    const k = kits[t.role], range2 = sq(k.range)
    if (t.target && (t.target.dead || d2(t.target,t)>range2 ||
        (t.target.hero && !t.fortified && this.time>=t.aggroUntil))) t.target=null
    if (!t.target) {
      let best = Infinity
      for (const v of this.units) {
        if (v.team===t.team || v.structure || v.dead || d2(v,t)>range2) continue
        const weight = d2(v,t) + (v.hero?300:0)
        if (weight<best) { best=weight; t.target=v }
      }
    }
    if (t.target && t.ready<=0) {
      this.launch(t,t.target,'tower',k.dmg,29)
      t.ready = k.period
      t.attack = 1
    }
  }

  projectile(src,kind,dmg,x,y,z,dx,dy,dz,speed,range,target=null) {
    const f = speed/Math.max(.001,Math.hypot(dx,dy,dz))
    const pierces = kind==='q' && src.role!=='archer'
    this.shots.push({id:++this.uid,team:src.team,src,kind,dmg,x,y,z,vx:dx*f,vy:dy*f,vz:dz*f,
      life:range/speed, target, hit:pierces ? new Set() : null})
  }

  launch(u,v,kind,dmg,speed) {
    const y = u.structure ? u.height*.67 : u.y+u.height*.66
    const lead = u.structure ? 0 : Math.sqrt(d2(u,v))*.58/speed
    this.projectile(u,kind,dmg,u.x,y,u.z,v.x+v.vx*lead-u.x,v.y+v.height*.53-y,
      v.z+v.vz*lead-u.z,speed,23,u.structure?v:null)
  }

  // Sweep the segment so the fastest lance cannot skip over a target at low fps.
  moveShot(s,dt) {
    dt = Math.min(dt,s.life)
    s.life -= dt
    if (s.target) {
      if (s.target.dead) return false
      const {x,y,z,height} = s.target
      const f = 29/Math.max(.001,Math.hypot(x-s.x,y+height*.53-s.y,z-s.z))
      s.vx=(x-s.x)*f
      s.vy=(y+height*.53-s.y)*f
      s.vz=(z-s.z)*f
    }
    const dx=s.vx*dt, dy=s.vy*dt, dz=s.vz*dt
    const len2=Math.max(.00000001,dx*dx+dz*dz)
    const radius = s.hit ? .58 : s.src===this.player ? .22 : .16
    let first = null, at = 2
    for (const v of this.units) {
      if (v.dead || v.team===s.team || (s.target && s.target!==v) || s.hit?.has(v)) continue
      const a=v.x-s.x, b=v.z-s.z
      const h=clamp((dx*a+dz*b)/len2,0,1)
      const y=s.y+h*dy-v.y
      if (y < -radius || y>v.height+radius || sq(a-dx*h)+sq(b-dz*h)>sq(v.radius+radius)) continue
      if (s.hit && !v.structure) {
        s.hit.add(v)
        this.playerHit(v,s.kind,s.dmg)
        this.emit('impact',s.src,v,s.kind)
      } else if (h < at) { at=h; first=v }
    }
    const f=first ? at : 1
    s.x+=dx*f
    s.y+=dy*f
    s.z+=dz*f
    if (first) {
      if (s.src===this.player) this.playerHit(first,s.kind,s.dmg)
      else this.damage(s.src,first,s.dmg,s.kind)
      if (s.kind==='skill' && s.src.role==='mage') {
        for (const v of this.units) {
          if (v!==first && v.team!==s.team && !v.dead && !v.structure && d2(v,first)<9)
            this.damage(s.src,v,s.dmg*.65,'skill')
        }
      }
      this.emit('impact',s.src,first,s.kind,0,s.x,s.y,s.z)
    }
    return !first && s.life>0 && s.y>0 && Math.abs(s.x)<11 && Math.abs(s.z)<62
  }

  // A little angular leeway at long range. Do not snap up or down if a floor
  // cast was deliberate. A ray already inside the target keeps its direction.
  aim(yaw,pitch,range) {
    const p=this.player, dx=-Math.sin(yaw), dz=-Math.cos(yaw), dy=Math.tan(pitch)
    let best = range+1, target = null
    for (const u of this.units) {
      if (u.dead || u.team===p.team) continue
      const a=u.x-p.x, b=u.z-p.z
      const along = a*dx+b*dz
      if (along<.02 || along>range || along>=best) continue
      const side = Math.abs(a*dz-b*dx)
      const h = p.y+1.8+along*dy-u.y
      if (h<-.3 || h>u.height+.75+along*.025 || side>u.radius+.24+along*.022) continue
      target = u
      best = along
    }
    return target
  }

  aimGround(yaw=this.player.yaw,pitch=0,range=29) {
    const p=this.player
    const target=this.aim(yaw,pitch,range)
    const dist = target ? Math.sqrt(d2(p,target)) : pitch<-.06 ? -(1.8+p.y)/Math.tan(pitch) : 22
    const len=clamp(dist,1,range)
    return {x:clamp(p.x-Math.sin(yaw)*len,-10,10),z:clamp(p.z-Math.cos(yaw)*len,-60,60)}
  }

  combo(dst,kind,text) {
    this.events.push({type:'combo',kind,text,src:this.player,dst,
      x:dst.x,y:dst.y+dst.height*.55,z:dst.z})
  }

  // Only the local player's attacks can apply and consume their combo marks.
  // Buildings still take base damage according to the ordinary siege rules.
  playerHit(target,kind,damage) {
    const p=this.player
    if (target.dead || target.locked || this.winner!==null) return
    let bonus=0
    let combo=''
    if (!target.structure) {
      const marked=target.mark>0
      switch (p.role) {
        case 'mage':
          if (kind==='q') {
            target.slow=Math.max(target.slow,1.8)
            target.mark=3
          }
          if (kind==='r') target.slow=Math.max(target.slow,.8)
          if (marked && (kind==='fire' || kind==='r')) {
            combo='寒印碎裂'
            bonus=106
            target.stun=Math.max(target.stun,.78)
          }
          break
        case 'knight':
          if (kind==='q') {
            target.mark=3
            target.vy=8
            target.stun=Math.max(target.stun,.8)
          }
          if (marked && kind==='r') {
            combo='凌空裁决'
            bonus=220
          }
          break
        case 'archer':
          if (kind==='q') target.mark=4
          if (marked && (kind==='fire' || kind==='r')) {
            combo='风痕引爆'
            bonus=126
          }
          break
        case 'guardian':
          if (kind==='e') {
            target.stun=Math.max(target.stun,.92)
            target.mark=3
          }
          if (kind==='r') target.mark=3
          if (kind==='q') {
            target.slow=Math.max(target.slow,2)
            if (marked) {
              combo='岩甲崩裂'
              bonus=170
            }
          }
          break
        case 'rogue':
          if (kind==='q' || kind==='w') target.mark=4
          if (marked && (kind==='e' || kind==='r')) {
            combo='噬影回生'
            bonus=145
            if (!p.dead) p.hp=Math.min(p.maxHp,p.hp+Math.round(60*p.power))
          }
          break
      }
      if (combo) {
        target.mark=0
        this.combo(target,kind,combo)
      }
    }
    this.damage(p,target,damage+bonus*p.power,kind)
  }

  areaHit(center,radius,kind,damage,coneCos=-1) {
    const p=this.player
    for (const v of this.units) {
      if (v.team===p.team || v.dead || v.locked) continue
      if (!withinCombatHeight(v,center.y ?? 0)) continue
      const distance=d2(center,v)
      if (distance>sq(radius+v.radius)) continue
      if (coneCos>-1) {
        const forward=-(v.x-center.x)*Math.sin(p.yaw)-(v.z-center.z)*Math.cos(p.yaw)
        if (forward<coneCos*Math.sqrt(distance)) continue
      }
      this.playerHit(v,kind,damage*p.power)
    }
  }

  // Project each enemy onto the actual travelled segment, including its ends.
  // The same sweep handles a shockwave and a movement-based slash.
  lineHit(event,width,damage) {
    const {x,y,z,tx,tz,kind}=event
    const dx=tx-x, dz=tz-z
    const lengthSq=Math.max(.00001,dx*dx+dz*dz)
    for (const v of this.units) {
      if (v.team===this.player.team || v.dead || v.locked) continue
      if (!withinCombatHeight(v,y)) continue
      const f=clamp(((v.x-x)*dx+(v.z-z)*dz)/lengthSq,0,1)
      const offsetSq=sq(v.x-x-dx*f)+sq(v.z-z-dz*f)
      if (offsetSq<=sq(width+v.radius)) this.playerHit(v,kind,damage*this.player.power)
    }
  }

  shoot(event,pitch,range,speed,damage,count=1) {
    const p=this.player, t=this.aim(p.yaw,pitch,range)
    let dx=-Math.sin(p.yaw), dz=-Math.cos(p.yaw), dy=Math.tan(pitch)
    let distance=range
    if (t) {
      distance=Math.max(.01,Math.sqrt(d2(p,t)))
      const side=(t.x-p.x)*dz-(t.z-p.z)*dx
      if (Math.abs(side)>t.radius*.7) {
        dx=(t.x-p.x)/distance
        dz=(t.z-p.z)/distance
      }
      const height=clamp(p.y+1.8+dy*distance-t.y,t.height*.32,t.height*.8)
      dy=(height+t.y-p.y-1.6)/distance
    }
    event.y=p.y+1.6
    event.tx=p.x+dx*distance
    event.ty=event.y+dy*distance
    event.tz=p.z+dz*distance
    for (let i=0;i<count;i++) {
      const a=(i-(count-1)/2)*.12
      const vx=dx*Math.cos(a)-dz*Math.sin(a)
      const vz=dz*Math.cos(a)+dx*Math.sin(a)
      this.projectile(p,event.kind,damage*p.power,p.x,event.y,p.z,vx,dy,vz,speed,range)
    }
    p.attack=1
  }

  primary(event,pitch) {
    const p=this.player, stats=playerStats[p.role]
    if (p.role==='mage' || p.role==='archer') {
      const speed=p.role==='archer' ? 72 : 47
      this.shoot(event,pitch,p.range,speed,stats.damage)
      return
    }
    let damage=stats.damage
    if (p.role==='knight') {
      p.stage=p.chainTime>0 ? p.stage%3+1 : 1
      p.chainTime=1.25
      event.stage=p.stage
      if (p.stage===3) damage+=80
    }
    event.radius=p.range
    event.tx=p.x-Math.sin(p.yaw)*p.range
    event.tz=p.z-Math.cos(p.yaw)*p.range
    event.ty=event.y=p.y+1.25
    p.attack=1
    this.areaHit(p,p.range,'fire',damage,p.role==='rogue' ? .55 : .32)
  }

  firstSkill(event,pitch) {
    const p=this.player
    switch (p.role) {
      case 'mage':
        this.shoot(event,pitch,38,61,222)
        break
      case 'archer':
        this.shoot(event,pitch,35,62,74,5)
        break
      case 'rogue':
        this.shoot(event,pitch,26,55,155)
        break
      case 'knight':
        event.radius=5.5
        event.tx=p.x-Math.sin(p.yaw)*event.radius
        event.tz=p.z-Math.cos(p.yaw)*event.radius
        this.areaHit(p,event.radius,'q',220,.15)
        break
      case 'guardian':
        event.radius=2.1
        event.tx=p.x-Math.sin(p.yaw)*12
        event.tz=p.z-Math.cos(p.yaw)*12
        this.lineHit(event,event.radius,205)
        break
    }
  }

  secondSkill(event) {
    const p=this.player
    if (p.role==='knight') {
      p.counterReady=true
      p.buff=1.6
      event.radius=5.5
    } else if (p.role==='archer') {
      p.buff=4
      p.cd.fire=0
    } else if (p.role==='rogue') {
      p.buff=3
      event.radius=5.5
      this.areaHit(p,event.radius,'w',128)
    } else {
      const guardian=p.role==='guardian'
      const selfShield=guardian ? 460 : 320
      const allyShield=guardian ? 255 : 195
      event.radius=9
      for (const u of this.heroes) {
        if (u.dead || u.team!==p.team || d2(u,p)>sq(event.radius)) continue
        const shield=Math.round((u===p ? selfShield : allyShield)*p.power)
        u.shield=Math.max(u.shield,shield)
        u.shieldTime=Math.max(u.shieldTime,guardian ? 5 : 4)
      }
    }
  }

  dash(event,dx,dz) {
    const p=this.player
    let ax=-Math.sin(p.yaw), az=-Math.cos(p.yaw)
    let length=7
    if (p.role==='mage') {
      const magnitude=Math.hypot(dx,dz)
      if (magnitude>.02) {
        ax=dx/magnitude
        az=dz/magnitude
      }
    } else if (p.role==='archer') {
      ax=-ax
      az=-az
      length=6
      p.vy=Math.max(p.vy,5.8)
    } else {
      if (p.role==='knight') length=8
      if (p.role==='rogue') length=9
      // Land facing the first enemy hero in the path so the follow-up is aimable.
      for (const v of this.heroes) {
        if (v.team===p.team || v.dead || !withinCombatHeight(v,p.y)) continue
        const side=Math.abs((v.x-p.x)*az-(v.z-p.z)*ax)
        const forward=(v.x-p.x)*ax+(v.z-p.z)*az
        if (forward>0 && forward<=length+1.5 && side<1.4) {
          length=Math.max(0,forward-1.5)
        }
      }
    }
    const steps=Math.ceil(length/.5)
    for (let i=0;i<steps;i++) {
      p.x+=ax*length/steps
      p.z+=az*length/steps
      this.bounds(p)
    }
    p.slow=0
    event.tx=p.x
    event.tz=p.z
    if (p.role==='mage' || p.role==='archer') return
    event.radius=p.role==='guardian' ? 2.3 : 1.8
    const damage={knight:167,guardian:153,rogue:196}
    this.lineHit(event,event.radius,damage[p.role])
  }

  ultimate(event,pitch) {
    const p=this.player, spec=ultimates[p.role]
    const center=spec.range>0 ? this.aimGround(p.yaw,pitch,spec.range) : p
    event.x=event.tx=center.x
    event.z=event.tz=center.z
    event.y=event.ty=0
    event.radius=spec.radius
    this.zones.push({
      id:++this.uid,team:p.team,role:p.role,kind:'r',x:center.x,z:center.z,
      radius:spec.radius,duration:spec.duration,life:spec.duration,tick:spec.delay||0,
      captives:p.role==='guardian' ? new Set() : null
    })
  }

  control(dt,input) {
    const p=this.player
    p.yaw=input.yaw ?? p.yaw
    const pitch=input.pitch || 0, c=Math.cos(p.yaw), s=Math.sin(p.yaw)
    const f=input.forward || 0, r=input.right || 0
    const len=Math.max(1,Math.hypot(f,r)), dx=(r*c-f*s)/len, dz=(-f*c-r*s)/len
    const haste=p.buff>0 && (p.role==='rogue' || p.role==='archer')
    const canAct=p.stun<=0
    const speed=canAct ? playerStats[p.role].speed*(p.slow>0 ? .66 : 1)*(haste ? 1.32 : 1) : 0
    p.vx=dx*speed
    p.vz=dz*speed
    if(this.wind?.control(this,dt,pitch,canAct))return
    if(!this.wind?.flying){
      if (canAct && input.jump && p.y<=0) p.vy=8
      p.vy -= 21*dt
      p.y = Math.max(0,p.y+p.vy*dt)
      if (p.y===0) p.vy=0
    }
    if(!canAct)return
    for (const kind of ['e','w','q','r','fire']) {
      if(p.y>2.8 && p.range<5 && (kind==='fire'||kind==='e'))continue
      if (!input[kind] || p.cd[kind]>0 || this.winner!==null) continue
      p.cd[kind] = this.cooldowns[kind]
      const event={type:'cast',kind,src:p,dst:p,amount:0,yaw:p.yaw,
        x:p.x,y:p.y,z:p.z,tx:p.x,ty:p.y,tz:p.z,radius:0}
      this.events.push(event)
      switch (kind) {
        case 'fire': this.primary(event,pitch); break
        case 'q': this.firstSkill(event,pitch); break
        case 'w': this.secondSkill(event); break
        case 'e': this.dash(event,dx,dz); break
        case 'r': this.ultimate(event,pitch); break
      }
    }
  }

  prison(area) {
    for (const v of this.units) {
      if (v.team===area.team || v.dead || v.structure) continue
      if (!withinCombatHeight(v,0)) {
        area.captives.delete(v)
        continue
      }
      const reach=area.radius-v.radius
      const distance=Math.sqrt(d2(area,v))
      if (distance<=reach) {
        area.captives.add(v)
      } else if (area.captives.has(v)) {
        v.x=area.x+(v.x-area.x)*reach/distance
        v.z=area.z+(v.z-area.z)*reach/distance
        this.bounds(v)
      }
    }
  }

  storm(area,dt) {
    const spec=ultimates[area.role]
    if (area.role==='rogue') {
      if (this.player.dead) return false
      area.x=this.player.x
      area.z=this.player.z
    }
    area.life=tickDown(area.life,dt)
    if (!area.life) return false
    if (area.captives) this.prison(area)
    area.tick-=dt
    if (area.tick<=1e-9) {
      area.tick+=spec.interval
      this.areaHit(area,area.radius,'r',spec.damage)
    }
    return true
  }

  botAttack(u,v) {
    const k=kits[u.role], empowered=u.hero && !v.structure && u.special<=0
    u.attack=1
    u.ready=k.period
    if (empowered) u.special=4+this.random()*2
    const dmg=k.dmg*u.power*(empowered?2.15:1)
    if (k.range>4) {
      this.launch(u,v,empowered?'skill':'bolt',dmg,u.role==='archer'?29:22)
    } else {
      this.emit('melee',u,v,empowered?'skill':'melee')
      this.damage(u,v,dmg,empowered?'skill':'melee')
      if (u.dead || (v===this.player && v.role==='knight' && v.buff>0)) return
      if (empowered) {
        if (u.role==='guardian') v.slow=Math.max(v.slow,1.2)
        if (u.role==='knight') {
          u.shield=Math.max(u.shield,Math.round(147*u.power))
          u.shieldTime=Math.max(u.shieldTime,2)
        }
        for (const other of this.units) {
          if (other.team!==u.team && !other.structure && !other.dead && other!==v && d2(other,v)<6.25) {
            if (u.role==='guardian') other.slow=Math.max(other.slow,.85)
            this.damage(u,other,dmg*.45,'skill')
          }
        }
      }
    }
  }

  bot(u,dt) {
    const k=kits[u.role], sign=home(u.team)
    const hp=u.hp/u.maxHp
    if (u.hero) {
      if (hp<.19) u.healMode=true
      if (hp>.68) u.healMode=false
    }
    let tx=u.lane*.85, tz=-55*sign
    let focus=null, best=Infinity
    let danger=null, line=null
    for (const v of this.units) {
      if (v.dead || u.team===v.team || v.locked) continue
      if (k.range<=4 && !withinCombatHeight(v,u.y))continue
      const dist2=d2(u,v)
      if (v.structure) {
        line=v
        if (u.hero && dist2<sq(kits[v.role].range+2) && (v.fortified || v.target===u)) danger=v
      }
      if (dist2 > (u.hero?400:144)) continue
      const dist=Math.sqrt(dist2)-v.radius
      let weight=dist
      if (u.hero && v.hero) {
        weight -= u.role==='rogue' ? 7 : 1.8
        if (u.role==='rogue' && (v.role==='mage' || v.role==='archer')) weight-=7
        weight -= (1-v.hp/v.maxHp)*3
      }
      if (v.structure) {
        if (u.hero && v.fortified) weight+=8
        else weight-=2
      }
      if (weight<best) { best=weight; focus=v }
    }
    if (focus) {
      tx=focus.x
      tz=focus.z
    } else if (line) {
      tx+=clamp((30-Math.abs(line.z-u.z))/20,0,1)*(line.x-tx)
      tz=line.z
    }
    let dx=tx-u.x, dz=tz-u.z, dist=Math.max(.001,Math.hypot(dx,dz))
    let mx=dx/dist, mz=dz/dist
    const ranged=k.range>4
    if (focus) {
      const gap=dist-focus.radius
      if (gap<=k.range && u.ready<=0) this.botAttack(u,focus)
      if (gap<k.range*.9) {
        const back=(ranged && u.hero && !focus.structure && gap<k.range*.5) ? -.68 : 0
        mx*=back
        mz*=back
      }
      if (u.hero && ranged && gap<=k.range) {
        mx+=Math.sin(this.time*2+u.id)*.47
        if (Math.abs(u.x)>8) mx-=Math.sign(u.x)*.6
      }
    }
    if (danger && !u.healMode) {
      mx=clamp((u.lane-u.x)*.2,-.5,.5)
      mz=sign*(d2(u,danger)<sq(kits[danger.role].range+.5)?1:0)
    }
    const objective=u.hero && this.siege?.focus(u)
    if(objective && !u.healMode && hp>.23){
      const dx=objective.x+u.lane*.32-u.x
      const dz=objective.z-u.z
      const distance=Math.hypot(dx,dz)
      // Keep fighting at close range. Ranged heroes also need to step into the circle.
      const inCircle=distance<(ranged?3.4:2.5)
      if(!inCircle && !(danger && danger.target===u && hp<.47)){
        mx=dx/distance
        mz=dz/distance
      }else if(inCircle&&ranged&&!objective.structure){
        mx*=.2
        mz*=.2
      }
    }
    if (u.hero && (u.healMode || hp<.52)) {
      let relic=null, best=u.healMode ? 841 : 72
      for (const r of this.relics) {
        if (r.cd>0 || sign*r.z<sign*u.z-4 || d2(u,r)>best) continue
        best=d2(u,r)
        relic=r
      }
      if (u.healMode || relic) {
        dx=(relic?relic.x:u.lane)-u.x
        dz=(relic?relic.z:51*sign)-u.z
        const len=Math.max(1,Math.hypot(dx,dz))
        mx=dx/len
        mz=dz/len
      }
    }
    // Route around friendly buildings instead of piling into the central tower.
    for (const t of this.structures) {
      if (t.dead || t.team!==u.team || (t.z-u.z)*mz<=0) continue
      const side=u.x-t.x, width=t.radius+u.radius+.3
      if (Math.abs(side)<width && Math.abs(t.z-u.z)<width+2) {
        mx=Math.sign(side || u.lane || 1)
        mz*=.6
      }
    }
    const dash=u.role==='rogue' && focus?.hero && !u.healMode && !danger && u.special<=0 && dist<8
    const speed=(dash?15:k.speed)*(u.slow>0 ? .63 : 1)/Math.max(1,Math.hypot(mx,mz))
    const ease=1-Math.exp(-dt*12)
    u.vx+=(mx*speed-u.vx)*ease
    u.vz+=(mz*speed-u.vz)*ease
    if (focus && !u.healMode) u.yaw=face(dx,dz)
    else if (Math.hypot(u.vx,u.vz)>.1) u.yaw=face(u.vx,u.vz)
  }

  bounds(u) {
    for (const t of this.structures) {
      if (t.dead) continue
      const minDist=t.radius+u.radius, dist2=d2(u,t)
      if (dist2>=sq(minDist)) continue
      const factor=minDist/Math.sqrt(dist2 || .01)
      u.x=t.x+(dist2?u.x-t.x:.1)*factor
      u.z=t.z+(u.z-t.z)*factor
    }
    u.x=clamp(u.x,-10+u.radius,10-u.radius)
    u.z=clamp(u.z,-60+u.radius,60-u.radius)
  }

  move(dt) {
    for (let i=0;i<this.units.length;i++) {
      const u=this.units[i]
      if (u.dead || u.structure) continue
      u.x+=u.vx*dt
      u.z+=u.vz*dt
      for (let j=0;j<i;j++) {
        const v=this.units[j]
        if (v.dead || v.structure) continue
        if (Math.abs(v.y-u.y)>2.8)continue
        const r=u.radius+v.radius+.13
        const dist2=d2(u,v)
        if (dist2>=r*r) continue
        const d=Math.sqrt(dist2)
        const push=(r-d)*.45
        const dx=d?(u.x-v.x)*push/d:push, dz=d?(u.z-v.z)*push/d:0
        const ratio=v===this.player?1.8:1
        u.x+=dx*ratio
        u.z+=dz*ratio
        v.x-=dx*(2-ratio)
        v.z-=dz*(2-ratio)
      }
    }
    for (const u of this.units) if (!u.dead && !u.structure) this.bounds(u)
  }

  healing(dt) {
    for (const r of this.relics) {
      r.cd=tickDown(r.cd,dt)
      if (r.cd) continue
      for (const u of this.heroes) {
        if (u.dead || u.hp>=u.maxHp || d2(u,r)>2.25) continue
        r.cd=26
        for (const v of this.heroes) {
          if (v.dead || v.team!==u.team || d2(v,r)>5.5*5.5) continue
          const heal=Math.min(v.maxHp-v.hp,Math.round(v.maxHp*.37))
          v.hp+=heal
          if (heal) this.emit('heal',u,v,'relic',heal,r.x,0,r.z)
        }
        break
      }
    }
  }

  step(dt,input={}) {
    if (!Number.isFinite(dt) || dt<=0) return
    const steps=Math.ceil(dt*40)
    for (let i=0;i<steps && this.winner===null;i++) this.tick(dt/steps,input)
  }

  tick(dt,input) {
    const firstEvent=this.events.length
    this.time+=dt
    this.wind?.update(this,dt,input)
    this.siege?.step(this,dt)
    if (this.time>=this.nextWave) {
      this.wave(46)
      this.nextWave+=12
    }
    this.updateTowers()
    this.player.buff=tickDown(this.player.buff,dt)
    this.player.chainTime=tickDown(this.player.chainTime,dt)
    if (!this.player.buff) this.player.counterReady=false
    for (const k in this.player.cd) this.player.cd[k]=tickDown(this.player.cd[k],dt)
    for (const u of this.units) {
      u.attack=tickDown(u.attack,dt/.4)
      u.hurt=tickDown(u.hurt,dt/.16)
      if (u.dead) {
        if (!u.structure) {
          u.respawn=tickDown(u.respawn,dt)
          if (u.hero && !u.respawn) this.revive(u)
        }
        continue
      }
      u.ready-=dt
      u.special-=dt
      u.slow=tickDown(u.slow,dt)
      u.mark=tickDown(u.mark,dt)
      u.stun=tickDown(u.stun,dt)
      u.shieldTime=tickDown(u.shieldTime,dt)
      if (!u.shieldTime) u.shield=0
      if (u.hero) {
        this.gain(u,dt*2)
        const regen = u.z*home(u.team)>46 && this.time-u.lastHit>1.5 ? .23 : this.time-u.lastHit>4 ? .026 : 0
        u.hp=Math.min(u.maxHp,u.hp+regen*dt*u.maxHp)
      }
      if (u===this.player) this.control(dt,input)
      else if (u.structure) this.tower(u)
      else {
        if (u.y>0 || u.vy>0) {
          u.vy-=21*dt
          u.y=Math.max(0,u.y+u.vy*dt)
          if (!u.y) u.vy=0
        }
        if (u.stun>0) u.vx=u.vz=0
        else this.bot(u,dt)
      }
    }
    this.move(dt)
    this.shots=this.shots.filter(s=>this.moveShot(s,dt))
    this.zones=this.zones.filter(a=>this.storm(a,dt))
    this.healing(dt)
    this.echo?.step(this,dt,input,this.events.slice(firstEvent))
    this.units=this.units.filter(u=>u.hero || u.structure || !u.dead || u.respawn>0)
  }
}
