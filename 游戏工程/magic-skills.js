import {magicGeometry, turn, saturate, lift, polar, between} from './magic-geometry.js'
import {impactRadius} from './wind.js'

const palettes = {
  mage:     {main:0x36dfff, light:0xe8ffff, dark:0x226edd},
  knight:   {main:0xff742f, light:0xffee9e, dark:0xb42018},
  archer:   {main:0x3fffb4, light:0xf4ffcc, dark:0x039c98},
  guardian: {main:0xffbe38, light:0xffffba, dark:0x603343},
  rogue:    {main:0xbf74ff, light:0xffc2fb, dark:0x4617b6}
}
export const spellColor = role => palettes[role].main

const half = Math.PI
const {sin, cos} = Math
const easeOut = f => 1 - (1 - f) ** 3
const atFeet = u => [u.x, .075, u.z]

export function createMagic(scene, {wave, flash, burst}) {
  const {strip, ray, ring, shard, triangle, submit} = magicGeometry(scene)
  const actions = []

  // Tapered ribbons follow the weapon's direction. An inner band with
  // decreasing opacity gives each cutting edge a trail of its own.
  function crescent(o, r, axis, arc, slope, p, alpha, width = .65) {
    function ribbon(f) {
      const a = axis + arc * (f - .5)
      const h = slope * (f - .5)
      const fade = sin(half * f)
      return [polar(o, r, a, h), polar(o, r - width * fade, a, h - .23 * fade), fade]
    }
    strip(25, ribbon, p.main, alpha, p.dark, 0)
    strip(25, f => {
      const [a, , fade] = ribbon(f)
      return [a, lift(a, .11 * fade), fade]
    }, p.light, alpha, p.main, alpha)
  }

  function sigil(o, r, p, sides, angle, opacity) {
    ring(o, r, .085, p.main, opacity)
    ring(o, r * .9, .03, p.light, opacity)
    ring(o, r * .89, .05, p.main, opacity * .78, sides, angle)
    strip(64, f => [polar(o, r, turn * f), polar(o, r * .36, turn * f)],
      p.main, opacity * .27, p.dark, 0)
    for (let i = 0; i < sides * 2; i++) {
      const a = angle + i * half / sides
      const b = polar(o, r * .936, a)
      const c = polar(o, r * (i % 2 ? .866 : .72), a)
      const d = polar(o, r * .936, a + .033)
      const e = polar(o, r * .936, a - .033)
      triangle(c, d, e, p.light, opacity)
      triangle(d, polar(b, .33, a), e, p.main, opacity)
    }
  }

  function wings(o, span, axis, p, opacity, fold) {
    for (const side of [-1, 1]) {
      function local(x, y, z = 0) {
        return polar(polar(o, x * span * side, axis + half/2), z * span, axis, y * span)
      }
      const elbow = local(.37, .21 + fold * .22, .03)
      ray(o, elbow, span * .015, p.light, opacity)
      for (let i = 0; i < 7; i++) {
        const f = i/7
        const root = between(elbow, o, f)
        const tip = local(1 - .59 * f, .32 + fold * .4 - f * .64, -.2 + f * .19)
        const edge = lift(between(root, tip, .45), -.075 * span)
        triangle(root, edge, tip, i % 2 ? p.main : p.light, opacity * (1 - .48 * f))
        ray(root, tip, span * .007, p.light, opacity)
      }
    }
  }

  function iceStorm(o, radius, age, p, alpha) {
    const angle = age * .58
    sigil(o, radius, p, 6, angle, alpha)
    for (let j = 0; j < 6; j++) {
      const a = angle + j * turn / 6
      const b = polar(o, radius * .53, a)
      ray(o, polar(o, radius * .78, a), .029, p.light, alpha)
      for (const sign of [-1, 1]) ray(b, polar(b, 1.68, a + sign), .028, p.light, alpha)
      crescent(lift(o, .42 + j % 3 * .91), radius * .96, a + age * 1.85, 1.55, .84, p, .65 * alpha, .38)
    }
    for (let j = 0; j < 32; j++) {
      const a = j * turn / 32
      const rise = (.52 + .23 * sin(j * 47 + age * 5)) * saturate(age * 4)
      const base = polar(o, radius * (.9 + .085 * sin(j * 139)), a)
      shard(base, polar(base, rise * .54, a, rise * 2.55), rise * .474, p, alpha)
    }
    for (let i = 0; i < 90; i++) {
      const a = age * 1.82 + i * 2.4
      const r = radius * (.24 + .73 * ((i * 37) % 100) / 100)
      const y = (1 + (i * .379 - age * 1.35) % 1) % 1 * 6.7
      const tip = polar(o, r, a, y)
      ray(tip, polar(o, r, a - .088, y + .82), .038, i % 2 ? p.main : p.light, alpha, 0)
    }
  }

  function solarSword(o, radius, age, p, alpha, axis) {
    const strike = saturate(age / .4)
    const elapsed = Math.max(0, age - .4)
    const point = lift(o, 8 * (1 - strike * strike) - 4 * elapsed)
    const guard = lift(point, 4.5)
    const side = axis + half / 2
    const top = lift(guard, 1.83)
    const weight = .32 + strike * .68
    sigil(o, radius, p, 8, age * 1.85, alpha)
    for (let i = 0; i < 4; i++) {
      const a = side + i * half / 2
      const edge = polar(guard, .42 * weight, a)
      const next = polar(guard, .42 * weight, a + half/2)
      triangle(point, edge, next, i % 2 ? p.main : p.light, alpha)
      ray(point, edge, .035, p.light, alpha)
      const horn = polar(guard, i % 2 ? .65 : 1.42, a, .53)
      triangle(horn, lift(guard, -.46), lift(guard, .29), p.main, alpha)
      ray(guard, horn, .092, p.light, alpha)
    }
    ray(point, top, .19, p.light, alpha)
    shard(lift(top, -.34), lift(top, .42), .28, p, alpha)
    for (let j = 0; j < 18; j++) {
      const a = j * turn / 18
      const b = polar(o, radius * (.62 + .31 * cos(47*j)), a)
      const height = elapsed ? (1 + .48 * sin(j * 94)) * 4.8 : 1
      ray(b, polar(b, .68, a, height), elapsed ? .21 : .055, p.main, alpha, 0)
      if (!elapsed) continue
      const crack = polar(o, radius * .46, a + .11)
      ray(o, crack, .09, p.light, alpha)
      ray(crack, polar(o, radius, a), .065, p.main, alpha)
    }
    if (elapsed) ring(o, radius * easeOut(saturate(elapsed / .35)), .26, p.light, alpha)
  }

  function arrowStorm(o, radius, age, p, alpha, axis) {
    sigil(o, radius, p, 5, -age * .55, alpha)
    const perch = lift(o, 5.45 + sin(age * 4) * .26)
    wings(perch, radius * .76, axis, p, alpha * .8, .36 * sin(age * 6))
    shard(lift(perch, -.89), lift(perch, .89), .43, p, alpha)
    ring(lift(o, 5.14), radius * .71, .075, p.main, alpha * .67)
    for (let i = 0; i < 49; i++) {
      const flight = age * 1.97 + i * .618
      const f = flight % 1
      const a = i * 2.4 + Math.floor(flight) * 1.8
      const ground = polar(o, radius * Math.sqrt((.733 * i + .32) % 1), a)
      if (f < .83) {
        const tip = polar(ground, (1-f/.83) * -1.7, axis, (1-f/.83) * 9)
        const tail = polar(tip, -.49, axis, 2.59)
        ray(tip, tail, .033, p.main, alpha, 0)
        ray(tip, between(tip, tail, .42), .022, p.light, alpha)
        for (const side of [-1, 1]) {
          const fin = polar(between(tip, tail, .16), .11 * side, axis + half/2)
          triangle(tip, fin, between(tip, tail, .11), p.light, alpha)
        }
      } else {
        ring(ground, .12 + (f-.83) * 3, .06, p.light, alpha * (1-f) * 5, 12)
      }
    }
  }

  function rampart(o, radius, age, p, alpha) {
    sigil(o, radius, p, 8, half/8, alpha)
    const height = easeOut(saturate(age * 3)) * alpha
    for (let i = 0; i < 12; i++) {
      const a = turn * i / 12 + half / 12
      const base = polar(o, radius, a)
      const h = (i % 3 ? 2.43 : 4.28) * height
      const top = polar(base, .32, a, h)
      const corners = []
      for (let j = 0; j < 4; j++) {
        const angle = a + half / 4 + j * half / 2
        const b = polar(base, .63, angle)
        const t = polar(top, .44, angle)
        corners.push([b, t])
        ray(b, t, .043, p.main, alpha)
        triangle(t, polar(top, .44, angle + half / 2), lift(top, .79 * height), p.light, alpha)
      }
      strip(4, f => corners[(f*4) % 4], p.dark, .54*alpha, p.main, .79*alpha)
      for (const f of [.24, .81, .91]) ring(between(base, top, f), .69 - f * .19, .087, p.light, alpha, 4, a + half/4)
      const crack = polar(o, radius * .57, a + .145)
      ray(o, crack, .043, p.light, alpha)
      ray(crack, base, .057, p.main, alpha)
      const neighbor = polar(o, radius, a + half / 6)
      ray(lift(base, height*.68), lift(neighbor, height*.68), .035, p.light, alpha)
    }
    ring(lift(o, height * 3.95), radius * 1.06, .062, p.main, .76 * alpha, 12, half/12)
  }

  function shadowDance(o, radius, age, p, alpha) {
    sigil(o, radius, p, 4, age * 1.59, alpha)
    for (let i = 0; i < 3; i++) {
      const a = turn / 3 * i + age * 5
      crescent(lift(o, .75 + i * .68), radius * .89, a, 2.65, 1.2, p, alpha, 1.7)
    }
    for (let j = 0; j < 8; j++) {
      const f = (age - j * .2) / .47
      if (f < 0 || f >= 1) continue
      const a = j * 2.4
      const first = polar(o, radius, a, j % 2 ? 3.54 : .25)
      const end = polar(o, -radius, a, j % 2 ? .25 : 3.54)
      const front = between(first, end, easeOut(saturate(f * 1.48)))
      const back = between(first, end, saturate(f * f * 1.2))
      ray(back, front, .21 * (1-f), p.dark, alpha*.3, alpha)
      ray(back, front, .073, p.light, alpha*.28, alpha)
      shard(lift(front, -.78), lift(front, .78), .31, p, alpha*(1-f))
    }
  }

  const ultimates = {
    mage:iceStorm, knight:solarSword, archer:arrowStorm,
    guardian:rampart, rogue:shadowDance
  }
  const castDirection = new WeakMap()

  function event(e) {
    const {kind, src, x, y, z} = e
    const p = palettes[src.role]
    const origin = [x, y, z]
    const axis = -(e.yaw ?? src.yaw)
    if(e.type==='wind'){
      actions.push({role:src.role,kind:'impact',origin,axis,age:0,duration:.86})
      return
    }
    if (e.type === 'combo') {
      flash(x, y, z, p.main, 3.4)
      burst(x, y, z, p.light, 15, 1.22)
      const counter = src.role === 'knight' && kind === 'w'
      wave(x, z, p.main, counter ? 5.5 : 1.8, .46)
      actions.push({role:src.role, kind:'combo', origin, axis, counter, age:0, duration:.4})
      return
    }
    if (kind === 'r') {
      wave(x, z, p.light, e.radius, .47)
      burst(x, .17, z, p.main, 54, 1.73, .87)
      flash(x, .65, z, p.main, e.radius)
      return
    }
    const end = [e.tx, e.ty, e.tz]
    if (kind === 'fire' && (src.role === 'archer' || src.role === 'mage')) return
    if (kind === 'w') {
      wave(x, z, p.main, e.radius || 3)
      burst(x, .15, z, p.light, 35, 1.38)
    }
    if (kind === 'e') {
      wave(e.tx, e.tz, p.main, 2.1, .32)
      for (let i = 0; i < 10; i++) {
        const pos = between(origin, end, i * .1)
        burst(pos[0], .75, pos[2], p.main, 4)
      }
    }
    const duration = {q:.54, w:.67, e:.42, fire:src.role === 'rogue' ? .22 : .31}[kind]
    actions.push({role:src.role, kind, origin, end, axis, radius:e.radius, stage:e.stage, age:0, duration})
  }

  function action(effect) {
    const {role, kind, origin:o, end, axis, radius, stage, age, duration} = effect
    if(kind==='impact'){
      const progress=age/duration
      const r=impactRadius*easeOut(progress)
      const tint={main:0x34edff,dark:0x4567b9,light:0xffeba7}
      sigil(o,r,tint,8,axis+progress,1-progress)
      for(let i=0;i<16;i++){
        const angle=i*turn/16+axis
        const foot=polar(o,r,angle)
        const h=(i%2?1.2:2.25)*sin(progress*half)
        shard(foot,polar(foot,h*.45,angle,h),h*.19,tint,1-progress)
      }
      return
    }
    const p = palettes[role]
    const f = saturate(age / duration)
    const sweep = easeOut(f)
    const alpha = 1 - f * f
    const side = axis + half / 2
    if (kind === 'combo') {
      const scale = effect.counter ? 5.5 : 1.25
      for (const sign of [-1, 1]) {
        const a = polar(o, scale * sweep, side, sign * sweep)
        const b = polar(o, -scale * sweep, side, -sign * sweep)
        ray(a, b, .07 * alpha, p.light, alpha)
        if (effect.counter) crescent(o, sweep * scale, axis + sign*1.5, half, sign, p, alpha)
      }
    } else if (kind === 'fire') {
      if (role === 'guardian') {
        const point = [end[0], .09, end[2]]
        ring(point, .16 + sweep * 1.7, .085, p.main, alpha, 8)
        ray(lift(point, 2.92 * alpha), point, .12, p.light, 0, alpha)
      } else {
        const sign = stage === 2 ? -1 : 1
        const arc = role === 'rogue' ? 1.8 : 2.35
        const r = radius * (.46 + .53 * sweep)
        crescent(o, r, axis + sign * (sweep - .6), arc, sign * 1.2, p, alpha)
        if (stage === 3 || role === 'rogue') crescent(o, r, axis - (sweep - .6), arc, -1.2, p, alpha)
      }
    } else if (kind === 'q') {
      if (role === 'guardian') {
        for (let j = 1; j <= 9; j++) {
          const center = between(o, end, j / 9)
          const height = saturate((f - j*.03) * 8) * alpha
          for (const sign of [-1, 1]) {
            const base = polar(center, sign * radius * .83, side)
            shard(base, polar(base, .48, axis, height * (1.19 + .35 * sin(j))), .33 * height, p, alpha)
            ray(lift(center,.08), lift(base,.08), .061, p.light, alpha)
          }
        }
        ray(lift(o, .09), lift(end,.09), .125, p.main, alpha)
      } else if (role === 'knight') {
        crescent(lift(o, .18 + 2.6*sweep), radius * (.48 + .52 * sweep), axis, 2.8, .23, p, alpha, 1.5)
        for (let j = -6; j <= 6; j++) {
          const base = polar(o, radius, axis + j * .216)
          ray(base, polar(base, .62, axis, sweep * 4.74), .14 * alpha, p.main, alpha, 0)
        }
      } else if (role === 'archer') {
        const center = polar(o, 2 + 5*sweep, axis, -.58)
        wings(center, 1.89, axis, p, alpha*.75, .59 - sweep)
      } else {
        crescent(lift(o, -.22), 1.9 + f * 6, axis, 1.27, role === 'mage' ? 1.24 : -.87, p, alpha)
      }
    } else if (kind === 'w') {
      if (role === 'archer') {
        wings(polar(o, 3.4, axis, .95 + sweep*.83), 2.7 + sweep, axis, p, alpha*.68, sweep-.58)
      } else if (role === 'rogue') {
        for (let j = 0; j < 3; j++) {
          crescent(lift(o, .53 + .52*j), .71 + sweep*4.79, axis + j*2.1 + 4*f, 2.64, .81, p, alpha, 1.04)
        }
      } else {
        const sides = role === 'guardian' ? 8 : 6
        const reach = role === 'knight' ? 2.38 : radius * sweep
        if (reach > .2) sigil(lift(o,.08), reach, p, sides, axis, alpha)
        for (let i = 0; i < sides; i++) {
          const angle = axis + (i + .5) * turn / sides
          const point = polar(o, reach, angle)
          const top = lift(point, 2.9 * sin(f * half))
          ray(point, top, .06, p.light, alpha, 0)
          const other = polar(o, reach, angle + turn / sides)
          strip(1, t => {
            const base = t ? other : point
            return [base, lift(base, 2.9 * sin(f * half))]
          }, p.main, .29 * alpha, p.light, 0)
        }
      }
    } else if (kind === 'e') {
      for (const sign of [-1, 1]) {
        strip(16, t => {
          const point = between(o, end, t)
          const line = polar(point, sign * (1 + .43 * sin(t * turn + f * 5)), side, .83 + sin(t * half))
          return [line, lift(line, -.58), sin(t * half)]
        }, p.light, alpha, p.main, 0)
      }
      if (role === 'archer') wings(lift(o, 1.74), 2.21, axis, p, alpha, .62 - f * .94)
      else if (role === 'guardian') ring(lift(end,.1), radius * sweep, .2, p.light, alpha, 8)
      else crescent(lift(end, .97), 1.82 + sweep, axis, 2.8, role === 'rogue' ? -1.7 : .78, p, alpha)
    }
  }

  function projectile(shot, position, direction, t) {
    const role = shot.src.role, p = palettes[role]
    const o = [position.x, position.y, position.z]
    const axis = Math.atan2(direction.x, -direction.z)
    const side = axis + half / 2
    if (role === 'rogue') {
      for (let j = 0; j < 4; j++) {
        const a = t * 32 + j * half / 2
        const point = angle => polar(o, .47 * cos(angle), side, .47 * sin(angle))
        triangle(o, point(a), between(o, point(a+.9), .51), p.light)
        ray(o, point(a), .034, p.main, 1)
      }
    } else if (role === 'archer') {
      const arrow = len => polar(o, -len, axis, -direction.y * len)
      for (const sign of [-1, 1]) {
        triangle(o, polar(arrow(.45), .18 * sign, side), arrow(.32), p.light)
        triangle(arrow(1.04), polar(arrow(1.54), .17 * sign, side), arrow(1.47), p.main)
      }
      ray(o, arrow(1.6), .026, p.light, 1)
    } else if (role === 'mage' && shot.kind === 'q') {
      for (const sign of [-1, 1]) strip(18, f => {
        const a = turn * f + t * 12
        const center = polar(o, -f*2.7, axis, -direction.y*f*2.7)
        const tip = polar(center, sign * .27 * cos(a), side, sign * .27 * sin(a))
        return [tip, lift(tip, .08), 1-f]
      }, p.light, 1, p.main, .44)
    }
  }

  function update(game, t, dt) {
    const wind=game.wind
    if(wind?.flying&&wind.target){
      const point=atFeet(wind.target)
      const tint=wind.drop?0xffd872:0x77fff8
      ring(point,impactRadius,.096,tint,.93)
      ring(point,impactRadius*.94,.039,0xffffff,.84)
      for(let j=0;j<8;j++){
        const angle=j*turn/8+t
        const tip=polar(point,impactRadius*.79,angle)
        triangle(tip,polar(point,impactRadius,angle-.04),polar(point,impactRadius,angle+.04),tint,.87)
      }
      ring(point,.52,.06,tint,.95,4,t*3)
      ray(point,lift(point,.82),.062,0xffedaa,.87,0)
    }
    const player = game.player
    const p = palettes[player.role]
    for (const zone of game.zones) {
      if (!castDirection.has(zone)) castDirection.set(zone, -player.yaw)
      const age = zone.duration - zone.life
      const alpha = saturate(zone.life * 5)
      ultimates[zone.role](atFeet(zone), zone.radius, age, palettes[zone.role], alpha, castDirection.get(zone))
    }
    for (let i = actions.length - 1; i >= 0; i--) {
      const effect = actions[i]
      effect.age += dt
      if (effect.age >= effect.duration) actions.splice(i, 1)
      else action(effect)
    }
    for (const u of game.units) {
      if (u.dead || !(u.mark > 0 || u.stun > 0)) continue
      const o = atFeet(u)
      if (u.mark > 0) {
        ring(o, u.radius + .35, .073, p.main, .88, 4, t * 2)
        ring(o, u.radius + .31, .029, p.light, .94, 4, -t * 2)
      }
      if (u.stun > 0) {
        const crown = lift(o, u.height + u.y)
        for (let j = 0; j < 3; j++) {
          const b = polar(crown, .42, t*6 + j*turn/3)
          shard(lift(b,-.126),lift(b,.126),.089,p,1)
        }
      }
    }
    submit()
  }
  function reset() {
    actions.length = 0
    submit()
  }
  return {event, update, projectile, reset}
}
