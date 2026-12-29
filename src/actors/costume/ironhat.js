import { PI, TAU, cos, sin, mix, add, polar, lerp } from '../../core/forge.js'
import { steps, point } from '../../core/form.js'
import { metal, lacquer, cord, leather, band, enamel, nephrite } from './wardrobe.js'
import { hang } from './suspension.js'
import { fillet } from './crownwork.js'
import { cabochon } from '../../blades/jeweller.js'
import { welt, bead, stitch, border, profile } from './tailor.js'

const iron = 0x203340,
  black = 0x1c1b26,
  blue = 0x254356,
  brass = 0xb38344
export function ironSurface(a, t, h = 0) {
  const r = 0.048 + t * 0.277
  const rise = cos(a * 2) * 0.013 * t
  return polar(a, r, 0.05 + 0.177 * (1 - t) ** 1.32 + rise + h)
}
const hat = ironSurface
function brim(f, o) {
  // The drip edge folds back under the last course. Leave the low point
  // at the radius used by the rain solver, nine millimetres below the rim.
  const edge = profile([
    [-0.018, 0.0013],
    [-0.014, 0.0038],
    [-0.0071, 0.0041],
    [-0.002, 0.0032],
    [0.0017, 0.0016],
    [0.0028, -0.0024],
    [0.0021, -0.0072],
    [-0.0011, -0.0098],
    [-0.0051, -0.0107],
    [-0.012, -0.0091],
    [-0.0163, -0.0086]
  ])
  const lip = (a, v, h = 0) => {
    const [d, y] = edge(v)
    return add(hat(a, 1), polar(a, d + h, y))
  }
  f.appearance(metal, 0.837)
  f.patch(
    166,
    19,
    (u, v) => {
      const c = v > 0.241 && v < 0.498 ? 0x615034 : v > 0.558 ? 0x322922 : 0x916038
      return { p: lip(TAU * u, v), c, uv: [u * 2.16, v * 0.058] }
    },
    brass,
    { wrap: true }
  )
  f.appearance(enamel, 0.551)
  f.patch(151, 3, (u, v) => lip(u * TAU, 0.373 + 0.237 * v, 0.00043), iron, {
    wrap: true,
    uvScale: [1.317, 0.0117]
  })
  f.appearance(metal, 0.864)
  for (const [v, r, tone] of [
    [0.127, 0.00089, o.gold],
    [0.372, 0.00127, o.gold],
    [0.604, 0.00124, brass],
    [0.709, 0.00073, o.gold]
  ]) {
    f.tube(
      steps(166, (t) => lip(TAU * t, v, 0.00039)),
      r,
      tone,
      6,
      { closed: true }
    )
  }
  for (let i = 0; i < 108; i++) {
    const a = ((i + 0.5) * TAU) / 108
    const z = lip(a, 0.488, 0.0012)
    f.ball(z, i % 3 === 1 ? 0.00182 : 0.00117, i % 3 === 1 ? o.gold : brass, 6, 4)
  }
  const strip = (a, v, h = 0) => hat(a, 0.84 + v * 0.091, 0.0011 + h + 0.00102 * sin(PI * v))
  f.appearance(band, 0.371)
  f.patch(216, 7, (t, v) => strip(t * TAU, v), 0x17343d, { wrap: true, uvScale: [9, 0.791] })
  f.appearance(metal, 0.841)
  for (const v of [0, 0.113, 0.916, 1]) {
    f.tube(
      steps(158, (t) => strip(TAU * t, v, 0.00069)),
      v > 0 && v < 1 ? 0.000851 : 0.00133,
      brass,
      5,
      { closed: true }
    )
  }
}
function underframe(f, o) {
  const lip = (a, t, d = 0) => hat(a, t, d - 0.01)
  f.appearance(lacquer, 0.425)
  f.patch(108, 17, (u, v) => lip(u * TAU, v), 0x221b23, { wrap: true, uvScale: [1.39, 0.366] })
  f.appearance(leather)
  const cap = (a, t, h = 0) => {
    const r = 0.1131 + 0.0043 * t + 0.00271 * sin(PI * t) + h
    const z = sin(a)
    const u = (r * Math.hypot(cos(a), 1.116 * z) - 0.048) / 0.277
    const high = hat(a, u, -0.018)[1]
    const p = polar(a, r, mix(0.056, high, t))
    p[2] *= 1.116
    return p
  }
  f.patch(73, 11, (t, v) => cap(t * TAU, v), black, { wrap: true, uvScale: [2, 0.61] })
  f.appearance(band, 0.196)
  f.patch(74, 5, (t, v) => cap(t * TAU, 0.013 + 0.179 * v, 0.00132), blue, { wrap: true, uvScale: [4, 0.61] })
  f.appearance(cord, 0.213)
  for (const v of [0.009, 0.192])
    f.tube(
      steps(73, (t) => cap(t * TAU, v, 0.00191)),
      0.00171,
      brass,
      6,
      { closed: true }
    )
  stitch(f, (t) => cap(t * TAU, 0.146, 0.00187), o.gold, 0.000634, 72)
  f.appearance(metal, 0.849)
  for (const t of [0.372, 0.789, 0.924]) {
    f.tube(
      steps(87, (u) => lip(u * TAU, t, -0.00161)),
      0.0021,
      t === 0.789 ? brass : 0x4e3023,
      6,
      { closed: true }
    )
  }
  for (let j = 0; j < 18; j++) {
    const a = (TAU * j) / 18
    const q = cap(a, 0.348, 0.0021)
    const brace = [
      q,
      cap(a, 0.517, 0.004),
      lip(a, 0.401, -0.0061),
      lip(a, 0.631, -0.005),
      lip(a, 0.932, -0.0023)
    ]
    f.appearance(lacquer, 0.618)
    f.stroke(brace, [0.00417, 0.00612, 0.00541, 0.00311, 0.00197], j % 2 ? 0x352028 : 0x633327, 7, 4)
    f.appearance(metal, 0.886)
    f.ball(q, 0.00314, brass, 7, 4)
    f.ball(lip(a, 0.703, -0.0052), 0.0031, 0x9b7039, 6, 4)
    border(
      f,
      (t) => lip(a, 0.343 + t * 0.581, -0.0087 + 0.004 * t),
      [0.00112, 0.00078, 0.00028],
      brass,
      13,
      5
    )
  }
}
function raindrop(f, o, a) {
  const p = hat(a, 0.789, -0.012)
  const pivot = add(p, [0, -0.0091, 0])
  const r = [cos(a), 0, sin(a)]
  const wing = [-sin(a), 0, cos(a)]
  const fall = [0, -1, 0]
  f.appearance(metal, 0.87)
  f.tube(
    steps(16, (t) => point(p, fall, 0.005 + 0.005 * cos(TAU * t), r, 0.005 * sin(TAU * t))),
    0.00151,
    brass,
    6,
    { closed: true }
  )
  f.ball(p, 0.00471, brass, 9, 6)
  const end = add(pivot, [0, -0.052 - 0.11 * (1 - sin(a)) * 0.5, 0])
  const start = f.p.length / 3
  f.tube(
    steps(15, (t) => point(pivot, fall, 0.0026 + 0.0046 * cos(TAU * t), wing, 0.0046 * sin(TAU * t))),
    0.00112,
    o.gold,
    6,
    { closed: true }
  )
  const from = lerp(pivot, end, 0.065)
  f.appearance(cord, 0.151)
  f.rod(from, end, 0.00124, 0.00107, black, 6)
  f.appearance(metal, 0.866)
  for (const side of [-1, 1]) {
    const cord = (t) =>
      point(lerp(from, end, t), wing, 0.00084 * cos(17 * t) * side, r, 0.00084 * sin(17 * t) * side)
    border(f, cord, 0.000594, side < 0 ? o.gold : brass, 24, 4)
  }
  for (const t of [0.147, 0.717]) {
    const loc = lerp(pivot, end, t)
    f.appearance(metal, 0.813)
    f.ball(loc, 0.00415, brass, 8, 5)
    f.appearance(nephrite, 0.157)
    f.ball(add(loc, [0, -0.0054, 0]), [0.00384, 0.00452, 0.00384], 0x429997, 11, 6)
  }
  bead(f, end, 0.0078, o.edge, o.gold, true)
  hang(f, start, pivot, end, {
    label: '雨珠',
    limit: 0.939,
    stiffness: 11,
    damping: 5.82,
    gust: 0.62,
    collide: 0.0093
  })
}
function peak(f, o) {
  const apex = [0, 0.206, 0]
  f.appearance(metal, 0.857)
  f.turn(
    apex,
    [
      [-0.004, 0.063],
      [0.0, 0.078],
      [0.005, 0.084],
      [0.009, 0.086],
      [0.011, 0.084],
      [0.019, 0.064],
      [0.023, 0.061],
      [0.028, 0.043],
      [0.031, 0.042],
      [0.038, 0.036],
      [0.052, 0.034],
      [0.058, 0.03],
      [0.067, 0.026],
      [0.072, 0.006],
      [0.073, 0.0]
    ],
    brass,
    48
  )
  f.appearance(enamel, 0.613)
  f.turn(
    apex,
    [
      [0.011, 0.084],
      [0.016, 0.078],
      [0.021, 0.066],
      [0.024, 0.053]
    ],
    iron,
    48
  )
  f.turn(
    apex,
    [
      [0.036, 0.037],
      [0.042, 0.0372],
      [0.051, 0.0354],
      [0.058, 0.0313]
    ],
    blue,
    48
  )
  f.appearance(metal, 0.869)
  for (const [height, radius, dye, thickness] of [
    [0.007, 0.086, o.gold, 0.00191],
    [0.011, 0.085, o.gold, 0.002],
    [0.019, 0.071, o.gold, 0.0011],
    [0.027, 0.046, o.glint, 0.0023],
    [0.036, 0.037, o.gold, 0.00141],
    [0.046, 0.037, brass, 0.0011],
    [0.055, 0.033, o.gold, 0.00166]
  ]) {
    welt(f, 0.206 + height, radius, radius, thickness, dye, 0, 0, 54, 6)
  }
  for (let j = 0; j < 18; j++) {
    const a = (j / 18) * TAU
    f.appearance(metal, 0.864)
    f.ball(polar(a, 0.0787, 0.222), 0.0031, o.gold, 8, 5)
    f.stroke(
      [polar(a, 0.036, 0.244), polar(a + 0.079, 0.033, 0.26), polar(a + 0.118, 0.019, 0.276), [0, 0.28, 0]],
      [0.00141, 0.00211, 0.00166, 0.00067],
      o.gold,
      5,
      3
    )
  }
  cabochon(f, [0, 0.272, 0], [0.021, 0.021, 0.0214], 0x33acac, {
    normal: [0, 1, 0],
    up: [0, 0, -1],
    sides: 20,
    claws: 8,
    weight: 0.064,
    rim: o.gold
  })
}
export function rainHat(f, o) {
  f.appearance(lacquer, 0.548)
  f.patch(144, 23, (u, v) => hat(TAU * u, v), iron, { wrap: true, uvScale: [1.291, 0.348] })
  underframe(f, o)
  brim(f, o)
  f.appearance(metal, 0.882)
  for (const t of [0.086, 0.186, 0.211, 0.33]) {
    f.tube(
      steps(113, (u) => hat(TAU * u, t, 0.0011)),
      t === 0.33 ? 0.00113 : 0.00236,
      t === 0.186 ? 0x625841 : o.gold,
      6,
      { closed: true }
    )
  }
  for (let i = 0; i < 36; i++) {
    const a = (TAU * i) / 36
    f.appearance(metal, 0.874)
    f.tube(
      steps(21, (t) => hat(a, t, 0.0014)),
      [0.0016, 0.00292, 0.00177],
      i % 3 === 0 ? o.gold : 0x527380,
      7
    )
    f.ball(hat(a, 0.877, 0.0041), 0.00431, o.gold, 9, 5)
    const b = a + PI / 36
    const crest = (u, v) => {
      const span = 0.0611 * sin(v * PI) ** 0.669
      const h = 0.00236 + 0.0034 * sin(PI * u) * sin(PI * v)
      return hat(b + span * (u * 2 - 1), 0.218 + 0.166 * v, h)
    }
    f.appearance(enamel, 0.408)
    f.patch(5, 11, crest, i % 3 === 1 ? 0x277878 : blue)
    f.appearance(metal, 0.832)
    for (const u of [0, 1])
      border(f, (t) => crest(u, t), [0.00114, 0.00129, 0.00032], i % 3 === 1 ? o.gold : brass, 11, 5)
    if (i % 3 === 1) f.ball(crest(0.5, 0.433), 0.00254, o.glint, 8, 4)
    if (i % 3 === 0 && sin(a) < 0.71) raindrop(f, o, a)
  }
  peak(f, o)
  for (const s of [-1, 1]) {
    const crest = [
      [0, 0.091, 0.215],
      [s * 0.082, 0.108, 0.22],
      [s * 0.136, 0.158, 0.191],
      [s * 0.14, 0.23, 0.151]
    ]
    fillet(f, crest, [0.019, 0.0161, 0.011, 0.00037], [0, 0, 1], o.gold, 0x184458, o.glint, true)
  }
  const p = [0, 0.098, 0.239]
  cabochon(f, p, [0.0167, 0.0198, 0.0121], 0x31a29c, {
    normal: [0, 0.349, 0.969],
    sides: 10,
    cut: true,
    rim: o.gold,
    claws: 5
  })
}
