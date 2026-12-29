import { PI, TAU, sin, cos, abs, max, min, mix, clamp, ramp, lerp, rgb, blend } from '../core/forge.js'
import { curveAt, steps } from '../core/form.js'
import { border, stitch, peak, profile } from '../actors/costume/tailor.js'
import { metal, lacquer, cord, leather, band, enamel, chased, porcelain } from '../actors/costume/wardrobe.js'
import { arrow, grind, schools } from './blade.js'
import { cabochon } from './jeweller.js'
import { rosette } from './fittings.js'

// Widths are accumulated from the tip back. Any part below the mouth
// must pass through it, including the shoulders of the thunder blade.
const profiles = []
export const tip = arrow + 0.029
export const yokes = [0.173, 0.262]
export function sheathProfile(type) {
  if (profiles[type]) return profiles[type]
  const envelope = []
  let breadth = 0,
    height = 0
  const n = 851
  for (let i = 0; i <= n; i++) {
    const { w, h } = grind(type, (i * arrow) / n)
    breadth = max(breadth, w)
    height = max(height, h * 1.068)
    envelope.push([breadth, height])
  }
  function section(x) {
    const q = clamp((arrow - x) / arrow) * n
    const i = min(n - 1, Math.floor(q)),
      a = envelope[i],
      b = envelope[i + 1]
    const core = mix(a[0], b[0], q - i)
    const rib = mix(a[1], b[1], q - i)
    // Stable minimum section at the toe protects the point. A narrow
    // cushion at the throat holds the ricasso between two soft jaws.
    const width = max(core + 0.0068, 0.0187 + 0.0171 * ramp(0, 0.129, arrow - x))
    const depth = max(rib + 0.00614, 0.0128 + 0.0047 * ramp(0, 0.195, arrow - x))
    return { width, depth }
  }
  const at = (x, a, lift = 0) => {
    const { width, depth } = section(x)
    const p = cos(a),
      q = sin(a)
    return [x, p * (width + lift) * (1 + 0.422 * q * q), q * (depth + lift) * (1 + 0.473 * p * p)]
  }
  const side = (s, x, y, h = 0) => at(x, s * (PI * 0.5 - y), h)
  profiles[type] = { section, at, side }
  return profiles[type]
}
function shell(f, c, type, shape) {
  const { at, side, section } = shape
  const wood = type === 3 ? 0x411926 : blend(c.tone, 0x0c1423, 0.574)
  const low = 0.0431
  const end = tip - 0.009
  // Densify each break of the bevel rather than rounding the corners of
  // the heavier blade with a spline.
  const run = profile([
    [low],
    [0.058],
    [0.072],
    [0.096],
    [0.117],
    [0.16],
    [0.201],
    [0.26],
    [0.341],
    [0.465],
    [0.624],
    [0.704],
    [0.752],
    [0.774],
    [0.813],
    [0.832],
    [0.85],
    [end]
  ])
  f.appearance(lacquer, 0.373)
  f.patch(
    36,
    73,
    (u, v) => {
      const t = run(v)[0]
      const ridge = abs(cos(TAU * u))
      const ink = 0.682 + 0.314 * ridge + 0.072 * cos(u * 12 * PI)
      return { p: at(t, u * TAU), c: rgb(wood, ink), uv: [u * 0.569, t * 2.61] }
    },
    wood,
    { wrap: true }
  )
  const cutout = (a, t = 0) => {
    const x = low + t * 0.022
    const { width, depth } = section(x)
    const p = cos(a),
      q = sin(a)
    return [x, p * (width - 0.0035) * (1 + 0.432 * q * q), q * (depth - 0.00344) * (1 + 0.47 * p * p)]
  }
  f.appearance(metal, 0.833)
  f.patch(36, 2, (u, v) => lerp(at(low, TAU * u), cutout(TAU * u), v), c.bronze, { wrap: true })
  f.appearance(leather)
  f.patch(36, 4, (u, v) => cutout(TAU * u, v), 0x190d0c, { wrap: true })
  f.patch(36, 1, (u, v) => lerp(cutout(TAU * u, 1), [0.067, 0, 0], v), 0x1b1413, { wrap: true })
  for (let s of [-1, 1]) {
    const a = s > 0 ? 0 : PI
    const edge = (u, t, h = 0) => at(mix(0.058, end, t), a + (u - 0.5) * 0.714, 0.00066 + h)
    f.appearance(leather)
    f.patch(5, 52, (u, v) => edge(u, v), rgb(wood, 1.39), { uvScale: [0.115, 2.317] })
    f.closework(2, () => {
      f.appearance(metal, 0.833)
      for (const u of [0, 1]) {
        border(f, (t) => edge(u, t, 0.00038), 0.000973, c.bronze, 52, 5)
      }
    })
    f.closework(1, () => {
      f.appearance(cord)
      stitch(
        f,
        (t) => edge(0.351 + 0.069 * cos(124 * t), 0.086 + t * 0.751, 0.000161),
        rgb(c.metal, 0.75),
        0.00039,
        46
      )
    })
    const line = (u, t, h = 0) => side(s, mix(0.093, end, t), (u - 0.5) * 1.025, 0.00096 + h)
    f.appearance(type === 3 ? porcelain : chased, type === 3 ? 0.12 : 0.331)
    f.patch(
      13,
      51,
      (u, v) => {
        const q = sin(u * PI)
        const tone = type === 3 ? 0xcebeaf : c.tone
        return { p: line(u, v), uv: [v * 6.28, 0.913 * u], c: rgb(tone, 0.731 + 0.296 * q) }
      },
      c.tone
    )
    f.appearance(metal, 0.9)
    for (const e of [0, 1]) {
      border(f, (t) => line(e, t, 0.00004), 0.00136, c.metal, 55, 7)
      f.closework(1, () => border(f, (t) => line(0.071 + 0.858 * e, t, 0.000081), 0.000476, c.bright, 55, 4))
    }
  }
}
function ferrule(f, c, shape, centre, width, main = false, wide = false) {
  const { at } = shape
  const strip = (u, v, h = 0) => {
    const a = TAU * u
    const edge = main ? 0.0042 * (1 - cos(a * 4)) : 0
    const round = 1 - abs(v * 2 - 1) ** 3
    const across = width * (v - 0.5) + edge * (0.5 - v)
    return at(centre + across, a, 0.00337 + 0.00165 * round + h)
  }
  const count = 36
  f.appearance(metal, 0.856)
  f.patch(count, 7, (u, v) => strip(u, v), c.metal, { wrap: true, uvScale: [0.506, 0.061] })
  for (const edge of [0, 1]) {
    f.patch(count, 1, (u, v) => strip(u, edge, -0.0046 * v), c.bronze, { wrap: true })
    f.closework(2, () => {
      f.appearance(metal, 0.873)
      f.tube(
        steps(count, (u) => strip(u, edge, 0.00036)),
        main ? 0.00159 : 0.00124,
        c.bright,
        6,
        { closed: true }
      )
    })
  }
  f.appearance(main ? band : enamel, 0.413)
  f.patch(
    main ? 48 : 32,
    4,
    (u, v) => strip(u, 0.182 + 0.636 * v, 0.00057),
    main ? rgb(c.tone, 0.757) : c.tone,
    { wrap: true, uvScale: main ? [3, 0.793] : [0.416, 0.071] }
  )
  f.closework(1, () => {
    f.appearance(metal, 0.819)
    for (const e of [0.24, 0.76]) {
      f.tube(
        steps(count, (u) => strip(u, e, 0.00056)),
        0.000528,
        c.bright,
        5,
        { closed: true }
      )
    }
    if (main || wide) {
      const num = wide ? 16 : 23
      for (let j = 0; j < num; j++) {
        const u = (j + 0.5) / num
        f.ball(strip(u, 0.5, 0.000713), wide ? 0.00204 : 0.00143, c.metal, 8, 5)
      }
    }
  })
  return strip
}
function socket(f, c, shape) {
  const { section, at } = shape
  for (const x of yokes) {
    const clamp = ferrule(f, c, shape, x, 0.036, false, true)
    const top = section(x).width
    f.appearance(metal, 0.866)
    const ramp = (u, v, h = 0) => {
      const a = (u - 0.5) * 0.821
      const root = at(x + 0.0163 * cos(PI * v), a, 0.00452 + h)
      root[1] += 0.0118 * sin(PI * v)
      return root
    }
    f.patch(16, 12, (u, v) => ramp(u, v), c.bronze, { uvScale: [0.081, 0.062] })
    f.closework(2, () => {
      for (const s of [0, 1]) {
        f.patch(1, 12, (u, v) => ramp(s, v, u * -0.0134), c.bronze)
        border(f, (t) => ramp(s, t, 0.00041), 0.0018, c.metal, 12, 6)
      }
    })
    // The lower end of the D-ring is buried in the saddle. A straight
    // upper rail takes the load of the strap without intersecting the cap.
    const loop = [
      [-0.013, 0.011],
      [-0.016, 0.018],
      [-0.014, 0.026],
      [-0.01, 0.029],
      [0, 0.029],
      [0.01, 0.029],
      [0.014, 0.026],
      [0.016, 0.018],
      [0.013, 0.011]
    ]
    f.appearance(metal, 0.846)
    f.stroke(
      loop.map(([q, t]) => [x + q, top + t, 0]),
      0.00374,
      c.metal,
      9,
      4
    )
    for (const s of [-1, 1]) {
      const rail = (u, v, h = 0) => clamp(s * 0.25 + u * 0.079 - 0.0395, 0.322 + 0.356 * v, 0.00083 + h)
      f.appearance(metal, 0.897)
      f.patch(6, 5, (u, v) => rail(u, v), c.metal, { uvScale: [0.069, 0.043] })
      f.ball(rail(0.5, 0.5, 0.000617), 0.00473, c.bronze, 10, 6)
      f.closework(1, () => {
        f.appearance(enamel, 0.443)
        f.ball(rail(0.5, 0.5, 0.00316), 0.00299, c.guard, 9, 5)
      })
    }
  }
}
function chase(f, c, shape, type, side) {
  const piece = (u, v, h = 0) => {
    const swell = 0.221 + 0.611 * sin(v * PI) ** 1.63
    const x = 0.544 + 0.219 * v - 0.026 * abs(u * 2 - 1) * v
    const bow = 0.071 * sin(PI * v)
    const delta = (u * 2 - 1) * swell + bow
    return shape.side(side, x, delta, 0.0028 + 0.001 * peak(v - 0.431, 0.39) + h)
  }
  // An elongated tapering panel is centred between the sling and chape.
  const base = (t, s, h) => piece(0.5 + t * 0.5, s, h)
  for (const e of [-1, 1]) {
    const path = (t, h = 0) => {
      const x = sin(PI * t) ** 0.698
      const u = x * (0.877 + 0.123 * cos(7.3 * t)) * e
      return base(u, t, h)
    }
    f.appearance(metal, 0.84)
    f.patch(5, 31, (u, v) => lerp(path(v), path(v, -0.00446), u), c.bronze, { uvScale: [0.04, 0.61] })
    border(f, (t) => path(t, 0.00003), [0.00061, 0.00121, 0.00105, 0.000664], c.metal, 38, 6)
  }
  f.appearance(type === 3 ? porcelain : lacquer, 0.331)
  f.patch(
    9,
    31,
    (u, v) => {
      const x = sin(PI * v) ** 0.698
      const q = (2 * u - 1) * x * (0.877 + 0.123 * cos(7.3 * v))
      return {
        p: base(q, v, 0.00039 * (1 - q * q)),
        c: rgb(type === 3 ? c.guard : c.tone, 0.791 + 0.212 * sin(u * PI))
      }
    },
    c.tone,
    { uvScale: [0.096, 0.511] }
  )
  const relief = (x, y, h = 0) => base(x, y, 0.00142 + h)
  const mark = (rows, tint = c.metal, size = 0.00168) => {
    const trace = curveAt(rows.map(([u, v, h = 0]) => [u, v, h]))
    f.appearance(metal, 0.871)
    border(f, (t) => relief(...trace(t)), [size * 0.21, size, size * 0.811, 0.000144], tint, 23, 6)
  }
  if (type === 0) {
    mark([
      [0.0, 0.031],
      [0.402, 0.303],
      [-0.023, 0.501],
      [-0.153, 0.615],
      [0.283, 0.73],
      [0.338, 0.539],
      [0.074, 0.599],
      [0.186, 0.632]
    ])
    mark(
      [
        [0.018, 0.195],
        [-0.572, 0.416],
        [-0.591, 0.591],
        [-0.116, 0.742],
        [0.071, 0.919]
      ],
      c.bright
    )
    mark(
      [
        [-0.094, 0.282],
        [-0.359, 0.46],
        [-0.246, 0.578],
        [-0.171, 0.506],
        [-0.296, 0.47]
      ],
      c.metal,
      0.00126
    )
    mark(
      [
        [0.282, 0.452],
        [0.681, 0.415],
        [0.617, 0.607],
        [0.146, 0.852]
      ],
      c.metal,
      0.00127
    )
  } else if (type === 1) {
    mark([
      [0.137, 0.038],
      [0.091, 0.249],
      [-0.136, 0.518],
      [0.073, 0.933]
    ])
    for (let j = 0; j < 5; j++) {
      const v = 0.176 + 0.111 * j
      for (let e of [-1, 1])
        mark(
          [
            [e * 0.423, v],
            [e * 0.512, v + 0.063],
            [e * 0.153, v + 0.131],
            [0.0, v + 0.194]
          ],
          j % 2 ? c.bright : c.metal,
          0.00123
        )
    }
  } else if (type === 2) {
    const zig = (x, y, h) => relief(x, y, h)
    for (let e of [-1, 1]) {
      f.appearance(metal, 0.848)
      const rows = [
        [0, 0.057],
        [0.342, 0.268],
        [0, 0.419],
        [0.534, 0.518],
        [0.534, 0.623],
        [-0.042, 0.762],
        [0, 0.931]
      ]
      for (let i = 1; i < rows.length; i++) {
        const [a, b] = rows[i - 1],
          [l, r] = rows[i]
        const j = i - 1
        border(
          f,
          (t) => zig(e * mix(a, l, t), mix(b, r, t), 0.00042),
          [0.00134, 0.00196, 0.00131],
          j % 2 ? c.bright : c.metal,
          7,
          6
        )
      }
    }
  } else {
    mark(
      [
        [0, 0.116],
        [0.364, 0.304],
        [0.226, 0.546],
        [-0.331, 0.648],
        [-0.029, 0.913]
      ],
      c.bronze,
      0.00154
    )
    mark(
      [
        [-0.47, 0.352],
        [0.027, 0.437],
        [0.201, 0.545]
      ],
      c.metal,
      0.000997
    )
    f.closework(2, () => {
      for (let [u, v, s] of [
        [-0.237, 0.411, 0.0119],
        [0.33, 0.565, 0.00926],
        [-0.112, 0.737, 0.0064]
      ]) {
        rosette(f, c, relief(u, v, 0.00075), s, [0, 0, side], 5.64 * v, enamel, c.stripe)
      }
    })
  }
}
function chape(f, c, shape, type) {
  const { at, section } = shape
  const end = tip - 0.009
  const { width: w, depth: d } = section(end)
  const metalwork = (a, v, h = 0) => {
    const edge = 0.017 * sin(a) ** 4
    const q = mix(0.761 - edge, end, v)
    const ridge = 0.00131 * cos(4.0 * a)
    return at(q, a, 0.0032 + ridge + h)
  }
  f.appearance(type === 3 ? porcelain : metal, type === 3 ? 0.23 : 0.81)
  f.patch(40, 25, (u, v) => metalwork(TAU * u, v), type === 3 ? c.guard : c.bronze, {
    wrap: true,
    uvScale: [0.327, 0.243]
  })
  f.appearance(metal, 0.866)
  for (const seed of [0.024, 0.081, 0.75, 0.944]) {
    f.tube(
      steps(40, (t) => metalwork(TAU * t, seed, 0.00043)),
      0.00186,
      c.metal,
      6,
      { closed: true }
    )
  }
  const cap = (u, v, h = 0) => {
    const a = u * TAU,
      b = v * PI * 0.5
    const q = metalwork(a, 1, h)
    return [end + (0.023 + h) * sin(b), q[1] * cos(b), q[2] * cos(b)]
  }
  f.patch(40, 12, (u, v) => cap(u, v), c.metal, { wrap: true, uvScale: [0.294, 0.049] })
  f.closework(1, () => {
    for (let k = 0; k < 12; k++)
      border(f, (t) => cap(k / 12, t, 0.000136), [0.000421, 0.000691, 0.00004], c.bright, 12, 5)
  })
  cabochon(f, [end + 0.022, 0, 0], [d * 0.433, w * 0.457, 0.00562], c.gem, {
    normal: [1, 0, 0],
    rim: c.metal,
    sides: 15,
    weight: 0.059,
    cut: type === 2
  })
  for (const s of [-1, 1]) {
    const face = (u, v, h = 0) => {
      const a = s * (PI * 0.5 + (u - 0.5) * 1.478)
      return metalwork(a, 0.123 + v * 0.57, 0.00104 + h)
    }
    f.appearance(enamel, 0.574)
    f.patch(11, 14, (u, v) => face(u, v), c.tone, { uvScale: [0.126, 0.109] })
    f.appearance(metal, 0.857)
    for (let edge of [0, 1]) {
      border(f, (t) => face(t, edge, 0.00017), 0.001089, c.metal, 14, 6)
      border(f, (t) => face(edge, t, 0.00017), 0.001074, c.metal, 14, 6)
    }
    for (const e of [-1, 1]) {
      border(
        f,
        (t) => face(0.5 + e * 0.302 * sin(t * PI), 0.073 + 0.854 * t, 0.000461),
        [0.000481, 0.001427, 0.000611],
        c.bright,
        17,
        6
      )
    }
    cabochon(f, face(0.5, 0.493, 0.00099), [0.0097, 0.0087, 0.0042], c.gem, {
      normal: [0, 0, s],
      rim: c.metal,
      sides: 15,
      cut: type === 2
    })
  }
}
export function casework(f, type) {
  const shape = sheathProfile(type)
  const c = schools[type]
  shell(f, c, type, shape)
  ferrule(f, c, shape, 0.074, 0.055, true)
  ferrule(f, c, shape, 0.107, 0.007)
  socket(f, c, shape)
  ferrule(f, c, shape, 0.314, 0.0129)
  ferrule(f, c, shape, 0.335, 0.0074)
  f.closework(2, () => {
    for (const s of [-1, 1]) chase(f, c, shape, type, s)
  })
  chape(f, c, shape, type)
  return shape
}
