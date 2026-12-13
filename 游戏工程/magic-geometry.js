import * as T from 'three'

export const turn = 2 * Math.PI
export const saturate = x => Math.max(0, Math.min(1, x))
export const lift = (p, y) => [p[0], p[1] + y, p[2]]
export const polar = (p, r, angle, y = 0) => [
  p[0] + Math.sin(angle) * r, p[1] + y, p[2] - Math.cos(angle) * r
]
export const between = (a, b, f) => [
  a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f
]

// Spell meshes share a streaming vertex buffer. Each frame only uploads the
// occupied range, regardless of the number of arrows, pillars or sword trails.
export function magicGeometry(scene) {
  const capacity = 36000
  const geometry = new T.BufferGeometry()
  const makeAttribute = (name, size) => {
    const buffer = new T.BufferAttribute(new Float32Array(capacity * size), size)
    buffer.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name, buffer)
    return buffer
  }
  const position = makeAttribute('position', 3)
  const color = makeAttribute('color', 4)
  const material = new T.MeshBasicMaterial({
    side:T.DoubleSide, vertexColors:true, transparent:true, depthWrite:false, fog:false
  })
  material.forceSinglePass = true
  // Fade effects that approach the eye, especially when stepping through an ultimate.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.a *= smoothstep(0.38, 1.35, 1.0 / gl_FragCoord.w);'
    )
  }
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 1
  scene.add(mesh)
  const colors = new Map()
  let count = 0

  function vertex(p, tint, opacity) {
    let rgb = colors.get(tint)
    if (!rgb) {
      rgb = new T.Color(tint)
      colors.set(tint, rgb)
    }
    position.setXYZ(count, p[0], p[1], p[2])
    color.setXYZW(count++, rgb.r, rgb.g, rgb.b, opacity)
  }

  function submit() {
    mesh.visible = count > 0
    geometry.setDrawRange(0, count)
    if (!count) return
    for (const attribute of [position, color]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, count * attribute.itemSize)
      attribute.needsUpdate = true
    }
    count = 0
  }

  function triangle(a, b, c, tint, opacity = 1) {
    if (count + 3 > capacity) return
    vertex(a, tint, opacity)
    vertex(b, tint, opacity)
    vertex(c, tint, opacity)
  }

  // A strip takes its colour across the width and tapers at either end
  // according to the third value in each sample.
  function strip(steps, sample, tint, opacity, outer = tint, outerOpacity = opacity) {
    if (count + 6 * steps > capacity) return
    let [a, b, fade = 1] = sample(0)
    for (let i = 1; i <= steps; i++) {
      const [c, d, next = 1] = sample(i / steps)
      vertex(a, tint, opacity * fade)
      vertex(b, outer, outerOpacity * fade)
      vertex(c, tint, opacity * next)
      vertex(b, outer, outerOpacity * fade)
      vertex(d, outer, outerOpacity * next)
      vertex(c, tint, opacity * next)
      a = c
      b = d
      fade = next
    }
  }

  function ring(p, radius, width, tint, opacity, sides = 64, rotation = 0) {
    strip(sides, f => {
      const angle = rotation + turn * f
      return [polar(p, radius, angle), polar(p, radius - width, angle)]
    }, tint, opacity)
  }

  // A pair of perpendicular quads keeps the streak readable from above
  // as well as from the player's eye height.
  function ray(a, b, width, tint, opacity, endOpacity = opacity) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]
    const length = Math.hypot(dx, dy, dz)
    if (length < 1e-4) return
    const span = Math.hypot(dx, dz)
    const nx = span > 1e-4 ? dz / span : 1
    const nz = span > 1e-4 ? -dx / span : 0
    function plane(x, y, z) {
      strip(1, f => {
        const o = f ? b : a
        return [[o[0]-x,o[1]-y,o[2]-z], [o[0]+x,o[1]+y,o[2]+z], f ? endOpacity : opacity]
      }, tint, 1)
    }
    plane(nx * width, 0, nz * width)
    plane(-nz * dy * width / length, span * width / length, nx * dy * width / length)
  }

  function shard(base, tip, width, palette, opacity) {
    const waist = between(base, tip, .26)
    const corners = []
    for (let i = 0; i < 4; i++) corners.push(polar(waist, width, i * Math.PI / 2 + .48))
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i+1)%4]
      triangle(base, a, b, palette.dark, opacity)
      triangle(tip, a, b, [palette.main,palette.light,palette.main,palette.dark][i], opacity)
    }
  }
  return {triangle, strip, ring, ray, shard, submit}
}
