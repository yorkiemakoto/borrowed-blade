import { PI, TAU, cos, sin, abs, max, mix, add, blend, rgb, clamp, ramp } from '../core/forge.js'
import { Model } from '../core/detail.js'
import { steps } from '../core/form.js'
import { complexion as skin, veil, metal, weave, cord } from './costume/wardrobe.js'
import { loft, peak, border, profile, stitch, contours } from './costume/tailor.js'
import { crown, locks } from './groom.js'
import { visor } from './costume/visors.js'
import { reedHat } from './costume/headgear.js'

// Origin at the ear canal. The eye sockets, high point of the cheek,
// bridge of the nose, brows and temples are shaped in the same surface.
const rows = [
  [-0.115, 0.021, 0.031, 0, 0.056],
  [-0.106, 0.044, 0.054, 0, 0.04],
  [-0.085, 0.061, 0.068, 0, 0.024],
  [-0.059, 0.073, 0.082, 0, 0.012],
  [-0.029, 0.081, 0.092, 0, 0.006],
  [-0.012, 0.085, 0.094, 0, 0.005],
  [0.008, 0.085, 0.098, 0, 0.004],
  [0.028, 0.086, 0.101, 0, 0.005],
  [0.054, 0.083, 0.099, 0, 0.003],
  [0.082, 0.079, 0.087, 0, -0.001],
  [0.111, 0.061, 0.068, 0, -0.007],
  [0.131, 0.026, 0.031, 0, -0.012],
  [0.134, 0.001, 0.002, 0, -0.013]
]
function forehead(x, y) {
  const d = abs(x)
  const brow = 0.0084 * peak(d - 0.037, 0.033) * peak(y - 0.016 - d * 0.11, 0.0127)
  const nose = (0.014 * peak(y + 0.007, 0.044) + 0.028 * peak(y + 0.034, 0.017)) * peak(d, 0.013)
  const alar = 0.008 * peak(y + 0.04, 0.011) * peak(d - 0.013, 0.0058)
  const zygoma = 0.009 * peak(d - 0.044, 0.032) * peak(y + 0.026, 0.018)
  const socket = 0.0043 * peak(d - 0.034, 0.023) * peak(y - 0.002, 0.012)
  return brow + nose + alar + zygoma - socket
}
const section = contours(rows)
// Sample the fitted head once. The orbital skin, brow hairs and moving
// lashes all consult the same section instead of fitting their own arcs.
const samples = 1024
const table = Array.from({ length: samples + 1 }, (_, j) => section(j / samples))
export function facial(x, y, projection = false) {
  let left = 0,
    right = samples
  while (right - left > 1) {
    const q = (left + right) >> 1
    if (table[q][0] > y) right = q
    else left = q
  }
  const a = table[left],
    b = table[right]
  const q = clamp((y - a[0]) / (b[0] - a[0]))
  const w = mix(a[1], b[1], q),
    d = mix(a[2], b[2], q),
    z = mix(a[4], b[4], q)
  const sinA = Math.sqrt(max(0.0, 1 - (x * x) / (w * w)))
  return projection ? sinA : (d + forehead(x, y)) * sinA + z
}
export function surfaceTone(complexion, x, y, front) {
  const cheek = peak(abs(x) - 0.051, 0.033) * peak(y + 0.027, 0.024)
  const lid = peak(abs(x) - 0.034, 0.022) * peak(y - 0.004, 0.012)
  const temple = peak(abs(x) - 0.062, 0.016) * peak(y - 0.005, 0.023)
  const warm = blend(complexion, 0x9a382b, cheek * 0.23 + 0.256 * lid)
  const light = (0.66 + 0.343 * front) * (1 - 0.187 * lid - 0.086 * temple)
  return rgb(warm, light)
}
function face(f, o) {
  const complexion = o.type === 3 ? 0xf0cbb1 : o.skin
  f.appearance(skin)
  loft(f, rows, complexion, {
    nx: o.type ? 58 : 120,
    ny: o.type ? 40 : 92,
    start: -PI * 0.5,
    warp(p, a) {
      let [x, y] = p
      const front = max(0, sin(a))
      p[2] += forehead(x, y) * front
      return { p, c: surfaceTone(complexion, x, y, front) }
    }
  })
  for (let s of [-1, 1]) {
    const side = (p) => [p[0] * s, p[1], p[2]]
    f.appearance(skin)
    f.ball(side([0.082, -0.013, 0.002]), [0.014, 0.032, 0.017], rgb(complexion, 0.85), 12, 10)
    f.ball(side([0.094, -0.008, 0.006]), [0.004, 0.018, 0.011], rgb(complexion, 0.56), 9, 8)
    f.stroke(
      [
        [0.084, -0.033, 0.006],
        [0.095, -0.022, -0.009],
        [0.097, 0.006, -0.011],
        [0.094, 0.015, 0.001],
        [0.087, 0.009, 0.017]
      ].map(side),
      0.004,
      complexion,
      5
    )
  }
}
function kerchief(f, o) {
  const seam = 0x1a3842,
    warp = 0x5a8f8b
  const shape = profile([
    [-0.155, 0.043, 0.049, 0.039],
    [-0.122, 0.064, 0.068, 0.038],
    [-0.099, 0.073, 0.078, 0.034],
    [-0.076, 0.081, 0.089, 0.021],
    [-0.052, 0.089, 0.101, 0.018],
    [-0.034, 0.092, 0.108, 0.01],
    [-0.022, 0.092, 0.106, 0.008]
  ])
  const wrap = (a, v, offset = 0) => {
    let [y, w, d, z] = shape(v)
    const x = sin(a),
      b = cos(a),
      face = max(0, b),
      flank = abs(x)
    const centre = v - 0.035 * x
    y += v ** 2.5 * (0.0144 * face ** 17 + 0.021 * flank ** 3) + 0.019 * flank ** 3
    y += 0.0021 * sin(5 * a + v * 1.67) * face * (1 - v * 0.83)
    // A tight point over the bridge spreads into slack diagonal pleats
    // towards the jaw, then gathers again at the ties behind each ear.
    const q = 0.349 * flank + 0.026 * sin(7.27 * x + 0.49)
    let fold = 0,
      cavity = 0
    for (let [position, slope, height, width] of [
      [0.133, 0.831, 0.0046, 0.059],
      [0.259, 0.513, 0.0037, 0.069],
      [0.439, 0.593, 0.0043, 0.079],
      [0.478, 0.872, 0.0031, 0.047],
      [0.651, 0.381, 0.0027, 0.043],
      [0.794, 0.318, 0.0013, 0.028]
    ]) {
      const diff = centre - position - q * slope
      const hollow = peak(diff + width * 0.676, width * 0.531)
      fold += height * (peak(diff, width) - hollow * 0.61)
      cavity += hollow
    }
    const tension = 0.26 + 0.71 * peak(v - 0.52, 0.384)
    const ripple = sin(18 * x + v * 7) * 0.00126 + sin(29 * x - 5 * v) * 0.00068
    fold = (fold + ripple * tension) * (0.71 + 0.33 * face) * (1 - ramp(0.791, 1, v))
    const bridge = face ** 11 * (0.024 * peak(v - 0.752, 0.291) + 0.0081 * v)
    const p = [x * (w + fold + offset), y, z + b * (d + fold + offset) + bridge]
    return { p, c: rgb(o.visor, 0.897 + fold * 51 - 0.207 * clamp(cavity) + 0.142 * peak(x, 0.34)) }
  }
  f.appearance(veil)
  f.patch(
    104,
    52,
    (u, v) => {
      const s = wrap((u - 0.5) * TAU, v)
      s.uv = [3.23 * u + 0.094 * v, 0.65 * v - 0.123 * u]
      return s
    },
    o.visor,
    { wrap: true }
  )
  const top = (a, t, h = 0) => wrap(a, 1 - 0.064 * t, 0.00094 + 0.00073 * sin(t * PI) + h).p
  f.appearance(weave)
  f.patch(108, 5, (u, v) => top((u - 0.5) * TAU, v), seam, { wrap: true, uvScale: [2.86, 0.061] })
  f.appearance(cord)
  f.tube(
    steps(134, (u) => top(u * TAU, 0, 0.00076)),
    0.00159,
    o.dark,
    6,
    { closed: true }
  )
  f.tube(
    steps(112, (u) => top(u * TAU, 1, 0.00033)),
    0.00052,
    warp,
    5,
    { closed: true }
  )
  stitch(f, (t) => top(TAU * t, 0.545, 0.00017), 0xb4895f, 0.00036, 96)
  for (let s of [-1, 1]) {
    const path = (q, v = 0.084) => wrap(s * (0.851 + q * 0.365), v, 0.00138).p
    f.appearance(cord)
    border(f, (t) => path(t, 0.81 - 0.45 * t), 0.000994, 0x344749, 16, 5)
    f.appearance(metal, 0.824)
    for (const t of [0.067, 0.241]) {
      const p = path(t, 0.81 - 0.45 * t)
      const p1 = add(p, [0.00196 * s, 0.0, 0.0016])
      f.ball(p, [0.0033, 0.0034, 0.0033], 0xc1965a, 9, 6)
      f.ball(p1, 0.00173, 0x624330, 8, 6)
    }
  }
}
export function head(o) {
  const f = new Model()
  face(f, o)
  crown(f, o, facial)
  locks(f, o)
  if (o.type) visor(f, o)
  else {
    kerchief(f, o)
    reedHat(f, o)
  }
  return f
}
