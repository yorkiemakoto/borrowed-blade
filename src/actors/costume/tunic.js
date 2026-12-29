import { TAU, PI, add, cos, sin, max, abs, ramp, rgb, blend, polar } from '../../core/forge.js'
import { Model } from '../../core/detail.js'
import { steps } from '../../core/form.js'
import {
  weave,
  leather,
  metal,
  damask,
  band,
  skin,
  jade,
  crane,
  couching,
  cord,
  velvet,
  enamel,
  satin,
  nephrite
} from './wardrobe.js'
import { hang } from './suspension.js'
import { loft, contours, profile, border, peak, bead, tassel, knot, stitch } from './tailor.js'
import { cuirass } from './cuirass.js'

const pitch = 0x231d1c,
  rawhide = 0x3f291e
function shirt(f, o) {
  const hero = !o.type,
    frost = o.type === 3
  const lining = hero ? o.silk : o.ink
  // y, width, depth, centre offset. Use a non-round rib cage. Compression
  // lines come from the waist binding and from the overlap at the sternum.
  const chest = contours([
    [-0.021, 0.145, 0.104],
    [-0.005, 0.151, 0.109],
    [0.045, 0.149, 0.116],
    [0.108, 0.146, 0.117],
    [0.158, 0.15, 0.12],
    [0.193, 0.155, 0.119],
    [0.232, 0.161, 0.123, 0, 0.003],
    [0.291, 0.169, 0.128, 0, 0.006],
    [0.345, 0.179, 0.139, 0, 0.006],
    [0.402, 0.19, 0.136, 0, 0.004],
    [0.436, 0.208, 0.114, 0, 0.001],
    [0.465, 0.204, 0.106, 0, -0.004],
    [0.482, 0.158, 0.095, 0, -0.006],
    [0.507, 0.1, 0.08, 0, -0.003],
    [0.518, 0.062, 0.062, 0, -0.001],
    [0.521, 0.017, 0.018]
  ])
  const fold = (a, v) => {
    const rib = v + 0.051 * sin(a * 1.72 + v * 5.67) + 0.146 * abs(cos(a)) + 0.093 * sin(a + 0.91)
    const vertical = sin(a * 18 + v * 2 + 0.58 * sin(a * 6.44)) * 0.48 + sin(a * 26 + v * 6.89) * 0.26
    return (
      (sin(59 * rib) * 0.46 + sin(97 * rib + 0.53) * 0.23 + vertical * 0.61) * peak(v - 0.383, 0.263) +
      peak(v - 0.731, 0.18) * sin(a * 14 + 4.66 * v) * 0.37
    )
  }
  const fit = (a, v, l = 0, crumple = 1) => {
    const [y, w, d, x, z] = chest(v)
    const crease = fold(a, v) * crumple * 0.009
    const vx = sin(a),
      vz = cos(a)
    const chestRise = 0.009 * peak(v - 0.58, 0.072) * max(0.0, vz) ** 4
    return [x + vx * (w + l + crease), y, z + vz * (d + l + crease + chestRise)]
  }
  f.appearance(weave)
  f.patch(
    80,
    49,
    (u, v) => {
      const a = TAU * u
      return {
        p: fit(a, v),
        c: rgb(lining, 0.904 + 0.128 * fold(a, v) - 0.22 * peak(v - 0.299, 0.046)),
        uv: [u * 1.58, v * 0.83]
      }
    },
    lining,
    { wrap: true, reverse: true }
  )
  // The under-robe closes with two hand-bound lapels.
  if (hero)
    for (let s of [-1, 1]) {
      const seam = (u, v, d = 0) => {
        const h = 0.276 + v * 0.578
        const a = s * (0.363 + 1.017 * u - 0.994 * (1 - v) ** 1.46)
        return fit(a, h, 0.0065 + d + (s > 0 ? 0.004 : 0) + 0.004 * sin(PI * u), 0.96)
      }
      f.appearance(damask)
      f.patch(14, 27, (u, v) => seam(u, v), hero ? 0x597477 : o.dark, { uvScale: [0.38, 1.1] })
      f.appearance(band)
      f.patch(5, 26, (u, v) => seam(0.186 * u, v, 0.003), o.ink, { uvScale: [1, 3.21] })
      f.appearance(cord)
      for (let u of [0.012, 0.196])
        border(f, (t) => seam(u, t, 0.0037), 0.0027, u < 0.1 ? o.gold : o.glint, 27)
    }
  // Sleeveless coat on top. The crest occupies the back panel and bends
  // continuously with its central fold, including the raised silk border.
  const top = hero ? 0.879 : 0.786
  function mantle(u, v, h = 0) {
    const t = 0.173 + v * (top - 0.173)
    const gap = hero ? 0.306 + 0.509 * v ** 1.62 : 0.011
    const a = gap + u * (TAU - 2 * gap)
    const bulk = 0.0112 + 0.008 * sin(PI * v) + 0.006 * peak(t - 0.72, 0.083)
    const q = fit(a, t, bulk + h, 0.891)
    q[1] += 0.004 * sin(v * 21 + u * 17)
    return q
  }
  f.appearance(hero ? couching : damask)
  const bodyTone = hero ? o.dark : frost ? o.silk : o.mid
  f.patch(
    83,
    38,
    (u, v) => {
      const t = sin(u * PI)
      const l = 0.814 + 0.23 * t - 0.138 * peak(v - 0.2, 0.049) + 0.074 * sin(u * 43 + v * 6)
      return { p: mantle(u, v), c: rgb(bodyTone, l), uv: [u * 2.25, v * 0.81] }
    },
    bodyTone
  )
  if (hero) {
    // Raised gold crane brocade with its own tightly bound perimeter.
    const crest = (u, v, d = 0) => {
      const x = (u - 0.5) * 0.248,
        t = 0.25 + v * 0.63
      const p = mantle(0.5 + x, t, 0.0046 + d)
      p[2] -= 0.002 * sin(u * PI) * sin(v * PI)
      return p
    }
    f.appearance(crane)
    f.patch(28, 32, (u, v) => crest(u, v), o.dark)
    f.appearance(cord)
    for (let x of [0, 1]) {
      border(f, (t) => crest(x, t, 0.0011), 0.0018, o.mid, 31)
    }
  }
  if (hero)
    for (const s of [0, 1]) {
      const q = s ? 1 : -1
      const edge = (u, v, offset = 0) => mantle(s - q * 0.0451 * u, v, 0.0051 + offset + 0.0027 * sin(u * PI))
      f.appearance(band)
      f.patch(8, 36, (u, v) => ({ p: edge(u, v), uv: [v * 2.85, u] }), hero ? o.ink : o.dark)
      f.appearance(cord)
      for (const t of [0.02, 0.91])
        border(f, (v) => edge(t, v, 0.00207), 0.00263, t > 0.5 ? o.gold : o.glint, 34)
    }
  // Leather shoulder straps cross under the armour, with riveted catches.
  if (hero) {
    for (let s of [-1, 1]) {
      const strap = (u, v, h = 0) => {
        const a = PI + s * (0.534 + 0.513 * v + 0.18 * sin(v * PI) + 0.195 * (u - 0.5))
        const p = fit(a, 0.261 + 0.537 * v, 0.026 + h)
        p[1] += 0.0042 * sin(v * 16)
        return p
      }
      f.appearance(leather)
      f.patch(6, 32, (u, v) => strap(u, v), 0x422d22, { uvScale: [0.23, 1.41] })
      f.appearance(cord)
      for (let x of [0.021, 0.956]) {
        border(f, (v) => strap(x, v, 0.00158), 0.0014, 0x764a29, 34)
        stitch(f, (t) => strap(x === 0.021 ? 0.117 : 0.887, t, 0.002), 0xc29a66, 0.00057, 49)
      }
      f.appearance(metal, 0.866)
      for (let y of [0.31, 0.34, 0.71, 0.78]) {
        f.ball(strap(0.5, y, 0.0028), 0.0041, o.gold, 7, 4)
      }
      for (let x of [0, 1]) border(f, (t) => strap(x, 0.56 + 0.113 * t, 0.004), 0.0038, o.gold, 8)
      for (let v of [0.56, 0.64, 0.673]) border(f, (t) => strap(t, v, 0.0047), 0.0038, o.gold, 8)
    }
  }
  return fit
}
export function sashPin(o) {
  const s = o.type ? 1 : -1
  return [s * (o.type ? 0.184 : 0.174), 0.055, -(o.type ? 0.123 : 0.116)]
}
function wrapBelt(f, o) {
  const hero = !o.type,
    lead = hero ? -1 : 1
  const x = hero ? 0.187 : 0.2,
    z = hero ? 0.151 : 0.166
  const belt = (a, v, d = 0) => {
    const y = 0.004 + 0.106 * v + 0.006 * sin(a * 2) + 0.006 * cos(a)
    const jac = 0.003 * sin(v * PI)
    return [sin(a) * (x + d + jac), y, cos(a) * (z + d + jac)]
  }
  // Padded obi and the thin wrapped leather belt above it.
  f.appearance(damask)
  f.patch(
    62,
    15,
    (u, v) => {
      const a = u * TAU
      const d = 0.0043 * cos(22 * v + 3 * cos(a))
      return {
        p: belt(a, -0.13 + v * 1.38, d),
        c: rgb(hero ? o.mid : o.scarf, 0.64 + (0.27 * d) / 0.0043),
        uv: [u * 4, v]
      }
    },
    o.mid,
    { wrap: true }
  )
  f.appearance(leather)
  f.patch(
    64,
    8,
    (u, v) => belt(TAU * u, 0.081 + 0.823 * v, 0.011 + 0.0018 * sin(v * PI)),
    hero ? rawhide : pitch,
    { wrap: true, uvScale: [2.5, 0.45] }
  )
  f.appearance(cord)
  for (let t of [0.062, 0.946]) {
    border(f, (u) => belt(TAU * u, t, 0.011), 0.0045, 0x9a6c3f, 64)
    stitch(f, (u) => belt(TAU * u, t > 0.5 ? t - 0.074 : t + 0.074, 0.013), 0xf4cf97, 0.00098, 107)
  }
  const count = 16
  for (let j = 0; j < count; j++) {
    const a = (TAU * j) / count
    const p = (u, v, r = 0) => belt(a + (0.5 - u) * 0.228, v, 0.014 + r)
    f.appearance(metal, 0.87)
    f.patch(5, 2, (u, v) => p(u, 0.224 + 0.574 * v), j % 2 ? 0x8a5827 : o.gold)
    f.appearance(enamel, 0.42)
    f.patch(6, 2, (u, v) => p(0.097 + 0.806 * u, 0.272 + 0.467 * v, 0.0024), j % 2 ? o.mid : o.ink)
    f.appearance(metal, 0.905)
    f.ball(p(0.5, 0.495, 0.004), 0.0072, o.glint, 8, 5)
    for (let x of [-0.11, 1.11]) border(f, (v) => p(x, 0.124 + 0.771 * v, 0.0032), 0.00278, o.gold, 4)
  }
  const center = belt(0, 0.51, 0.012)
  f.appearance(metal, 0.85)
  f.ball(center, [0.064, 0.049, 0.022], o.gold, 18, 9)
  f.appearance(jade)
  f.ball(add(center, [0, 0, 0.013]), [0.043, 0.039, 0.016], hero ? 0x316e65 : o.mid, 14, 9)
  f.appearance(metal, 0.946)
  f.tube(
    steps(32, (u) => add(center, [0.038 * cos(u * TAU), 0.032 * sin(u * TAU), 0.023])),
    0.0032,
    o.glint,
    5,
    { closed: true }
  )
  knot(f, add(center, [0, 0.008, 0.031]), 0.79, o.gold, o.glint)
  const pin = sashPin(o),
    a = lead * 2.266
  f.appearance(leather)
  f.patch(9, 5, (u, v) => belt(a + (u - 0.5) * 0.274, 0.267 + 0.398 * v, 0.018 + 0.006 * sin(PI * v)), o.dark)
  f.appearance(metal, 0.848)
  f.ball(pin, [0.013, 0.014, 0.013], o.gold, 12, 7)
  f.tube(
    steps(23, (t) => add(pin, [lead * 0.011 * cos(TAU * t), 0.027 * sin(TAU * t), 0.017 * cos(TAU * t)])),
    0.00377,
    o.gold,
    6,
    { closed: true }
  )
  f.appearance(cord)
  for (const lift of [-0.014, 0.014]) {
    f.rod(
      add(pin, [lead * 0.017, lift, 0.014]),
      add(pin, [-lead * 0.018, lift, -0.019]),
      0.00256,
      0.00271,
      0x98613e,
      7
    )
  }
  const hook = belt(lead * 1.807, 0.55, 0.016)
  const side = add(hook, [lead * 0.024, 0.0, 0.004])
  f.appearance(metal, 0.844)
  f.rod(hook, side, 0.0094, 0.01061, o.gold, 10, true)
  f.tube(
    steps(16, (k) => add(side, [0.002 * cos(TAU * k), 0.011 * cos(TAU * k), 0.013 * sin(TAU * k)])),
    0.00238,
    o.gold,
    6,
    { closed: true }
  )
  const tie = [side, add(side, [lead * 0.025, -0.065, 0.023]), add(side, [lead * 0.021, -0.113, 0.034])]
  f.appearance(cord)
  const start = f.p.length / 3
  const ring = add(tie[2], [0, -0.029, 0])
  const jadeTone = [0x699b82, 0xd7a56c, 0x638996, 0xdacdc7][o.type]
  f.appearance(nephrite)
  const circular = (a, r, h) => add(ring, [lead * h + 0.0032 * cos(a), r * cos(a), r * sin(a)])
  const rim = (q, v, k = 0) => {
    const a = q * TAU
    const radius = 0.03 + cos(v) * (0.00888 + 0.00051 * cos(7 * a)) + 0.00074 * sin(a * 2)
    const depth = 0.00616 * sin(v) * (1 + 0.042 * cos(a * 9))
    return circular(a, radius + k * cos(v), depth + k * sin(v))
  }
  f.patch(56, 14, (u, v) => rim(u, v * TAU), jadeTone, { wrap: true, loop: true })
  f.appearance(metal, 0.789)
  for (let t of [-1, 1]) {
    const v = PI * (0.5 + 0.243 * t)
    f.tube(
      steps(56, (u) => rim(u, v, 0.00023)),
      0.000414,
      o.gold,
      5,
      { closed: true }
    )
  }
  f.appearance(cord)
  const rope = 0.00187,
    twine = blend(o.scarf, o.ink, 0.27)
  for (const s of [-1, 1]) {
    const route = [
      add(side, [0.0, 0.0, 0.004 * s]),
      add(tie[1], [0.0011 * s, 0.004, 0.0]),
      add(ring, [s * 0.0039, 0.056, 0.0]),
      add(ring, [s * 0.01, 0.039, 0.0]),
      add(ring, [s * 0.0098, 0.028, 0.0]),
      add(ring, [s * 0.0057, 0.019, 0]),
      add(ring, [0, 0.018, 0])
    ]
    f.stroke(route, [rope, rope * 1.14, rope * 0.894], twine, 6, 3)
  }
  for (let i = 0; i < 5; i++) {
    const p = add(ring, [0, 0.046 + i * 0.00181, 0])
    f.tube(
      steps(12, (u) => add(p, polar(u * TAU, 0.00467))),
      0.00097,
      i === 2 ? o.gold : o.scarf,
      5,
      { closed: true }
    )
  }
  f.appearance(metal, 0.876)
  f.tube(
    steps(19, (t) => add(ring, [0.0097 * cos(t * TAU), -0.031 + 0.01273 * sin(t * TAU), 0])),
    0.00152,
    o.gold,
    6,
    { closed: true }
  )
  bead(f, tie[1], 0.00876, hero ? 0x568e7b : o.visor, o.gold)
  const link = hang(f, start, side, ring, {
    label: '腰璧',
    limit: 1.034,
    stiffness: 39,
    damping: 8.45,
    gust: 0.721,
    collide: 0.034,
    fabric: { patch: 0.058, offset: 0.026, sections: [0.52, 1] }
  })
  const next = f.p.length / 3
  tassel(f, add(ring, [0, -0.038, 0]), 0.859, o.scarf, o.gold, -0.009)
  hang(f, next, add(ring, [0, -0.034, 0]), add(ring, [-0.008, -0.146, -0.007]), {
    label: '腰穗',
    link,
    limit: 0.985,
    stiffness: 40,
    damping: 8.74,
    gust: 1.61,
    flex: 0.876,
    collide: 0.014,
    fabric: { patch: 0.043, offset: 0.016, sections: [0.369, 0.754, 1] }
  })
}
// The scarf is cut on the bias. Under tension it hugs the jaw, then
// falls in a pair of deep asymmetric folds over the breast and closes
// under the trailing knot. The edging uses the same surface as the silk.
function scarf(f, o) {
  const hero = !o.type
  const dye = blend(o.scarf, hero ? 0x176568 : o.dark, hero ? 0.456 : 0.164)
  const seam = blend(dye, o.dark, 0.43)
  const hem = blend(dye, o.silk, 0.241)
  const linen = hero ? 0x8caf9e : 0xd5ac79
  f.appearance(skin)
  loft(
    f,
    [
      [0.435, 0.065, 0.066],
      [0.545, 0.06, 0.062, 0, 0.01],
      [0.641, 0.058, 0.064, 0, 0.02]
    ],
    o.skin
  )
  f.appearance(velvet)
  loft(
    f,
    [
      [0.393, 0.097, 0.096, 0, 0.025],
      [0.475, 0.131, 0.11],
      [0.528, 0.091, 0.102],
      [0.572, 0.076, 0.083]
    ],
    o.ink
  )
  const cut = profile([
    [0.0, 0.146, 0.173, 0.002],
    [0.119, 0.154, 0.184, 0.002],
    [0.256, 0.153, 0.179, 0.002],
    [0.437, 0.146, 0.16, 0.001],
    [0.65, 0.137, 0.148, -0.004],
    [0.812, 0.121, 0.128, -0.002],
    [1, 0.101, 0.104, 0.004]
  ])
  function fit(a, v, d = 0) {
    const side = sin(a),
      front = cos(a),
      z = max(0.0, front),
      back = max(0.0, -front)
    const [q, x, r, l] = cut(v)
    const loose = peak(q - 0.451, 0.418)
    const h = 0.434 + 0.114 * q - z ** 3 * 0.056 * (1 - q) + 0.012 * side - 0.004 * back
    const sag = 0.0098 * cos(a * 2.0 - 0.547 + q * 4.1) + 0.004 * sin(a * 5 + q * 3.21)
    const pinch = 0.986 - 0.361 * back - 0.22 * abs(side) ** 3
    const tension = 0.22 * side - 0.029 * cos(3 * a - 0.22) + 0.037 * sin(2 * a + q * 0.62)
    const creases = [
      [0.164, 0.433, 0.108, 0.0052],
      [0.286, 0.717, 0.043, 0.0034],
      [0.433, -0.411, 0.078, 0.0072],
      [0.663, 0.619, 0.081, 0.0082],
      [0.818, 0.568, 0.044, 0.0029],
      [0.944, 0.166, 0.061, 0.0041]
    ]
    let folds = 0,
      shade = 0
    for (const [centre, slope, width, size] of creases) {
      const k = q - centre - slope * tension
      const hollow = peak(k + width * 0.78, width * 0.472)
      folds += (peak(k, width) - 0.76 * hollow) * size
      shade += hollow * 0.182
    }
    folds += loose * (0.00147 * cos(a * 17 + q * 11) + 0.00331 * sin(7 * a - 0.57 + q * 7))
    const disp = d + folds * pinch - (hero ? 0 : 0.033 * (1 - ramp(0.398, 0.508, h + sag)))
    const p = [
      (x + disp) * side,
      h + sag + loose * 0.0031 * sin(5 * a + 7 * q),
      l + front * (r + disp - 0.032 * back - 0.014 * (1 - z))
    ]
    return { p, c: rgb(dye, (0.773 + q * 0.137 - shade + folds * 14) * (1 - 0.097 * back)) }
  }
  f.appearance(satin)
  f.patch(
    102,
    43,
    (u, v) => {
      const a = (u - 0.5) * TAU
      const sample = fit(a, v)
      sample.uv = [u * 2.97 + 0.088 * v, v * 0.602 + 0.078 * sin(a)]
      return sample
    },
    dye,
    { wrap: true }
  )
  const line = (fn, w, c, n = 108, k = 6) =>
    f.tube(
      steps(n, (t) => fn((t - 0.5) * TAU)),
      w,
      c,
      k,
      { closed: true }
    )
  f.appearance(cord)
  for (const v of [0, 1]) {
    line((a) => fit(a, v, 0.00028).p, 0.00248, seam)
    line((a) => fit(a, v === 0 ? 0.029 : 0.977, 0.00041).p, 0.00089, hem)
  }

  // A turned-back fold passes across the hollow of the throat. Model its
  // lip in section so the camera can see the underside at grazing angles.
  const roll = profile([
    [0.012, -0.002],
    [0.093, 0.004],
    [0.291, 0.007],
    [0.382, 0.006],
    [0.621, 0.003],
    [0.728, 0.0081],
    [0.913, 0.013],
    [0.994, 0.012],
    [1, 0.009],
    [0.916, 0.004],
    [0.764, -0.0023]
  ])
  const flap = (a, t, h = 0) => {
    const s = sin(a),
      c = cos(a),
      q = max(0, c)
    const gather = 0.87 + 0.117 * q - 0.093 * cos(a * 2.31)
    const k = 0.179 + 0.171 * s + 0.043 * sin(2 * a - 1.32)
    const [x, bump] = roll(t)
    const v = max(0.024, k) + x * (0.419 + 0.062 * q + 0.073 * cos(a - 1.003)) + 0.024 * cos(4 * a + 2 * t)
    const pinch = peak(x - 0.69, 0.118) * cos(4 * a + t * 1.256)
    const depth =
      bump * gather + 0.00132 * pinch + 0.00102 * sin(8 * a + 5.553 * x) + 0.00263 * sin(PI * t) + h
    const sample = fit(a, v, depth)
    sample.c = rgb(dye, (0.79 + depth * 14) * (0.89 + 0.137 * x - 0.218 * peak(t - 0.952, 0.147)))
    return sample
  }
  f.appearance(satin)
  f.patch(
    104,
    24,
    (u, v) => {
      const a = (u - 0.5) * TAU,
        sample = flap(a, v)
      sample.uv = [u * 3.28 + 0.051 * v, 0.244 * v - 0.076 * sin(a)]
      return sample
    },
    dye,
    { wrap: true }
  )
  f.appearance(cord)
  line((a) => flap(a, 0.689, 0.00051).p, 0.00191, seam)
  line((a) => flap(a, 0.666, 0.00036).p, 0.00083, hem)
  stitch(f, (t) => flap((t - 0.5) * TAU, 0.619, 0.00112).p, linen, 0.00049, 148)
  // A low-key border of interlocking gold lozenges above the rolled hem.
  f.appearance(band, 0.296)
  f.patch(
    113,
    5,
    (u, v) => {
      const a = (u - 0.5) * TAU
      return {
        p: fit(a, 0.043 + 0.096 * v, 0.00114 + 0.00073 * sin(v * PI)).p,
        uv: [u * 5, 0.03 + v * 0.874]
      }
    },
    rgb(seam, 0.849),
    { wrap: true }
  )
  f.appearance(cord)
  line((a) => fit(a, 0.146, 0.00123).p, 0.00113, hem)
  const tie = [-0.009, 0.514, -0.127]
  f.appearance(satin)
  f.ball(tie, [0.071, 0.046, 0.056], rgb(dye, 0.79), 19, 11)
  knot(f, add(tie, [0, 0.004, -0.051]), 1.09, dye, o.gold, PI)
}
export function tunic(o) {
  const f = new Model()
  shirt(f, o)
  if (o.type) cuirass(f, o)
  wrapBelt(f, o)
  scarf(f, o)
  return f
}
