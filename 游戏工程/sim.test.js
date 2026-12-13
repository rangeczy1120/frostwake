import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, COOLDOWNS } from './sim.js'

// Empty the lane to isolate individual mechanics. Keep live tower collision,
// aiming and projectile physics for each exercise.
function practice() {
  const g = new Game(77)
  g.units = [g.player,...g.structures]
  g.heroes = [g.player]
  g.player.x = 0
  g.player.z = 9
  return g
}

test('10 heroes, 2 towers per team, 2 cores and symmetric minion waves',()=>{
  const g=new Game(1)
  assert.equal(g.player.role,'mage')
  for (const team of [0,1]) {
    assert.equal(g.heroes.filter(u=>u.team===team).length,5)
    const buildings=g.structures.filter(u=>u.team===team)
    assert.deepEqual(buildings.map(u=>u.role),['tower','tower','core'])
    assert.deepEqual(buildings.map(u=>u.locked),[false,true,true])
    assert.equal(g.units.filter(u=>!u.structure && !u.hero && u.team===team).length,5)
  }
  const startIds = new Set(g.units.map(u=>u.id))
  g.step(8.1)
  assert.equal(g.units.filter(u=>!startIds.has(u.id)).length,10)
  assert(g.drainEvents().some(e=>e.type==='hit'))
  assert.deepEqual(g.drainEvents(),[])
})

test('view-relative movement, jump, dash distance and wall collision',()=>{
  const g=practice(), p=g.player
  g.step(.2,{yaw:Math.PI/2,forward:1,jump:true})
  assert(p.y>0)
  assert(Math.abs(p.z-9)<.001)
  assert(p.x<0)
  g.step(1)
  assert.equal(p.y,0)
  p.slow=1
  const before=p.x
  g.step(.01,{e:true})
  assert(Math.abs(before-p.x-7)<.001)
  assert.equal(p.slow,0)
  assert.equal(p.cd.e,COOLDOWNS.e)
  g.step(.5,{e:true,forward:1})
  assert(p.x>=-10+p.radius)
  assert.equal(g.drainEvents().filter(e=>e.type==='cast' && e.kind==='e').length,1)
  p.x=0
  p.z=14
  g.step(.8,{yaw:Math.PI,forward:1})
  assert(p.z<18-1.42)
})

test('a bolt stops on first contact, Q pierces and slows each enemy once',()=>{
  for (const kind of ['fire','q']) {
    const g=practice()
    const a=g.add('minion',1,0,3), b=g.add('minion',1,0,-1)
    const ally=g.add('minion',0,0,6)
    a.ready=b.ready=ally.ready=1
    assert.equal(g.aim(0,0,32),a)
    g.step(.3,{[kind]:true})
    assert(a.hp<a.maxHp)
    assert.equal(ally.hp,ally.maxHp)
    const events=g.drainEvents()
    if (kind==='fire') {
      assert.equal(b.hp,b.maxHp)
      assert.equal(events.filter(e=>e.type==='cast' && e.kind===kind).length,2)
    } else {
      assert(a.slow>0 && b.slow>0)
      assert.equal(a.hp,b.hp)
      assert.equal(events.filter(e=>e.type==='hit' && e.kind===kind).length,2)
    }
  }
})

test('barrier absorbs damage, protects nearby allies and expires before recast',()=>{
  const g=practice(), p=g.player
  const near=g.add('knight',0,2,7), far=g.add('rogue',0,3,24)
  g.heroes.push(near,far)
  g.step(.01,{w:true})
  const shield=p.shield
  assert(shield>100 && near.shield>0 && far.shield===0)
  g.damage(g.structures[3],p,100,'tower')
  assert.equal(p.shield,shield-100)
  assert.equal(p.hp,p.maxHp)
  g.step(4.1,{w:true})
  assert.equal(p.shield,0)
  assert(p.cd.w>0)
})

test('applying a weaker shield preserves existing strength and duration',()=>{
  const g=practice(), p=g.player
  const knight=g.add('knight',0,p.x+1,p.z)
  const enemy=g.add('guardian',1,p.x+1,p.z-2)
  g.heroes.push(knight)
  g.control(.01,{w:true})
  assert.equal(knight.shield,195)
  knight.special=0
  g.botAttack(knight,enemy)
  assert.equal(knight.shield,195)
  assert.equal(knight.shieldTime,4)
  knight.shield=500
  knight.shieldTime=6
  g.control(.01,{w:true})
  p.cd.w=0
  g.control(.01,{w:true})
  assert.equal(knight.shield,500)
  assert.equal(knight.shieldTime,6)
})

test('R does eight pulses at different frame rates and expires',()=>{
  for (const fps of [15,60,120,144]) {
    const g=practice()
    assert.deepEqual(g.aimGround(0,0),{x:0,z:-18})
    for (let i=0;i<fps*3.5;i++) g.step(1/fps,{r:true})
    assert.equal(g.zones.length,0)
    const hits=g.drainEvents().filter(e=>e.kind==='r' && e.type==='hit')
    assert.equal(hits.length,8)
  }
})

test('a relic heals nearby allies once and begins a cooldown',()=>{
  const g=practice(), p=g.player, r=g.relics[0]
  p.x=r.x
  p.z=r.z
  p.hp=250
  const near=g.add('knight',0,p.x+3,p.z)
  near.hp=500
  g.heroes.push(near)
  g.step(.1)
  assert(p.hp>600 && near.hp>900)
  assert(r.cd>25)
  assert.equal(g.drainEvents().filter(e=>e.type==='heal').length,2)
})

test('towers receive protection, prioritize minions and punish attacking defenders',()=>{
  const g=practice(), p=g.player
  const [outer,inner,core]=g.structures.slice(3)
  p.z=-9
  assert(outer.fortified)
  g.damage(p,inner,100,'fire')
  assert.equal(inner.hp,inner.maxHp)
  g.damage(p,outer,100,'fire')
  assert.equal(outer.maxHp-outer.hp,5)
  const minion=g.add('minion',0,0,-6)
  g.step(.01)
  assert.equal(outer.target,minion)
  assert(!outer.fortified)
  g.damage(p,outer,100,'fire')
  assert.equal(outer.maxHp-outer.hp,55)
  const defender=g.add('archer',1,0,-12)
  g.damage(p,defender,10,'fire')
  assert.equal(outer.target,p)
  g.damage(p,outer,1e6,'q')
  assert(outer.dead && !inner.locked && core.locked)
})

test('kill, assist, passive XP, death timer and respawn',()=>{
  const g=new Game(4), p=g.player
  const [a,b]=g.heroes.slice(5)
  g.damage(a,p,100,'bolt')
  g.damage(b,p,1e5,'melee')
  assert.deepEqual(g.score,[0,1])
  assert.equal(a.assists,1)
  assert.equal(b.kills,1)
  assert(p.dead && p.respawn>0 && p.deaths===1)
  g.step(p.respawn+.01)
  assert(!p.dead && p.hp===p.maxHp && p.z===49)
  assert(g.drainEvents().some(e=>e.type==='spawn' && e.dst===p))
  const hp=p.maxHp
  g.gain(p,100)
  assert(p.maxHp>hp && p.level===2)
})

function earnThree(g) {
  const p=g.player
  for (let lvl=2;lvl<=10;lvl++) {
    g.gain(p,p.nextXp)
    assert.equal(p.points,Math.floor(lvl/3))
  }
}

test('upgrade offers bank at 3/6/9 and cannot be spent twice',()=>{
  const g=new Game(4), p=g.player
  assert.deepEqual(p.perks,[0,0,0])
  assert.equal(g.upgrade(1),false)
  earnThree(g)
  for (const i of [-1,3,NaN,1.2,'2']) assert.equal(g.upgrade(i),false)
  assert.equal(p.points,3)
  assert.deepEqual(g.cooldowns,COOLDOWNS)
  for (const i of [0,1,2]) assert.equal(g.upgrade(i),true)
  assert.equal(g.upgrade(0),false)
  assert.deepEqual(p.perks,[1,1,1])
  assert.equal(p.points,0)
})

test('frost power stacks multiplicatively on player damage, excluding shields and allies',()=>{
  const g=new Game(4), p=g.player, target=g.heroes[5]
  earnThree(g)
  const base=p.power
  for (let i=1;i<=3;i++) {
    g.upgrade(0)
    const before=target.hp
    g.damage(p,target,100,'q')
    assert.equal(before-target.hp,Math.round(100*1.15**i))
  }
  const before=target.hp
  g.damage(g.heroes[1],target,100,'melee')
  assert.equal(before-target.hp,100)
  g.step(.01,{w:true})
  assert.equal(p.shield,Math.round(320*base))
})

test('bonus health persists through death without reviving prematurely',()=>{
  const g=new Game(4), p=g.player
  earnThree(g)
  const before=p.maxHp
  p.hp=100
  g.upgrade(1)
  assert.equal(p.hp,300)
  g.damage(g.heroes[5],p,10000,'bolt')
  g.upgrade(1)
  g.upgrade(1)
  assert(p.dead && p.hp===0 && p.maxHp===before+600)
  g.step(p.respawn+.01)
  assert.equal(p.hp,before+600)
})

test('recovery reduces active and future skill cooldowns but excludes fire',()=>{
  const g=practice(), p=g.player
  earnThree(g)
  g.step(.01,{q:true,w:true,fire:true})
  for (let i=0;i<3;i++) g.upgrade(2)
  g.step(.01,{e:true,r:true})
  for (const k of ['q','w','e','r','fire']) {
    const factor=k==='fire'?1:.85**3
    const elapsed=['q','w','fire'].includes(k) ? .01 : 0
    assert.equal(g.cooldowns[k],COOLDOWNS[k]*factor)
    assert(Math.abs(p.cd[k]+elapsed-g.cooldowns[k])<1e-9)
  }
})

// Exercise two full seeded matches using only public controls beyond setup.
// The automatic player has imperfect aim and keeps the closest threat in view.
function play(active) {
  const g=new Game(2), p=g.player
  const falls=[]
  while (g.time<600 && g.winner===null) {
    let input={}
    if (active && !p.dead) {
      const dist=v=>Math.hypot(p.x-v.x,p.z-v.z)
      let target=g.structures.find(v=>!v.dead && v.team===1)
      for (const v of g.units) {
        if (v.team===1 && !v.dead && dist(v)<Math.min(27,dist(target))) target=v
      }
      const yaw=Math.atan2(p.x-target.x,p.z-target.z)
      const x=Math.abs(p.x-3)>.5 ? Math.sign(3-p.x) : 0
      const d=dist(target)
      const z=d>14.8 ? -1 : d<9 ? 1 : 0
      input={yaw:yaw+Math.sin(g.time*2)*.12,forward:d>12 ? 1 : d<6 ? -1 : 0,
        right:x*Math.cos(yaw)-z*Math.sin(yaw),fire:true,q:true,w:true,r:d<19}
    }
    g.step(.05,input)
    const events=g.drainEvents()
    for (const e of events) {
      if (e.type==='death' && e.dst.structure) falls.push(e.dst)
      assert(Number.isFinite(e.x+e.y+e.z))
    }
    assert(g.units.every(u=>Number.isFinite(u.hp+u.x+u.z)))
  }
  assert.equal(g.winner,active?0:1)
  const destroyed=falls.filter(v=>v.team!==g.winner)
  assert.deepEqual(destroyed.map(v=>v.role),['tower','tower','core'])
  assert(g.score[g.winner]>0)
  if (active) assert(p.kills>0 && p.level>1)
  const end=g.time
  g.step(1,{fire:true})
  assert.equal(g.time,end)
}
test('pushing with the team can destroy the enemy core',()=>play(true))
test('leaving the bridge undefended allows a bot victory',()=>play(false))

function isolatedRift(role='knight'){
  const game=new Game(77,role,'rift')
  const enemy=game.heroes.find(unit=>unit.team===1&&unit.role==='knight')
  game.units=game.heroes=[game.player,enemy]
  game.structures=[]
  game.relics=[]
  game.nextWave=Infinity
  Object.assign(game.player,{x:0,z:0})
  Object.assign(enemy,{x:0,z:-3,stun:60})
  return {game,player:game.player,enemy}
}

test('stun stops player movement, jumping and casting while gravity continues',()=>{
  const {game,player}=isolatedRift()
  Object.assign(player,{stun:.55,y:1,vy:-1})
  game.step(.14,{forward:1,jump:true,q:true})
  assert.equal(player.z,0)
  assert.equal(player.cd.q,0)
  assert.ok(player.y<1)
  game.step(.55)
  game.step(.04,{forward:1,jump:true,q:true})
  assert.ok(player.z<0)
  assert.ok(player.y>0)
  assert.ok(player.cd.q>0)
})

test('airborne and grounded heroes cannot hit each other with close melee at different heights',()=>{
  const {game,player,enemy}=isolatedRift()
  player.y=7
  game.step(.015,{q:true})
  assert.equal(enemy.hp,enemy.maxHp)
  player.y=0
  enemy.y=7
  game.step(.015,{fire:true,e:true})
  assert.equal(enemy.hp,enemy.maxHp)
  assert.ok(player.z<-5,'an airborne opponent should not stop a ground dash')
})

test('wind eye launches once per pass and the dive only strikes a nearby ground target',()=>{
  const {game,player,enemy}=isolatedRift()
  game.time=7
  Object.assign(player,{x:5.5,z:0})
  Object.assign(enemy,{x:5.5,z:-8})
  game.step(.02,{jump:true})
  assert.equal(game.wind.ascents,1)
  game.step(.6,{pitch:-.82})
  assert.ok(player.y>4)
  game.step(.3,{jump:true,pitch:-.82})
  assert.equal(game.wind.flying,false)
  assert.ok(enemy.hp<enemy.maxHp)
  assert.equal(game.wind.hits,1)
  Object.assign(player,{x:5.5,z:0,y:0})
  game.step(.02)
  game.step(.02,{jump:true})
  assert.equal(game.wind.ascents,1)
})

test('echo respects impact height and preserves the mark when it connects',()=>{
  for(const elevation of [0,8]){
    const {game,player,enemy}=isolatedRift('archer')
    game.step(.8)
    game.damage(player,enemy,200,'q')
    game.echo.step(game,0,{},game.drainEvents())
    game.step(3.22)
    Object.assign(enemy,{y:elevation,mark:4})
    game.step(1/60,{echo:true})
    for(let frame=0;frame<54;frame++){
      enemy.y=elevation
      game.step(1/60)
    }
    const hits=game.drainEvents().filter(event=>event.type==='hit'&&event.kind==='echo')
    assert.deepEqual(hits.map(event=>event.amount),elevation?[]:[140])
    assert.ok(enemy.mark>0)
    assert.ok(game.echo.cooldown>20)
    game.damage(enemy,player,5000,'fire')
    game.step(.02)
    assert.equal(game.echo.clip,null)
    assert.equal(game.echo.recorded,0)
  }
})

test('both teams can capture and deliver, with ties and aerial heroes excluded',()=>{
  for(const team of [0,1]){
    const game=new Game(3,'mage','rift')
    const siege=game.siege
    const escort=game.heroes.find(unit=>unit.team===team)
    const defender=game.heroes.find(unit=>unit.team!==team)
    game.heroes=[escort,defender]
    Object.assign(escort,{x:0,z:0})
    Object.assign(defender,{x:0,z:0})
    siege.step(game,12)
    siege.step(game,1)
    assert.equal(siege.phase,'capture')
    assert.equal(siege.charge,0)
    defender.y=7
    siege.step(game,4)
    assert.equal(siege.team,team)
    assert.equal(siege.phase,'escort')
    const tower=siege.target
    defender.y=0
    siege.step(game,1)
    assert.equal(siege.z,0)
    defender.z=tower.z
    for(let i=0;i<8&&siege.phase==='escort';i++){
      escort.z=siege.z
      siege.step(game,.65)
    }
    assert.equal(siege.phase,'breach')
    assert.equal(tower.hp,tower.maxHp-Math.round(tower.maxHp*.22))
    assert.ok(siege.exposed(tower))
    assert.ok(escort.shield>0)
    siege.step(game,18)
    assert.equal(siege.phase,'waiting')
    assert.equal(siege.exposed(tower),false)
  }
})
