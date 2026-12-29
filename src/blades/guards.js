import { PI, TAU, sin, cos, abs, mix } from '../core/forge.js'
import { steps } from '../core/form.js'
import { profile, border } from '../actors/costume/tailor.js'
import { metal, porcelain, lacquer, enamel, chased, jade, nephrite } from '../actors/costume/wardrobe.js'
import { cabochon, mountFrame } from './jeweller.js'
import { handle, carving, rosette } from './fittings.js'
import { arrow, schools } from './blade.js'

function bolster(f, c, type) {
  const wide = type === 2
  const ring = profile([
    [-0.034, 0.026, 0.026],
    [-0.028, 0.037, 0.029],
    [-0.02, 0.053, 0.032],
    [-0.004, 0.061, 0.034],
    [0.014, 0.061, 0.036],
    [0.029, 0.055, 0.031],
    [0.039, 0.053, 0.029],
    [0.057, 0.053, 0.026],
    [0.067, 0.047, 0.0227],
    [0.07, 0.042, 0.022],
    [0.07, 0.036, 0.016]
  ])
  const shape = (t, v, h = 0) => {
    const a = t * TAU
    const [x, y, z] = ring(v)
    const b = wide ? 1.073 : 0.956
    const flat = (q) => q * (1 + (0.373 + 0.192 * wide) * (1 - q * q))
    return [x, (y * b + h) * flat(cos(a)), (z + h) * flat(sin(a))]
  }
  f.appearance(type === 3 ? porcelain : chased, type === 3 ? 0.22 : 0.641)
  f.patch(44, 23, (t, v) => shape(t, v), c.guard, { wrap: true, uvScale: [1, 0.391] })
  f.appearance(metal, 0.831)
  for (const v of [0.156, 0.219, 0.593, 0.781, 0.886]) {
    f.tube(
      steps(46, (u) => shape(u, v, 0.00051)),
      v === 0.886 ? 0.00193 : 0.00136,
      v === 0.781 ? c.bright : c.metal,
      6,
      { closed: true }
    )
  }
  f.appearance(metal, 0.886)
  f.patch(46, 3, (u, v) => shape(u, 0.554 + v * 0.077, 0.00079), c.bronze, {
    wrap: true,
    uvScale: [0.331, 0.01]
  })
  // The steel line continues under the clasp. The end of this fitting is
  // shorter than the distance to the first letter of the inlay.
  for (let side of [-1, 1]) {
    const tongue = (t, v, h = 0) => {
      const a = t * 2 - 1
      const x = 0.048 + v * 0.084
      const s = 0.025 * (0.089 + 0.91 * (1 - v) ** 0.78)
      const d = mix(0.0297, 0.0173, v) + 0.0061 * (1 - abs(a)) * sin(PI * v)
      return [x, s * a, side * (d + h)]
    }
    f.appearance(enamel, 0.477)
    f.patch(9, 13, (u, v) => tongue(u, v), c.tone)
    f.appearance(metal, 0.866)
    for (const t of [0, 1]) {
      f.patch(2, 13, (u, v) => tongue(t, v, -0.008 * u), c.bronze)
      border(f, (v) => tongue(t, v, 0.00021), [0.00189, 0.00161, 0.00106, 0.00022], c.metal, 13, 6)
    }
    f.appearance(jade, 0.134, 0.787)
    border(f, (v) => tongue(0.5, v, 0.00029), [0.00194, 0.00229, 0.00137, 0.00019], c.gem, 14, 6)
  }
}
function seal(f, c, type, live, side) {
  const p = [0.011, 0, side * 0.037]
  const n = [0, 0, side]
  const at = mountFrame(p, n, [0, 1, 0])
  const oct = type === 2
  const mount = (u, v, h = 0) => {
    const a = TAU * u
    const scale = oct ? 0.939 / cos(((a + PI / 8) % (PI / 4)) - PI / 8) : 1
    const r = scale * (0.039 - 0.017 * v)
    return at(r * cos(a) * 1.127, r * sin(a), -0.007 + 0.023 * v + 0.0031 * sin(PI * v) + h)
  }
  f.appearance(metal, 0.872)
  f.patch(40, 9, (u, v) => mount(u, v), c.bronze, { wrap: true, uvScale: [0.312, 0.038] })
  f.appearance(lacquer, 0.468)
  f.patch(40, 6, (u, v) => mount(u, 0.273 + 0.516 * v, 0.00067), c.tone, {
    wrap: true,
    uvScale: [0.281, 0.016]
  })
  f.appearance(metal, 0.872)
  for (const v of [0.121, 0.294, 0.778, 0.95]) {
    f.tube(
      steps(40, (u) => mount(u, v, 0.00096)),
      v === 0.121 ? 0.0024 : 0.00136,
      c.metal,
      6,
      { closed: true }
    )
  }
  f.closework(2, () => {
    for (let j = 0; j < 16; j++) {
      const t = (j + 0.5) / 16
      f.rod(
        mount(t, 0.29, 0.00187),
        mount(t, 0.78, 0.00174),
        j % 2 ? 0.00087 : 0.00139,
        j % 2 ? 0.00039 : 0.00087,
        c.bright,
        5
      )
    }
  })
  if (type === 3) rosette(f, c, at(0, 0, 0.013), 0.029, n, 0.11, porcelain, c.guard)
  else {
    const h = type === 0 ? 0.01876 : 0.0213
    cabochon(f, at(0, 0, 0.0161), [h * 1.164, h, 0.0124], c.gem, {
      normal: n,
      cut: oct,
      sides: oct ? 8 : 21,
      rim: c.metal,
      claws: oct ? 4 : 6,
      weight: live ? 0.277 : 0.069
    })
  }
}
const designs = [wave, plume, tempest, flower]
export function hilt(f, type, live = true) {
  const c = schools[type]
  const first = f.p.length
  handle(f, type, live)
  bolster(f, c, type)
  for (const s of [-1, 1]) {
    designs[type](f, c, s, live)
    seal(f, c, type, live, s)
  }
  if (live) for (let k = first; k < f.p.length; k += 3) f.p[k] -= arrow
}
function wave(f, c, s) {
  const scroll = carving(
    f,
    [
      [0.017, 0.027 * s, 0.024, 0.023],
      [-0.006, 0.052 * s, 0.025, 0.022],
      [-0.017, 0.084 * s, 0.018, 0.016],
      [-0.013, 0.113 * s, 0.012, 0.012],
      [0.008, 0.134 * s, 0.009, 0.008],
      [0.031, 0.134 * s, 0.006, 0.006],
      [0.044, 0.117 * s, 0.004, 0.004],
      [0.036, 0.106 * s, 0.00029, 0.0004]
    ],
    c,
    nephrite,
    c.guard,
    { facet: 0.142 }
  )
  const fin = carving(
    f,
    [
      [0.012, 0.043 * s, 0.011, 0.026],
      [0.027, 0.065 * s, 0.0129, 0.019],
      [0.058, 0.081 * s, 0.013, 0.014],
      [0.084, 0.08 * s, 0.0084, 0.008],
      [0.101, 0.064 * s, 0.0019, 0.003],
      [0.126, 0.045 * s, 0.0001, 0.00018]
    ],
    c,
    enamel,
    c.stripe,
    { n: 22, bevel: 0.242 }
  )
  for (const j of [-1, 1]) {
    f.closework(2, () => {
      const row = [
        [0.036, 0.065 * s, 0.016 * j],
        [0.052, 0.086 * s, 0.016 * j],
        [0.073, 0.11 * s, 0.011 * j],
        [0.103, 0.105 * s, 0.0]
      ]
      f.appearance(metal, 0.857)
      f.stroke(row, [0.00521, 0.00452, 0.00364, 0.00013], c.metal, 7, 5)
      const p = scroll(0.278, 0, j, 0.0027)
      cabochon(f, p, [0.0071, 0.0097, 0.00521], c.gem, {
        rim: c.bright,
        sides: 12,
        normal: [0, 0, j],
        weight: 0.104
      })
    })
    f.closework(1, () => {
      f.appearance(metal, 0.872)
      for (let i = 0; i < 4; i++) {
        const a = 0.31 + 0.088 * i
        border(
          f,
          (t) => fin(a + t * 0.071, t * 0.783 * s, j, 0.00058),
          [0.00091, 0.000623, 0.000041],
          c.bright,
          6,
          5
        )
      }
    })
  }
}
function plume(f, c, s) {
  carving(
    f,
    [
      [-0.006, 0.027 * s, 0.021, 0.024],
      [-0.027, 0.064 * s, 0.021, 0.018],
      [-0.024, 0.098 * s, 0.014, 0.014],
      [0.004, 0.135 * s, 0.008, 0.009],
      [0.01, 0.166 * s, 0.00016, 0.00018]
    ],
    c,
    metal,
    c.bronze,
    { groove: 0.233, facet: 0.244 }
  )
  for (let i = 0; i < 3; i++) {
    const j = i / 2
    const wing = carving(
      f,
      [
        [0.009, 0.021 * s, 0.011, 0.028 + j * 0.003],
        [0.016 + 0.019 * j, (0.063 - 0.024 * j) * s, 0.0161, 0.021],
        [0.018 + 0.039 * j, (0.093 - 0.023 * j) * s, 0.014, 0.0145],
        [0.047 + 0.052 * j, (0.118 - 0.049 * j) * s, 0.009, 0.009],
        [0.062 + 0.073 * j, (0.146 - 0.103 * j) * s, 0.00017, 0.00024]
      ],
      c,
      enamel,
      i === 1 ? c.stripe : c.guard,
      { bevel: 0.148, n: 22, facet: 0.216 }
    )
    f.closework(1, () => {
      f.appearance(metal, 0.827)
      for (let edge of [-1, 1])
        for (let j of [-1, 1])
          for (let k = 0; k < 5; k++) {
            border(
              f,
              (t) => wing(0.27 + 0.109 * k + 0.108 * t, t * 0.774 * edge, j, 0.00047),
              [0.00053, 0.00041, 0.000107],
              j > 0 ? c.bright : c.metal,
              6,
              4
            )
          }
    })
  }
}
function tempest(f, c, s) {
  const area = [
    [0.038, 0.038 * s, 0.027, 0.027],
    [0.012, 0.069 * s, 0.024, 0.023],
    [-0.006, 0.096 * s, 0.021, 0.021],
    [-0.013, 0.117 * s, 0.0194, 0.019],
    [0.001, 0.129 * s, 0.016, 0.017],
    [0.023, 0.129 * s, 0.017, 0.015],
    [0.048, 0.121 * s, 0.012, 0.012],
    [0.077, 0.139 * s, 0.00033, 0.00031]
  ]
  carving(f, area, c, chased, c.guard, { bevel: 0.271, n: 31, keel: false })
  carving(
    f,
    [
      [0.046, 0.039 * s, 0.026, 0.029],
      [0.064, 0.071 * s, 0.018, 0.021],
      [0.083, 0.083 * s, 0.014, 0.017],
      [0.108, 0.078 * s, 0.0047, 0.009],
      [0.129, 0.09 * s, 0.00011, 0.00014]
    ],
    c,
    metal,
    c.bronze,
    { bevel: 0.27, n: 18 }
  )
  for (const j of [-1, 1]) {
    const normal = [0, 0, j],
      p = [0.009, 0.088 * s, 0.024 * j]
    cabochon(f, p, [0.0149, 0.0151, 0.0093], 0xfab546, {
      normal,
      cut: true,
      rim: c.bright,
      sides: 8,
      weight: 0.249,
      claws: 4
    })
    f.appearance(metal, 0.833)
    f.stroke(
      [
        [-0.033, 0.071 * s, 0.012 * j],
        [-0.019, 0.082 * s, 0.029 * j],
        [0.004, 0.104 * s, 0.027 * j],
        [0.042, 0.108 * s, 0.012 * j]
      ],
      [0.00137, 0.00569, 0.00521, 0.00034],
      c.metal,
      8,
      5
    )
  }
}
function flower(f, c, s) {
  const branch = carving(
    f,
    [
      [0.01, 0.026 * s, 0.023, 0.022],
      [0.002, 0.063 * s, 0.018, 0.019],
      [0.014, 0.091 * s, 0.015, 0.016],
      [0.051, 0.112 * s, 0.012, 0.013],
      [0.071, 0.134 * s, 0.008, 0.009],
      [0.073, 0.16 * s, 0.00014, 0.00017]
    ],
    c,
    porcelain,
    c.guard,
    { facet: 0.13 }
  )
  carving(
    f,
    [
      [0.037, 0.037 * s, 0.016, 0.024],
      [0.048, 0.063 * s, 0.012, 0.022],
      [0.079, 0.077 * s, 0.011, 0.017],
      [0.106, 0.069 * s, 0.0077, 0.012],
      [0.133, 0.041 * s, 0.00033, 0.00019]
    ],
    c,
    enamel,
    c.stripe,
    { n: 21 }
  )
  for (const j of [-1, 1]) {
    f.appearance(metal, 0.841)
    const limb = [
      [-0.014, 0.03 * s, 0.022 * j],
      [-0.035, 0.068 * s, 0.016 * j],
      [-0.032, 0.107 * s, 0.012 * j],
      [-0.049, 0.13 * s, 0.003 * j]
    ]
    f.stroke(limb, [0.00618, 0.00517, 0.00241, 0.00011], c.metal, 8, 5)
    f.closework(2, () => {
      const p = branch(0.37, 0, j, 0.0013)
      rosette(f, c, p, 0.0171, [0, 0, j], 0.476, porcelain, c.guard)
    })
  }
}
