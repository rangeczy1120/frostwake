const CAPTURE_SECONDS = 4
const ESCORT_SECONDS = 38
const BREACH_SECONDS = 18
const RESPAWN_SECONDS = 30
const ARRIVAL_DISTANCE = 9

function within(hero, objective, radius) {
  const dx = hero.x - objective.x
  const dz = hero.z - objective.z
  return dx * dx + dz * dz <= radius * radius
}

export class SiegeObjective {
  constructor() {
    this.x = 0
    this.radius = 5.4
    this.deliveries = [0, 0]
    this.count = [0, 0]
    this.wait(12)
  }

  wait(delay) {
    this.phase = 'waiting'
    this.timer = delay
    this.age = 0
    this.team = null
    this.target = null
    this.charge = 0
    this.z = 0
    this.routeEnd = 0
    this.blocked = false
    this.count.fill(0)
  }

  signal(game, kind) {
    game.events.push({ type:'objective', kind, team:this.team, x:this.x, y:1, z:this.z })
  }

  exposed(tower) {
    return this.phase === 'breach' && tower === this.target
  }

  focus(unit) {
    if (!unit.hero || unit.dead || unit.healMode) return null
    if (this.phase === 'capture' || this.phase === 'escort') return this
    if (this.phase === 'breach' && unit.team === this.team && !this.target.dead) return this.target
    return null
  }

  step(game, dt) {
    this.age += dt
    this.timer = Math.max(0, this.timer - dt)
    if (this.phase === 'waiting') {
      if (this.timer <= 1e-8) {
        this.phase = 'capture'
        this.timer = 0
        this.age = 0
        this.signal(game, 'awake')
      }
      return
    }
    if (this.phase === 'breach') {
      if (this.timer <= 1e-8 || this.target.dead) this.wait(RESPAWN_SECONDS)
      return
    }
    this.count.fill(0)
    for (const hero of game.heroes) {
      if (!hero.dead && hero.y <= 2.8 && within(hero, this, this.radius)) this.count[hero.team]++
    }
    if (this.phase === 'capture') this.capture(game, dt)
    else this.escort(game, dt)
  }

  capture(game, dt) {
    const advantage = this.count[0] - this.count[1]
    this.blocked = !advantage && this.count[0] > 0
    if (this.blocked) return
    if (!advantage) {
      // Losing contact dissipates charge more slowly than a direct counter-capture.
      this.charge -= Math.sign(this.charge) * Math.min(Math.abs(this.charge), dt / 9)
      return
    }
    const rate = 1 + .2 * Math.min(2, Math.abs(advantage) - 1)
    this.charge += Math.sign(advantage) * rate * dt / CAPTURE_SECONDS
    if (Math.abs(this.charge) < 1 - 1e-8) return
    this.charge = Math.sign(this.charge)
    this.team = this.charge === 1 ? 0 : 1
    this.phase = 'escort'
    this.timer = ESCORT_SECONDS
    this.age = 0
    this.setTarget(game)
    this.signal(game, 'claim')
  }

  setTarget(game) {
    // The current tower may fall to a wave during the journey.
    this.target = game.structures.find(t => !t.dead && !t.locked && t.team !== this.team)
    if (this.target) this.routeEnd = this.target.z - Math.sign(this.target.z) * ARRIVAL_DISTANCE
  }

  escort(game, dt) {
    if (this.timer <= 1e-8) {
      this.signal(game, 'expired')
      this.wait(RESPAWN_SECONDS)
      return
    }
    if (!this.target || this.target.dead || this.target.locked) this.setTarget(game)
    if (!this.target) return
    const escorts = this.count[this.team]
    const defenders = this.count[1 - this.team]
    this.blocked = defenders > 0 && defenders >= escorts
    if (!escorts || this.blocked) return
    const speed = 2.5 + Math.min(2, escorts - 1) * .5
    const gap = this.routeEnd - this.z
    this.z += Math.sign(gap) * Math.min(Math.abs(gap), dt * speed)
    if (Math.abs(this.routeEnd - this.z) < .001) this.breach(game)
  }

  breach(game) {
    this.phase = 'breach'
    this.age = 0
    this.timer = BREACH_SECONDS
    this.deliveries[this.team]++
    const tower = this.target
    // Leave the final blow, kill credit and structure progression to normal combat.
    tower.hp = Math.max(1, tower.hp - Math.round(tower.maxHp * .22))
    tower.hurt = 1
    tower.fortified = false
    for (const hero of game.heroes) {
      if (!hero.dead && hero.team === this.team && within(hero, this, 9)) {
        hero.shield = Math.max(hero.shield, 260)
        hero.shieldTime = Math.max(hero.shieldTime, 6)
      }
    }
    this.signal(game, 'breach')
  }
}
