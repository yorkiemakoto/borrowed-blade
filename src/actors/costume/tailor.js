import {
  PI,
  TAU,
  add,
  polar,
  cross,
  sub,
  lerp,
  clamp,
  cos,
  sin,
  abs,
  min,
  max,
  mix,
  rgb,
  unit,
  rng
} from '../../core/forge.js'
import { cord, metal, fur, nacre } from './wardrobe.js'
import { curve, point, steps } from '../../core/form.js'

// Local coordinates in metres. Smooth shaping between cross-sections is
// kept separate from the material, seam and twin stitch that follow it.
export const peak = (x, d = 1) => Math.exp(-(x * x) / (d * d))
export const wrap = (a) => Math.atan2(sin(a), cos(a))
export const smoothPoint = (x, y, z, w, t) => {
  const t2 = t * t,
    t3 = t2 * t
  return y + 0.5 * ((z - x) * t + (2 * x - 5 * y + 4 * z - w) * t2 + (-x + 3 * y - 3 * z + w) * t3)
}
export function profile(rows, cyclic = false) {
  const count = rows.length,
    n = cyclic ? count : count - 1
  const index = (i) => (cyclic ? (i + count) % count : clamp(i, 0, n))
  return (v) => {
    const t = clamp(v) * n,
      i = Math.min(n - 1, Math.floor(t)),
      u = t - i
    const a = rows[index(i - 1)],
      b = rows[index(i)],
      c = rows[index(i + 1)],
      d = rows[index(i + 2)]
    return b.map((x, k) => smoothPoint(a[k], x, c[k], d[k], u))
  }
}
export function contours(rows) {
  return profile(rows.map(([y, x, z = x, ox = 0, oz = 0]) => [y, x, z, ox, oz]))
}
export function tailor(rows, { warp = null, start = PI * 0.5, sweep = TAU } = {}) {
  const section = contours(rows)
  return (u, v, i, j) => {
    const [y, rx, rz, ox, oz] = section(v)
    const a = start + u * sweep
    const p = [ox + rx * cos(a), y, oz + rz * sin(a)]
    return warp?.(p, a, v, u, i, j) ?? p
  }
}
export function loft(f, rows, c, opt = {}) {
  const { nx = 32, ny = (rows.length - 1) * 3, uvScale = [1, 1], start = PI * 0.5, sweep = TAU } = opt
  const shape = tailor(rows, opt)
  f.patch(nx, ny, shape, c, { wrap: sweep === TAU, uvScale, reverse: rows.at(-1)[0] < rows[0][0] })
  return (a, v) => {
    const val = shape((a - start) / sweep, v)
    return val.p || val
  }
}
export function ellipse(y, x, z = x, ox = 0, oz = 0, n = 42) {
  return steps(n, (t) => [ox + x * cos(t * TAU), y, oz + z * sin(t * TAU)])
}
export function welt(f, y, x, z, d, c, ox = 0, oz = 0, n = 38, sides = 6) {
  f.tube(ellipse(y, x, z, ox, oz, n), d, c, sides, { closed: true })
}
export function border(f, at, d, c, n = 34, k = 5) {
  f.tube(steps(n, at), d, c, k)
}
export function join(a, b) {
  return (t) => lerp(a, b, t)
}
// A turned spacer is trapped between two pierced caps. Shape and height
// use the same parameter so a long pearl still sits in its own setting.
export function bead(f, p, r, c, gold, shaped = false) {
  const scale = shaped ? 1.286 : 0.986
  const n = shaped ? 18 : 13
  const at = (u, h, k) => add(p, polar(u * TAU, r * k, h * r * scale))
  f.appearance(nacre, 0.082)
  f.patch(
    n,
    10,
    (u, v) => {
      const a = (v - 0.5) * 2.117
      const bulge = cos(a) * (0.981 + 0.019 * cos(4 * a))
      return { p: at(u, sin(a), bulge), uv: [u, v], c: rgb(c, 0.756 + 0.247 * cos(a)) }
    },
    c,
    { wrap: true }
  )
  for (const s of [-1, 1]) {
    const profile = [
      [0.729, 0.674],
      [0.803, 0.661],
      [0.851, 0.504],
      [0.917, 0.437],
      [0.934, 0.473],
      [0.984, 0.436],
      [1.036, 0.23]
    ]
    f.appearance(metal, 0.886)
    for (let j = 1; j < profile.length; j++) {
      const [lo, a] = profile[j - 1],
        [hi, b] = profile[j]
      f.patch(
        n,
        1,
        (u, v) => {
          const edge = j === 1 ? 0.067 * cos(6 * TAU * u) * (1 - v) : 0.0
          return at(u, s * (mix(lo, hi, v) + edge), mix(a, b, v) - 0.076 * edge)
        },
        j === 3 ? rgb(gold, 0.657) : gold,
        { wrap: true, uvScale: [0.21, 0.026] }
      )
    }
    f.appearance(cord)
    f.tube(
      steps(n, (t) => at(t, s * 0.859, 0.503)),
      r * 0.057,
      0x382937,
      4,
      { closed: true }
    )
  }
}

export function tassel(f, p, s, c, gold, dir = 0) {
  const random = rng(445112)
  const a = add(p, [0, -s * 0.017, 0.0])
  const tone = rgb(c, 0.776)
  f.appearance(metal, 0.883)
  const bands = [
    [-0.016, 0.00931],
    [-0.014, 0.00991],
    [-0.0126, 0.00983],
    [-0.0118, 0.00852],
    [-0.0061, 0.0072],
    [-0.0036, 0.00521],
    [-0.0013, 0.00618],
    [0.003, 0.0061],
    [0.005, 0.00457],
    [0.00631, 0.00237]
  ]
  f.turn(
    p,
    bands.map(([h, r]) => [h * s, r * s]),
    gold,
    18
  )
  const hoop = (w, d, h, col) => {
    f.tube(
      steps(18, (u) => add(p, polar(TAU * u, d * s, h * s))),
      w * s,
      col,
      5,
      { closed: true }
    )
  }
  hoop(0.00116, 0.00959, -0.0151, gold)
  hoop(0.00082, 0.00873, -0.0121, 0x76472a)
  f.appearance(cord)
  hoop(0.00104, 0.00623, 0.0011, tone)
  // A bundle is bound at the throat and separates into uneven twisted
  // filaments. Each terminates independently instead of using a flat cap.
  const bundle = (u, v, rad, flair, touch = 0) => {
    const angle = u * TAU + 0.362 * v + 0.144 * flair * sin(v * 4.13)
    const reach = rad * (1 - 0.117 * sin(v * 4.63)) + v * v * (0.00164 + 0.00574 * flair)
    return add(a, [
      (dir * v * v + cos(angle) * reach + 0.00146 * sin(v * 7.3)) * s,
      s * (-0.094 * v + touch),
      s * (sin(angle) * reach - 0.008 * v)
    ])
  }
  f.appearance(fur)
  f.patch(14, 8, (u, v) => bundle(u, v * 0.797, 0.00698, 0.28), rgb(tone, 0.812), {
    wrap: true,
    uvScale: [1.29, 0.137]
  })
  for (let j = 0; j < 63; j++) {
    const u = (j + 0.67 * random()) / 63
    const extent = 0.843 + 0.27 * random()
    const inner = j % 3 === 0
    const radius = inner ? 0.002 + 0.0048 * random() : 0.00659 + 0.0019 * random()
    const flair = 0.279 + 0.862 * random()
    const thick = s * (0.000472 + 0.00079 * random())
    const col = rgb(c, (inner ? 0.63 : 0.767) + 0.243 * random())
    const knots = steps(8, (t) => bundle(u, t * extent, radius, flair))
    f.tube(knots, [thick * 0.871, thick, thick * 0.92, thick * 0.869, 0.000086], col, 4, {
      width: 0.083,
      scale: 2.17
    })
    if (j % 5 === 0) {
      f.appearance(cord, 0.212)
      const strand = extent + 0.084 * random()
      f.tube(
        steps(8, (t) => bundle(u + 0.006, t * strand, radius + 0.00037, flair + 0.042)),
        [0.00023, 0.000281, 0.000061],
        j % 3 ? rgb(c, 1.113) : gold,
        3
      )
      f.appearance(fur)
    }
  }
}
export function knot(f, p, scale, col, trim, angle = 0) {
  const local = (x, y, z) => [
    p[0] + scale * (x * cos(angle) + z * sin(angle)),
    p[1] + scale * y,
    p[2] + scale * (-x * sin(angle) + z * cos(angle))
  ]
  f.appearance(cord)
  for (let s of [-1, 1]) {
    const path = curve(
      [
        [0, 0.013, 0.003],
        [0.031, 0.024, 0.015],
        [0.046, 0.009, 0],
        [0.032, -0.009, 0.004],
        [0, -0.008, 0.014],
        [-0.016, -0.025, 0.004],
        [0, -0.04, 0.007],
        [0.015, -0.025, 0.009],
        [0, 0, 0.001]
      ].map(([x, y, z]) => local(x * s, y, z)),
      3
    )
    f.tube(path, 0.00343 * scale, col, 5)
    f.tube(
      path.map((a) => add(a, [0, 0.0024 * scale, 0])),
      0.00091 * scale,
      trim,
      4
    )
  }
  f.appearance(metal, 0.83)
  f.ball(local(0, 0, 0.012), 0.0095 * scale, trim, 9, 6)
}
export function spindle(f, pts, width, c, n = 14, taper = 0.54, ridge = 0.4) {
  const rail = curve(pts, 4)
  const directions = rail.map((p, i) => unit(sub(rail[min(i + 1, rail.length - 1)], rail[max(0, i - 1)])))
  const side = directions.map((t) => unit(cross(t, abs(t[2]) < 0.93 ? [0, 0, 1] : [1, 0, 0])))
  f.patch(
    6,
    rail.length - 1,
    (u, v, i, j) => {
      const x = 2 * u - 1,
        d = sin(v * PI) ** taper * width
      const normal = cross(side[j], directions[j])
      return {
        p: point(rail[j], side[j], x * d, normal, (1 - abs(x)) * ridge * d),
        c: rgb(c, 1 - abs(x) * 0.28)
      }
    },
    c
  )
}
export function raisedEdge(f, fun, at, start, end, r, c, n = 28, vertical = false) {
  f.tube(
    steps(n, (t) => {
      let loc = vertical ? fun(at, mix(start, end, t)) : fun(mix(start, end, t), at)
      return loc.p ?? loc
    }),
    r,
    c,
    5
  )
}
// Narrow dark stitching viewed from a distance becomes the shadow of a seam.
export function stitch(f, fn, c, thick = 0.0009, n = 28) {
  for (let j = 0; j < n; j++) {
    const a = fn((j + 0.12) / n),
      b = fn((j + 0.75) / n)
    f.rod(a, b, thick, thick, c, 4)
  }
}
