import {
  PI,
  TAU,
  cos,
  sin,
  add,
  sub,
  cross,
  unit,
  lerp,
  mix,
  rgb,
  polar,
  rng,
  max,
  min
} from '../../core/forge.js'
import { steps, point, curve } from '../../core/form.js'
import { metal, nacre, band, leather, lacquer, porcelain, tress, enamel } from './wardrobe.js'
import { border, bead, profile } from './tailor.js'
import { cabochon, mountFrame } from '../../blades/jeweller.js'
import { hang } from './suspension.js'

// Both the carved clasp on the skull and the moving ponytail guide
// use this socket. The first section remains tangent to the binding.
export function tailSocket(type) {
  if (!type) return { point: [-0.009, 0.019, -0.115], direction: unit([-0.061, -0.579, -1]), r: 0.0153 }
  const low = type === 2
  return {
    point: low ? [0.0, 0.024, -0.157] : [0.0, 0.109, -0.14],
    direction: unit([0, low ? -0.41 : -0.481, -1]),
    r: 0.0267
  }
}
export function queueTie(f, o) {
  const { point: p, direction: d, r } = tailSocket(o.type)
  const low = o.type === 2
  const at = mountFrame(p, d)
  const along = (a, k, h) => at(k * r * cos(a), k * r * sin(a), h * r)
  const brush = (t, v) => {
    const a = t * TAU + 0.19 * v
    const radius = 0.818 + 0.294 * sin(PI * v) + 0.058 * sin(22 * a + v) + 0.029 * cos(33 * a)
    const l = -0.12 - (low ? 1.637 : 1.938) * (1 - v)
    const q = along(a, radius, l)
    q[1] += (low ? -0.015 : 0.004) * (1 - v)
    return q
  }
  f.appearance(tress)
  f.patch(57, 8, brush, rgb(o.hair, 0.821), { wrap: true, uvScale: [13, 0.117] })
  const shell = (u, v, h = 0.0) => {
    const d = 1.066 + 0.057 * cos(v * TAU) + h
    return along(TAU * u, d, -1.139 + 1.364 * v)
  }
  f.appearance(leather)
  f.patch(42, 6, (u, v) => shell(u, v), o.glove, { wrap: true, uvScale: [0.69, 0.44] })
  f.appearance(band, 0.236)
  f.patch(42, 5, (u, v) => shell(u, 0.177 + 0.659 * v, 0.027), o.mid, { wrap: true, uvScale: [2, 0.71] })
  f.appearance(metal, 0.86)
  for (const v of [0, 0.133, 0.861, 1]) {
    const inner = v > 0 && v < 1
    f.tube(
      steps(38, (t) => shell(t, v, 0.024)),
      inner ? 0.000833 : 0.00261,
      inner ? o.glint : o.gold,
      6,
      { closed: true }
    )
  }
  f.patch(38, 2, (u, v) => along(TAU * u, 1.137 - 0.386 * v, 0.213), 0x936534, { wrap: true })
  f.appearance(tress)
  f.patch(38, 2, (u, v) => along(TAU * u, 0.891 * v, 0.214), rgb(o.hair, 0.62), {
    wrap: true,
    uvScale: [23, 0.041]
  })
  f.appearance(metal, 0.822)
  for (let k = 0; k < 12; k++) {
    const t = (k + 0.5) / 12
    f.ball(shell(t, 0.48, 0.038), 0.00191, o.gold, 7, 5)
  }
}
// Strands wrapping over the top knot share a continuous tuck at the pin.
export function coil(f, o) {
  const frost = o.type === 3
  const brass = frost ? 0xcf9f58 : 0x9e652e
  const p = [0, 0.151, -0.051]
  const hair = rgb(o.hair, 0.736)
  const curl = (v, a, h = 0) => {
    const b = a + 1.237 * v - 0.307 * sin(v * PI)
    const w = 0.00213 + 0.0558 * cos((v - 0.334) * PI * 0.749) + h
    const ridge = (0.0018 * cos(13 * a + 0.425) + 0.00094 * sin(26 * a)) * (1 - v ** 6)
    return [(w + ridge) * cos(b), 0.132 + 0.082 * sin(1.664 * v), -0.046 - 0.016 * v + (w + ridge) * sin(b)]
  }
  f.appearance(tress)
  f.patch(98, 24, (t, v) => curl(v, t * TAU), hair, { wrap: true, uvScale: [21, 0.503] })
  const prng = rng(o.type * 472)
  for (let j = 0; j < 25; j++) {
    const t = (j + 0.216 * prng()) / 25
    const a = t * TAU
    const bulk = 0.0033 + 0.0016 * prng()
    const sweep = steps(16, (v) => curl(v, a, 0.00169 * sin(v * PI)))
    const tone = rgb(o.hair, 0.643 + 0.293 * prng())
    f.tube(sweep, [bulk * 0.58, bulk, bulk * 0.7, 0.00017], tone, 6, {
      aspect: 0.413,
      width: 0.83,
      scale: 3.67
    })
    const fly = steps(12, (v) => curl(0.156 + 0.813 * v, a + 0.118 - 0.024 * v, 0.0041 * sin(PI * v)))
    f.tube(fly, [0.00011, 0.00049, 0.00011], rgb(tone, 1.13), 4, { aspect: 0.69, width: 0.16, scale: 2.79 })
  }
  f.appearance(metal, 0.861)
  const top = [0, 0.211, -0.062]
  f.turn(
    top,
    [
      [-0.0064, 0.021],
      [-0.002, 0.026],
      [0.002, 0.025],
      [0.0041, 0.0149],
      [0.005, 0.013],
      [0.006, 0.0081]
    ],
    brass,
    32
  )
  const position = (q, w, h) => add(top, polar(TAU * q, w, h))
  for (let j = 0; j < 9; j++) {
    const t = j / 9
    const row = steps(9, (v) => position(t + v * 0.047, 0.016 + 0.033 * v, 0.0026 - 0.021 * v ** 2))
    f.tube(row, [0.00182, 0.00214, 0.00043], o.gold, 6)
  }
  cabochon(f, add(top, [0, 0.0053, 0]), [0.011, 0.011, 0.007], o.eye, {
    normal: [0, 1, 0],
    up: [0, 0, 1],
    sides: 14,
    rim: o.gold,
    weight: 0.057
  })
  f.appearance(metal, 0.849)
  f.turn(
    p,
    [
      [-0.039, 0.062],
      [-0.034, 0.071],
      [-0.028, 0.071],
      [-0.023, 0.066],
      [-0.011, 0.062],
      [0.002, 0.065],
      [0.006, 0.066],
      [0.008, 0.057]
    ],
    brass,
    42
  )
  f.appearance(lacquer, 0.54)
  const sleeve = (a, v, h = 0) => {
    const d = 0.0644 + 0.0021 * cos(TAU * v) + h
    return add(p, polar(a, d, -0.028 + 0.024 * v))
  }
  f.patch(58, 6, (u, v) => sleeve(TAU * u, v), o.mid, { wrap: true, uvScale: [0.667, 0.054] })
  f.appearance(metal, 0.897)
  for (const v of [0, 0.09, 0.856, 1]) {
    f.tube(
      steps(52, (t) => sleeve(t * TAU, v, 0.001)),
      v === 0 || v === 1 ? 0.00181 : 0.00079,
      o.gold,
      6,
      { closed: true }
    )
  }
  for (let k = 0; k < 12; k++) {
    const t = (k * TAU) / 12
    const at = sleeve(t, 0.487, 0.00013)
    const normal = polar(t, 1)
    if (k % 3 === 0) cabochon(f, at, [0.00567, 0.00573, 0.0047], o.eye, { normal, sides: 10, rim: o.gold })
    else {
      f.appearance(metal, 0.874)
      f.ball(at, 0.0048, brass, 9, 5)
      f.ball(sleeve(t, 0.466, 0.00378), 0.0025, o.glint, 7, 4)
    }
    border(
      f,
      (v) => sleeve(t + (v * TAU) / 12, 0.484 - 0.217 * sin(PI * v) ** 2, 0.0014),
      0.000739,
      o.gold,
      7,
      5
    )
  }
  const tip = [-0.141, 0.169, -0.067],
    end = [0.137, 0.143, -0.045]
  f.appearance(metal, 0.854)
  f.rod(tip, end, 0.0041, 0.0026, brass, 12)
  for (const q of [0.061, 0.085, 0.149, 0.831, 0.937]) f.ball(lerp(tip, end, q), 0.0054, o.gold, 8, 6)
  bead(f, tip, 0.00891, o.eye, o.gold)
  bead(f, end, 0.0068, o.gold, o.gold)
}
// The pearl threads are attached to the underside of a crescent-shaped
// gilt comb. A pin follows the entire rail into the rolled crown band.
export function pearlComb(f, o, s) {
  const rail = profile([
    [0.087, 0.074, 0.082, 0.011],
    [0.113, 0.079, 0.066, 0.018],
    [0.134, 0.077, 0.023, 0.014],
    [0.143, 0.081, -0.022, 0.011],
    [0.152, 0.092, -0.079, 0.0104],
    [0.163, 0.102, -0.121, 0.0067],
    [0.167, 0.126, -0.157, 0.0001]
  ])
  const bed = (t, v = 0.5, d = 0) => {
    const [x, y, z, span] = rail(t)
    const k = 2 * v - 1
    return [s * (x + d + 0.0031 * (1 - k * k)), y + k * span, z]
  }
  const bronze = 0x895539,
    straw = 0xddb478
  f.appearance(enamel, 0.417)
  f.patch(38, 7, (t, v) => bed(t, v), 0x8e1f40, { uvScale: [0.411, 0.071] })
  f.appearance(metal, 0.84)
  f.patch(38, 4, (t, v) => bed(t, v, -0.0056), bronze)
  for (const v of [0, 1]) {
    f.patch(38, 2, (t, w) => bed(t, v, -0.0056 * w), bronze)
    border(f, (t) => bed(t, v), [0.0031, 0.0033, 0.0021, 0.00138, 0.000191], straw, 38, 7)
    border(f, (t) => bed(t, v > 0.5 ? 0.816 : 0.19, 0.00029), [0.00094, 0.0011, 0.00013], o.glint, 38, 5)
  }
  // The six petals fit on a slightly convex seat seen from the side.
  const pivot = bed(0.214, 0.583, 0.0056)
  const normal = unit([s, 0.24, 0.573])
  const at = mountFrame(pivot, normal)
  const oval = (a, d, h = 0) => at(d * cos(a), d * sin(a), h)
  for (let j = 0; j < 6; j++) {
    const a = ((j + 0.073) * TAU) / 6
    const petal = (u, v, h = 0) => {
      const w = u * 2 - 1
      const b = a + w * (0.189 + 0.211 * sin(PI * v))
      const r = 0.006 + 0.02 * v - 0.0021 * w * w * sin(PI * v)
      return oval(b, r, 0.0023 + 0.0042 * sin(PI * v) + 0.00143 * w * w + h)
    }
    f.appearance(nacre, 0.143)
    f.patch(7, 12, (u, v) => petal(u, v), 0xf1ddd7)
    f.appearance(metal, 0.86)
    for (const u of [0, 1]) border(f, (t) => petal(u, t, 0.00029), [0.00063, 0.00103, 0.00067], straw, 12, 5)
    border(f, (u) => petal(u, 1, 0.00028), 0.000653, straw, 7, 5)
    border(f, (t) => petal(0.5, 0.046 + t * 0.623, 0.00072), [0.001, 0.00072, 0.000071], bronze, 8, 5)
  }
  cabochon(f, at(0, 0, 0.0092), [0.0108, 0.0114, 0.0086], 0xd83062, {
    normal,
    rim: o.gold,
    sides: 20,
    claws: 6
  })
  // Thread through four articulated eyelets. Both loops share the exact
  // pivot used by the solver, so the top ring cannot pull off the comb.
  const anchor = [0.321, 0.476, 0.638, 0.793]
  for (let k = 0; k < 4; k++) {
    const t = anchor[k]
    const top = bed(t, 0, -0.0007)
    const p = add(top, [s * 0.0005, -0.00791, 0])
    f.appearance(metal, 0.872)
    f.tube(
      steps(16, (u) => add(top, [0, -0.00446 + 0.00476 * cos(TAU * u), 0.00476 * sin(TAU * u)])),
      0.00131,
      o.gold,
      6,
      { closed: true }
    )
    f.ball(top, 0.00447, straw, 9, 6)
    f.ball(bed(t, 0.547, 0.00061), 0.0028, o.glint, 9, 6)
    const length = 0.117 + 0.029 * k
    const end = add(p, [s * (0.003 + 0.0042 * k), -length, 0.018 - 0.009 * k])
    const first = f.p.length / 3
    f.tube(
      steps(14, (u) => add(p, [0.00379 * cos(TAU * u), -0.00231 + 0.00376 * sin(TAU * u), 0])),
      0.000953,
      o.glint,
      5,
      { closed: true }
    )
    const a = lerp(p, end, 0.036)
    f.rod(a, end, 0.00091, 0.00082, straw, 6)
    const n = 3 + k
    for (let j = 0; j < n; j++) {
      const u = mix(0.092, 0.891, j / (n - 1))
      const q = lerp(p, end, u)
      const outer = j === 0 || j === n - 1
      bead(f, q, outer ? 0.0047 : 0.00333, j === n - 2 ? 0xaf2246 : 0xf4e1bd, o.gold)
      if (j < n - 1) {
        f.appearance(metal, 0.789)
        f.ball(lerp(p, end, u + 0.396 / (n - 1)), 0.00231, j % 2 ? straw : o.gold, 7, 4)
      }
    }
    bead(f, end, 0.0074, k % 2 ? o.eye : 0xd0b06d, straw, true)
    hang(f, first, p, end, {
      label: '珠帘',
      limit: 0.536,
      stiffness: 53,
      damping: 6.45,
      gust: 0.578,
      collide: 0.0092
    })
  }
}
export function browBand(f, o) {
  const white = o.type === 3
  const metalTone = white ? 0xcb9c60 : 0xaf632a
  const ring = profile([
    [0.062, 0.105, 0.108],
    [0.063, 0.118, 0.119],
    [0.065, 0.122, 0.125],
    [0.071, 0.123, 0.125],
    [0.077, 0.122, 0.124],
    [0.086, 0.119, 0.122],
    [0.094, 0.115, 0.119],
    [0.1, 0.111, 0.113],
    [0.106, 0.107, 0.107],
    [0.108, 0.103, 0.104],
    [0.107, 0.09, 0.091]
  ])
  const shape = (a, v, h = 0) => {
    const [y, x, z] = ring(v)
    const rise = 0.0041 * sin(3 * a + 0.77) + 0.0068 * cos(2 * a - 0.115)
    return [(x + h) * cos(a), y + rise, (z + h) * sin(a)]
  }
  f.appearance(metal, 0.819)
  f.patch(93, 20, (u, t) => shape(u * TAU, t), metalTone, { wrap: true, uvScale: [1.38, 0.074] })
  f.appearance(band, 0.376)
  const line = (a, q, h = 0) => shape(a, 0.295 + 0.313 * q, 0.00184 + 0.00134 * sin(PI * q) + h)
  f.patch(
    157,
    8,
    (u, v) => {
      const a = u * TAU
      return { p: line(a, v), uv: [u * 5, v * 0.354] }
    },
    o.mid,
    { wrap: true }
  )
  f.appearance(metal, 0.872)
  for (const q of [0.0, 0.091, 0.918, 1]) {
    const thick = q === 0 || q === 1
    f.tube(
      steps(91, (u) => line(u * TAU, q, 0.00041)),
      thick ? 0.00173 : 0.000719,
      thick ? o.gold : metalTone,
      6,
      { closed: true }
    )
  }
  for (const v of [0.174, 0.736, 0.821])
    f.tube(
      steps(79, (u) => shape(u * TAU, v, 0.00137)),
      0.00129,
      v > 0.8 ? o.gold : metalTone,
      5,
      { closed: true }
    )
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU
    f.appearance(metal, 0.842)
    if (i % 2 === 0) f.ball(line(a, 0.46, 0.00078), 0.00291, o.gold, 8, 5)
    else {
      const c = white ? 0xf8efd8 : 0xb83727
      f.appearance(nacre, 0.167)
      f.ball(line(a, 0.47, 0.00087), 0.00344, c, 9, 6)
    }
    f.appearance(metal, 0.856)
    for (const s of [-1, 1]) {
      border(
        f,
        (u) => line(a + ((u * 0.826 + 0.091) * TAU) / 28, 0.493 + s * 0.194 * sin(PI * u), 0.00054),
        [0.00023, 0.00081, 0.00021],
        o.gold,
        7,
        4
      )
    }
  }
}

// Rolled edges, a dark liner and a returning spine give each blade of
// the crest thickness from behind. The small cross cuts follow the
// actual curvature instead of chords over a flat surface.
export function vane(f, path, width, normal, color, gold, white = false, tail = false) {
  const rows = tail ? 18 : 27
  const p = curve(path, rows / 3)
  const sections = profile(p)
  const pointAt = (x, v, h = 0) => {
    const a = sections(v),
      b = sections(v + 0.00173),
      c = sections(v - 0.00173)
    const d = unit(sub(b, c))
    const right = unit([
      normal[1] * d[2] - normal[2] * d[1],
      normal[2] * d[0] - normal[0] * d[2],
      normal[0] * d[1] - normal[1] * d[0]
    ])
    const n = [
      d[1] * right[2] - d[2] * right[1],
      d[2] * right[0] - d[0] * right[2],
      d[0] * right[1] - d[1] * right[0]
    ]
    const wide = sin(PI * v ** 0.774) ** 0.734
    const r = width * (0.039 + 0.937 * wide + 0.342 * (1 - v) ** 3) * (1 - 0.682 * v ** 9)
    const l = Math.abs(x),
      sign = x > 0 ? 1 : -1
    const stamp = 0.029 * cos(TAU * v * 6 + 1.143 * sign) * l ** 3
    const cut = 0.077 * (0.5 + 0.5 * sin(9 * TAU * v + sign * 1.04)) ** 9 * l ** 7
    const k = 1 - l
    const height = 0.106 + 0.229 * k + 0.116 * k ** 5 + 0.103 * sin(l * PI * 1.927) * wide
    return point(a, right, x * r * (1 + stamp - cut), n, r * height + h * (0.103 + 0.897 * wide))
  }
  const rim = tail ? 0x9c6424 : gold
  const back = white ? 0xb8b3a9 : 0x501922
  f.appearance(white ? porcelain : enamel, white ? 0.136 : 0.339)
  f.patch(
    tail ? 8 : 14,
    rows,
    (u, t) => {
      const x = 2 * u - 1,
        l = Math.abs(x)
      const sheen = 0.763 + 0.12 * l + 0.218 * (1 - l) ** 3 + 0.053 * t + 0.115 * l ** 5
      const glaze = rgb(color, sheen)
      return { p: pointAt(x, t), uv: [u * width * 2, t * 0.26], c: glaze }
    },
    color
  )
  f.appearance(lacquer, 0.613)
  f.patch(8, rows, (u, t) => pointAt(u * 2 - 1, t, -0.00394), back, { uvScale: [0.061, 0.214] })
  f.appearance(metal, 0.87)
  for (const s of [-1, 1]) {
    f.patch(1, rows, (u, v) => pointAt(s, v, -0.00394 * u), 0x86552c)
    border(
      f,
      (t) => pointAt(s, t, -0.00041),
      [width * 0.061, width * 0.081, width * 0.052, 0.00016],
      rim,
      rows,
      6
    )
    border(
      f,
      (t) => pointAt(0.754 * s, t, 0.00048),
      [0.00027, 0.00057, 0.00058, 0.000017],
      white ? 0xc39c6c : 0xcd8942,
      rows,
      5
    )
    if (!tail) {
      for (let k = 0; k < 7; k++) {
        const begin = 0.136 + 0.0943 * k + 0.019 * s
        border(
          f,
          (t) => pointAt((0.11 + 0.648 * t) * s, begin + 0.115 * t + 0.024 * sin(t * PI), 0.00043),
          [0.00027, 0.00058, 0.00047, 0.000137],
          white ? 0xd0af7d : 0xe1a652,
          6,
          4
        )
      }
    }
  }
  border(f, (t) => pointAt(0, t, 0.00017), [0.0011, width * 0.119, width * 0.086, 0.000137], rim, rows, 7)
  border(f, (t) => pointAt(0, t, -0.0041), [0.00091, width * 0.089, width * 0.054, 0.00009], rim, rows, 6)
}
// Swaged metal ridges follow a tapering horn. Parallel transport of the
// cross section avoids a twist discontinuity on its vertical stretch.
export function fillet(f, path, widths, reference, base, inlay, rim, wide = false) {
  const points = curve(path, 11)
  const n = points.length - 1
  const size = profile(widths.map((x) => [x]))
  let up = unit(reference)
  const field = profile(
    points.map((p, k) => {
      const d = unit(sub(points[min(k + 1, n)], points[max(k - 1, 0)]))
      const side = unit(cross(d, up))
      up = unit(cross(side, d))
      return [...p, ...side, ...up]
    })
  )
  const r = wide ? 4 : 6
  const at = (t, v, h = 0) => {
    const state = field(v)
    const [radius] = size(v)
    const q = TAU * (t + 0.047 * sin(v * 3) + 0.066 * v)
    const cut = cos(TAU * r * t)
    const ridge = 0.051 * cut + 0.019 * cut ** 3 + 0.015 * cos(TAU * t * 2 * r)
    const x = (radius * (1 + ridge) + h) * cos(q)
    const y = (radius * (0.946 + ridge) + h) * sin(q)
    return [
      state[0] + state[3] * x + state[6] * y,
      state[1] + state[4] * x + state[7] * y,
      state[2] + state[5] * x + state[8] * y
    ]
  }
  f.appearance(metal, 0.838)
  const m = wide ? 44 : 52
  f.patch(
    m,
    n,
    (t, v) => {
      const ridge = cos(t * TAU * r)
      const hue = 0.84 + 0.151 * ridge + 0.188 * v
      return { p: at(t, v), c: rgb(base, hue), uv: [t * 0.166, v * 0.236] }
    },
    base,
    { wrap: true }
  )
  for (let j = 0; j < r; j++) {
    const mid = (j + 0.5) / r
    const strip = (u, v, h = 0) => {
      const taper = max(0, sin(PI * v)) ** 0.618
      const x = mid + (((u - 0.5) * 0.634) / r) * taper * (1 - 0.397 * v)
      return at(x, 0.107 + v * 0.747, h + 0.00057 + 0.00049 * taper * sin(PI * u))
    }
    f.appearance(enamel, 0.412)
    f.patch(5, 21, (u, v) => strip(u, v), inlay, { uvScale: [0.018, 0.16] })
    f.appearance(metal, 0.884)
    for (const x of [0, 1]) {
      border(f, (t) => strip(x, t, 0.000261), [0.00026, 0.00092, 0.00071, 0.00039, 0.00006], rim, 22, 5)
    }
    const metalLine = steps(27, (t) => at(j / r, 0.052 + 0.914 * t, 0.00034))
    f.tube(metalLine, [0.00038, 0.00132, 0.00108, 0.00018], rim, 6)
  }
  const before = wide ? 0.095 : 0.144
  f.appearance(metal, 0.864)
  const sleeve = (u, v, h = 0) => at(u, before - 0.062 + 0.119 * v, h + 0.00095 + 0.00117 * sin(v * PI))
  f.patch(m, 6, (u, v) => sleeve(u, v), 0x844323, { wrap: true, uvScale: [0.172, 0.028] })
  for (const v of [0, 0.141, 0.839, 1]) {
    f.tube(
      steps(m, (u) => sleeve(u, v, 0.00021)),
      v === 0 || v === 1 ? 0.001641 : 0.000731,
      rim,
      6,
      { closed: true }
    )
  }
  for (let j = 0; j < r; j++) {
    const t = (j + 0.5) / r
    f.ball(sleeve(t, 0.511, 0.00058), wide ? 0.00141 : 0.00246, rim, 8, 5)
  }
}
