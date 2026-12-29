import { PI, TAU, sin, cos, abs, max, add, lerp, rgb, blend, smooth } from '../core/forge.js'
import { Model } from '../core/detail.js'
import { curve } from '../core/form.js'
import {
  weave,
  leather,
  metal,
  damask,
  cord,
  band,
  velvet,
  porcelain,
  jade,
  lacquer,
  couching,
  chased
} from './costume/wardrobe.js'
import { loft, peak, border } from './costume/tailor.js'
import { pinion } from './costume/visors.js'
const brown = 0x442a20,
  black = 0x181418

function sleeve(f, o, s) {
  const hero = !o.type,
    color = hero ? o.silk : o.type === 3 ? 0xe6d5be : o.dark
  function shape(a, t, d = 0) {
    const side = s * cos(a),
      back = -sin(a)
    const fold = 19.3 * t + 1.21 * sin(a * 2 + 0.691) + 0.71 * side - 1.07 * back
    const pucker = peak(t - 0.77, 0.135) + 0.517 * peak(t - 0.351, 0.37)
    const pleat = 0.0046 * sin(8 * a + 1.43 * t) + 0.00281 * cos(17 * a + 2.53 * t)
    const crushed = 0.0076 * sin(fold * 1.61) + 0.0047 * cos(fold * 2.29) + pleat * 0.75
    const wrinkles = (crushed * pucker + pleat) * smooth(t * 4) * (1 - 0.769 * smooth((t - 0.745) * 6.47))
    const elbow = 0.016 * peak(t - 0.749, 0.164) + 0.007 * back * peak(t - 0.667, 0.193)
    let base = 0.056 + 0.048 * smooth(t * 5.64) - 0.024 * t + elbow
    base += 0.009 * sin(PI * t) * sin(PI * t)
    base += 0.012 * smooth((t - 0.81) * 6.7)
    if (!hero) base -= 0.004
    const x = cos(a) * (base + wrinkles + d),
      z = sin(a) * (base + 0.004 + wrinkles + d) - 0.007 * t
    const y =
      0.062 -
      0.397 * t -
      0.019 * max(0.0, back) ** 2 * t * t +
      0.008 * sin(a * 3 - 1) * t +
      0.008 * sin(a * 2 + t * 8) * t
    return [x, y, z, wrinkles]
  }
  f.appearance(hero ? weave : couching)
  f.patch(
    48,
    43,
    (u, t) => {
      const a = u * TAU,
        [x, y, z, w] = shape(a, t)
      let depth = 0.853 + 0.172 * sin(PI * t) + (0.109 * w) / 0.013
      depth *= 1 - 0.236 * peak(t - 0.31, 0.061)
      return { p: [x, y, z], c: rgb(color, depth), uv: [u * 2.15, 1 - t] }
    },
    color,
    { wrap: true }
  )
  // The gathered sleeve is lined. Hide the raw edge under the binding.
  const at = (u, v, h = 0) => shape(u * TAU, 0.802 + 0.201 * v, h).slice(0, 3)
  f.appearance(velvet)
  f.patch(48, 5, (u, v) => lerp(at(u, 0.998), [0, -0.311, 0], v), o.ink, { wrap: true })
  f.appearance(band, 0.063)
  f.patch(64, 8, (u, v) => ({ p: at(u, v, 0.0026), uv: [u * 3.65, 1 - v] }), hero ? o.dark : o.mid, {
    wrap: true
  })
  f.appearance(cord, 0.16)
  for (let v of [0.008, 0.142, 0.974])
    border(f, (u) => at(u, v, 0.00331), v > 0.51 ? 0.0041 : 0.0021, v === 0.008 ? o.dark : o.gold, 64, 6)
  const piping = (a, v, h) => shape(a, v, h).slice(0, 3)
  f.appearance(cord)
  border(f, (v) => piping(s > 0 ? 0.08 : PI - 0.08, 0.065 + 0.732 * v, 0.0013), 0.00148, rgb(color, 0.58), 27)
}

function pauldron(f, o, s) {
  const hero = !o.type,
    white = o.type === 3
  const layers = hero ? 3 : o.type === 2 ? 5 : 4
  const shell = hero ? 0x2b4648 : white ? 0xded5bc : o.type === 2 ? 0x273645 : 0x561f1e
  const blade = hero ? 0x596555 : white ? 0xe0d9d7 : o.type === 2 ? 0x4a6672 : 0x963929
  const gold = o.gold,
    glint = o.glint
  // Padded undercap at the moving shoulder joint.
  f.appearance(leather)
  loft(
    f,
    [
      [-0.084, 0.102, 0.112],
      [-0.053, 0.114, 0.119],
      [-0.012, 0.106, 0.108],
      [0.031, 0.081, 0.092],
      [0.054, 0.048, 0.063],
      [0.064, 0.001, 0.002]
    ],
    hero ? brown : o.ink,
    { nx: 32, ny: 16 }
  )
  const plates = []
  for (let level = layers - 1; level >= 0; level--) {
    const cap = level === 0
    const arc = 2.11 - 0.074 * level
    // All overlapping plates share a curved cutting line. Each lower
    // plate tucks under the one above, then flares back out at the lip.
    // Ties and eyelets are measured from those exposed lips.
    function shield(u, v, d = 0) {
      const a = arc * (u - 0.5) * 2,
        c = cos(a),
        z = sin(a)
      const edge = (hero ? 0.009 : 0.022) * abs(a / 2.11) ** 1.63 - 0.017 * c + 0.00261 * cos(8 * a) - 0.003
      const flare = cap
        ? 0.043 + 0.095 * (1 - (1 - v) ** 3.2) ** 0.72
        : 0.135 - 0.003 * level - 0.012 * (1 - v) + 0.001 * sin(v * PI)
      const scale = flare + 0.00183 * cos(12 * a) * (cap ? v * v : 1) + d
      const y = cap
        ? 0.077 - 0.119 * v + edge * smooth(1.4 * v)
        : -0.042 - 0.033 * level + 0.053 * (1 - v) + edge
      return [s * (scale * c + 0.003), y, (scale + 0.007) * z]
    }
    plates[level] = shield
    f.appearance(white ? porcelain : chased, white ? 0.22 : hero ? 0.43 : 0.553)
    const segments = 48
    f.patch(
      segments,
      cap ? 12 : 8,
      (u, v) => {
        const t = u * 2 - 1
        const place = cap ? [u * 2.7 + 0.15, 1 - v] : [u * 3.21, 0.97 - (v - 0.44) * 1.62]
        const shade = cap ? 0.86 + 0.166 * v : 0.43 + 0.61 * smooth((v - 0.28) * 1.92)
        return {
          p: shield(u, v),
          c: rgb(level % 2 === 0 ? shell : blade, shade + 0.041 * cos(t * 19)),
          uv: place
        }
      },
      shell
    )
    f.appearance(leather, 0.09)
    f.patch(segments, 2, (u, v) => shield(u, 1, -v * 0.0056), o.ink)
    f.patch(segments, cap ? 10 : 5, (u, v) => shield(u, v, -0.00552), pitchTone(o))
    f.appearance(metal, 0.878)
    for (let v of [0.825, 0.989])
      border(
        f,
        (u) => shield(u, v, 0.0018),
        v > 0.9 ? 0.00289 : 0.00092,
        level % 2 ? gold : glint,
        segments,
        7
      )
    for (let u of [0, 1]) border(f, (v) => shield(u, v, 0.00147), 0.00196, gold, 16, 6)
    if (cap) f.patch(segments, 2, (u, v) => lerp(shield(u, 0), [0, 0.068, 0], v), shell)
    const rivet = (u, h, size) => {
      const eye = shield(u, h, 0.0027)
      f.appearance(metal, 0.84)
      f.ball(eye, size, gold, 9, 6)
      f.appearance(lacquer, 0.24)
      f.ball(shield(u, h, 0.0027 + size * 0.65), size * 0.52, brown, 7, 4)
      return shield(u, h, 0.0027 + size * 1.07)
    }
    const slots = hero ? 5 : 7
    for (let k = 0; k < slots; k++) {
      const u = 0.126 + (0.748 * k) / (slots - 1),
        offset = 0.018
      if (cap) {
        if (k !== (slots - 1) / 2) rivet(u, 0.706, 0.0048)
      } else {
        const a = rivet(u - offset, 0.513, 0.0041)
        const b = rivet(u + offset, 0.513, 0.0041)
        rivet(u, 0.722, 0.0047)
        // Each silk loop runs through the two dark eyelets. There are
        // no floating cut ends even viewed along the arm.
        const c = shield(u, 0.725, 0.0091)
        const thread = hero ? o.edge : o.scarf
        const loop = curve(
          [
            shield(u - offset, 0.514, 0.003),
            a,
            lerp(a, c, 0.71),
            c,
            lerp(c, b, 0.69),
            b,
            shield(u + offset, 0.514, 0.003)
          ],
          2
        )
        f.appearance(cord, 0.08)
        f.tube(loop, [0.0015, 0.00191, 0.00216, 0.00177, 0.0015], rgb(thread, 0.83), 6)
        f.tube(
          loop.map((p) => add(p, [s * 0.0012, 0.00067, 0])),
          0.00051,
          rgb(thread, 1.14),
          4
        )
      }
    }
  }
  // The radial plaque is riveted to the moving outer lame. The wing-like
  // leaves follow its curvature instead of being stamped onto a flat disk.
  const cap = plates[0]
  for (let sign of [-1, 1]) {
    for (let k = 0; k < (hero ? 2 : 3); k++) {
      const offset = (k - 0.49) * 0.086
      const sequence = [
        [0.0, 0.485],
        [0.069, 0.49],
        [0.143, 0.406],
        [0.231, 0.194]
      ]
      const rail = sequence.map(([a, t], j) =>
        cap(0.5 + sign * (a + 0.018 * k), t + offset + 0.121 * (j === 3 ? k : 0), 0.0089)
      )
      pinion(
        f,
        rail,
        0.0108,
        [s * 0.85, 0.54, 0.456 * sign],
        k === 0 ? blade : gold,
        hero ? gold : o.glint,
        white,
        true
      )
    }
  }
  const pos = cap(0.5, 0.52, 0.007)
  f.appearance(metal, 0.843)
  f.ball(pos, [0.016, 0.032, 0.031], 0x996a3b, 14, 8)
  const hoop = (v, d, h) => [
    pos[0] + s * (0.015 + h + 0.48 * d * cos(v)),
    pos[1] + d * cos(v),
    pos[2] + d * sin(v)
  ]
  for (let d of [0.021, 0.028]) border(f, (t) => hoop(t * TAU, d, 0.0002), 0.0024, gold, 21)
  f.appearance(jade, 0.15)
  f.ball(add(pos, [s * 0.016, 0.0, 0]), [0.009, 0.019, 0.017], hero ? 0x25736b : o.visor, 14, 9)
  f.appearance(metal, 0.949)
  for (let u = 0; u < 6; u++) f.ball(hoop((u * TAU) / 6, 0.024, 0.003), 0.0034, glint, 7, 4)
}
function pitchTone(o) {
  return blend(o.ink, black, 0.5)
}
export function upperArm(o, s) {
  const f = new Model()
  sleeve(f, o, s)
  pauldron(f, o, s)
  return f
}

export function forearm(o, s = 1) {
  const hero = !o.type,
    white = o.type === 3,
    f = new Model()
  const low = hero ? o.ink : o.dark
  // Elbow and gathering of the inner sleeve.
  f.appearance(damask)
  loft(
    f,
    [
      [-0.259, 0.046],
      [-0.212, 0.052, 0.048],
      [-0.181, 0.058, 0.054],
      [-0.128, 0.063],
      [-0.083, 0.072, 0.071],
      [-0.051, 0.073],
      [-0.032, 0.079],
      [-0.009, 0.068],
      [0.031, 0.062],
      [0.053, 0.021]
    ],
    low,
    {
      nx: 37,
      ny: 31,
      warp(p, a, v) {
        let d = 0.0041 * cos(v * 35 + a * 1.78) + 0.0038 * sin(v * 29 + a * 3) + 0.0031 * sin(a * 11 + v * 6)
        p[0] += cos(a) * d
        p[2] += sin(a) * d
        return { p, c: rgb(low, 0.85 + 0.07 * sin(a * 5) + (0.13 * d) / 0.007) }
      }
    }
  )
  const profileAt = (u, v, d = 0) => {
    const a = u * TAU
    const t = 0.046 + 0.028 * max(0, v) ** 1.24
    return [cos(a) * (t + d), -0.299 + v * 0.217 + 0.018 * cos(a) * v, sin(a) * (t + 0.0018 + d)]
  }
  f.appearance(damask)
  loft(
    f,
    [
      [-0.318, 0.024, 0.026],
      [-0.309, 0.042, 0.041],
      [-0.297, 0.054, 0.053],
      [-0.279, 0.051, 0.055],
      [-0.262, 0.044]
    ],
    o.ink,
    { nx: 32, ny: 10 }
  )
  f.appearance(leather)
  f.patch(40, 2, (u, v) => lerp(profileAt(u, -0.002, 0.012), [0, -0.293, 0], v), o.ink, { wrap: true })
  f.patch(42, 16, (u, v) => profileAt(u, v, 0.0036), hero ? brown : o.glove, { wrap: true })
  for (let j = 0; j < 5; j++) {
    const left = j % 2 ? 1 : -1
    const strip = (u, v, d = 0) =>
      profileAt(u, 0.048 + j * 0.18 + 0.086 * v + 0.102 * left * sin(TAU * u + 0.71 * j), 0.005 + d)
    f.appearance(leather)
    f.patch(42, 2, (u, v) => strip(u, v), j % 2 ? o.dark : 0x372221, { wrap: true })
    f.appearance(cord)
    border(f, (t) => strip(t, 0.211, 0.001), 0.00117, j % 2 ? o.mid : 0x7a4930, 38, 4)
  }
  const brace = (u, v, d = 0) => {
    const a = (u - 0.5) * 0.518 + (s === 1 ? 0 : 0.5)
    const t = 0.038 + 0.847 * v + 0.075 * sin(u * PI) * cos(v * PI + 0.71)
    return profileAt(a, t, 0.0078 + d + 0.005 * sin(u * PI))
  }
  f.appearance(white ? porcelain : lacquer, hero ? 0.44 : 0.704)
  f.patch(25, 21, (u, v) => brace(u, v), hero ? 0x233737 : o.mid)
  f.appearance(metal, 0.934)
  for (let t of [0, 1]) {
    border(f, (u) => brace(u, t, 0.0028), 0.003, o.gold, 24)
    border(f, (v) => brace(t, v, 0.002), 0.0028, o.gold, 16)
  }
  for (let j of [-1, 1]) {
    const at = (u, v) => brace(0.5 + j * u, v, 0.00216)
    pinion(
      f,
      [at(0.0, 0.04), at(0.14, 0.38), at(0.24, 0.64), at(0.405, 0.874)],
      0.0098,
      [s, 0, 0.11],
      o.dark,
      o.gold,
      white,
      true
    )
    for (let i = 0; i < 4; i++) f.ball(at(0.424, 0.17 + i * 0.211), 0.0037, o.glint, 7, 4)
  }
  for (let j of [0, 1]) {
    const base = j ? 0.861 : -0.007
    const at = (u, v, t = 0) => profileAt(u, base + 0.094 * v, 0.011 + t)
    f.appearance(metal, 0.883)
    f.patch(39, 3, (u, v) => at(u, v), o.gold, { wrap: true })
    f.appearance(band)
    f.patch(49, 5, (u, v) => ({ p: at(u, 0.157 + 0.698 * v, 0.001), uv: [u * 2.92, v] }), o.ink, {
      wrap: true
    })
    f.appearance(metal, 0.81)
    for (let v of [0.03, 0.994]) border(f, (u) => at(u, v, 0.00086), 0.002, o.gold, 39)
  }
  return f
}
