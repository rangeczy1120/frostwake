const RECHARGE = 22
const HIT_RADIUS = 2.5
const EPSILON = 1e-7

function snapshot(player, at, events) {
  // Never hold mutable references to units or replay another echo's damage.
  const casts = []
  const hits = []
  for (const event of events) {
    if (event.src !== player || event.kind === 'echo') continue
    const {kind, x, y, z, tx, ty, tz, radius} = event
    if (event.type === 'cast') {
      casts.push({kind, x, y, z, tx, ty, tz, radius})
    }
    if (event.type === 'hit' && !event.dst.structure && event.dst.team !== player.team) {
      hits.push({kind, x, y, z, amount:event.amount, radius:HIT_RADIUS})
    }
  }
  const {x, y, z, yaw, vx, vz} = player
  return {at, x, y, z, yaw, speed:Math.hypot(vx, vz), casts, hits}
}

function strike(game, hits) {
  // An area attack records one impact per victim. Overlapping circles in
  // the same swing must not funnel all those hits into a single enemy.
  const struck = new Map()
  const player = game.player
  const perkMultiplier = 1.15 ** player.perks[0]
  for (const hit of hits) {
    if (!struck.has(hit.kind)) struck.set(hit.kind, new Set())
    const used = struck.get(hit.kind)
    let closest = null
    let distance = hit.radius
    for (const unit of game.units) {
      if (unit.dead || unit.structure || unit.team === player.team || used.has(unit)) continue
      const gap = Math.hypot(hit.x - unit.x, hit.y - (unit.y + unit.height * .55), hit.z - unit.z)
      if (gap <= distance) {
        closest = unit
        distance = gap
      }
    }
    if (!closest) continue
    used.add(closest)
    const scale = closest.mark > 0 ? .7 : .5
    // event.amount already includes the original perks and combo bonus.
    game.damage(player, closest, hit.amount * scale / perkMultiplier, 'echo')
  }
}

export class TimeEcho {
  constructor() {
    this.duration = 4
    this.cooldown = 0
    this.recorded = 0
    this.remaining = 0
    this.history = []
    this.clip = null
  }

  begin(game) {
    const start = game.time - this.duration
    const frames = this.history.slice()
    const index = frames[0].at < start - EPSILON ? 1 : 0
    this.clip = {frames, index, start, playhead:start, attack:0}
    this.remaining = this.duration
    this.cooldown = RECHARGE
    const {x, y, z} = frames[index]
    game.events.push({type:'echo', kind:'begin', x, y, z, src:game.player, dst:game.player})
  }

  step(game, dt, input, events) {
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (this.cooldown < EPSILON) this.cooldown = 0
    if (game.player.dead || game.winner !== null) {
      this.clip = null
      this.history.length = 0
      this.recorded = this.remaining = 0
      return
    }

    const history = this.history
    const last = history[history.length - 1]
    const active = events.some(e => e.src === game.player && (e.type === 'cast' || e.type === 'hit'))
    // Bound the recording rate independently of rendering speed, but keep
    // every combat event and the pose at the instant of activation.
    if (!last || active || input.echo || game.time - last.at >= 1/60) {
      history.push(snapshot(game.player, game.time, events))
      while (history.length > 1 && history[1].at < game.time - this.duration) history.shift()
    }
    this.recorded = Math.min(this.duration, this.recorded + dt)
    if (this.duration - this.recorded < EPSILON) this.recorded = this.duration
    if (input.echo && game.player.stun<=0 && !this.cooldown && this.recorded === this.duration) this.begin(game)

    const clip = this.clip
    if (!clip) return
    clip.playhead = game.time - this.duration
    const elapsed = clip.playhead - clip.start
    this.remaining = Math.max(0, this.duration - elapsed)
    if (this.remaining < EPSILON) this.remaining = 0
    clip.attack = Math.max(0, clip.attack - dt / .4)
    while (clip.index < clip.frames.length && clip.frames[clip.index].at <= clip.playhead + EPSILON) {
      const frame = clip.frames[clip.index++]
      if (frame.casts.length) clip.attack = 1
      if (frame.hits.length) strike(game, frame.hits)
    }
    // Let the final impact finish its visual decay after the actor has faded.
    if (elapsed > this.duration + .36) this.clip = null
  }
}

// Retain only the short trail and the upcoming warning circles for a replay.
// Frame data is append-only and never contains live actor references.
export function snapshotEcho(echo) {
  if (!echo?.clip) return null
  const {start, playhead, attack, index, frames} = echo.clip
  let first = Math.max(0, index - 1)
  let end = Math.min(index + 1, frames.length)
  while (first > 0 && frames[first].at > playhead - .5) first--
  while (end < frames.length && frames[end].at < playhead + .26) end++
  return {
    duration:echo.duration, remaining:echo.remaining,
    clip:{start, playhead, attack, index:index - first, frames:frames.slice(first, end)}
  }
}
