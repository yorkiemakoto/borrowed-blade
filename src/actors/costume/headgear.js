import { TAU, PI, rgb, blend, cos, sin, abs, rng, add, polar, lerp } from '../../core/forge.js'
import { steps } from '../../core/form.js'
import { leather, metal, band, straw, cane, jade, cord } from './wardrobe.js'
import { hang } from './suspension.js'
import { bead, tassel, stitch } from './tailor.js'

export function reedSurface(a, t, h = 0) {
  const rad = 0.397,
    yBase = 0.057
  const edge = 0.0026 * sin(7 * a + 0.058) + 0.0012 * sin(31 * a) + 0.0006 * cos(61 * a + 0.21)
  const reach = t * rad + edge * t ** 4
  const bow = 0.026 * cos(a + 0.45) + 0.006 * sin(a * 3) + 0.004 * cos(5 * a + 1) + 0.0022 * sin(18 * a)
  const y = yBase + 0.077 * (1 - t) + 0.113 * (1 - t) ** 2.14 + bow * t ** 1.43
  return [cos(a) * reach, y + h, sin(a) * reach]
}

// Splints run from the crown to the lip. Their height alternates over the
// weft rings. The irregular bevel and binding never form a perfectly
// circular silhouette, even viewed from the underside.
export function reedHat(f, o) {
  const r = rng(8181)
  const reed = 0x97724a,
    dark = 0x3b2d22,
    black = 0x24231f,
    lacquered = 0x313730,
    gold = 0xbf9358,
    cordCol = 0x365049
  const surface = reedSurface
  const base = (u, v) => surface(u * TAU, 0.119 + 0.881 * v)
  f.appearance(cane, 0.08)
  f.patch(104, 19, (u, v) => ({ p: base(u, v), uv: [u * 5.5, 0.028 + 0.638 * v] }), 0x826442, { wrap: true })
  f.patch(
    92,
    12,
    (u, v) => ({ p: surface(u * TAU, 0.128 + 0.872 * v, -0.0074), uv: [u * 4.2, 0.068 + 0.622 * v] }),
    0x806548,
    { wrap: true }
  )
  const warps = 112,
    hoops = 20
  for (let j = 0; j < warps; j++) {
    const bamboo = blend(0x463624, 0x957b4e, 0.24 + 0.65 * r())
    const size = 0.327 + 0.145 * r()
    f.appearance(straw, 0.029)
    f.patch(
      2,
      hoops * 2,
      (u, v) => {
        const a = ((j + (u * 2 - 1) * size) / warps) * TAU
        const t = 0.113 + v * 0.886
        const warp = cos(v * PI * hoops + PI * (j % 2)) * 0.00156
        const d = abs(u - 0.5) * 2
        const h = 0.00262 - 0.00052 * d + warp + 0.00041 * sin(t * 13 + j * 0.18)
        return {
          p: surface(a, t, h),
          c: rgb(bamboo, (0.716 + 0.29 * (1 - d)) * (0.88 + 0.18 * t)),
          uv: [a * 1.54, v * 1.2]
        }
      },
      bamboo
    )
    if (j % 4 === 0) {
      f.appearance(cord, 0.077)
      f.tube(
        steps(16, (t) => surface((j / warps) * TAU, 0.178 + t * 0.81, -0.0092)),
        [0.0023, 0.0042, 0.0025],
        j % 8 ? reed : dark,
        5
      )
    }
  }
  for (let i = 0; i < hoops; i++) {
    const t = 0.113 + ((i + 0.5) / hoops) * 0.886
    const dye = rgb(i % 3 ? reed : dark, 0.68 + 0.396 * r())
    f.appearance(cane, 0.019)
    f.patch(
      warps * 2,
      1,
      (u, v) => {
        const a = u * TAU,
          over = cos(u * warps * PI) * sin(PI * (i + 0.5))
        return {
          p: surface(a, t + (v - 0.5) * 0.024, 0.00304 - 0.00174 * over),
          c: dye,
          uv: [u * 8, t + 0.01 * v]
        }
      },
      dye,
      { wrap: true }
    )
  }
  const ring = (t, h, w, c, kind = cord, weight = 0.1, n = 104) => {
    f.appearance(kind, weight)
    f.tube(
      steps(n, (u) => surface(u * TAU, t, h)),
      w,
      c,
      6,
      { closed: true }
    )
  }
  for (const t of [0.277, 0.569, 0.821, 0.973]) ring(t, -0.009, 0.0036, t > 0.95 ? black : dark)
  // Wound band near the crown, stitched bindings and oxidised bronze rivets.
  f.appearance(leather)
  f.patch(96, 6, (u, v) => surface(u * TAU, 0.252 + v * 0.087, 0.0059 + 0.0017 * sin(v * PI)), 0x493221, {
    wrap: true,
    uvScale: [2, 0.26]
  })
  for (const t of [0.249, 0.329, 0.728, 0.949]) {
    ring(t, 0.0066, t < 0.4 ? 0.0044 : 0.0029, black, leather, 0.087)
    ring(t, 0.0092, t < 0.4 ? 0.00142 : 0.00093, gold, metal, 0.673)
  }
  for (let j = 0; j < 24; j++) {
    const a = (j * TAU) / 24
    f.appearance(metal, 0.86).ball(surface(a, 0.286, 0.0097), [0.0037, 0.0025, 0.0037], gold, 6, 4)
  }
  f.appearance(leather, 0.026)
  f.patch(148, 5, (u, v) => surface(u * TAU, 0.926 + 0.074 * v, 0.006 + 0.0027 * sin(v * PI)), lacquered, {
    wrap: true,
    uvScale: [3.53, 0.129]
  })
  ring(1, -0.0017, 0.0097, black, leather)
  ring(1, 0.006, 0.0036, reed, cane)
  ring(0.993, 0.008, 0.0018, gold, metal, 0.74)
  f.appearance(cord)
  for (let i = 0; i < 153; i++) {
    const a = ((i + 0.35 * r()) / 153) * TAU
    const p0 = surface(a, 0.975, 0.0083),
      p1 = surface(a + 0.019, 1, 0.0064),
      p2 = surface(a + 0.022, 1, -0.0072),
      p3 = surface(a + 0.031, 0.973, -0.0112)
    const m = polar(a + 0.021, 0.009)
    f.tube([p0, add(p1, m), add(p2, m), p3], 0.00155, i % 7 ? cordCol : reed, 4)
    if (r() > 0.57) {
      const tip = add(p2, polar(a + 0.3 * r(), 0.006 + 0.009 * r(), -0.007 * r()))
      f.tube([p1, p2, tip], [0.001, 0.00133, 0.0002], rgb(reed, 0.77 + r() * 0.27), 4)
    }
  }
  // Bronze boss and a jade cabochon above the plaited crown.
  const cy = surface(0, 0.113)[1]
  const cap = [0, cy, 0]
  f.appearance(metal, 0.88)
  f.turn(
    cap,
    [
      [-0.019, 0.062],
      [-0.009, 0.065],
      [-0.005, 0.066],
      [-0.002, 0.052],
      [0.015, 0.041],
      [0.016, 0.034],
      [0.022, 0.028],
      [0.022, 0.0]
    ],
    0xb2854c,
    32
  )
  f.turn(
    cap,
    [
      [0.005, 0.046],
      [0.017, 0.043],
      [0.018, 0.034]
    ],
    0x524435,
    24
  )
  f.appearance(jade, 0.087)
  f.ball([0, cy + 0.021, 0], [0.025, 0.012, 0.025], 0x6f9381, 18, 8)
  saddle(f, o)
  const start = f.p.length / 3
  const p = surface(2.577, 0.947, -0.0093)
  const a = add(p, [0.01, -0.073, 0.002]),
    b = add(a, [-0.004, -0.02, 0])
  f.appearance(cord)
  f.tube([p, a, b], 0.00191, o.scarf, 5)
  bead(f, a, 0.011, 0x9acce0, gold, true)
  f.appearance(metal, 0.86)
  f.ball(b, 0.0051, 0xe6bd70, 9, 6)
  const link = hang(f, start, p, b, {
    label: '笠珠',
    collide: 0.013,
    stiffness: 17,
    damping: 5.382,
    limit: 1.039
  })
  const next = f.p.length / 3
  tassel(f, add(b, [0, -0.008, 0]), 0.991, o.scarf, o.gold, -0.012)
  hang(f, next, b, add(b, [-0.012, -0.114, -0.008]), {
    label: '笠穗',
    link,
    limit: 0.84,
    gust: 2.16,
    damping: 6.5,
    stiffness: 71,
    flex: 0.876,
    collide: 0.013
  })
}
// The folded sweatband fits behind the rim. Two leather leads pass through
// bronze rings beneath the split ribs and cross at a small sliding toggle.
function saddle(f, o) {
  const dye = 0x31211c,
    reed = 0x594030,
    stitchTone = 0xaa8963
  const pad = (a, v, d = 0) => {
    const t = sin(a)
    const h = 0.057 + 0.106 * v - 0.009 * cos(a) + 0.008 * sin(2 * a + 0.441) * (1 - v)
    const r = 0.107 + 0.011 * sin(v * PI) - 0.012 * v * v + 0.0015 * sin(a * 3) + d
    return [cos(a) * r, h, t * r + 0.0026 * t]
  }
  f.appearance(leather, 0.076)
  f.patch(91, 11, (u, v) => pad(TAU * u, v), dye, { wrap: true, uvScale: [1.714, 0.364] })
  f.appearance(band, 0.183)
  const tape = (a, q, h = 0) =>
    pad(a, 0.06 + 0.279 * q + 0.022 * sin(3 * a), h + 0.0034 + 0.00094 * sin(q * PI))
  f.patch(84, 6, (u, v) => tape(TAU * u, v), 0x243235, { wrap: true, uvScale: [3, 0.495] })
  const rim = (fn, w, c) => {
    f.tube(
      steps(104, (t) => fn(TAU * t)),
      w,
      c,
      6,
      { closed: true }
    )
  }
  f.appearance(cord)
  rim((a) => pad(a, 0.0), 0.00374, dye)
  for (const v of [0.03, 0.942]) rim((a) => tape(a, v, 0.00094), 0.00138, 0x484339)
  stitch(f, (t) => pad(TAU * t, 0.399, 0.00086), stitchTone, 0.00066, 76)
  f.appearance(metal, 0.697)
  rim((a) => tape(a, 0.0, 0.00171), 0.00056, 0xaf8151)
  for (let j = 0; j < 16; j++) {
    const a = ((j + 0.5) * TAU) / 16
    f.appearance(metal, 0.83)
    f.ball(tape(a, 0.514, 0.00033), 0.00284, j % 2 ? o.gold : reed, 8, 5)
  }
  const clasp = [0.012, -0.13, 0.109]
  for (let s of [-1, 1]) {
    const a = s < 0 ? 2.81 : 0.33
    const p = reedSurface(a, 0.538, -0.012)
    const middle = add(p, [-s * 0.008, -0.011, 0.0])
    f.appearance(leather, 0.072)
    f.stroke([pad(a, 0.511), lerp(pad(a, 0.511), p, 0.467), p], [0.0047, 0.0061, 0.0047], reed, 7, 3)
    f.appearance(metal, 0.827)
    f.tube(
      steps(19, (t) => add(middle, [0.0096 * cos(TAU * t), 0.0096 * sin(TAU * t), 0])),
      0.00214,
      o.gold,
      6,
      { closed: true }
    )
    f.ball(p, 0.0051, 0x976434, 8, 4)
    const p0 = add(middle, [0, -0.01, 0.0]),
      p1 = add(p0, [-0.017 * s, -0.025, 0.002])
    const line = [
      p0,
      p1,
      [s * 0.132, -0.029, 0.061],
      [s * 0.092, -0.078, 0.083],
      [s * 0.062, -0.11, 0.093],
      clasp
    ]
    f.appearance(cord)
    f.stroke(line, [0.002, 0.00273, 0.00254, 0.0022], dye, 6, 4)
    f.stroke(
      line.map((v) => add(v, [s * 0.0014, 0.0, 0.0012])),
      0.00069,
      0x976d46,
      4,
      4
    )
    f.appearance(metal, 0.811)
    f.rod(lerp(p0, p1, 0.42), lerp(p0, p1, 0.737), 0.00324, 0.00374, o.gold, 8)
    f.appearance(cord)
    f.stroke(
      [
        clasp,
        add(clasp, [s * 0.004, -0.011, -0.001]),
        add(clasp, [s * 0.009, -0.022, 0.003]),
        add(clasp, [s * 0.013, -0.035, 0.002])
      ],
      [0.0026, 0.0029, 0.0019, 0.0009],
      reed,
      5,
      3
    )
  }
  f.appearance(metal, 0.814)
  f.ball(clasp, [0.009, 0.008, 0.006], o.gold, 10, 7)
  f.appearance(jade, 0.146)
  f.ball(add(clasp, [0, 0, 0.0034]), [0.0063, 0.006, 0.0037], 0x295353, 11, 6)
}
