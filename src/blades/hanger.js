import { TAU, PI, sin, cos, ramp, rgb, add, mul, sub, lerp, unit, cross, blend } from '../core/forge.js'
import { curveAt, steps, point, dot } from '../core/form.js'
import { border, bead, stitch, tassel } from '../actors/costume/tailor.js'
import { metal, leather, cord, enamel } from '../actors/costume/wardrobe.js'
import { hang } from '../actors/costume/suspension.js'
import { schools } from './blade.js'
import { yokes } from './sheath.js'

const wax = 0x663620
const black = 0x291720
// The leather passes under the rail, turns over it, and is caught by
// a pair of rivets. Blend to a stationary belt bone at the other end.
export function baldric(f, o, s, x, y, z, transform, shape) {
  const c = schools[o.type],
    out = mul(z, s)
  f.pins = []
  const leatherwork = blend(black, o.glove, 0.46)
  for (const i of [0, 1]) {
    const v = yokes[i]
    const rail = transform([v, shape.section(v).width + 0.029, 0])
    const angle = s * (i === 0 ? 1.962 : 2.352)
    const belt = (a, v, h = 0) => {
      const d = 0.0164 + h
      const w = (o.type ? 0.2 : 0.187) + d,
        k = (o.type ? 0.166 : 0.151) + d
      return [w * sin(a), 0.004 + 0.106 * v + 0.006 * sin(a * 2) + 0.006 * cos(a), k * cos(a)]
    }
    const strap = (u, v, h = 0) => {
      const across = (u - 0.5) * 0.213
      const a = angle + across * (1 - 0.107 * sin(v * PI))
      return belt(a, 0.079 + 0.824 * v, 0.0033 + 0.0041 * sin(PI * v) + h)
    }
    const base = strap(0.5, 0.629, 0.00068)
    const lug = add(base, mul(out, 0.011))
    const first = f.p.length / 3
    f.appearance(leather)
    f.patch(9, 9, (u, v) => strap(u, v), wax, { uvScale: [0.087, 0.209] })
    for (let e = 0; e <= 1; e++) {
      f.patch(2, 9, (u, v) => strap(e, v, -0.0061 * u), black)
      f.patch(9, 2, (u, v) => strap(u, e, -0.0061 * v), black)
      f.appearance(metal, 0.811)
      border(f, (t) => strap(t, e), 0.00142, c.metal, 9, 6)
      f.ball(strap(0.5, 0.159 + 0.679 * e, 0.00073), 0.00478, c.metal, 10, 6)
      f.closework(1, () => {
        f.appearance(cord)
        stitch(f, (t) => strap(0.096 + 0.808 * e, t, 0.000471), 0xcc996a, 0.000467, 12)
      })
    }
    f.appearance(metal, 0.831)
    f.rod(add(base, mul(out, -0.007)), lug, 0.0143, 0.0132, c.metal, 16, true)
    f.rod(lug, add(lug, mul(out, 0.00261)), 0.01186, 0.00901, c.bronze, 24, true)
    f.appearance(enamel, 0.319)
    f.rod(add(lug, mul(out, 0.00258)), add(lug, mul(out, 0.00383)), 0.00743, 0.00687, c.guard, 21, true)
    f.appearance(metal, 0.871)
    f.ball(add(lug, mul(out, 0.00343)), 0.00456, c.bright, 15, 9)
    const fixed = f.p.length / 3
    const station = (a, b) => point(rail, out, a, y, b)
    const start = add(lug, mul(out, -0.0044))
    const guide = curveAt([
      start,
      add(lerp(start, rail, 0.16), mul(y, 0.00176)),
      add(lerp(start, rail, 0.548), mul(y, -0.005)),
      station(-0.018, -0.0057),
      station(-0.006, -0.00661),
      station(0.001, -0.0062),
      station(0.00572, -0.00301),
      station(0.00667, 0.0014),
      station(0.0041, 0.00538),
      station(-0.00012, 0.00673),
      station(-0.008, 0.00597),
      station(-0.018, 0.0063),
      add(lerp(start, rail, 0.549), mul(y, 0.0014)),
      add(lerp(start, rail, 0.413), mul(y, 0.0048))
    ])
    const strip = (u, v, h = 0) => {
      const p = guide(v)
      const tangent = unit(sub(guide(v + 0.0001), guide(v - 0.0001)))
      const normal = mul(unit(cross(tangent, x)), s)
      const lateral = mul(cross(normal, tangent), s)
      const span = 0.00958 - 0.00158 * sin(PI * v)
      return point(p, lateral, (2 * u - 1) * span, normal, h)
    }
    for (const face of [1, -1]) {
      const thick = 0.00212 * face
      f.appearance(leather)
      f.patch(5, 44, (u, v) => strip(u, v, thick), face > 0 ? wax : leatherwork, { uvScale: [0.078, 0.421] })
      for (const edge of [0, 1]) {
        if (face === 1)
          f.patch(2, 44, (u, v) => strip(edge, v, 0.00424 * (u - 0.5)), black, { uvScale: [0.027, 0.432] })
        f.appearance(cord)
        border(f, (t) => strip(edge, t, thick), 0.000576, wax, 41, 5)
        f.closework(1, () =>
          stitch(f, (t) => strip(0.119 + 0.762 * edge, t, thick * 1.127), 0xcd9964, 0.00036, 29)
        )
      }
      const a = face > 0 ? 1 : 0
      f.patch(6, 1, (u, v) => strip(u, a, 0.00424 * (v - 0.5)), black)
    }
    f.appearance(metal, 0.857)
    for (const b of [0.872, 0.943]) {
      const from = strip(0.5, b, -0.00249),
        to = strip(0.5, b, 0.00261)
      f.rod(from, to, 0.00316, 0.00396, c.bronze, 10, true)
      f.ball(to, 0.00349, c.metal, 12, 7)
      f.ball(from, 0.00329, c.metal, 12, 7)
    }
    const end = f.p.length / 3,
      along = sub(rail, lug)
    const divisor = dot(along, along)
    const weights = new Float32Array(end - first)
    for (let j = first; j < end; j++) {
      const t = dot(sub(f.p.slice(3 * j, 3 * j + 3), lug), along) / divisor
      weights[j - first] = j < fixed ? 1 : 1 - ramp(0.018, 0.782, t)
    }
    f.pins.push({ first, fixed, end, weights })
  }
}
// A small, perpendicular link passes through the coin's eye at the
// pommel. The braid turns around it, so the knot can swing freely.
export function swordKnot(f, o, s, transform) {
  const c = schools[o.type]
  const eye = (q) => transform([-0.3672, -0.00892 + 0.00772 * cos(q), 0.0073 * sin(q)])
  f.appearance(metal, 0.849)
  f.tube(
    steps(27, (t) => eye(t * TAU)),
    0.00171,
    c.metal,
    8,
    { closed: true }
  )
  const origin = eye(PI)
  const tip = add(origin, [s * 0.012, -0.079, -0.014])
  const start = f.p.length / 3
  const trim = blend(o.scarf, c.tone, 0.281)
  const ring = (a, d = 0.00421) => add(origin, [d * cos(a), d * sin(a), 0])
  const yoke = curveAt([
    ring(PI * 1.384),
    ring(PI * 1.029),
    ring(PI * 0.736),
    ring(PI * 0.5),
    ring(PI * 0.214),
    ring(0),
    ring(-PI * 0.194),
    ring(-PI * 0.418)
  ])
  f.appearance(cord)
  border(f, yoke, 0.00157, trim, 24, 6)
  const braid = (sign, t, h = 0) => {
    const angle = 8.19 * t + 0.731 * t * t
    const radius = (0.00136 + 0.00044 * sin(t * PI) + h) * sign
    return add(lerp(origin, tip, 0.049 + 0.851 * t), [cos(angle) * radius, 0, sin(angle) * radius])
  }
  f.appearance(cord)
  for (let sign of [-1, 1]) {
    border(f, (t) => braid(sign, t), 0.00169, sign === 1 ? trim : o.scarf, 24, 6)
    f.closework(1, () => {
      f.appearance(cord, 0.289)
      border(f, (t) => braid(sign, t, 0.00146), 0.000479, rgb(c.bright, 0.87), 25, 5)
    })
  }
  f.appearance(metal, 0.866)
  for (let d of [0.127, 0.159, 0.757, 0.816]) {
    f.rod(lerp(origin, tip, d), lerp(origin, tip, d + 0.029), 0.00424, 0.00417, c.metal, 14, true)
  }
  const inlay = o.type === 2 ? 0xe7b566 : blend(c.gem, o.edge, 0.378)
  bead(f, tip, 0.01027, inlay, c.metal, true)
  const link = hang(f, start, origin, tip, {
    label: '剑环',
    limit: 1.243,
    stiffness: 19,
    damping: 6.21,
    gust: 0.594,
    collide: 0.011
  })
  const next = f.p.length / 3
  tassel(f, add(tip, [0, -0.014, 0]), 0.951, o.scarf, c.metal, -0.021 * s)
  hang(f, next, tip, add(tip, [-0.018 * s, -0.124, -0.009]), {
    label: '剑穗',
    link,
    limit: 0.914,
    stiffness: 31,
    damping: 7.32,
    gust: 1.47,
    flex: 0.941,
    collide: 0.015
  })
}
