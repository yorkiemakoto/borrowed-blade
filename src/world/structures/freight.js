import { TAU, PI, sub, unit, rgb, mix, blend, rng, clamp, sin, cos } from '../../core/forge.js'
import { steps, curve } from '../../core/form.js'

// Workshop props share local axes so the same pot can sit in a window,
// on a shelf, in a straw carrier, or on a moving boat.
const pine = 0x965d35,
  elm = 0x93532d,
  oil = 0x37251c,
  oak = 0x60371f
const straw = 0xb18953,
  rope = 0x8b6742,
  pitch = 0x231c1a,
  lid = 0xb7351f,
  braid = 0xd89b54
const tin = 0x414039,
  brass = 0xb58e52,
  umber = 0x733720
const rim = 0xeec883,
  white = 0xf1e1c1,
  teal = 0x4b7572
export const bases = [0x25434b, 0x492f2a, 0x6a4021, 0x3c3234, 0x1f4e45]
export const along = (A, x = 0, y = 0, z = 0, scale = 1, yaw = 0) => {
  const c = cos(yaw) * scale,
    s = sin(yaw) * scale
  return (u = 0, v = 0, w = 0) => A(x + c * u + s * w, y + v * scale, z + c * w - s * u)
}
export const rise = (p, h) => [p[0], p[1] + h, p[2]]
const loop = (A, r, h, t) => A(r * cos(TAU * t), h, r * sin(TAU * t))
export function pottery(f, A, dye, shape, n = 25, gloss = 0.19, pattern = false) {
  f.appearance(pattern ? 12 : 8, gloss)
  const slices = pattern ? 4 : 2
  const profile = curve(
    shape.map(([y, r]) => [y, r, 0]),
    slices
  )
  const crossSection = profile.map(([y, r], j) => [y, Math.max(0, r), shape[Math.round(j / slices)][2]])
  const N = crossSection.length
  const low = Math.min(...shape.map((p) => p[0]))
  const height = Math.max(...shape.map((p) => p[0])) - low
  const point = (u, j) => {
    const [v, r, c] = crossSection[j]
    const r0 = crossSection[Math.max(0, j - 1)]
    const r1 = crossSection[Math.min(N - 1, j + 1)]
    const dx = r1[0] - r0[0],
      dy = r0[1] - r1[1]
    const normal = unit(sub(A(dx * cos(TAU * u), dy, dx * sin(TAU * u)), A()))
    return { p: loop(A, r, v, u), uv: [u, (v - low) / height], n: normal, c: c ?? dye }
  }
  f.patch(n, N - 1, (u, v, i, j) => point(u, j), dye, { wrap: true })
}

export function urn(f, A, style = 0, covered = true) {
  const color = bases[style % bases.length]
  const profile = [
    [0, 0.097, umber],
    [0.016, 0.101, umber],
    [0.028, 0.114],
    [0.074, 0.143],
    [0.137, 0.174],
    [0.21, 0.192],
    [0.263, 0.201],
    [0.314, 0.195],
    [0.339, 0.187],
    [0.371, 0.16],
    [0.39, 0.124],
    [0.397, 0.098],
    [0.408, 0.086],
    [0.434, 0.088],
    [0.44, 0.101],
    [0.452, 0.103],
    [0.462, 0.097],
    [0.461, 0.082],
    [0.449, 0.076],
    [0.409, 0.067, pitch],
    [0.367, 0.083, pitch]
  ]
  pottery(f, A, color, profile, 31, 0.176)
  for (let h of [0.074, 0.354, 0.371]) {
    const r = h < 0.1 ? 0.144 : h < 0.36 ? 0.176 : 0.162
    f.appearance(0, 0.074)
    f.tube(
      steps(24, (t) => loop(A, r, h, t)),
      0.0024,
      blend(braid, color, 0.52),
      5,
      { closed: true }
    )
  }
  f.appearance(0, 0.197)
  f.rod(A(0, 0.371), A(0, 0.377), 0.09, 0.09, 0x341510, 18, true)
  if (!covered) return
  const dye = style % 2 ? 0x982920 : lid
  f.appearance(11, 0.037)
  f.patch(
    32,
    7,
    (u, t) => {
      const r = mix(0, 0.15, t ** 0.878)
      const phi = u * TAU
      const fold = sin(phi * 9) + 0.68 * sin(phi * 5.0 + 0.92)
      const edge = clamp((t - 0.657) * 3)
      const d = r * (1 - edge * 0.24)
      const v = 0.476 + 0.004 * t * sin(6 * phi) - edge * (0.076 + 0.017 * sin(phi * 4))
      const p = loop(A, d + 0.014 * edge * fold, v, u)
      return { p, uv: [u, t], c: rgb(dye, 0.854 + 0.11 * fold) }
    },
    dye,
    { wrap: true }
  )
  for (let j = 0; j < 2; j++) {
    f.appearance(10)
    f.tube(
      steps(23, (t) => loop(A, 0.113, 0.436 + j * 0.008, t)),
      0.005,
      straw,
      6,
      { closed: true }
    )
  }
  for (let s of [-1, 1]) {
    f.stroke(
      [
        A(0, 0.438, 0.107),
        A(0.052 * s, 0.441, 0.129),
        A(0.061 * s, 0.42, 0.14),
        A(0.009 * s, 0.432, 0.11),
        A(0.024 * s, 0.359, 0.164),
        A(0.042 * s, 0.327, 0.198)
      ],
      0.004,
      straw,
      5,
      3
    )
  }
}
export function cup(f, A, dye = white, tea = true) {
  const edge = blend(dye, brass, 0.43)
  pottery(
    f,
    A,
    dye,
    [
      [0, 0.021, umber],
      [0.006, 0.021],
      [0.009, 0.026],
      [0.019, 0.038],
      [0.041, 0.047],
      [0.046, 0.048, edge],
      [0.048, 0.045],
      [0.046, 0.043],
      [0.038, 0.04],
      [0.021, 0.034],
      [0.009, 0.017],
      [0.009, 0]
    ],
    31,
    0.116,
    true
  )
  if (tea) {
    f.appearance(0, 0.313)
    f.rod(A(0, 0.031, 0), A(0, 0.034, 0), 0.039, 0.041, 0x915527, 20, true)
  }
}

export function tea(f, A) {
  pottery(
    f,
    A,
    teal,
    [
      [0, 0.048, oil],
      [0.012, 0.049],
      [0.021, 0.064],
      [0.05, 0.09],
      [0.093, 0.1],
      [0.116, 0.094],
      [0.135, 0.073],
      [0.138, 0.06],
      [0.145, 0.056]
    ],
    52,
    0.192,
    true
  )
  pottery(
    f,
    A,
    teal,
    [
      [0.142, 0.064],
      [0.149, 0.064, rim],
      [0.163, 0.037],
      [0.166, 0.009],
      [0.178, 0.016],
      [0.19, 0.013],
      [0.193, 0]
    ],
    43
  )
  // A swept porcelain spout and rattan grip clear the lid when pouring.
  f.appearance(8, 0.216)
  f.stroke(
    [A(0.057, 0.071), A(0.099, 0.079), A(0.129, 0.094), A(0.146, 0.135), A(0.174, 0.159)],
    [0.028, 0.028, 0.021, 0.013, 0.015],
    teal,
    14,
    5
  )
  f.appearance(0, 0.263)
  f.rod(A(0.174, 0.159), A(0.176, 0.161), 0.0148, 0.0142, rim, 14)
  f.rod(A(0.176, 0.161), A(0.177, 0.162), 0.01, 0.01, 0x131312, 12, true)
  f.appearance(0, 0.634)
  for (let side of [-1, 1]) {
    const x = side * 0.069
    f.tube(
      steps(15, (t) => A(x, 0.129 + 0.022 * cos(t * TAU), 0.018 * sin(t * TAU))),
      0.005,
      brass,
      6,
      { closed: true }
    )
    f.tube(
      steps(18, (t) => A(x + 0.011 * cos(t * TAU), 0.146 + 0.013 * sin(t * TAU), 0)),
      0.0036,
      rim,
      6,
      { closed: true }
    )
    f.rod(A(0.085 * side, 0.14), A(0.085 * side, 0.166), 0.0097, 0.011, brass, 9, true)
  }
  f.appearance(10)
  const handle = (t) => A(0.085 * cos(t * PI), 0.144 + 0.137 * sin(t * PI), 0)
  f.tube(steps(24, handle), 0.009, oil, 8)
  f.tube(
    steps(156, (t) => {
      const d = 0.18 + 0.64 * t,
        phase = t * TAU * 11
      const x = 0.085 * cos(PI * d),
        y = 0.144 + 0.137 * sin(d * PI)
      return A(
        x + 0.0108 * cos(PI * d) * cos(phase),
        y + 0.0108 * sin(PI * d) * cos(phase),
        0.0108 * sin(phase)
      )
    }),
    0.0063,
    straw,
    8
  )
  const q = along(A, -0.215, 0, 0.039)
  cup(f, q)
  cup(f, along(A, 0.131, 0, 0.193), 0xd1c4ae)
}

export function basket(f, A, contents = 0, handle = true) {
  const size = (t) => 0.146 + 0.047 * t + 0.021 * sin(t * PI)
  const path = (u, t) => {
    const w = TAU * u
    const fold = 0.0018 * cos(20 * w) * cos(t * PI * 12)
    return loop(A, size(t) + fold, 0.247 * t, u)
  }
  f.appearance(9, 0.014)
  f.patch(
    40,
    12,
    (u, t) => ({ p: path(u, t), uv: [u, t], c: rgb(straw, 0.772 + 0.217 * t + 0.063 * sin(u * 100)) }),
    straw,
    { wrap: true }
  )
  f.appearance(0)
  f.rod(A(), A(0, 0.013), 0.145, 0.149, 0x815731, 23, true)
  f.appearance(10)
  for (const t of [0.03, 0.94, 0.985])
    f.tube(
      steps(26, (u) => path(u, t)),
      0.007,
      rope,
      6,
      { closed: true }
    )
  for (let j = 0; j < 16; j++) {
    const u = j / 16
    f.tube(
      steps(6, (t) => path(u, t)),
      0.0047,
      0x79502b,
      5
    )
  }
  if (handle) {
    f.appearance(1)
    f.tube(
      steps(20, (t) => A(0.197 * cos(PI * t), 0.196 + 0.267 * sin(PI * t), 0)),
      0.011,
      0x9c6738,
      7
    )
  }
  if (contents === 1) {
    const rand = rng(1061)
    f.appearance(0)
    f.rod(A(0, 0.14), A(0, 0.197), 0.188, 0.19, 0x805030, 28, true)
    for (let i = 0; i < 19; i++) {
      const a = i * 2.399966
      const dist = 0.148 * Math.sqrt(i / 18)
      const y = 0.267 - (0.047 * dist) / 0.148
      const p = A(dist * cos(a), y, dist * sin(a))
      const color = blend(0xd65814, 0xf19b29, rand())
      const r = 0.038 + 0.006 * rand()
      f.ball(p, [r, r * 0.94, r], color, 9, 6)
      f.rod(rise(p, r * 0.837), rise(p, r), 0.007, 0.003, 0x596324, 5, true)
    }
  }
}
export function trunk(f, A, seed = 7112) {
  const r = rng(seed),
    w = 0.354,
    d = 0.213,
    h = 0.389
  f.appearance(1)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y = (i + 0.5) * h * 0.25
      f.beam(A(-w, y, d * s), A(w, y, d * s), h * 0.121, rgb(pine, 0.613 + 0.391 * r()), 0.021)
      f.beam(A(w * s, y, -d), A(w * s, y, d), h * 0.124, rgb(pine, 0.613 + 0.396 * r()), 0.022)
    }
    f.batten(A(w * 0.921 * s, 0.01, 0.224), A(w * 0.921 * s, 0.403, 0.224), 0.03, oil, 0.032)
    f.batten(A(w * 0.921 * s, 0.01, -0.224), A(w * 0.921 * s, 0.403, -0.224), 0.03, oil, 0.032)
    for (let y of [0.034, 0.353]) {
      f.batten(A(-w, y, s * 0.23), A(w, y, s * 0.23), 0.036, oak, 0.021)
      f.batten(A(s * 0.358, y, -0.23), A(s * 0.358, y, 0.23), 0.036, oak, 0.021)
    }
  }
  for (let j = 0; j < 5; j++) {
    const z = (j - 2) * 0.087
    f.beam(A(-w, 0.388, z), A(w, 0.388, z), 0.019, rgb(elm, 0.744 + 0.236 * r()), 0.042)
  }
  f.appearance(0, 0.517)
  for (let s of [-1, 1]) {
    const u = 0.231 * s
    f.batten(A(u, 0.406, -0.253), A(u, 0.406, 0.253), 0.009, tin, 0.031)
    for (let k of [-1, 1]) {
      f.batten(A(u, 0.003, 0.251 * k), A(u, 0.416, 0.251 * k), 0.028, tin, 0.009)
      for (let y of [0.03, 0.35]) {
        f.rod(A(u, y, 0.261 * k), A(u, y, 0.265 * k), 0.012, 0.011, brass, 6, true)
      }
    }
  }
  f.batten(A(-0.052, 0.352, 0.264), A(0.052, 0.352, 0.264), 0.044, brass, 0.016)
  f.rod(A(0, 0.348, 0.277), A(0, 0.348, 0.296), 0.012, 0.019, pitch, 9, true)
}
export function hawser(f, A, loops = 5) {
  f.appearance(10)
  const a = TAU * loops
  const coiled = steps(loops * 22, (t) => {
    const angle = a * t
    const radius = 0.163 + t * 0.083 + 0.006 * sin(angle * 2.78 + t)
    return A(
      radius * cos(angle),
      0.011 + 0.009 * t + 0.005 * sin(angle * 1.48 + t),
      radius * 0.797 * sin(angle)
    )
  })
  const tail = [
    A(0.259, 0.028, 0.114),
    A(0.424, 0.019, 0.266),
    A(0.514, 0.018, 0.274),
    A(0.624, 0.017, 0.196)
  ]
  const base = curve([coiled.at(-2), coiled.at(-1), ...tail], 4)
  f.tube(coiled.concat(base.slice(5)), 0.0117, straw, 7)
}

export function stool(f, A) {
  f.appearance(1)
  f.batten(A(-0.182, 0.443), A(0.182, 0.443), 0.031, elm, 0.181)
  f.batten(A(-0.151, 0.389), A(0.151, 0.389), 0.026, oil, 0.151)
  for (let s of [-1, 1]) {
    for (let t of [-1, 1]) {
      f.batten(A(0.151 * s, 0.002, 0.151 * t), A(0.122 * s, 0.426, 0.122 * t), 0.023, oak, 0.024)
    }
    f.beam(A(-0.142, 0.147, 0.14 * s), A(0.142, 0.147, 0.14 * s), 0.017, oil)
    f.beam(A(0.142 * s, 0.147, -0.14), A(0.142 * s, 0.147, 0.14), 0.017, oil)
  }
}
export function table(f, A, teaSet = true) {
  for (let s of [-1, 1]) {
    f.appearance(1)
    f.batten(A(-0.624, 0.722, 0.371 * s), A(0.624, 0.722, 0.371 * s), 0.084, oak, 0.036)
    f.batten(A(0.598 * s, 0.722, -0.411), A(0.598 * s, 0.722, 0.411), 0.074, oil, 0.032)
    for (let d of [-1, 1]) {
      f.batten(A(0.568 * s, 0, 0.34 * d), A(0.568 * s, 0.758, 0.34 * d), 0.042, oil)
      f.beam(A(0.462 * s, 0.644, 0.337 * d), A(0.548 * s, 0.557, 0.337 * d), 0.026, pine)
      f.beam(A(0.572 * s, 0.644, 0.211 * d), A(0.572 * s, 0.536, 0.317 * d), 0.023, oak)
    }
    f.beam(A(0.562 * s, 0.19, -0.34), A(0.562 * s, 0.19, 0.34), 0.027, oil)
  }
  f.batten(A(-0.563, 0.183), A(0.562, 0.183), 0.027, oak, 0.032)
  for (let j = 0; j < 5; j++) {
    const p = (j - 2) * 0.176
    f.batten(A(-0.66, 0.8, p), A(0.66, 0.8, p), 0.038, blend(0x84391c, pine, j * 0.182), 0.087, 0.076)
  }
  if (!teaSet) return
  f.batten(A(-0.323, 0.857), A(0.323, 0.857), 0.017, 0x412219, 0.25)
  for (let d of [-1, 1]) {
    f.appearance(1)
    f.batten(A(-0.321, 0.876, d * 0.246), A(0.321, 0.876, d * 0.246), 0.013, oil, 0.008)
    f.batten(A(0.316 * d, 0.876, -0.244), A(0.316 * d, 0.876, 0.244), 0.013, oak, 0.008)
    f.appearance(0, 0.642)
    for (let s of [-1, 1]) {
      f.batten(A(0.323 * s, 0.884, d * 0.247), A(0.286 * s, 0.884, d * 0.247), 0.006, brass, 0.009)
      f.batten(A(0.316 * s, 0.884, d * 0.246), A(0.316 * s, 0.884, d * 0.205), 0.006, brass, 0.009)
    }
  }
  tea(f, along(A, 0.0, 0.874, -0.071))
}
