import { PI, TAU, add, mul, sin, cos, abs, max, rgb, mix } from '../core/forge.js'
import { sole as outline } from './feet.js'
import { Model } from '../core/detail.js'

import { leather, damask, cord, metal, couching, porcelain, lacquer } from './costume/wardrobe.js'
import { loft, peak, border, stitch, profile } from './costume/tailor.js'
import { pinion } from './costume/visors.js'

const black = 0x14131a,
  brown = 0x412b23,
  dark = 0x2a2122
export function thigh(o, s) {
  const f = new Model()
  const cloth = o.type === 3 ? 0x635463 : o.ink
  f.appearance(damask)
  loft(
    f,
    [
      [-0.507, 0.047, 0.051],
      [-0.469, 0.074, 0.078],
      [-0.428, 0.082, 0.079],
      [-0.405, 0.096, 0.097],
      [-0.374, 0.104, 0.094],
      [-0.306, 0.109, 0.11],
      [-0.239, 0.103, 0.108],
      [-0.152, 0.11, 0.112],
      [-0.072, 0.097, 0.112],
      [0.037, 0.069, 0.089],
      [0.058, 0.058, 0.067]
    ],
    cloth,
    {
      nx: 37,
      ny: 36,
      uvScale: [1.531, 0.906],
      warp(p, a, t) {
        const q = 0.009 * cos(14 * a + sin(a * 4) + t * 6.49) + 0.006 * cos(7 * a + t * 22)
        const crushed =
          sin(t * 46 + sin(a * 3 + 1) * 2.73 + 2.11 * a) * 0.009 + cos(t * 76 + 2 * cos(a * 4.61)) * 0.0049
        const d = q * (0.28 + peak(t - 0.53, 0.36)) + crushed * peak(t - 0.391, 0.234)
        p[0] += d * cos(a)
        p[2] += d * sin(a)
        return { p, c: rgb(cloth, 0.918 + (0.194 * d) / 0.015) }
      }
    }
  )
  return f
}

export function shin(o, s) {
  const f = new Model(),
    hero = !o.type,
    white = o.type === 3
  const hide = hero ? 0x291e1d : 0x2c2020
  const calf = profile([
    [-0.446, 0.052, 0.056],
    [-0.392, 0.062, 0.063],
    [-0.326, 0.059, 0.066],
    [-0.253, 0.066, 0.073],
    [-0.164, 0.077, 0.085],
    [-0.122, 0.081, 0.089],
    [-0.067, 0.086, 0.087],
    [-0.012, 0.082, 0.082],
    [0.049, 0.073, 0.071]
  ])
  const boot = (u, v, d = 0) => {
    const a = TAU * u
    const [y, x, z] = calf(v)
    const ankle = peak(v - 0.24, 0.135)
    const fold = 0.0047 * ankle * sin(62 * v + sin(a * 3) * 1.84) + 0.0018 * sin(4 * a - 33 * v)
    const pad = d + 0.003 + fold
    return [(x + pad) * cos(a), y, (z + pad) * sin(a) - 0.014 * peak(v - 0.568, 0.208)]
  }
  f.appearance(leather)
  f.patch(36, 32, (u, v) => boot(u, v), hide, { wrap: true, uvScale: [1.19, 0.941] })
  for (let j = 0; j < 6; j++) {
    const at = (u, v, h = 0) => {
      const k = 0.191 + j * 0.094 + 0.071 * v + 0.028 * sin(u * TAU + 0.871 * j)
      return boot(u, k, 0.0058 + 0.0023 * sin(PI * v) + h)
    }
    f.appearance(couching)
    f.patch(36, 5, (u, v) => at(u, v), j % 2 ? o.dark : o.ink, { wrap: true })
    f.appearance(cord)
    border(f, (t) => at(t, 0.971, 0.0012), 0.00171, j % 2 ? o.mid : 0x745132, 32)
  }
  // Plated knee and broad blade-shaped shin guard.
  const plate = (u, v, d = 0) => {
    const t = 0.299 + v * 0.501 + 0.093 * abs(u - 0.5) * (1 - v)
    const p = boot(0.119 + u * 0.262, t, 0.012 + d + 0.007 * sin(u * PI))
    p[2] += 0.011 * peak(u - 0.5, 0.109)
    return p
  }
  f.appearance(white ? porcelain : lacquer, 0.527)
  f.patch(18, 22, (u, v) => plate(u, v), hero ? 0x2d3f3f : o.mid)
  f.patch(20, 2, (u, v) => plate(u, 0, -v * 0.021), black)
  for (let j of [0, 1]) f.patch(22, 1, (u, v) => plate(j, u, -0.013 * v), black)
  f.appearance(metal, 0.78)
  for (let i of [0, 1]) border(f, (v) => plate(i, v, 0.002), 0.00382, o.gold, 22)
  border(f, (v) => plate(0.5, v, 0.001), 0.00246, o.gold, 22)
  const knee = [0, -0.028, 0.067]
  f.appearance(leather)
  f.ball(knee, [0.079, 0.091, 0.043], dark, 17, 12)
  f.appearance(lacquer, 0.63)
  f.ball(add(knee, [0, 0, 0.014]), [0.074, 0.074, 0.044], white ? o.silk : o.mid, 20, 13)
  for (let d of [-1, 1]) {
    const p = (x, y, z) => [d * x, y, z]
    pinion(
      f,
      [p(0.003, -0.102, 0.091), p(0.043, -0.072, 0.111), p(0.066, -0.029, 0.111), p(0.086, 0.014, 0.077)],
      0.0164,
      [d * 0.33, 0, 0.91],
      o.dark,
      o.gold,
      white,
      true
    )
    f.appearance(metal, 0.87)
    for (let v of [0.45, 0.648]) f.ball(plate(d === 1 ? 0.1 : 0.9, v, 0.002), 0.0041, o.gold, 7, 4)
  }
  for (let t of [0.201, 0.681]) {
    const at = (u, v, h = 0) => boot(u, t + 0.058 * v, 0.008 + 0.00286 * (sin(u * TAU) * 0.5 + 0.5) + h)
    f.appearance(leather)
    f.patch(38, 4, (u, v) => at(u, v), brown, { wrap: true })
    for (let j = 0; j < 2; j++) f.patch(38, 1, (u, v) => at(u, j, -v * 0.013), black, { wrap: true })
    f.appearance(metal, 0.777)
    for (let v of [0.034, 0.935]) border(f, (u) => at(u, v, 0.0016), 0.00193, o.gold, 38)
    for (let j = 0; j < 9; j++) f.ball(at(j / 9, 0.5, 0.0024), 0.0038, o.gold, 6, 4)
  }
  return f
}
export function shoe(o, s = 1) {
  const f = new Model(),
    white = o.type === 3
  const sole = (a, v, d = 0) => outline(s, a, v, d)
  f.appearance(leather)
  f.patch(54, 6, (u, v) => sole(u * TAU, v, 0.0025 * sin(PI * v)), 0x181415, {
    wrap: true,
    uvScale: [1.27, 0.083]
  })
  f.patch(52, 2, (u, v) => mul(sole(u * TAU, 0), v).map((x, i) => (i === 1 ? mix(-0.093, x, v) : x)), black, {
    wrap: true
  })
  f.appearance(cord)
  for (let v of [0.21, 0.68, 0.91])
    border(f, (u) => sole(u * TAU, v, 0.003), 0.0019, v > 0.8 ? 0x89643c : 0x3b281d, 54)
  stitch(f, (u) => sole(u * TAU, 0.64, 0.0043), 0xc8a87b, 0.00131, 81)
  // Full toe box with a dipped instep and a padded heel.
  const rise = profile([
    [-0.064, 0.074, 0.146, 0.069],
    [-0.052, 0.074, 0.14, 0.066],
    [-0.034, 0.067, 0.142, 0.065],
    [-0.015, 0.058, 0.119, 0.048],
    [0.01, 0.057, 0.095, 0.028],
    [0.038, 0.059, 0.075, 0.008],
    [0.067, 0.06, 0.066, 0.002],
    [0.098, 0.061, 0.068, 0.001]
  ])
  const upper = (u, v, d = 0) => {
    const [y, w, l, z] = rise(v),
      a = u * TAU
    const front = max(0, sin(a)),
      heel = peak(sin(a) + 0.34, 0.51)
    let p = [
      (w - heel * 0.012 * peak(v - 0.131, 0.148) + d) * cos(a) - 0.006 * s * front,
      y + 0.012 * front ** 6 + 0.0016 * cos(v * 51 + a * 3),
      z + (l + d) * sin(a)
    ]
    p[1] += 0.009 * front * peak(v - 0.367, 0.162)
    return p
  }
  f.appearance(leather)
  f.patch(52, 28, (u, v) => upper(u, v), white ? 0x453437 : o.ink, { wrap: true })
  f.appearance(lacquer, 0.463)
  f.patch(
    22,
    14,
    (u, v) => upper(0.126 + 0.247 * u, 0.092 + v * (0.141 + 0.141 * sin(u * PI)), 0.0038),
    white ? o.silk : o.dark
  )
  f.appearance(cord)
  border(f, (u) => upper(0.126 + 0.247 * u, 0.233 + 0.141 * sin(PI * u), 0.004), 0.00236, o.gold, 26)
  for (let x of [0.102, 0.398]) border(f, (v) => upper(x, 0.051 + 0.771 * v, 0.00238), 0.00269, 0x6b4a2e, 22)
  for (let j = 0; j < 4; j++) {
    const v = 0.451 + 0.059 * j
    const c = j % 2 ? o.mid : o.dark
    f.appearance(cord)
    f.stroke(
      [
        upper(0.065, 0.21 + 0.061 * j, 0.003),
        upper(0.129, v - 0.058, 0.003),
        upper(0.227, v, 0.0028),
        upper(0.344, v + 0.037, 0.0028),
        upper(0.429, 0.221 + 0.059 * j, 0.003)
      ],
      0.0046,
      c,
      6,
      5
    )
  }
  f.appearance(leather)
  f.patch(44, 4, (u, v) => upper(u, 0.794 + 0.199 * v, 0.004), brown, { wrap: true })
  f.appearance(cord)
  border(f, (u) => upper(u, 0.969, 0.0044), 0.0036, o.gold, 46)
  return f
}
