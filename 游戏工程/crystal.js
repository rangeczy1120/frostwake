import * as T from 'three'
import { group, mesh, paint, bake, jewel, hoop, rod, glow } from './shapes.js'
import { magicGeometry, turn, saturate, lift, polar, between } from './magic-geometry.js'

const ivory = 0xfff6da
const brass = 0xf2b54f
const neutral = { main:0xffbc48, light:0xfff7cb, dark:0x9a4010 }
const colors = [
  { main:0x20edff, light:0xd7ffff, dark:0x1257b9 },
  { main:0xff416a, light:0xffedd6, dark:0xbb1056 }
]
const { sin, cos, PI } = Math
const smooth = t => saturate(t) ** 2 * (3 - 2 * saturate(t))

// A star-cut crystal. Each facet has its own colour gradient so the tips
// refract the gold frame and the centre picks up the occupying team's light.
function cutStone(palette) {
  const positions = [], tints = []
  const top = [0, 1.13, 0], base = [0, -1.05, 0], origin = [0, 0, 0]
  const bright = new T.Color(palette.light)
  const deep = new T.Color(palette.dark)
  const mid = new T.Color(palette.main)
  const white = new T.Color(0xffffff)
  const gold = new T.Color(brass)
  function facet(a, b, c, ca, cb, cc) {
    positions.push(...a, ...b, ...c)
    for (const color of [ca, cb, cc]) tints.push(...color.toArray())
  }
  for (let i = 0; i < 8; i++) {
    const a = turn * i / 8
    const b = turn * (i + 1) / 8
    const shoulder = polar(origin, .45, a, .25)
    const next = polar(origin, .45, b, .25)
    const waist = polar(origin, .485, (a + b) / 2, -.15)
    const far = polar(origin, .485, (3 * b - a) / 2, -.15)
    facet(top, shoulder, next, i % 3 ? bright : white, i % 2 ? mid : deep, bright)
    facet(shoulder, waist, next, bright, i % 2 ? white : mid, i % 2 ? deep : mid)
    facet(next, waist, far, bright, mid, i % 2 ? deep : gold)
    facet(base, far, waist, i % 2 ? bright : mid, deep, i % 3 ? mid : white)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  return geo
}

function armillary(parent) {
  const frame = group(parent)
  const inlay = paint(ivory, false)
  for (const side of [-1, 1]) {
    const circle = hoop(frame, brass, .88, .031)
    circle.rotation.set(.8, 0, side * .78)
    const rim = hoop(frame, inlay, .926, .01)
    rim.rotation.copy(circle.rotation)
    for (let i = 0; i < 4; i++) {
      const prong = group(frame)
      prong.rotation.y = turn * i / 4 + side * .37
      rod(prong, brass, [0, side * 1.18, 0], [0, side * .75, .5], .066, .031, 5)
      jewel(prong, brass, 0, side * .83, .49, .086, .26, .075).rotation.x = side * -.5
      jewel(prong, inlay, 0, side * .63, .6, .052, .137, .04)
    }
    jewel(frame, inlay, 0, side * 1.23, 0, .061, .125, .061)
  }
  return bake(frame)
}

function buildCrystal(scene) {
  const stage = group(scene)
  const carrier = group(stage)
  const frame = armillary(carrier)
  const cuts = [neutral, ...colors].map(cutStone)
  const stone = mesh(carrier, cuts[0], new T.MeshBasicMaterial({ vertexColors:true, side:T.DoubleSide }))
  const light = glow(carrier, ivory, 0, 0, 0, 4.6, .78)
  const gleam = glow(carrier, ivory, 0, .11, 0, 1.5, .55)
  gleam.scale.set(5.5, .35, 1)
  const flare = glow(stage, ivory, 0, 0, 0, 3)
  const { strip, ray, triangle, ring, shard, submit } = magicGeometry(stage)

  // The bright perimeter always matches the actual capture radius. The
  // broad inner band fills in the same direction as the team HUD meter.
  function dial(center, siege, palette, time, opacity) {
    const radius = siege.radius
    const rim = siege.blocked ? 0xff8046 : palette.main
    const spin = time * .105
    ring(center, radius, .078, rim, opacity, 104)
    ring(center, radius - .11, .025, palette.light, opacity, 104)
    ring(center, radius - .54, .044, rim, opacity * .92, 88)
    strip(96, f => [polar(center, radius, f * turn), polar(center, radius * .72, f * turn)],
      rim, .31 * opacity, palette.main, 0)
    if (siege.phase === 'capture') {
      strip(96, f => {
        const angle = f * turn * siege.charge
        return [polar(center, radius - .16, angle), polar(center, radius - .46, angle)]
      }, palette.light, opacity, palette.main, opacity)
    }
    for (let i = 0; i < 24; i++) {
      const a = spin + turn * i / 24
      const left = polar(center, radius - .57, a - .024)
      const right = polar(center, radius - .57, a + .024)
      const tip = polar(center, radius - (i % 3 ? .84 : 1.15), a)
      triangle(left, right, tip, palette.light, opacity * .91)
      triangle(left, right, polar(center, radius - .32, a), rim, opacity)
      if (i % 3) continue
      const point = polar(center, radius, a)
      const h = .37 + .12 * sin(3 * time + a * 4)
      shard(point, lift(point, h), .083, palette, opacity)
      ray(lift(point, h), lift(point, h + .87), .029, rim, .56 * opacity, 0)
    }
    const height = siege.blocked ? .67 + .26 * sin(time * 7) : .27
    strip(72, f => {
      const point = polar(center, radius, f * turn)
      return [point, lift(point, height)]
    }, rim, opacity * .4, rim, 0)
    ring(center, 1.16, .074, rim, .72 * opacity, 4, -spin * 5)
    ring(center, 1.14, .03, palette.light, opacity, 4, spin * 5)
  }

  function ascent(center, crystal, palette, t, intensity) {
    for (let i = 0; i < 3; i++) {
      const angle = turn * i / 3 + t
      strip(28, f => {
        const a = angle + f * 3
        const origin = between(center, crystal, f)
        const r = .53 + 2 * (1 - f) ** 5
        return [polar(origin, r, a), polar(origin, r + .12, a + .11), 1 - f * .78]
      }, palette.light, intensity * .64, palette.main, 0)
    }
    for (let i = 0; i < 32; i++) {
      const f = (i * .618 + t * (.28 + i % 5 * .053)) % 1
      const a = i * 2.4 + f * 2.5
      const point = polar(between(center, crystal, f), .72 + (1 - f) * (i % 5), a)
      const fade = intensity * sin(f * PI)
      ray(point, lift(point, .27), .019, palette.main, 0, fade)
      shard(lift(point, .2), lift(point, .36), .029, palette, fade)
    }
  }

  function wings(crystal, siege, palette, time, scale) {
    const open = scale * smooth(siege.age / .62)
    const direction = siege.team ? 1 : -1
    for (const side of [-1, 1]) {
      const liftAngle = .36 + .26 * sin(time * 3.2)
      const point = (x, y, z) => [
        crystal[0] + side * x * open,
        crystal[1] + (y + x * liftAngle) * open,
        crystal[2] - z * direction * open
      ]
      const base = point(.48, -.23, 0)
      const elbow = point(1.42, .1, .15)
      const wrist = point(2.52, .19, .84)
      ray(base, elbow, .052, brass, .96)
      ray(elbow, wrist, .037, ivory, .96)
      for (let i = 0; i < 8; i++) {
        const f = i / 8
        const start = between(wrist, elbow, f)
        const tip = point(3.56 - 2.52 * f, .25 - 1.09 * f, 1.19 + sin(f * PI) * .74)
        const edge = lift(between(start, tip, .39), -.19)
        triangle(start, edge, tip, palette.main, .9 * open)
        triangle(start, lift(edge, .085), tip, palette.light, .75 * open)
        ray(start, tip, .017, ivory, open)
      }
    }
  }

  function route(center, siege, palette, t) {
    const dir = Math.sign(siege.routeEnd - siege.z)
    const distance = Math.abs(siege.routeEnd - siege.z)
    const color = siege.blocked ? brass : palette.main
    for (const side of [-1, 1]) {
      const start = [center[0] + 1.25 * side, .048, siege.z]
      const end = [start[0], start[1], siege.routeEnd]
      ray(start, end, .04, color, .43, .78)
    }
    const offset = siege.blocked || !siege.count[siege.team] ? .2 : t * 1.2 % 1
    for (let d = 1 + offset * 2.25; d < distance; d += 2.25) {
      const z = siege.z + d * dir
      const fade = saturate((distance - d) / 2)
      for (const side of [-1, 1]) {
        const a = [0, .06, z], b = [side * .81, .06, z - dir * .63]
        const c = [0, .06, z - dir * .33]
        triangle(a, b, c, color, fade * .78)
        ray(a, b, .027, ivory, fade)
      }
    }
    const goal = [0, .051, siege.routeEnd]
    ring(goal, 1.72, .095, palette.main, 1, 4)
    ring(goal, 1.49, .037, palette.light, 1, 4)
    for (const side of [-1, 1]) {
      const p = [1.72 * side, .051, siege.routeEnd]
      ray(p, lift(p, 2.6), .076, color, .91, 0)
      shard(p, lift(p, .94), .16, palette, .96)
    }
  }

  function discharge(siege, palette, time) {
    const age = siege.age
    const tower = siege.target
    const impact = [tower.x, tower.role === 'core' ? 3.19 : 4.42, tower.z]
    const base = [tower.x, .092, tower.z]
    const fade = saturate(siege.timer)
    // The broken seal at the tower's foot persists for the breach window.
    for (let i = 0; i < 8; i++) {
      const angle = i * turn / 8 + time * .27
      strip(10, f => {
        const a = angle + f * .64
        return [polar(base, 3.1, a), polar(base, 2.82, a), 1 - f * .77]
      }, palette.main, fade, palette.light, fade)
      const p = polar(base, 3, angle)
      shard(p, lift(p, .45 + .25 * sin(3 * time + i)), .115, palette, fade)
    }
    if (age >= 2.15) return
    const origin = [siege.x, 3.51, siege.z]
    const rush = smooth(age / .38)
    const head = between(origin, impact, rush)
    const energy = 1 - smooth((age - .47) / .87)
    flare.visible = true
    flare.position.set(...head)
    flare.material.color.setHex(palette.light)
    flare.material.opacity = energy
    flare.scale.setScalar(4 + 9 * rush)
    if (energy > 0) {
      ray(origin, head, .26 * energy, palette.main, energy * .9)
      ray(origin, head, .105 * energy, ivory, energy)
      for (let i = 0; i < 3; i++) {
        const twist = f => {
          const a = turn * (i / 3 + f * 2) + age * 8
          const span = sin(f * PI) * (.46 + i * .17) * energy
          const p = between(origin, head, f)
          return [p[0] + cos(a) * span, p[1] + sin(a) * span, p[2]]
        }
        strip(36, f => {
          const from = twist(f)
          return [from, lift(from, .084)]
        }, palette.light, energy, palette.main, .54 * energy)
      }
    }
    if (age < .32) return
    const elapsed = age - .32
    const spread = 1 - smooth((elapsed - .7) / 1.1)
    ray(base, lift(base, 23), .49 * spread, palette.light, spread * .67, .02)
    for (let i = 0; i < 3; i++) {
      const f = saturate((elapsed - .13 * i) / .89)
      if (f > 0 && f < 1) ring(base, 2 + 10 * f, .23 * (1 - f), i % 2 ? ivory : palette.main, 1 - f)
    }
    for (let i = 0; i < 48; i++) {
      const a = i * 2.4
      const r = 1.28 + elapsed * (1.7 + i % 7 * .77)
      const height = elapsed * (i % 11 * .91 - 2) - 5.4 * elapsed ** 2
      const p = polar(impact, r, a, height)
      if (p[1] < 0) continue
      const size = .23 + .094 * (i % 5)
      const tip = polar(p, size * cos(elapsed * 6 + i), a, size * sin(elapsed * 6 + i))
      shard(p, tip, .11, i % 3 ? palette : neutral, spread)
      ray(p, polar(p, -.66, a, -.36), .03, palette.light, spread, 0)
    }
  }

  return {stage, carrier, frame, cuts, stone, light, flare, submit, dial, ascent, wings, route, discharge}
}

export function createCrystal(scene) {
  let art
  function reset() {
    if (art) art.stage.visible = false
  }
  function update(game, t, dt, camPos) {
    const siege = game.siege
    if (!siege || game.winner != null || (siege.phase === 'waiting' && siege.timer > 3.5)) {
      reset()
      return
    }
    if (!art) art = buildCrystal(scene)
    const { stage, carrier, frame, cuts, stone, light, flare } = art
    stage.visible = true
    flare.visible = false
    const marker = siege.phase === 'capture' && Math.abs(siege.charge) > .02
    const team = marker ? (siege.charge > 0 ? 0 : 1) : siege.team
    const palette = colors[team] || neutral
    const time = game.time ?? t
    const fading = siege.phase === 'breach'
    const waiting = siege.phase === 'waiting'
    const center = [siege.x, .067, siege.z]
    const height = 3.59 + .14 * sin(time * 2.36)
    const crystal = lift(center, height)
    const distance = Math.hypot(camPos.x - siege.x, camPos.y - height, camPos.z - siege.z)
    const rise = waiting ? smooth(1 - siege.timer / 3.5) : 1
    const strength = fading ? 1 - smooth(siege.age / .62) : rise
    carrier.visible = strength > 0
    if (carrier.visible) {
      const size = strength * smooth((distance - .68) / 1.84)
      carrier.position.set(...crystal)
      carrier.scale.setScalar(size)
      frame.rotation.y = -.67 * time
      frame.rotation.z = .17 * sin(time * 1.9)
      stone.rotation.y = 1.23 * time
      stone.geometry = cuts[team == null ? 0 : team + 1]
      light.material.color.setHex(palette.main)
      light.material.opacity = .78 + .12 * sin(time * 4)
      art.dial(center, siege, palette, time, waiting ? strength * .44 : strength)
      art.ascent(center, crystal, palette, time, strength)
      if (siege.phase === 'escort') {
        art.wings(crystal, siege, palette, time, size)
        art.route(center, siege, palette, time)
      }
    }
    if (fading && siege.target) art.discharge(siege, palette, time)
    art.submit()
  }
  return { update, reset }
}
