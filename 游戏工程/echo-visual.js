import * as T from 'three'
import {createActor} from './actors.js'
import {magicGeometry, between, lift, polar, saturate, turn} from './magic-geometry.js'

const pearl = 0xf5fffc, gold = 0xffdc86, ice = 0x59ffff, indigo = 0x7157f9
const palette = {light:pearl, main:ice, dark:indigo}

function phantomMaterial() {
  // Use the actor's existing four-channel armour colours to pick out the
  // inlaid runes through the moving light bands of the spectral body.
  return new T.ShaderMaterial({
    transparent:true, vertexColors:true, depthWrite:false, side:T.DoubleSide,
    uniforms:{phase:{value:0}, visibility:{value:0}},
    vertexShader:`
      varying vec3 vNormalEye;
      varying vec3 vPositionEye;
      varying float vHeight;
      varying vec4 vDye;
      void main(){
        vec4 world = modelMatrix * vec4(position,1.);
        vec4 eye = viewMatrix * world;
        vHeight = world.y;
        vDye = color;
        vNormalEye = normalMatrix * normal;
        vPositionEye = eye.xyz;
        gl_Position = projectionMatrix * eye;
      }
    `,
    fragmentShader:`
      uniform float phase;
      uniform float visibility;
      varying vec3 vNormalEye;
      varying vec3 vPositionEye;
      varying float vHeight;
      varying vec4 vDye;
      void main(){
        float edge = 1. - abs(dot(normalize(vNormalEye),normalize(vPositionEye)));
        float band = pow(.5+.5*cos(vHeight*7. - phase*5.),8.);
        float line = .5+.5*cos(vHeight*113.-phase*10.);
        float detail = dot(vDye.rgb,vec3(.23,.51,.26));
        vec3 spectral = mix(vec3(.055,.07,.36),vec3(.04,.86,1.),detail+.29*line);
        spectral += vec3(.18,.77,1.)*(edge*edge + band*.55);
        spectral = mix(spectral,vec3(1.,.86,.46),vDye.a*.88);
        float a = visibility*smoothstep(.72,2.85,-vPositionEye.z);
        gl_FragColor = vec4(spectral,a*(.28+.24*line+.36*edge+.12*band));
        #include <colorspace_fragment>
      }
    `
  })
}

function clockFace(fx, center, elapsed, fraction, opacity) {
  const radius = 1.36
  fx.ring(center, radius, .037, ice, .87 * opacity)
  fx.ring(center, radius * .68, .02, indigo, opacity)
  fx.strip(50, f => {
    const angle = -turn * fraction * f
    return [polar(center,1.31,angle), polar(center,1.24,angle)]
  }, gold, opacity)
  for (let i = 0; i < 24; i++) {
    const angle = i * turn / 24
    const tip = polar(center, 1.19, angle)
    const base = polar(center, i % 2 ? 1.09 : .93, angle)
    fx.ray(tip, base, i % 2 ? .016 : .037, i % 2 ? ice : pearl, opacity)
  }
  fx.ray(center, polar(center, 1.19, -turn * fraction), .047, gold, opacity)
  fx.ray(center, polar(center, .83, -turn * elapsed), .019, ice, opacity)
  if (elapsed < .46) {
    const spread = elapsed / .46
    fx.ring(center, radius + 2 * spread, .14 * (1 - spread), gold, 1 - spread)
  }
}

function castTrail(fx, frame, cast, age) {
  const f = age / .34
  const alpha = 1 - f
  const origin = [frame.x, frame.y + 1.32, frame.z]
  const point = [cast.tx, cast.ty, cast.tz]
  if (cast.kind === 'e') {
    const start = [cast.x, cast.y + .88, cast.z]
    fx.ray(start, origin, alpha * .25, ice, alpha * .2, alpha)
  } else if (cast.kind === 'w' || cast.kind === 'r') {
    const target = [cast.x, .08, cast.z]
    const radius = Math.max(2, cast.radius) * (1 - (1-f)**3)
    fx.ring(target, radius, .087, gold, alpha)
    fx.ring(target, radius * .91, .062, ice, alpha, 8, f)
    for (let i = 0; i < 8; i++) {
      const base = polar(target, radius, turn * i / 8 + f)
      fx.ray(base, lift(base, .5 + 3.2 * f), .072, ice, alpha * .86, 0)
    }
  } else if (cast.radius > 0) {
    const angle = -frame.yaw
    fx.strip(18, u => {
      const a = angle + (u - .5) * 2.4 + f - .5
      const tip = polar(origin, cast.radius * (.66 + .34 * f), a, u - .7)
      return [tip, between(tip,origin,.27), Math.sin(u * Math.PI)]
    }, ice, alpha, indigo, 0)
  } else {
    const front = between(origin, point, saturate(f * 1.55))
    const back = between(origin, point, f*f)
    fx.ray(back, front, .08, ice, 0, alpha)
    fx.ray(back, front, .036, pearl, alpha*.36, alpha)
  }
}

function impact(fx, hit, age) {
  const base = [hit.x,hit.y>3.5?hit.y:.11,hit.z]
  if (age < 0) {
    // Collapse the outer ring onto the actual check radius before the strike.
    const life = 1 + age/.26
    fx.ring(base, hit.radius, .03, ice, life * .47, 24)
    fx.ring(base, hit.radius + .5 * (1-life), .057, gold, life * .72, 24)
    return
  }
  const f = age / .34
  const alpha = 1-f
  fx.ring(base, hit.radius, .08 * alpha, ice, alpha * .78, 28)
  const center = [hit.x,hit.y,hit.z]
  for (let i = 0; i < 5; i++) {
    const angle = turn * i/5 + age
    const root = polar(center, 1.1 * f, angle, f * (i%3 - .8))
    const tip = polar(root, .32 * alpha, angle, .47 * alpha)
    fx.shard(root, tip, .12 * alpha, palette, alpha)
  }
  fx.ray(base, lift(center,1.7*f), .21*alpha, pearl, alpha, 0)
}

export function createEchoVisual(scene) {
  let fx, actor
  const actors = new Map()
  const material = phantomMaterial()
  material.forceSinglePass = true

  function reset() {
    if (actor) actor.root.visible = false
    actor = null
    fx?.submit()
  }

  function update(game, t, dt, camPos) {
    const echo = game.echo
    if (!echo?.clip) {
      if (actor) reset()
      return
    }
    fx ??= magicGeometry(scene)
    const role = game.player.role
    if (!actors.has(role)) {
      const phantom = createActor(role, 0)
      phantom.root.traverse(o => {
        if (o.isMesh) o.material = material
      })
      scene.add(phantom.root)
      actors.set(role, phantom)
    }
    actor = actors.get(role)
    const {frames, index, playhead, start, attack} = echo.clip
    const elapsed = playhead - start
    const previous = frames[Math.max(0,index-1)]
    const next = frames[Math.min(index,frames.length-1)]
    const f = saturate((playhead - previous.at) / Math.max(.00001,next.at - previous.at))
    const {root} = actor
    root.position.lerpVectors(previous,next,f)
    const angle = next.yaw - previous.yaw
    root.rotation.y = previous.yaw + Math.atan2(Math.sin(angle),Math.cos(angle)) * f
    const opacity = saturate(.4 + elapsed * 5) * saturate(echo.remaining * 4.6)
    const distance = camPos.distanceTo(root.position)
    root.visible = opacity > 0 && distance > .9
    material.uniforms.visibility.value = opacity
    material.uniforms.phase.value = elapsed
    actor.animate(playhead,dt,Math.min(1,previous.speed/7),attack,0,false)

    const origin = root.position.toArray()
    if (root.visible) {
      clockFace(fx,lift(origin,.08),elapsed,echo.remaining/echo.duration,opacity)
      for (let i = 0; i < 12; i++) {
        const a = turn * i/12 - elapsed * 2.1
        const step = (elapsed*1.35 + i*.37)%1
        const base = polar(origin,1.1 - .5 * step,a,step * 2.6)
        fx.shard(base,lift(base,.15),.047,palette,opacity * (1-step))
      }
    }
    for (let i = Math.max(0,index-1); i >= 0; i--) {
      const frame = frames[i]
      const age = playhead - frame.at
      if (age > .5) break
      const pos = [frame.x,frame.y+.14,frame.z]
      const after = frames[i+1]
      const end = i+1 < index ? [after.x,after.y+.14,after.z] : lift(origin,.14)
      const fade = saturate(1-age*2) * opacity
      fx.ray(pos,end,.052,ice,fade)
      const height = .85 * fade
      fx.strip(1,k => {
        const point = k ? end : pos
        return [point,lift(point,height)]
      }, ice, .37*fade, indigo, 0)
    }

    // Only inspect the active portion of the tape, also when scrubbing replays.
    let first = index
    while (first > 0 && frames[first-1].at > playhead - .34) first--
    for (let i = first; i < frames.length; i++) {
      const frame = frames[i]
      if (frame.at < start - 1e-7) continue
      const age = playhead - frame.at
      if (age < -.26) break
      if (age >= 0) for (const cast of frame.casts) castTrail(fx,frame,cast,age)
      for (const hit of frame.hits) impact(fx,hit,age)
    }
    fx.submit()
  }
  return {update,reset}
}
