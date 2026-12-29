import {
  PI,
  TAU,
  cos,
  sin,
  abs,
  min,
  max,
  mix,
  add,
  sub,
  mul,
  unit,
  cross,
  lerp,
  rgb,
  rng,
  ramp
} from '../core/forge.js'
import { point, steps, curve, curveAt, dot } from '../core/form.js'
import { profile } from './costume/tailor.js'
import { tress } from './costume/wardrobe.js'
import { hang } from './costume/suspension.js'

// A master lock carries an elliptical section, smaller splits, and sparse
// individual fibres. All three follow the same parallel-transport frame.
// s increases from root to tip so the two lobes of the sheen follow a
// coherent tangent even in the hollow under the brim.
function comb(f, o, r) {
  return function sweep(path, radius, front, options = {}) {
    const {
      ratio = 0.561,
      count = 2,
      loose = 1,
      spin = 0.48 * (r() - 0.47),
      sides = 8,
      step = 4,
      amount = 1,
      tail = 0.003,
      root = 0.6
    } = options
    const spine = curve(path, step)
    const n = spine.length - 1
    const phase = r() * TAU
    let b = unit(front),
      len = 0
    const field = spine.map((p, j) => {
      const tangent = unit(sub(spine[min(n, j + 1)], spine[max(0, j - 1)]))
      if (abs(dot(tangent, b)) > 0.996) b = abs(tangent[2]) > 0.86 ? [1, 0, 0] : [0, 0, 1]
      const a = unit(cross(tangent, b))
      b = unit(cross(a, tangent))
      if (j) len += Math.hypot(...sub(p, spine[j - 1]))
      const v = j / n
      const bulk = 0.942 + 0.087 * sin(v * 7.4 + phase)
      const shape = radius * bulk * (0.19 + 0.81 * ramp(0, 0.293, v) + root * (1 - ramp(0, 0.21, v)))
      const taper = mix(1, tail, ramp(0.357, 1, v) ** 1.74)
      const k = spin * v + 0.055 * sin(phase + v * 6.89)
      const u = point(mul(a, cos(k)), b, sin(k))
      const w = point(mul(b, cos(k)), a, -sin(k))
      return { u, w, p, r: shape * taper, len }
    })
    const dye = rgb(o.hair, amount * (0.814 + 0.221 * r()))
    const bias = r() * 25
    f.appearance(tress)
    f.patch(
      sides,
      n,
      (x, v, i, j) => {
        const { u, w, r, p, len } = field[j]
        const a = x * TAU
        const ridges = 0.95 + 0.061 * cos(3 * a + v * 4 - phase) + 0.035 * sin(5 * a - phase + v * 2.1)
        const q = point(p, u, cos(a) * r * ridges, w, sin(a) * r * ratio * ridges)
        const tone =
          (0.711 + 0.29 * ramp(0.063, 0.64, v)) *
          (0.889 + 0.14 * sin(a + 0.23)) *
          (0.984 + 0.088 * cos(3 * a - phase))
        return { p: q, c: rgb(dye, tone), uv: [bias + radius * 132 * x, len * 2.619] }
      },
      dye,
      { wrap: true }
    )
    for (let k = 0; k < count + loose; k++) {
      const fibre = k >= count
      const a0 = ((k + 0.42 * r()) / (count + loose)) * PI + phase * 0.41
      const start = 0.031 + 0.251 * r()
      const span = 0.741 + r() * 0.272
      const rate = 1.77 + 4.41 * r(),
        roll = 4 * (r() - 0.5),
        delta = TAU * r()
      const depth = fibre ? 0.00042 + 0.00264 * r() : radius * 0.061 * r()
      const split = (fibre ? 0.0024 : 0.0016) + radius * (0.187 + 0.614 * r())
      const strand = field.map(({ u, w, p, r: q }, j) => {
        const t = j / n,
          a = a0 + t * roll + 0.087 * sin(rate * t + phase)
        const spread = sin(PI * t) * sin(delta + t * 4.26) * depth
        const slip = split * ramp(0.57, 1, t)
        const ox = cos(a) * (q * 0.942 + spread + slip)
        const oz = sin(a) * (q * ratio + spread + slip)
        return point(p, u, ox, w, oz)
      })
      const at = curveAt(strand)
      const path = steps(n, (t) => {
        const p = at(mix(start, min(1, span), t))
        if (span > 1 && t > 0.813) {
          const tangent = unit(sub(strand[n], strand[n - 1]))
          return point(p, tangent, (span - 1) * len * ramp(0.813, 1, t))
        }
        return p
      })
      const size = fibre ? 0.00018 + 0.00026 * r() : radius * (0.089 + 0.156 * r())
      const tint = rgb(dye, 0.938 + 0.396 * r())
      f.tube(path, [0.00004, size * 0.81, size, size * 0.83, 0.000025], tint, fibre ? 3 : 5, {
        aspect: fibre ? 0.91 : 0.626,
        width: max(0.026, size * 187),
        scale: 2.239
      })
    }
  }
}

// Cut back the front of the cap at the temples. It intersects the sweatband
// and the diadem on their hidden faces, without breaking through the trim.
export function crown(f, o, facial) {
  const r = rng(3522 + o.type)
  f.appearance(tress)
  const section = profile([
    [-0.087, 0.058, 0.056, -0.047],
    [-0.043, 0.081, 0.077, -0.036],
    [0.015, 0.097, 0.103, -0.021],
    [0.052, 0.094, 0.105, -0.012],
    [0.096, 0.083, 0.083, -0.01],
    [0.129, 0.052, 0.052, -0.021],
    [0.143, 0.016, 0.017, -0.025],
    [0.146, 0.0002, 0.0002, -0.026]
  ])
  const scalp = (a, v, d = 0) => {
    const [h, w, l, z] = section(v)
    const front = max(0, sin(a))
    const b = a + (0.447 * v + 0.126 * sin(PI * v)) * cos(a + 0.34)
    const bulge = 0.00161 * cos(22 * b - 4 * v) + 0.00121 * cos(37 * b + v) + d
    const y = h + (1 - ramp(0.17, 0.86, v)) * (0.138 * front ** 1.5 + 0.024 * front ** 9)
    return [(w + bulge) * cos(a), y, z + (l + bulge) * sin(a)]
  }
  f.patch(
    94,
    31,
    (u, v) => {
      const a = u * TAU
      return {
        p: scalp(a, v),
        c: rgb(o.hair, 0.626 + 0.081 * sin(11 * a + 3 * v)),
        uv: [u * 14 + v * 0.611, v]
      }
    },
    o.hair,
    { wrap: true }
  )
  const sweep = comb(f, o, r)
  for (let i = 0; i < 26; i++) {
    const a = PI * (0.938 + (1.124 * (i + 0.65 * r())) / 26)
    const path = [0.03, 0.162, 0.31, 0.456, 0.617, 0.71].map((v, j) => {
      const p = scalp(a - 0.146 * v - 0.324 * v * v, v, j === 2 ? 0.0015 : -0.00226)
      if (!o.type && p[1] > 0.054) p[2] = max(p[2], -0.091)
      if (j === 5) return lerp(p, [0, o.type ? 0.132 : 0.068, -0.063], 0.76)
      return p
    })
    sweep(path, 0.0093 + 0.0031 * r(), [cos(a), 0, sin(a)], {
      sides: 6,
      ratio: 0.356,
      count: 0,
      step: 3,
      loose: i % 4 ? 0 : 1,
      amount: 0.856,
      root: 0.31
    })
  }
  if (!o.type) {
    for (const s of [-1, 1]) {
      // Short, combed-back hairs carry the hairline into the open strips
      // above the temples and fade into the larger guided locks.
      const edge = (u, t, d = 0) => {
        const x = 0.029 + 0.052 * u
        const y = 0.056 - 0.043 * u ** 2 + 0.003 * cos(7.63 * u)
        const z = facial(x, y) + 0.00084
        const b = [x * s, y, z]
        const a = mix(1.13, 0.062, u)
        const m = [(0.081 + 0.016 * u) * s, 0.052 + 0.034 * (1 - u), 0.068 - 0.063 * u]
        const q = [0.093 * cos(a - 0.111) * s, 0.101, 0.084 * sin(a - 0.111)]
        const p = lerp(lerp(b, m, t), lerp(m, q, t), t)
        const h = sin(t * PI) * 0.008
        return add(p, [s * (h + d) * cos(a), 0, (h + d) * sin(a)])
      }
      f.patch(
        33,
        10,
        (u, t) => {
          const p = edge(u, t)
          p[1] += 0.0011 * sin(81 * u + sin(u * 12))
          return { p, c: rgb(o.hair, 0.78 + 0.21 * sin(32 * u)), uv: [u * 3.4, t] }
        },
        o.hair
      )
      for (let i = 0; i < 78; i++) {
        const u = (i + 0.43 * r()) / 78
        const tip = edge(u, 0.0, 0.00041)
        const height = 0.002 + 0.0039 * r()
        tip[1] -= height
        tip[0] += s * 0.002 * r()
        tip[2] = facial(tip[0], tip[1]) + 0.00068
        const pts = [tip, edge(u, 0.05, 0.0013), edge(u, 0.146, 0.0014), edge(u, 0.359, 0.00027)]
        f.stroke(pts, [0.00004, 0.00056, 0.00033], rgb(o.hair, 0.81 + 0.387 * r()), 3, 2, { width: 0.04 })
      }
    }
  }
}

function temples(f, o, r, s, lock) {
  const hero = !o.type,
    red = o.type === 1,
    rain = o.type === 2
  const p = (x, y, z) => [x * s * 0.001, y * 0.001, z * 0.001]
  const run = (a, size, tangent, opts = {}) => {
    const path = a.map((x) => p(...x))
    const start = f.p.length / 3
    lock(path, size * 0.001, [s * tangent, 0, 1.13 - tangent], opts)
    const n = path.length - 1
    const flexible = path[n][1] < -0.075
    const pivot = flexible ? 2 : 1
    hang(f, start, path[pivot], path[n], {
      label: '鬓发',
      gravity: 0.984,
      limit: flexible ? 0.279 : 0.124,
      stiffness: flexible ? 294 : 496,
      damping: 12.77,
      gust: flexible ? 1.94 : 0.523,
      flex: 1.03,
      collide: flexible ? 0.008 : 0
    })
    return { path, start }
  }
  if (hero) {
    if (s === 1) {
      run(
        [
          [39, 89, 73],
          [48, 51, 92],
          [59, 36, 91],
          [71, 18, 82],
          [78, -12, 77],
          [76, -46, 96],
          [72, -64, 101]
        ],
        4.86,
        0.55,
        { ratio: 0.34, count: 3, loose: 5, spin: 0.691, step: 5 }
      )
      run(
        [
          [54, 87, 56],
          [65, 51, 79],
          [79, 22, 74],
          [88, -11, 69],
          [90, -49, 84],
          [85, -89, 97],
          [87, -134, 116],
          [111, -168, 119]
        ],
        8.16,
        0.73,
        { ratio: 0.442, count: 4, loose: 6, spin: -0.721, step: 4 }
      )
      run(
        [
          [44, 72, 73],
          [53, 54, 88],
          [65, 42, 91],
          [81, 16, 79],
          [86, -8, 75],
          [82, -31, 79]
        ],
        1.122,
        0.58,
        { count: 1, loose: 3, step: 4 }
      )
      run(
        [
          [10, 78, 67],
          [26, 57, 103],
          [51, 49, 103],
          [69, 33, 87],
          [73, 17, 77]
        ],
        1.722,
        0.29,
        { count: 3, loose: 5, ratio: 0.51, spin: -0.681 }
      )
    } else {
      run(
        [
          [46, 89, 59],
          [61, 47, 84],
          [83, 11, 74],
          [88, -23, 81],
          [84, -55, 98],
          [77, -99, 105]
        ],
        6.117,
        0.579,
        { count: 4, loose: 5, spin: 0.771, step: 5 }
      )
      run(
        [
          [32, 83, 74],
          [48, 57, 94],
          [64, 38, 87],
          [78, 14, 79],
          [83, -11, 76],
          [85, -37, 78]
        ],
        3.191,
        0.63,
        { count: 2, loose: 5, ratio: 0.52, spin: 0.748 }
      )
      run(
        [
          [68, 79, 53],
          [79, 38, 68],
          [97, -11, 61],
          [94, -47, 74],
          [101, -94, 96],
          [107, -118, 111],
          [105, -157, 123],
          [96, -183, 134]
        ],
        4.581,
        0.751,
        { count: 4, loose: 4, ratio: 0.52 }
      )
    }
    run(
      [
        [64, 86, 51],
        [75, 46, 63],
        [88, 16, 62],
        [96, -18, 56],
        [104, -57, 62],
        [97, -88, 87],
        [89, -131, 99]
      ],
      12.3,
      0.712,
      { count: 4, loose: 4, ratio: 0.485, spin: -0.287 }
    )
  } else if (red) {
    for (let j = 0; j < 5; j++) {
      const z = 64 - j * 21
      const length = 92 + 7 * j + 33 * r()
      run(
        [
          [51, 103, z - 4],
          [94, 58, z - 6],
          [110, 14, z],
          [113 + 8 * r(), -24, z - 7],
          [121 + 5 * r(), -length * 0.6, z - 28],
          [137 + 22 * r(), -length * 0.781, z - 65 - 26 * r()],
          [163 + 11 * r(), -length * 0.73, z - 99 - 29 * r()]
        ],
        10 + 0.721 * j,
        1,
        { count: 1, loose: 3, spin: s * 0.59, root: 0.23 }
      )
    }
    run(
      [
        [83, 68, 43],
        [96, 31, 57],
        [104, -12, 66],
        [99, -61, 71],
        [107, -92, 66],
        [124, -118, 36],
        [139, -119, 12]
      ],
      6,
      0.74,
      { count: 4, loose: 5, spin: s * 0.516, ratio: 0.528 }
    )
  } else if (rain) {
    run(
      [
        [66, 87, 59],
        [91, 46, 54],
        [112, 18, 31],
        [119, -8, -2],
        [112, -38, -53],
        [89, -37, -112],
        [65, -11, -139]
      ],
      13,
      0.976,
      { count: 4, loose: 4, ratio: 0.53 }
    )
    run(
      [
        [81, 68, 48],
        [99, 25, 62],
        [105, -13, 59],
        [108, -62, 61],
        [105, -96, 76],
        [107, -139, 87]
      ],
      7,
      0.798,
      { count: 4, loose: 4, ratio: 0.476, spin: -0.738 }
    )
  } else {
    run(
      [
        [75, 76, 67],
        [93, 28, 69],
        [106, -6, 71],
        [113, -57, 76],
        [106, -92, 93],
        [96, -135, 114],
        [109, -176, 139],
        [141, -202, 153],
        [164, -206, 148]
      ],
      9.24,
      0.69,
      { count: 5, loose: 8, ratio: 0.475, spin: 0.932 }
    )
    run(
      [
        [78, 93, 36],
        [98, 41, 51],
        [111, -13, 53],
        [109, -64, 59],
        [121, -123, 78],
        [122, -156, 99],
        [114, -189, 139],
        [104, -225, 165],
        [116, -256, 178]
      ],
      7.941,
      0.788,
      { count: 4, loose: 5, ratio: 0.519, spin: -0.938 }
    )
  }
}

export function locks(f, o) {
  const r = rng(992 + o.type),
    sweep = comb(f, o, r)
  for (const s of [-1, 1]) {
    temples(f, o, r, s, sweep)
    const short = o.type === 2,
      red = o.type === 1
    const m = red ? 8 : 13
    for (let j = 0; j < m; j++) {
      const a = mix(0.514, -1.49, (j + 0.47 * r()) / m),
        cosA = cos(a),
        sinA = sin(a)
      const x = cosA * s,
        z = sinA
      const end = -0.01 - (short ? 0.063 : red ? 0.082 : 0.105) * (0.62 + 0.64 * r())
      const drift = 0.029 + 0.047 * r()
      const reach = 0.054 + 0.066 * r()
      const u = (d, h, b = 0, a = 0) => [x * d + s * a, h, z * (d + 0.012) - 0.012 - b]
      const B = u(0.103, 0.036, 0.0)
      const C = u(0.107 + 0.004 * r(), -0.006, 0.008)
      const D = u(0.104 + r() * 0.011, mix(-0.006, end, 0.54), drift * 0.349, 0.003)
      const E = u(0.104 + 0.012 * r(), end, drift + reach * 0.21, 0.003 + r() * 0.016)
      const F = u(0.109 + 0.031 * r(), end + (short ? 0.021 : red ? -0.023 : -0.034), drift + reach, 0.012)
      const start = f.p.length / 3
      sweep([u(0.078, 0.09), B, C, D, E, F], 0.00967 + 0.0068 * r(), [x, 0, z], {
        count: j % 2 ? 1 : 2,
        loose: j % 3 ? 1 : 3,
        ratio: 0.437 + 0.257 * r(),
        spin: s * (r() - 0.5) * 1.89,
        step: 3,
        root: 0.38,
        sides: 7
      })
      if (o.type) {
        // Gather the roots into the volume inside the mask strap. Loosen
        // them below the ear so the free ends can still curve in the wind.
        for (let k = start * 3; k < f.p.length; k += 3) {
          const x = f.p[k],
            y = f.p[k + 1],
            z = f.p[k + 2] + 0.004
          const extent = Math.hypot(x / 0.1059, z / 0.1281)
          const amount = ramp(-0.047, 0.0023, y)
          if (extent > 1 && amount > 0) {
            const d = mix(1, 1 / extent, amount)
            f.p[k] = x * d
            f.p[k + 2] = z * d - 0.004
          }
        }
      }
      hang(f, start, C, F, {
        label: '散发',
        limit: short ? 0.135 : 0.286,
        gravity: 1.6,
        stiffness: 195 + j * 11.87,
        damping: 10.26,
        gust: 0.731 + 0.89 * (j % 3),
        flex: 0.974,
        collide: 0.009
      })
    }
  }
}
