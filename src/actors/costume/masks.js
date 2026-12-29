import {
  PI,
  TAU,
  cos,
  sin,
  abs,
  ramp,
  mix,
  max,
  rgb,
  blend,
  add,
  unit,
  clamp,
  lerp
} from '../../core/forge.js'
import { steps, curve } from '../../core/form.js'
import { profile, peak, border, loft, stitch } from './tailor.js'
import { chased, metal, cord, lacquer, velvet, porcelain, spirit, enamel, leather } from './wardrobe.js'
import { cabochon, mountFrame } from '../../blades/jeweller.js'

const base = -0.135,
  crown = 0.113,
  span = crown - base
const shade = 0x18111b
const materials = [
  null,
  {
    face: lacquer,
    alloy: 0.581,
    top: 0x9a3124,
    jaw: 0x331720,
    plate: 0x771e20,
    bright: 0xc75c2e,
    socket: 0x4b1a18,
    pupil: 0xff8c33,
    rim: 0xd39542,
    bronze: 0x874522,
    link: 0xfbe2a5,
    ink: 0x2b1418
  },
  {
    face: chased,
    alloy: 0.517,
    top: 0x315365,
    jaw: 0x182538,
    plate: 0x264254,
    bright: 0x4d858b,
    socket: 0x0f2b35,
    pupil: 0xffc669,
    rim: 0xc28e47,
    bronze: 0x734025,
    link: 0xfad59b,
    ink: 0x161422
  },
  {
    face: porcelain,
    alloy: 0.107,
    top: 0xebe1ce,
    jaw: 0xded1c3,
    plate: 0xf6eee1,
    bright: 0xfcf1ef,
    socket: 0x963249,
    pupil: 0xff4c80,
    rim: 0xd6ab69,
    bronze: 0x995034,
    link: 0xf4d3a6,
    ink: 0x481a35
  }
]

// Fit the eye openings, turned edge, enamel and the carved fittings to one
// convex shell. q travels from the ridge of the nose to the rear of the
// temple. y is a height before the jaw turns up under the ear.
export function pattern(type) {
  const ember = type === 1,
    rain = type === 2,
    snow = type === 3
  const wide = rain ? 0.009 : snow ? -0.004 : 0.0
  const section = profile([
    [rain ? 0.057 : 0.032 + wide, rain ? 0.069 : 0.052, 0.058],
    [rain ? 0.073 : 0.055 + wide, rain ? 0.086 : 0.069, 0.046],
    [rain ? 0.088 : 0.067 + wide, 0.087, 0.038],
    [0.081 + wide, 0.095, 0.033],
    [0.091 + wide, 0.108, 0.023],
    [0.099 + wide * 0.52, 0.112, 0.017],
    [0.104 + wide * 0.21, 0.107, 0.014],
    [0.106, 0.109, 0.011],
    [0.107, 0.11, 0.008],
    [0.103, 0.112, 0.005],
    [0.09, 0.098, 0.001],
    [0.078, 0.087, -0.006]
  ])
  const left = rain ? 0.062 : 0.071,
    right = snow ? 0.537 : rain ? 0.486 : 0.505
  const col = materials[type]
  const shell = (s, q, y, h = 0) => {
    const a = q * 1.716
    const x = sin(a),
      z = cos(a),
      front = max(0, z)
    const [w, d, offset] = section((y - base) / span)
    const jaw = ramp(0.016, base, y)
    const height =
      y +
      jaw * (rain ? 0.023 * abs(x) ** 4.1 : snow ? 0.013 + 0.049 * abs(x) ** 3 : 0.068 * abs(x) ** 2.39) +
      0.003 * q * q
    const cheek = peak(q - 0.364, 0.224) * peak(y + 0.026, 0.029) * 0.0096
    const nose = (ember ? 0.026 : rain ? 0.021 : 0.018) * front ** 23 * peak(y + 0.026, 0.024)
    const ridge = front ** 44 * peak(y + 0.004, 0.083) * (rain ? 0.0125 : 0.0068)
    const bow = peak(y + 0.07 - 0.014 * q * q, 0.012)
    const lip = snow ? 0.0057 * bow * front ** 5 : 0
    const mouth = rain ? 0.015 * bow * front ** 6 : lip + 0.0056 * peak(y + 0.067, 0.0141) * front ** 8
    const socket = -0.0076 * peak(q - 0.262, 0.189) * peak(y - 0.009, 0.011)
    const p = h + cheek + ridge + mouth + nose + socket
    const square = rain ? jaw * (0.536 + 0.431 * jaw) : 0
    const flat = (k) => k * (1 + 0.274 * square * (1 - k * k))
    return [s * flat(x) * (w + p), height, offset + flat(z) * (d + p)]
  }
  const window = (v, x) => {
    const u = clamp((x - left) / (right - left))
    const k = max(0, sin(PI * u)) ** (rain ? 0.586 : snow ? 0.862 : 0.759)
    const y = rain
      ? 0.0008 + 0.01 * u - 0.0017 * k
      : snow
        ? -0.0041 + 0.022 * u ** 1.71 + 0.0016 * k
        : -0.0038 + 0.0263 * u ** 1.327 - 0.0023 * k
    const width = rain ? 0.0249 : snow ? 0.0159 : 0.0181
    return y + (v - 0.418) * width * k * (1.137 - 0.263 * u)
  }
  const edge = (s, u, v, h = 0) => {
    const q = mix(left, right, u)
    return shell(s, q, window(v, q), h)
  }
  return { type, ember, rain, snow, left, right, shell, window, edge, col }
}

function liner(f, o, pattern) {
  const { rain, snow } = pattern
  // A dark knitted balaclava is visible below the chin, beside the
  // cheek plates and a few millimetres inside each aperture.
  f.appearance(velvet)
  const material = snow ? 0x382234 : o.ink
  loft(
    f,
    [
      [-0.158, 0.043, 0.064, 0, 0.023],
      [-0.137, 0.058, 0.072, 0, 0.026],
      [-0.106, 0.071, 0.082, 0, 0.019],
      [-0.084, 0.079, 0.091, 0, 0.01],
      [-0.042, 0.088, 0.101, 0, 0.005],
      [-0.008, 0.093, 0.104, 0, 0.001],
      [0.02, 0.093, 0.106, 0, -0.003],
      [0.047, 0.091, 0.107, 0, -0.004],
      [0.073, 0.087, 0.095, 0, -0.004],
      [0.111, 0.068, 0.072, 0, -0.009]
    ],
    material,
    {
      nx: 54,
      ny: 31,
      uvScale: [2.63, 0.679],
      warp(p, a, v) {
        const side = abs(cos(a)),
          z = max(0, sin(a))
        const q = 0.00237 * sin(v * 26.51 + a * 5)
        p[0] += cos(a) * q
        p[2] += q * sin(a) + 0.016 * z ** 21 * peak(v - 0.369, 0.071)
        if (rain) p[0] *= 1.019
        return { p, c: rgb(material, 0.889 + 0.142 * side) }
      }
    }
  )
}

function castShell(f, cut, s) {
  const { col, shell, left, right, window } = cut
  for (const upper of [false, true]) {
    // The same ordered boundary vertices form eyelid rims and cast shadow
    // edges. No coplanar dark oval or transparent clipping is needed.
    for (const [a, b, n] of [
      [0, left, 8],
      [left, right, 37],
      [right, 1, 23]
    ]) {
      const panel = (u, v, h = 0) => {
        const q = mix(a, b, u)
        const aperture = window(upper ? 1 : 0, q)
        const y = mix(aperture, upper ? crown : base, v)
        const front = peak(q - 0.237, 0.416)
        const tone = blend(col.jaw, col.top, ramp(-0.066, 0.071, y) * 0.871 + 0.104 * front)
        const ao = 0.728 + 0.264 * ramp(0.0, 0.076, v) - 0.155 * ramp(0.794, 1, v) - 0.136 * ramp(0.59, 1, q)
        return { p: shell(s, q, y, h), c: rgb(tone, ao), uv: [s * q * 0.687 + 0.5, (y - base) / span] }
      }
      f.appearance(col.face, col.alloy)
      f.patch(n, upper ? 20 : 27, (u, v) => panel(u, v), col.plate)
      f.appearance(leather, 0.113)
      f.patch(n, 7, (u, v) => panel(u, v, -0.0064).p, col.ink)
      f.appearance(metal, 0.778)
      f.patch(n, 2, (u, v) => panel(u, 1, -0.0067 * v).p, col.bronze)
      if (b === right) {
        f.patch(n, 3, (u, v) => panel(u, 0, -0.0067 * v).p, col.bronze)
      }
      if (b === 1) f.patch(2, 14, (u, v) => panel(1, v, -0.0067 * u).p, col.bronze)
    }
  }
  f.appearance(metal, 0.842)
  const hem = (q) => shell(s, q, base, 0.00081)
  const chine = (q, y) => shell(s, q, y, 0.00129)
  border(f, hem, 0.00229, col.rim, 49, 6)
  border(f, (q) => chine(q, base + 0.0069), 0.000827, col.bronze, 46, 5)
  border(f, (q) => chine(1, mix(base, crown, q)), 0.00241, col.rim, 36, 7)
  border(f, (q) => chine(q, crown), 0.00213, col.bronze, 39, 6)
}
function glimmer(f, cut, s) {
  const { col, edge, shell, window, left, right, rain, snow } = cut
  // A domed glass lens sits behind the cast aperture. The inside rim
  // remains dark. Eye UV units have equal physical size in x and y.
  const qc = rain ? 0.254 : 0.246,
    H = window(0.479, qc)
  const centre = shell(s, qc, H, -0.0044)
  const socket = (u, v, h = 0) => {
    const t = u * 1.106 - 0.053
    const q = mix(left, right, t)
    const y = mix(window(0, q), window(1, q), v * 1.946 - 0.473) + 0.0048 * (v - 0.5)
    const x = (q - qc) * 0.177
    const bulge = 0.0032 * peak(x, 0.024) * peak(y - H, 0.018)
    const p = shell(s, q, y, -0.0076 + h + bulge)
    return { p, uv: [(p[0] - centre[0]) / 0.00923, (p[1] - centre[1]) / 0.00946] }
  }
  f.appearance(velvet)
  f.patch(29, 8, (u, v) => socket(u, v, -0.002), shade)
  f.appearance(spirit)
  f.patch(34, 12, (u, v) => socket(u, v), col.pupil)
  for (const upper of [0, 1]) {
    const band = (u, v, h = 0) => {
      const q = mix(left, right, u),
        sign = upper ? 1 : -1
      const t = max(0, sin(u * PI)) ** 0.743
      const y = window(upper, q) + sign * (0.00042 + v * (upper ? 0.0087 : 0.0051) * (0.36 + 0.72 * t))
      return shell(s, q, y, h + 0.0013 + 0.00137 * v + 0.00184 * sin(v * PI))
    }
    f.appearance(lacquer, 0.397)
    f.patch(37, 4, (u, v) => band(u, v), col.socket)
    f.appearance(metal, 0.885)
    const size = upper ? (rain ? 0.00293 : 0.0021) : snow ? 0.00071 : 0.00128
    f.tube(
      steps(37, (u) => band(u, 0.052, 0.00021)),
      [0.00103, size, size, 0.00073],
      upper ? col.rim : col.bronze,
      7
    )
    f.tube(
      steps(37, (u) => band(u, 0.977, 0.00061)),
      [0.00044, 0.00108, 0.00028],
      snow ? col.socket : col.link,
      5
    )
    for (const u of [0, 1]) {
      const corner = band(u, 0.024, 0.00013)
      f.tube(
        [corner, edge(s, u, upper, 0.00171), edge(s, u, upper, -0.0057)],
        [0.00102, 0.0013, 0.00078],
        col.rim,
        6
      )
    }
  }
}
function strap(f, o, cut, s) {
  const { shell, col, snow } = cut
  const strapAt = (q, v, h = 0) => {
    const a = mix(1.096, PI, q)
    const x = sin(a),
      z = cos(a)
    const d = 0.112 + 0.00171 * sin(PI * v) + h
    const y = -0.009 + 0.038 * v + 0.029 * ramp(0, 0.619, q) + 0.006 * sin(PI * q)
    return [s * x * d, y, z * (d + 0.022) - 0.004]
  }
  f.appearance(leather)
  f.patch(37, 8, (u, v) => strapAt(u, v), col.ink, { uvScale: [0.611, 0.137] })
  f.patch(37, 3, (u, t) => strapAt(u, t, -0.015), col.ink)
  for (const v of [0, 1]) {
    f.patch(37, 3, (u, t) => strapAt(u, v, -0.015 * t), col.ink)
  }
  f.appearance(cord)
  for (const v of [0.031, 0.964]) {
    border(f, (u) => strapAt(u, v, 0.00143), 0.00164, col.bronze)
    stitch(f, (u) => strapAt(u, v < 0.5 ? 0.14 : 0.82, 0.00068), col.rim, 0.000492, 33)
  }
  const p = shell(s, 0.726, 0.018, 0.0041)
  const normal = unit([s * 0.94, 0.124, 0.498])
  const frame = mountFrame(p, normal)
  const ring = (t, r, h) => frame(r * cos(t * TAU), r * sin(t * TAU), h)
  f.appearance(metal, 0.791)
  const outer = snow ? 0.0147 : 0.0187
  f.patch(24, 6, (u, v) => ring(u, outer + 0.00171 * sin(v * PI), -0.002 + 0.011 * v), col.bronze, {
    wrap: true
  })
  f.patch(24, 1, (u, v) => ring(u, outer * v, 0.009), col.ink, { wrap: true })
  f.tube(
    steps(24, (u) => ring(u, outer, 0.0081)),
    0.00194,
    col.rim,
    6,
    { closed: true }
  )
  cabochon(f, frame(0, 0, 0.009), [outer * 0.617, outer * 0.691, 0.0068], o.eye, {
    normal,
    rim: o.gold,
    sides: 14,
    weight: 0.033
  })
  f.appearance(metal, 0.799)
  for (let j = 0; j < 6; j++) f.ball(ring(j / 6, outer, 0.00913), 0.00192, col.link, 7, 4)
}
export function mask(f, o) {
  const cut = pattern(o.type)
  liner(f, o, cut)
  for (const s of [-1, 1]) {
    castShell(f, cut, s)
    glimmer(f, cut, s)
    strap(f, o, cut, s)
    if (cut.ember) fireBird(f, cut, s)
    if (cut.rain) thunderBeast(f, cut, s)
    if (cut.snow) winterFox(f, cut, s)
  }
}
// Model relieved inlays in the shell's original surface coordinates.
// Heights stay in metres so even the fine raised silver lines cast shadows.
function tracer(f, s, cut) {
  const { shell, col } = cut
  const face = (q, y, h = 0.002) => shell(s, q, y, h)
  const stroke = (row, r, dye = col.rim, h = 0.00271, mat = metal, div = 4, sides = 6) => {
    const pts = curve(
      row.map(([q, y, d = h]) => [q * 0.174, y, d]),
      div
    )
    f.appearance(mat, mat === metal ? 0.869 : 0.38)
    f.tube(
      pts.map(([q, y, d]) => face(q / 0.174, y, d)),
      r,
      dye,
      sides
    )
  }
  function wing(rows, dye, options = {}) {
    const {
      material = enamel,
      base = 0.0021,
      spine = 0.0046,
      n = 29,
      edge = col.rim,
      etch = 0,
      width = 0.00166,
      side = 0.00084,
      ribs = 0,
      tip = 0,
      bevel = 0.00112
    } = options
    const section = profile(rows.map(([q, y, b, tilt = 0, d = 0]) => [q, y, b, tilt, d]))
    // q, elevation, breadth, tilt of the feather, optional outward curl.
    const field = (x, v, h = 0) => {
      const [q, y, b, tilt = 0, d = 0] = section(v)
      const a = b * x,
        l = 1 - abs(x),
        t = max(0, sin(PI * v)) ** 0.519
      const flute = (0.28 * l + 0.634 * l ** 3 - 0.091 * sin(l * PI * 2)) * t
      const cut = ribs > 0 ? 0.144 * max(0, cos(ribs * TAU * v + 1.89 * l)) ** 8 * abs(x) ** 5 : 0
      return face(
        q + (tilt * a * (1 - cut)) / 0.174,
        y + a * (1 - cut),
        base + d + spine * flute + h + tip * v ** 4
      )
    }
    f.appearance(material, material === metal ? 0.807 : 0.374)
    for (const sign of [-1, 1]) {
      f.patch(
        6,
        n,
        (u, v) => {
          const x = u * sign
          const ao = 0.659 + 0.369 * u + 0.253 * (1 - u) ** 3 + 0.121 * v
          return { p: field(x, v), c: rgb(dye, ao), uv: [x * 0.041, v * 0.164] }
        },
        dye
      )
      if (bevel > 0) {
        f.appearance(metal, 0.824)
        f.patch(1, n, (u, v) => field(sign, v, -bevel * u), col.bronze)
        f.appearance(material, material === metal ? 0.807 : 0.374)
      }
    }
    f.appearance(metal, 0.863)
    if (width > 0)
      border(f, (t) => field(0, t, 0.00023), [width * 0.39, width, width * 0.861, width * 0.084], edge, n, 6)
    if (side > 0)
      for (const x of [-1, 1]) {
        border(f, (t) => field(x, t, 0.00019), [side * 0.77, side, side, side * 0.26], edge, n, 5)
        if (etch) border(f, (t) => field(x * 0.694, t, 0.00027), [0.00023, etch, 0.000061], col.link, n, 4)
        for (let i = 1; i < ribs; i++) {
          const start = (i - 0.623) / ribs,
            span = 0.553 / ribs
          border(
            f,
            (t) => field(x * (0.072 + t * 0.768), start + t * span, 0.00028),
            [0.00043, 0.00031, 0.000049],
            col.rim,
            5,
            4
          )
        }
      }
    return field
  }
  return { face, stroke, wing }
}
function fireBird(f, cut, s) {
  const { col } = cut
  const { face, stroke, wing } = tracer(f, s, cut)
  // A folded sheet of hammered copper. The leading edge hooks down past
  // the end of the nose. A second, darker metal curls round the underside.
  const ridge = profile([
    [0.038, 0.018, 0.001, 0.002],
    [0.014, 0.051, 0.009, 0.006],
    [-0.003, 0.056, 0.023, 0.008],
    [-0.023, 0.118, 0.029, 0.013],
    [-0.045, 0.173, 0.038, 0.014],
    [-0.067, 0.182, 0.051, 0.015],
    [-0.086, 0.103, 0.053, 0.011],
    [-0.099, 0.052, 0.052, 0.007],
    [-0.111, 0.008, 0.035, 0.001]
  ])
  const beak = (x, t, h = 0) => {
    const [y, b, d, a] = ridge(t)
    const l = 1 - x
    const camber = l ** 0.864 * (1 + 0.36 * x - 0.092 * sin(PI * x * 1.83))
    const tip = ramp(0.612, 0.998, t) * 0.029
    const p = face(max(0.0, x * b), y + a * x, camber * d + 0.0037 + h + tip * x ** 1.6)
    return p
  }
  f.appearance(metal, 0.831)
  f.patch(
    16,
    37,
    (x, t) => {
      const sheen = 0.667 + 0.216 * x + 0.513 * (1 - x) ** 3
      return {
        p: beak(x, t),
        c: rgb(blend(0xd88337, 0x713329, ramp(0.31, 0.985, t)), sheen),
        uv: [x * 0.038, t * 0.177]
      }
    },
    col.rim
  )
  f.patch(
    8,
    26,
    (x, t) => {
      const [y, b, , a] = ridge(t)
      const p = face(b, y + a, -0.001)
      return lerp(beak(1, t), p, x)
    },
    col.ink
  )
  if (s === 1)
    border(f, (t) => beak(0, t, 0.001), [0.0017, 0.00251, 0.00198, 0.0016, 0.00026], col.link, 37, 8)
  for (const [q, w, dye] of [
    [0.25, 0.00073, col.rim],
    [0.832, 0.00078, col.bronze],
    [1, 0.00141, col.rim]
  ]) {
    border(f, (t) => beak(q, t, 0.00072), [0.00036, w, w, 0.000113], dye, 37, 5)
  }
  // Narrow breathing slots with bevelled, tapered lips follow the bend.
  const slit = (t, v, h = 0) => {
    const x = mix(0.437, 0.778, t) + 0.083 * (v - 0.5) * sin(PI * t)
    const y = 0.391 + 0.242 * t - 0.042 * sin(PI * t) - 0.053 * (v - 0.5) * sin(PI * t)
    return beak(x, y, h + 0.00142)
  }
  f.appearance(lacquer, 0.096)
  f.patch(18, 4, (u, v) => slit(u, v), 0x211019)
  f.appearance(metal, 0.847)
  for (const v of [0, 1])
    border(f, (t) => slit(t, v, 0.00049), [0.00024, 0.00079, 0.00011], v ? col.link : col.bronze, 18, 5)
  // The plates on either cheek are individually turned over and ranked,
  // like the vanes of the neighbouring wing feathers.
  for (let k = 3; k >= 0; k--) {
    const l = k / 3
    const red = [0xac3b20, 0x911e1b, 0x811d17, 0x5c1719][k]
    const t = 0.018 * k
    const edge = 0.701 + 0.042 * k
    wing(
      [
        [0.097, -0.019 - t * 0.513, 0.0007, -0.13],
        [0.212, -0.028 - t * 0.968, 0.0092, -0.19, 0.002],
        [0.366, -0.034 - t * 1.18, 0.0121, -0.35, 0.0029],
        [0.531, -0.031 - t * 1.289, 0.0094, -0.446, 0.0067],
        [edge, -0.003 - t * 1.607, 0.0002, -0.81, 0.0153 - 0.003 * l]
      ],
      red,
      {
        base: 0.0031 + 0.00163 * (3 - k),
        spine: 0.0071,
        edge: k === 0 ? col.link : col.rim,
        width: 0.00129,
        side: 0.00097,
        ribs: 5,
        tip: 0.0038
      }
    )
  }
  wing(
    [
      [0.044, 0.002, 0.0012, 0.66],
      [0.149, 0.024, 0.0105, -0.49],
      [0.345, 0.04, 0.0124, -0.26],
      [0.526, 0.049, 0.0132, -0.36, 0.005],
      [0.679, 0.072, 0.0078, -0.75, 0.014],
      [0.79, 0.114, 0.0002, -1.02, 0.018]
    ],
    0xb9441f,
    {
      base: 0.0047,
      spine: 0.0128,
      edge: col.rim,
      ribs: 7,
      width: 0.00219,
      side: 0.00146,
      tip: 0.017,
      etch: 0.000529
    }
  )
  wing(
    [
      [0.081, 0.019, 0.0005, -0.28],
      [0.185, 0.045, 0.0088, -0.54],
      [0.276, 0.061, 0.0097, -0.69, 0.0022],
      [0.429, 0.084, 0.0001, -0.55, 0.011]
    ],
    0x833521,
    { material: metal, base: 0.005, ribs: 4, width: 0.00161, side: 0.00126 }
  )
  for (let k = 0; k < 3; k++) {
    const t = k * 0.0114
    stroke(
      [
        [0, -0.135 + t],
        [0.084, -0.132 + t],
        [0.266, -0.124 + t * 0.921],
        [0.461, -0.106 + t * 0.97]
      ],
      [0.00134, 0.00206, 0.00146, 0.00034],
      k === 0 ? col.link : col.rim,
      0.00391
    )
  }
  stroke(
    [
      [0.038, 0.016, 0.0081],
      [0.111, 0.029, 0.0081],
      [0.129, 0.051, 0.0114],
      [0.068, 0.071, 0.016],
      [0.067, 0.095, 0.016]
    ],
    [0.00117, 0.00234, 0.00432, 0.00106]
  )
  const normal = unit([s * 0.32, 0.01, 1])
  const p = face(0.238, 0.052, 0.009)
  cabochon(f, p, [0.0031, 0.0041, 0.0024], 0xff9e41, { normal, rim: col.link, sides: 12, weight: 0.043 })
  if (s === 1) {
    const hub = face(0, 0.048, 0.0093)
    cabochon(f, hub, [0.0136, 0.0223, 0.0138], 0xfd6415, {
      normal: [0, 0.138, 1],
      rim: col.rim,
      claws: 6,
      weight: 0.177
    })
  }
}
function thunderBeast(f, cut, s) {
  const { col } = cut
  const { stroke, face, wing } = tracer(f, s, cut)
  const brass = 0xd59b4e,
    blue = 0x25546a
  // A rolled scroll in the cheek of a beast. The raised rim turns back
  // past the line of the temples into an upturned, blackened brass hook.
  const curl = profile([
    [0.164, -0.027, 0.004, -0.16, 0.003],
    [0.294, -0.032, 0.014, -0.16, 0.008],
    [0.48, -0.038, 0.0177, 0.15, 0.012],
    [0.694, -0.041, 0.0163, 0.3, 0.019],
    [0.86, -0.029, 0.0123, 0.46, 0.033],
    [1.03, 0.014, 0.0003, 0.81, 0.042]
  ])
  wing(steps(13, curl), blue, {
    base: 0.0037,
    material: chased,
    spine: 0.0121,
    edge: brass,
    width: 0.0023,
    side: 0.00216,
    etch: 0.000657,
    bevel: 0.003
  })
  wing(
    [
      [0.061, 0.003, 0.002, -0.69],
      [0.15, 0.022, 0.0099, -0.641, 0.0028],
      [0.289, 0.032, 0.014, -0.21, 0.009],
      [0.456, 0.037, 0.0137, 0.01, 0.013],
      [0.579, 0.054, 0.0104, -0.59, 0.0137],
      [0.699, 0.092, 0.00041, -0.76, 0.022]
    ],
    0x285974,
    { material: chased, base: 0.0083, spine: 0.011, edge: brass, width: 0.0032, side: 0.00229, bevel: 0.004 }
  )
  stroke(
    [
      [0.018, 0.055, 0.009],
      [0.126, 0.077, 0.011],
      [0.296, 0.068, 0.009],
      [0.441, 0.056, 0.008],
      [0.618, 0.081, 0.009]
    ],
    [0.00127, 0.00266, 0.00284, 0.00136]
  )
  // Narrow turns of the meander and the broad scroll relief are formed at
  // different depths. At grazing angles its edge terminates behind the brow.
  const meander = (q, y, r, h, scale) => {
    const path = [
      [1.2, -0.68],
      [1.08, 0.86],
      [0.21, 1.13],
      [-1, 0.94],
      [-1.12, -0.27],
      [-0.81, -0.91],
      [0.33, -0.961],
      [0.64, -0.26],
      [0.37, 0.56],
      [-0.37, 0.574],
      [-0.573, -0.083],
      [-0.21, -0.419],
      [0.099, -0.067]
    ]
    stroke(
      path.map(([x, a]) => [q + (x * r) / 0.174, y + a * r]),
      [0.001, 0.0024 * scale, 0.00215 * scale, 0.00125 * scale, 0.00038],
      brass,
      h,
      metal,
      3
    )
  }
  meander(0.577, 0.006, 0.0134, 0.0054, 0.857)
  const bump = (q, y, r, d, h) => {
    const centre = face(q, y, h)
    const normal = unit([s * sin(q * 1.73), 0.041, cos(q * 1.73)])
    const at = mountFrame(centre, normal)
    const rim = (x, w, z) => at(r * w * cos(x * TAU), r * w * sin(x * TAU), z)
    f.appearance(metal, 0.831)
    f.patch(24, 4, (a, v) => rim(a, 1 - 0.084 * v, -d * (1 - v)), col.bronze, { wrap: true })
    f.patch(24, 6, (a, v) => rim(a, 0.943 - v * 0.943, 0.0032 * sin(v * 1.196)), blue, { wrap: true })
    f.tube(
      steps(24, (u) => rim(u, 1, 0)),
      0.00189,
      col.rim,
      7,
      { closed: true }
    )
    f.tube(
      steps(22, (u) => rim(u, 0.779, 0.001)),
      0.00097,
      col.link,
      6,
      { closed: true }
    )
    cabochon(f, at(0, 0, 0.003), [r * 0.381, r * 0.411, r * 0.328], 0x53b2b6, {
      normal,
      rim: col.rim,
      weight: 0.041,
      sides: 10,
      cut: true
    })
    for (let k = 0; k < 7; k++) {
      const u = k / 7
      f.appearance(metal, 0.83)
      f.tube(
        steps(6, (t) => rim(u + 0.064 * t, 0.391 + 0.318 * t, 0.00319)),
        [0.0011, 0.00072, 0.0002],
        col.rim,
        5
      )
    }
  }
  bump(0.529, -0.037, 0.0189, 0.029, 0.0377)
  // Flared nasal bridge, cap and inward turning nostrils.
  const bridge = profile([
    [0.068, 0.078, 0.002],
    [0.033, 0.067, 0.009],
    [0.009, 0.046, 0.022],
    [-0.009, 0.072, 0.018],
    [-0.027, 0.143, 0.026],
    [-0.041, 0.16, 0.021],
    [-0.053, 0.074, 0.007]
  ])
  const nose = (u, v, h = 0) => {
    const [y, w, d] = bridge(v)
    const arch = 1 - u * u
    return face(w * u, y - 0.0031 * u, arch * d + 0.0039 + 0.0036 * peak(u - 0.8, 0.246) + h)
  }
  f.appearance(lacquer, 0.469)
  f.patch(11, 33, (u, v) => nose(u, v), 0x214351, { uvScale: [0.068, 0.16] })
  f.appearance(metal, 0.847)
  if (s === 1) border(f, (t) => nose(0, t, 0.0016), [0.00228, 0.00341, 0.00473, 0.00231], brass, 33, 8)
  border(f, (t) => nose(1, t), [0.00067, 0.00291, 0.00311, 0.00023], col.rim, 33, 8)
  border(f, (t) => nose(0.451, t, 0.0007), [0.00037, 0.00113, 0.00139, 0.00038], col.bronze, 33, 6)
  const muzzle = face(0.104, -0.037, 0.0246)
  const basalt = 0x2b2522
  const nostril = mountFrame(muzzle, [s * 0.37, -0.564, 0.83], [s * 0.44, 0.921, 0.16])
  const lip = (t, r, h) => nostril(r * 0.013 * cos(TAU * t), r * 0.00773 * sin(TAU * t), h)
  f.appearance(metal, 0.775)
  f.patch(24, 9, (u, v) => lip(u, 0.49 + 0.93 * v, 0.0051 * sin(PI * v) - 0.023 * v ** 7), col.bronze, {
    wrap: true
  })
  f.tube(
    steps(26, (t) => lip(t, 1, 0.0059)),
    0.00223,
    col.rim,
    7,
    { closed: true }
  )
  f.appearance(velvet)
  f.patch(19, 2, (u, v) => lip(u, 0.893 * v, 0.0027), 0x100d13, { wrap: true })
  // A row of individually curved slots. The outer ribs project farther
  // forwards and are the socket for the two upward-curled tusks.
  const grille = (u, v, h = 0) => {
    const q = u * 0.368
    const y = mix(-0.099 + 0.021 * u ** 1.79, -0.052 - 0.014 * u + 0.0068 * u * u, v)
    const dome = 0.0073 * sin(PI * v) * (0.95 - 0.217 * u)
    return face(q, y, h + 0.0098 + dome)
  }
  f.appearance(velvet)
  f.patch(29, 9, (u, v) => grille(u, v), 0x14161c, { uvScale: [0.137, 0.047] })
  f.appearance(metal, 0.883)
  for (const v of [0, 0.994]) {
    border(f, (t) => grille(t, v, 0.0029), [0.00339, 0.00408, 0.00318], brass, 29, 8)
    border(f, (t) => grille(t, v > 0.5 ? 0.886 : 0.134, 0.0029), 0.00107, 0x864728, 29, 6)
  }
  for (let i = s === 1 ? 0 : 1; i <= 5; i++) {
    const u = i * 0.2
    const z = 0.00371 + 0.0008 * cos(i * 4)
    const w = i === 0 ? 0.0041 : 0.00337
    border(f, (v) => grille(u, v, z), [w * 0.918, w * 1.213, w * 0.933], i % 2 ? col.bronze : brass, 11, 8)
    border(f, (v) => grille(u, v, z + w * 0.943), [0.00041, 0.00089, 0.00031], col.link, 11, 5)
  }
  const anchor = grille(0.84, 0.276, 0.001)
  const tooth = (x, y, z) => add(anchor, [x * s, y, z])
  const root = tooth(-0.0007, -0.004, -0.009)
  const points = [
    root,
    tooth(0.002, 0.003, 0.007),
    tooth(0.009, 0.018, 0.0173),
    tooth(0.014, 0.042, 0.019),
    tooth(0.011, 0.056, 0.0161),
    tooth(0.006, 0.068, 0.013)
  ]
  const curvePts = curve(points, 6)
  const bone = 0xf5e2bb
  const tint = (u, v) => rgb(blend(0x876046, bone, ramp(0.19, 0.717, v)), 0.934 + 0.067 * cos(18 * PI * u))
  f.appearance(porcelain, 0.193)
  f.tube(curvePts, [0.0151, 0.0134, 0.0097, 0.0061, 0.00284, 0.000114], bone, 17, {
    aspect: 0.718,
    paint: tint
  })
  f.appearance(metal, 0.871)
  f.tube(curvePts.slice(0, 9), [0.0172, 0.0184, 0.0171, 0.0129], col.bronze, 16)
  f.tube(curvePts.slice(1, 4), [0.0181, 0.0199, 0.0184], brass, 16)
  f.tube(curvePts.slice(6, 9), [0.0164, 0.0169, 0.0131], brass, 16)
  wing(
    [
      [0.188, -0.11, 0.00061, 0.04],
      [0.37, -0.099, 0.0126, 0.06, 0.0041],
      [0.537, -0.086, 0.0142, 0.15, 0.0055],
      [0.764, -0.067, 0.0104, 0.56, 0.0079],
      [0.985, -0.013, 0.00046, 0.75, 0.0096]
    ],
    0x254050,
    { material: chased, base: 0.004, spine: 0.0082, width: 0.00231, side: 0.00172, ribs: 5 }
  )
  stroke(
    [
      [0.002, -0.107],
      [0.175, -0.105],
      [0.379, -0.097],
      [0.522, -0.072]
    ],
    [0.00198, 0.0045, 0.0037, 0.00111],
    col.rim,
    0.0065
  )
  stroke(
    [
      [0.0, -0.124],
      [0.183, -0.122],
      [0.37, -0.119],
      [0.608, -0.101],
      [0.861, -0.064]
    ],
    [0.001, 0.00208, 0.00241, 0.00174, 0.001],
    col.bronze,
    0.004
  )
  for (const q of [0.026, 0.118, 0.21, 0.302, 0.394, 0.486, 0.58]) {
    const y = -0.117 + q * q * 0.056
    f.ball(face(q, y, 0.0041), 0.00217, brass, 7, 5)
  }
  if (s === 1) {
    const origin = face(0, 0.049, 0.018)
    const at = mountFrame(origin, [0, 0.123, 1])
    const ring = (t, r, y) => at(cos(TAU * t + PI / 8) * r, sin(TAU * t + PI / 8) * r, y)
    f.appearance(metal, 0.837)
    f.patch(8, 3, (u, v) => ring(u, 0.0275 + 0.0012 * sin(PI * v), v * 0.016 - 0.014), 0x14727b, {
      wrap: true
    })
    f.patch(8, 4, (u, v) => ring(u, 0.0274 * (1 - v), 0.002 + 0.0068 * v), basalt, { wrap: true })
    for (const r of [0.027, 0.021]) {
      f.tube(
        steps(8, (t) => ring(t, r, 0.004)),
        r * 0.0763,
        brass,
        7,
        { closed: true }
      )
    }
    for (let k = 0; k < 8; k++) {
      const t = (k + 0.5) / 8
      f.batten(ring(t, 0.0219, 0.004), ring(t, 0.0249, 0.004), 0.00108, col.link, 0.0028)
    }
    cabochon(f, at(0, 0, 0.007), [0.0146, 0.0181, 0.0116], 0xff9d27, {
      rim: brass,
      cut: true,
      sides: 8,
      weight: 0.112
    })
  }
}
function plumBlossom(f, cut, s, q, y, r, turn, tone, small = false) {
  const { col, shell } = cut
  const location = (x, z, height) => shell(s, q + x / 0.18, y + z, height)
  for (let j = 0; j < 5; j++) {
    const a = turn + (TAU * j) / 5 + 0.081 * cos(j * 1.773)
    const dy = sin(a),
      dx = cos(a)
    const length = 0.947 + 0.084 * sin(j * 1.893)
    const petal = (u, v, h = 0) => {
      const w = u * 2 - 1
      const width = sin(PI * v ** 1.36) ** 0.61
      const d = r * w * (0.046 + width * 0.487)
      const l = r * (0.03 + v * length * (1 - 0.083 * peak(w, 0.19) * v ** 6))
      const rise = 0.0031 + r * (0.021 * j + 0.177 * v + 0.137 * w * w * width + (0.066 * d) / r)
      return location(dx * l - d * dy, dy * l + d * dx, rise + h)
    }
    f.appearance(enamel, 0.27)
    f.patch(
      small ? 5 : 9,
      small ? 7 : 11,
      (u, v) => {
        const pale = blend(0xf9bd95, tone, ramp(0.0, 0.57, v) * 0.879)
        const shade = 0.813 + 0.176 * abs(u * 2 - 1) + 0.127 * v * v
        return { p: petal(u, v), c: rgb(pale, shade), uv: [u * 0.037, v * 0.043] }
      },
      tone
    )
    if (!small) {
      f.appearance(metal, 0.852)
      for (const u of [0, 1])
        border(f, (t) => petal(u, t, 0.00019), [0.00013, 0.000354, 0.00021], col.rim, 11, 4)
      for (const w of [0.326, 0.674]) {
        const at = (t) => petal(0.5 + t * (w - 0.5), 0.138 + t * 0.396, 0.00043 + 0.00053 * t)
        f.rod(at(0), at(1), 0.00014, 0.00013, col.rim, 4)
        f.ball(at(1), 0.000494, col.link, 5, 3)
      }
    }
  }
  f.appearance(metal, 0.873)
  f.ball(location(0, 0, 0.00384), r * 0.164, col.rim, 9, 6)
}
function winterFox(f, cut, s) {
  const { col } = cut
  const { face, stroke, wing } = tracer(f, s, cut)
  const cinnabar = 0xa9203f
  const wine = 0x581831
  // Broad areas of ivory separate the raised eye accents, narrow
  // muzzle and the asymmetrical, gilded repair of the left cheek.
  wing(
    [
      [0.065, -0.001, 0.0003, 0.066],
      [0.152, 0.012, 0.0039, -0.33, 0.0012],
      [0.344, 0.024, 0.0058, -0.19, 0.0023],
      [0.538, 0.032, 0.0079, -0.34, 0.0027],
      [0.663, 0.044, 0.0047, -0.566, 0.0073],
      [0.769, 0.072, 0.00021, -0.701, 0.017]
    ],
    cinnabar,
    { base: 0.0031, spine: 0.0021, width: 0, side: 0.000841, tip: 0.0029 }
  )
  wing(
    [
      [0.351, 0.034, 0.0006, -0.37],
      [0.442, 0.043, 0.0037, -0.66, 0.0007],
      [0.514, 0.059, 0.0034, -0.67, 0.0027],
      [0.613, 0.073, 0.00017, -0.53, 0.0049]
    ],
    0x903849,
    { base: 0.0027, spine: 0.00112, width: 0.00038, side: 0.00036, tip: 0.0027 }
  )
  stroke(
    [
      [0.258, -0.005],
      [0.363, -0.0018],
      [0.456, 0.0032],
      [0.56, 0.0156],
      [0.663, 0.0337]
    ],
    [0.00031, 0.00092, 0.00186, 0.00017],
    cinnabar,
    0.0021,
    enamel
  )
  stroke(
    [
      [0.326, -0.0096],
      [0.491, -0.0059],
      [0.577, 0.0]
    ],
    [0.000173, 0.00121, 0.000126],
    col.rim,
    0.00241
  )
  // Painted lips turn upwards at the outer corners. An ochre lip and a
  // dark seam keep them distinct from the silhouette of the lower jaw.
  const lip = mix(-0.071, -0.073, s * 0.42 + 0.5)
  const smile = (q, v, h = 0) => {
    const l = (1 - q * q) ** 0.63
    const x = q * 0.294
    const y = mix(-0.071, lip, ramp(0.011, 0.32, q)) + 0.0139 * q * q - 0.00189 * sin(q * PI)
    const width = 0.0089 + 0.00341 * peak(q - 0.22, 0.177)
    return face(x, y + (v - 0.477) * l * width, h + 0.00216 + sin(PI * v) * l * 0.0024)
  }
  f.appearance(enamel, 0.177)
  f.patch(23, 7, (u, v) => smile(u, v), wine)
  f.appearance(lacquer, 0.276)
  f.patch(23, 5, (u, v) => smile(u, v * 0.564, 0.00011), cinnabar)
  f.appearance(metal, 0.842)
  border(f, (t) => smile(t, 0.482, 0.00018), [0.00078, 0.00052, 0.00009], col.rim, 23, 5)
  border(f, (t) => smile(t, 0.016, 0.00023), [0.00043, 0.00051, 0.00008], col.rim, 23, 5)
  stroke(
    [
      [0.01, -0.036],
      [0.038, -0.042],
      [0.061, -0.044],
      [0.091, -0.0427],
      [0.067, -0.0394]
    ],
    [0.00039, 0.00148, 0.00139, 0.000919, 0.00019],
    wine,
    0.00265,
    enamel
  )
  stroke(
    [
      [0.027, -0.041],
      [0.053, -0.0478],
      [0.089, -0.051]
    ],
    [0.00037, 0.00071, 0.000073],
    col.rim,
    0.00274
  )
  stroke(
    [
      [0.011, 0.032],
      [0.057, 0.041],
      [0.094, 0.056],
      [0.125, 0.076]
    ],
    [0.00111, 0.00191, 0.00236, 0.00018],
    col.rim,
    0.0048
  )
  stroke(
    [
      [0.025, 0.016, 0.005],
      [0.131, 0.029, 0.0037],
      [0.211, 0.051, 0.0043],
      [0.198, 0.065, 0.0073],
      [0.172, 0.067, 0.009],
      [0.161, 0.059, 0.008],
      [0.203, 0.045, 0.006],
      [0.357, 0.043, 0.004]
    ],
    [0.00021, 0.00179, 0.00213, 0.00132, 0.00011],
    cinnabar,
    0.0031,
    enamel
  )
  stroke(
    [
      [0.012, -0.105],
      [0.109, -0.097],
      [0.213, -0.091],
      [0.367, -0.096],
      [0.592, -0.068],
      [0.719, -0.037]
    ],
    [0.00094, 0.00136, 0.00047, 0.00092, 0.00019],
    col.rim,
    0.00233
  )
  // Lines under the glaze follow the jaw upwards towards the earring.
  const crack = (nodes, sizes = [0.00074, 0.00091, 0.00039, 0.00019]) => {
    stroke(
      nodes,
      sizes.map((x) => x * 1.38),
      0x8d593f,
      0.00164,
      lacquer,
      1,
      4
    )
    stroke(nodes, sizes, col.rim, 0.00214, metal, 1, 5)
  }
  if (s < 0) {
    crack([
      [0.238, -0.105],
      [0.289, -0.103],
      [0.306, -0.098],
      [0.309, -0.081],
      [0.357, -0.069],
      [0.333, -0.055],
      [0.369, -0.046],
      [0.297, -0.034],
      [0.33, -0.028],
      [0.301, -0.013]
    ])
    crack([
      [0.366, -0.046],
      [0.461, -0.039],
      [0.579, -0.043],
      [0.623, -0.025],
      [0.691, -0.022],
      [0.72, -0.003]
    ])
    crack([
      [0.333, -0.055],
      [0.218, -0.049],
      [0.196, -0.043],
      [0.117, -0.033]
    ])
    crack([
      [0.461, -0.039],
      [0.513, -0.023],
      [0.5, -0.016],
      [0.535, -0.009]
    ])
    crack([
      [0.307, -0.081],
      [0.239, -0.083],
      [0.194, -0.078],
      [0.18, -0.069]
    ])
    plumBlossom(f, cut, s, 0.288, -0.026, 0.0094, 2.17, 0xbd2847)
    plumBlossom(f, cut, s, 0.411, -0.053, 0.0042, 0.49, 0xcd4c5b, true)
  } else {
    stroke(
      [
        [0.781, 0.011],
        [0.65, -0.028],
        [0.507, -0.027],
        [0.361, -0.043],
        [0.211, -0.048],
        [0.137, -0.064]
      ],
      [0.00147, 0.00115, 0.00083, 0.000233],
      col.bronze,
      0.00189
    )
    stroke(
      [
        [0.228, -0.049],
        [0.178, -0.039],
        [0.182, -0.031],
        [0.162, -0.022]
      ],
      [0.000867, 0.000661, 0.00013],
      col.bronze,
      0.00241
    )
    stroke(
      [
        [0.462, -0.031],
        [0.341, -0.051],
        [0.393, -0.067],
        [0.354, -0.076]
      ],
      [0.00092, 0.00087, 0.00022],
      col.bronze,
      0.00252
    )
    for (const [q, y, r, a, dye] of [
      [0.423, -0.033, 0.0143, 1.54, 0xcc244b],
      [0.237, -0.044, 0.0092, 0.16, 0xde3251],
      [0.191, -0.027, 0.00474, 0.117, 0x9b2042],
      [0.392, -0.067, 0.00562, 0.84, 0xbc2a49],
      [0.549, -0.023, 0.00621, 0.149, 0xc85261],
      [0.321, -0.064, 0.00317, 0.319, 0xe37572]
    ]) {
      plumBlossom(f, cut, s, q, y, r, a, dye, r < 0.007)
    }
    crack([
      [0.613, 0.062],
      [0.479, 0.055],
      [0.414, 0.051],
      [0.378, 0.033],
      [0.291, 0.034],
      [0.256, 0.024]
    ])
  }
  for (const [q, y, r] of [
    [0.112, -0.022, 0.00233],
    [0.138, -0.017, 0.00144],
    [0.617, 0.002, 0.00261],
    [0.162, 0.049, 0.00172]
  ]) {
    f.appearance(metal, 0.791)
    f.ball(face(q, y, 0.00137), r, col.rim, 9, 5)
  }
  if (s === 1) {
    const gem = face(0, 0.057, 0.0061)
    cabochon(f, gem, [0.00993, 0.0172, 0.0094], 0xce1350, {
      normal: [0, 0.074, 1],
      rim: col.rim,
      weight: 0.103,
      claws: 4
    })
    cabochon(f, face(0, 0.022, 0.0039), [0.0034, 0.0064, 0.003], 0xd1294e, {
      normal: [0, 0.09, 1],
      rim: col.rim,
      weight: 0.121,
      sides: 14
    })
  }
}
