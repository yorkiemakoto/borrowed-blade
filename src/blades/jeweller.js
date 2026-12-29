import { PI, TAU, abs, cos, sin, sub, rgb, unit, cross, min } from '../core/forge.js'
import { gemstone, metal } from '../actors/costume/wardrobe.js'
import { steps, point } from '../core/form.js'

export function mountFrame(origin, normal = [0, 0, 1], up = [0, 1, 0]) {
  const z = unit(normal)
  const x = unit(cross(abs(z[0] * up[0] + z[1] * up[1] + z[2] * up[2]) > 0.997 ? [1, 0, 0] : up, z))
  const y = cross(z, x)
  return (a, b, c) => point(origin, x, a, y, b, z, c)
}

// Planar coordinates on the girdle are retained through the rounded
// crown and angled facets. The stone shader uses that plane to refract
// inclusions below the polished surface, in the local frame of the mount.
export function cabochon(f, centre, radii, tone, options = {}) {
  const {
    normal,
    up,
    sides = 28,
    cut = false,
    weight = 0.014,
    seat = true,
    rim = 0xbe8b4f,
    claws = 0
  } = options
  const [a, b, d] = radii,
    at = mountFrame(centre, normal, up),
    size = min(a, b)
  const oval = (q, rx, ry, h) => at(rx * cos(q), ry * sin(q), h)
  if (seat) {
    f.appearance(metal, 0.897)
    const rimAt = (t, v) => {
      const q = TAU * t
      const h = d * (-0.513 + 0.792 * v),
        l = 1.141 - 0.061 * v + 0.029 * sin(PI * v)
      return oval(q, a * l, b * l, h)
    }
    f.patch(sides, 4, rimAt, rim, { wrap: true, uvScale: [0.319, 0.019] })
    const n = cut ? 2 * sides : sides
    f.patch(
      n,
      3,
      (t, v) => {
        const q = t * TAU
        const scale = 1.067 - 0.249 * v
        return oval(q, a * scale, b * scale, d * (0.272 - 0.267 * v))
      },
      rgb(rim, 0.672),
      { wrap: true }
    )
    f.tube(
      steps(sides, (t) => oval(t * TAU, a * 1.019, b * 1.019, d * 0.286)),
      size * 0.082,
      rim,
      8,
      { closed: true }
    )
  }
  f.appearance(gemstone, 0.043, weight)
  if (cut) {
    const facet = (k, along, v) => {
      const q = ((k + along) * TAU) / sides
      const r = (0.963 - 0.345 * v) * (1 - 0.043 * cos(PI * (k + along)))
      const x = cos(q) * r,
        y = sin(q) * r
      const h = 0.07 + 0.755 * v
      return { p: at(x * a, y * b, h * d), uv: [x, y] }
    }
    for (let k = 0; k < sides; k++) {
      f.patch(1, 1, (u, v) => facet(k, u, v), rgb(tone, 0.869 + 0.13 * sin(3.8 + k)))
      // Only the outer facets are tilted. The table has one normal,
      // including its centre, independent of the triangulation fan.
      const top = unit(normal || [0, 0, 1])
      f.patch(
        1,
        1,
        (u, v) => {
          const edge = facet(k, u, 1)
          const [x, y] = edge.uv
          const w = 1 - v
          return { p: at(a * x * w, b * y * w, d * 0.825), n: top, uv: [x * w, y * w] }
        },
        tone
      )
    }
  } else {
    f.patch(
      sides,
      12,
      (u, v) => {
        const q = TAU * u
        const r = cos(v * PI * 0.5)
        const x = cos(q) * r,
          y = sin(q) * r
        const h = sin(v * PI * 0.5)
        const n = unit(sub(at(x / a, y / b, h / d), centre))
        return { p: at(x * a, y * b, d * h), uv: [x, y], n }
      },
      tone,
      { wrap: true }
    )
  }
  if (claws > 0) {
    f.appearance(metal, 0.891)
    for (let j = 0; j < claws; j++) {
      const q = ((j + 0.5) * TAU) / claws
      const path = [
        [1.181, 0.0],
        [1.121, 0.357],
        [0.98, 0.473],
        [0.876, 0.554]
      ].map(([m, h]) => oval(q, m * a, m * b, h * d))
      f.stroke(path, [0.068 * size, 0.097 * size, 0.066 * size, 0.024 * size], rim, 6, 2)
    }
  }
}
