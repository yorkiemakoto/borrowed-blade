import { PI, TAU, sin, cos, abs, max, min, mix, add, rgb, blend } from '../core/forge.js'
import { steps } from '../core/form.js'
import { profile, border, peak } from '../actors/costume/tailor.js'
import { cabochon, mountFrame } from './jeweller.js'
import { leather, cord, metal, lacquer, porcelain, enamel, nephrite } from '../actors/costume/wardrobe.js'
import { schools } from './blade.js'
import { gripStart, gripEnd, turns, spread, coreRadius, bindingRadius, gripRatio } from './binding.js'

const on = (x, r, a, k = 1) => [x, r * cos(a), k * r * sin(a)]
const depth = 1e-5

export function bevelRing(f, c, x, d, r, k = 0.83, n = 28, colour = c.metal) {
  const band = (a, t, h = 0) => {
    const w = r - 0.00119 * abs(2 * t - 1) ** 3 + h
    return on(x + d * t, w, a * TAU, k)
  }
  f.appearance(metal, 0.869)
  f.patch(n, 5, (a, t) => band(a, t), colour, { wrap: true, uvScale: [TAU * r, d] })
  for (const t of [0, 1]) f.patch(n, 1, (u, v) => band(u, t, -r * 0.29 * v), c.bronze, { wrap: true })
  f.closework(2, () => {
    for (const t of [0.079, 0.883])
      f.tube(
        steps(n, (a) => band(a, t, 0.00024)),
        min(0.000939, d * 0.117),
        t > 0.5 ? c.bronze : c.bright,
        6,
        { closed: true }
      )
  })
  return band
}
function silkGrip(f, c, type) {
  const aGrip = gripStart,
    b = gripEnd
  const wraps = turns(type)
  const coreAt = (t) => coreRadius(mix(aGrip, b, t))
  const core = (a, t, h = 0) =>
    on(mix(-0.299, -0.034, t), coreRadius(mix(-0.299, -0.034, t)) + h, a * TAU, 0.911)
  f.appearance(leather, 0.063)
  f.patch(32, 18, (u, t) => core(u, t), type === 3 ? 0xeedcc9 : type === 1 ? 0x63271c : 0x222736, {
    wrap: true,
    uvScale: [0.341, 0.492]
  })
  // Opposite courses alternately lift above and pass underneath the
  // other ribbon. Raised lips leave a row of recessed diamonds between.
  for (const direction of [-1, 1])
    for (let course = 0; course < 2; course++) {
      const weave = (u, t, h = 0) => {
        const phase = t * TAU * wraps + PI * 0.25
        const a = PI * course + phase * direction
        const x = u * 2 - 1
        const delta = x * spread(type),
          d = mix(aGrip, b, t)
        const r = bindingRadius(d, phase, direction, delta, x) + h
        return on(d, r, a + delta, gripRatio)
      }
      const count = Math.round(29 * wraps)
      const tone = direction > 0 ? blend(c.tone, c.stripe, 0.59) : rgb(c.tone, 0.721)
      f.appearance(cord, 0.117)
      f.patch(
        6,
        count,
        (u, v) => {
          const t = abs(u * 2 - 1)
          const dye = rgb(tone, 0.813 + 0.21 * t + 0.167 * peak(t - 0.784, 0.12))
          return { p: weave(u, v), c: dye, uv: [u * 0.431, v * 4.32] }
        },
        tone
      )
      for (const u of [0, 1]) {
        f.patch(1, count, (t, v) => weave(u, v, -0.00141 * t), rgb(tone, 0.677))
      }
      f.closework(1, () => {
        f.appearance(cord, 0.258)
        border(f, (t) => weave(0.793, t, 0.00029), 0.000481, direction > 0 ? c.cord : c.bronze, count, 4)
        if (course === 0 || type !== 2) {
          f.appearance(metal, 0.747)
          border(f, (t) => weave(0.117, t, 0.00042), 0.000382, direction < 0 ? c.metal : c.bright, count, 4)
        }
      })
    }
  f.appearance(metal, 0.827)
  f.closework(1, () => {
    for (let n = 1; n < wraps * 4 + 0.42; n++) {
      const t = (n - 0.5) / (wraps * 4)
      if (t < 0.057 || t > 0.92) continue
      for (const s of [-1, 1]) {
        const a = (n + 0.0) * PI * 0.5 + s * PI * 0.5
        const d = mix(aGrip, b, t)
        const r = coreAt(t)
        const dot = on(d, r, a, 0.921)
        const normal = [0, cos(a), sin(a)]
        const at = mountFrame(dot, normal, [1, 0, 0])
        const shape = (q, w, h) => at(0.00371 * w * cos(q), 0.00287 * w * sin(q), h)
        f.appearance(metal, 0.827)
        for (let j = 0; j < 4; j++) {
          const q = j * PI * 0.5
          f.quad(
            shape(q, 1, -0.00016),
            shape(q + PI * 0.5, 1, -0.00016),
            shape(q + PI * 0.5, 0.68, 0.00071),
            shape(q, 0.68, 0.00071),
            c.metal
          )
          f.tri(
            shape(q, 0.69, 0.0007),
            shape(q + PI * 0.5, 0.69, 0.0007),
            at(0, 0, 0.00147),
            j % 2 ? c.bronze : c.bright
          )
        }
      }
    }
  })
  const b0 = bevelRing(f, c, -0.302, 0.022, 0.0233, 0.929)
  const b1 = bevelRing(f, c, -0.063, 0.017, 0.0244, 0.944)
  f.closework(2, () => {
    for (const band of [b0, b1]) {
      f.appearance(enamel, 0.441)
      f.patch(30, 4, (u, v) => band(u, 0.213 + 0.581 * v, 0.00062), c.tone, {
        wrap: true,
        uvScale: [0.239, 0.039]
      })
      f.appearance(metal, 0.861)
      for (let i = 0; i < 14; i++) {
        const a = (i + 0.076) / 14
        f.ball(band(a, 0.487, 0.00054), 0.00184, i % 2 === 0 ? c.bright : c.metal, 7, 4)
      }
    }
  })
  for (const x of [-0.278, -0.071]) bevelRing(f, c, x, 0.00574, 0.0213, 0.937, 22, c.bronze)
}

// A continuous section along each scroll supplies both the centreline and
// the broad face. Polished bevels, the edge and the coloured field meet on
// shared coordinates. The return surface uses the same camber on both faces.
export function carving(f, section, c, material = metal, dye = c.metal, options = {}) {
  const { n = 26, bevel = 0.22, facet = 0, keel = true, outline = true, sides = 6, groove = 0.143 } = options
  const curve = profile(section.map(([x, y, w, d, camber = 0]) => [x, y, w, d, camber]))
  const profileAt = (t) => curve(t)[2]
  const at = (v, a = 0.0, b = 1, h = 0) => {
    const [x, y, w, d, camber] = curve(v)
    const left = curve(v - 0.00096),
      right = curve(v + 0.00096)
    const X = right[0] - left[0],
      Y = right[1] - left[1]
    const fac = 1 / (Math.hypot(X, Y) || 1)
    const radial = max(depth, w)
    const scale = max(depth, d)
    const l = a * radial
    const arch = 1 - a * a
    const pad = 1 + groove * arch + facet * (1 - abs(a)) ** 3
    return [x - Y * fac * l, y + X * fac * l, camber + b * (scale * pad + h)]
  }
  for (const s of [-1, 1]) {
    f.appearance(material, material === metal ? 0.855 : material === porcelain ? 0.091 : 0.431)
    f.patch(
      sides,
      n,
      (u, v) => {
        const q = 2 * u - 1
        const light = 0.713 + 0.284 * abs(q) + 0.229 * (1 - abs(q)) ** 3 + 0.078 * v
        return { p: at(v, (1 - bevel) * q, s), c: rgb(dye, light), uv: [v * 0.276, q * 0.038] }
      },
      dye
    )
    f.appearance(metal, 0.849)
    for (const edge of [-1, 1]) {
      f.patch(2, n, (u, v) => at(v, (1 - bevel + bevel * u) * edge, s * (1 - 0.306 * u)), c.metal, {
        uvScale: [0.007, 0.181]
      })
    }
    f.patch(3, n, (u, v) => at(v, s, (2 * u - 1) * 0.694), c.bronze, { uvScale: [0.014, 0.182] })
    f.closework(1, () => {
      const flank = (u, v, offset = 0) => {
        const side = profileAt(v)
        const pad = (0.00039 + offset) * max(0.0, sin(PI * v)) ** 0.319
        return at(v, s * (1 + pad / max(0.0001, side)), (0.46 * u * 2 - 0.46) * sin(v * PI) ** 0.549)
      }
      f.appearance(enamel, 0.553)
      f.patch(2, n, (u, v) => flank(u, v), c.tone, { uvScale: [0.016, 0.184] })
      f.appearance(metal, 0.84)
      for (const u of [0, 1])
        border(f, (t) => flank(u, t, 0.00024), [0.00019, 0.00074, 0.000136], c.metal, n, 5)
      for (let k = 2; k < 8; k++) f.ball(flank(0.5, k / 10, 0.00043), 0.00107, c.metal, 6, 4)
    })
    if (keel) {
      f.closework(2, () => {
        f.appearance(metal, 0.852)
        border(f, (t) => at(t, 0, s, 0.00024), [0.00058, 0.00141, 0.00112, 0.000187], c.metal, n, 5)
      })
    }
    if (outline)
      f.closework(1, () => {
        f.appearance(metal, 0.872)
        for (const j of [-1, 1])
          border(
            f,
            (t) => at(t, (1 - bevel) * j, s, 0.00019),
            [0.00073, 0.000861, 0.00061, 0.000119],
            c.bright,
            n,
            5
          )
      })
  }
  for (const v of [0, 1]) f.patch(5, 2, (u, t) => at(v, (u * 2 - 1) * 0.93, (t * 2 - 1) * 0.934), c.bronze)
  return at
}
export function rosette(
  f,
  c,
  p,
  r,
  normal = [0, 0, 1],
  turn = 0,
  material = porcelain,
  tone = 0xeddbc7,
  count = 5
) {
  const position = mountFrame(p, normal)
  for (let j = 0; j < count; j++) {
    const a = turn + (j * TAU) / count
    const petal = (u, v, h = 0) => {
      const x = u * 2 - 1,
        width = sin(v * PI) ** 0.626
      const angle = a + (x * (0.104 + 0.396 * width) * 5) / count
      const l = r * (0.193 + 0.807 * v - 0.079 * v ** 3 * peak(x, 0.347))
      const z = r * (0.04 + 0.118 * x * x * width + 0.129 * v + 0.066 * sin(PI * v) + 0.0132 * j) + h
      return position(l * cos(angle), l * sin(angle), z)
    }
    f.appearance(material, material === metal ? 0.839 : 0.196)
    f.patch(
      7,
      9,
      (u, v) => ({ p: petal(u, v), c: rgb(tone, 0.74 + 0.229 * v + 0.143 * abs(u - 0.5)) }),
      tone,
      { uvScale: [0.029, 0.031] }
    )
    f.appearance(metal, 0.821)
    for (const u of [0, 1]) {
      border(f, (t) => petal(u, t, r * 0.011), [0.016 * r, 0.041 * r, 0.023 * r], c.metal, 10, 5)
    }
    f.closework(1, () => {
      for (const t of [0.277, 0.653]) {
        const q = petal(t, 0.514, r * 0.063)
        f.rod(petal(0.493, 0.03), q, r * 0.011, r * 0.0096, c.bright, 4)
        f.ball(q, r * 0.041, c.bright, 6, 4)
      }
    })
  }
  cabochon(f, position(0, 0, r * 0.174), [0.287 * r, 0.287 * r, 0.236 * r], c.gem, {
    normal,
    sides: 12,
    rim: c.metal,
    weight: 0.117
  })
}
export function pommel(f, c, type, live) {
  const x = -0.323,
    r = type === 2 ? 0.0414 : 0.0389
  const corners = type === 2 ? 8 : type === 3 ? 5 : 0
  const k = type === 2 ? 0.914 : 0.948
  const rim = (t, a, h) => {
    const q = t * TAU
    const span =
      corners === 8
        ? 0.927 / cos(((q + PI / 8) % (PI / 4)) - PI / 8)
        : type === 3
          ? 0.958 + 0.094 * cos(5 * q)
          : 1
    return [x + r * k * a * span * cos(q), r * a * span * sin(q), h]
  }
  const n = type === 2 ? 32 : 40
  const opening = type === 0 ? 0.51 : type === 3 ? 0.397 : 0.367
  const rings = [
    [1, 0],
    [1, 0.0094],
    [0.968, 0.0132],
    [0.861, 0.0163],
    [0.812, 0.0171],
    [0.664, 0.0179],
    [0.619, 0.0164],
    [opening + 0.037, 0.0139],
    [opening, 0.0101],
    [opening, 0]
  ]
  for (const s of [-1, 1]) {
    for (let i = 1; i < rings.length; i++) {
      const [a, h] = rings[i - 1],
        [b, l] = rings[i]
      const inlay = i === 5 || i === 6
      f.appearance(inlay ? enamel : metal, inlay ? 0.441 : 0.868)
      f.patch(
        n,
        1,
        (t, u) => rim(t, mix(a, b, u), mix(h, l, u) * s),
        inlay ? c.tone : i < 3 ? c.bronze : c.metal,
        { wrap: true, uvScale: [0.233, 0.021] }
      )
    }
    f.appearance(metal, 0.867)
    for (const [radius, height, thickness] of [
      [0.886, 0.0159, 0.00138],
      [opening + 0.061, 0.0141, 0.00106]
    ]) {
      f.tube(
        steps(n, (u) => rim(u, radius, s * height)),
        thickness,
        c.bright,
        6,
        { closed: true }
      )
    }
    f.closework(1, () => {
      for (let j = 0; j < 16; j++) {
        const t = (j + 0.5) / 16
        f.ball(rim(t, 0.74, s * 0.01773), 0.00139, j % 2 ? c.metal : c.bright, 6, 4)
      }
    })
    // A hollow coin, a fire opal, a faceted seal and a flower each leave
    // a recognisably different silhouette in the hanging scabbard.
    if (type === 0) {
      const drop = (t, h = 0) => rim(t, 0.443, s * (0.0061 + h))
      f.appearance(nephrite, 0.109)
      f.tube(
        steps(34, (t) => drop(t)),
        0.00483,
        c.gem,
        8,
        { closed: true }
      )
      f.appearance(metal, 0.881)
      for (const t of [0.183, 0.451, 0.799]) {
        f.rod(rim(t, 0.373, s * 0.007), rim(t, 0.637, s * 0.015), 0.00106, 0.00163, c.metal, 6)
      }
    } else if (type === 3) {
      rosette(f, c, [x, 0, s * 0.0148], 0.02291, [0, 0, s], 0.27)
    } else {
      const p = [x, 0, s * 0.0141]
      const d = type === 2 ? 0.0188 : 0.0167
      cabochon(f, p, [d, d, 0.0083], c.gem, {
        normal: [0, 0, s],
        sides: type === 2 ? 8 : 17,
        cut: type === 2,
        weight: live ? 0.286 : 0.049,
        rim: c.metal,
        claws: 4
      })
    }
  }
  if (type !== 0) {
    f.appearance(lacquer, 0.218)
    f.rod([x, 0, -0.015], [x, 0, 0.015], 0.0174, 0.0174, c.tone, 19, true)
  }
  f.appearance(metal, 0.849)
  const loop = (t) => [x - 0.04 + 0.0101 * cos(t * TAU), 0.00801 * sin(t * TAU), 0]
  f.tube(steps(23, loop), 0.00268, c.bronze, 8, { closed: true })
  f.tube(
    steps(23, (t) => add(loop(t), [0.0, 0.0, 0.00194])),
    0.00092,
    c.metal,
    6,
    { closed: true }
  )
}
export function handle(f, type, live) {
  const c = schools[type]
  silkGrip(f, c, type)
  pommel(f, c, type, live)
  // Transition between the round binding and the flat throat of the
  // scabbard. The ferrule stands clear of the base of the thumb.
  const step = (u, t) => {
    const r = mix(0.024, 0.039, t) + 0.00218 * sin(PI * t)
    return on(mix(-0.053, -0.008, t), r, TAU * u, 0.824)
  }
  f.appearance(lacquer, 0.573)
  f.patch(34, 8, step, c.tone, { wrap: true, uvScale: [0.166, 0.0511] })
  for (const [x, r, t] of [
    [-0.049, 0.029, 0.007],
    [-0.038, 0.034, 0.009],
    [-0.024, 0.039, 0.013]
  ]) {
    bevelRing(f, c, x, t, r)
  }
  f.closework(1, () => {
    for (let j = 0; j < 19; j++) {
      const a = j / 19
      f.appearance(metal, 0.882)
      f.tube(
        steps(11, (v) => add(step(a + 0.041 * v, v), polarKick(a + 0.041 * v, 0.00131))),
        [0.00091, 0.00161, 0.00076],
        c.metal,
        5
      )
    }
  })
}
function polarKick(t, r) {
  return on(0, r, t * TAU, 0.817)
}
