import { PI, TAU, cos, sin, abs, ramp, rgb, blend, lerp } from '../../core/forge.js'
import { palmRise, hiltAngle } from '../grip.js'
import { steps, curveAt } from '../../core/form.js'
import { leather, metal, cord, band, chased, porcelain, lacquer } from './wardrobe.js'
import { border, stitch, profile, peak } from './tailor.js'
import { cabochon } from '../../blades/jeweller.js'

// A fitted glove. The grip folds over the metacarpal pads, the hollow
// of the palm and the thumb mound at different heights. The bands and
// appliqué share this surface, including when it flexes over the hilt.
const stations = profile([
  [0.033, 0.026],
  [0.0355, 0.0261],
  [0.038, 0.0242],
  [0.0392, 0.024],
  [0.0419, 0.0236],
  [0.0438, 0.023],
  [0.044, 0.0198],
  [0.0425, 0.0156],
  [0.0348, 0.0087]
])
const C = cos(hiltAngle),
  S = sin(hiltAngle)
const brown = 0x523123
const hemp = 0xa6825f
const raised = (f, from, to, shade, segments) => {
  f.patch(segments, 1, (u, v) => lerp(from(u), to(u), v), shade, { uvScale: [0.322, 0.021] })
}
function pattern(pose) {
  return (a, t, h = 0) => {
    const [w, d] = stations(t)
    const side = sin(a),
      front = cos(a)
    const tip = ramp(0.531, 0.99, t)
    const lobe = 0.072 * side - 0.063 * side * side - 0.034 * side ** 4
    const y = -0.026 + 0.119 * t + tip * 0.119 * lobe
    const spread = w * side
    const soft = front / (front * front + 0.064) ** 0.163
    const thumb = peak(spread - 0.022, 0.019) * peak(t - 0.497, 0.213)
    const heel = peak(spread + 0.029, 0.0181) * peak(t - 0.513, 0.194)
    const hollow = peak(spread + 0.0001, 0.018) * peak(t - 0.634, 0.162)
    const knuckle = peak(t - 0.825 + 0.069 * side * side - 0.037 * side, 0.101)
    const bump = 0.00192 * knuckle * (0.65 - 0.35 * cos(spread * 302))
    const creases = 0.00054 * sin(t * 53 + 2.16 * side + 1.426 * sin(5 * a + 1.74)) * peak(t - 0.572, 0.186)
    const lifeLine = 0.00131 * peak(t - 0.468 + 2.78 * spread - 0.285 * thumb, 0.035) * thumb
    const rise = 0.00639 * thumb + 0.0028 * heel - 0.0031 * hollow + 0.00084 * knuckle - lifeLine
    let extra = 0
    if (pose === 3) {
      const line = (y - palmRise) * C - spread * S
      extra = 0.00933 * peak(line, 0.034)
    } else if (pose > 0) {
      extra = 0.0024 * knuckle + 0.0035 * heel + 0.00131 * thumb
    }
    const depth = d + bump + creases + (front > 0 ? rise + extra : 0.00098 * peak(t - 0.446, 0.159))
    return [spread + h * side, y, soft * depth + h * front + 0.00357 * tip]
  }
}
function seam(f, o, at) {
  const edge = blend(o.glove, brown, 0.52)
  f.appearance(cord)
  for (const s of [-1, 1]) {
    const trace = (u, a = 0.0, h = 0) =>
      at(s * (1.732 + 0.061 * sin(u * 4.17) + a), 0.219 + u * (s > 0 ? 0.622 : 0.524), h)
    border(f, (u) => trace(u, 0.0, 0.00034), 0.00123, edge, 23, 6)
    f.closework(1, () => {
      stitch(f, (u) => trace(u, 0.126, 0.00038), hemp, 0.000321, 18)
      stitch(f, (u) => trace(u, -0.118, 0.00031), hemp, 0.000277, 19)
    })
  }
  // A sleeve over the wrist is caught by two narrow hand-sewn welts.
  const bind = (u, v, h = 0) => at(TAU * u, 0.217 + 0.14 * v + 0.013 * sin(TAU * u - 0.34), 0.00172 + h)
  f.appearance(leather)
  f.patch(44, 6, (u, v) => bind(u, v), brown, { wrap: true, uvScale: [0.71, 0.081] })
  f.appearance(band)
  f.patch(64, 5, (u, v) => ({ p: bind(u, 0.153 + 0.694 * v, 0.0006), uv: [3 * u, 1 - v] }), o.dark, {
    wrap: true
  })
  f.appearance(metal, 0.861)
  for (const v of [0.041, 0.962]) {
    f.tube(
      steps(54, (u) => bind(u, v, 0.00019)),
      0.00117,
      o.gold,
      6,
      { closed: true }
    )
    const b = v < 0.5 ? 0 : 1
    raised(
      f,
      (u) => bind(u, b),
      (u) => bind(u, b, -0.00211),
      rgb(brown, 0.57),
      44
    )
  }
}
function suede(f, o, at) {
  const lining = blend(o.glove, brown, 0.407)
  // Asymmetric extra layer at the base of the thumb and the heel of
  // the hand. The channels leave the central hollow flexible.
  for (const s of [1, -1]) {
    const pad = (u, v, h = 0) => {
      const wave = sin(v * PI)
      const edge = 0.072 + 0.128 * abs(v - 0.52) + 0.239 * wave
      const radius = 0.13 + 0.395 * wave ** 0.54
      const a = s * ((s > 0 ? 0.73 : 0.843) + 0.112 * (v - 0.35) + (u * 2 - 1) * radius)
      const t = 0.355 + (s > 0 ? 0.342 : 0.301) * v + 0.042 * sin(PI * u) * (2 * v - 1)
      const arc = wave * sin(PI * u)
      return at(a, t, 0.00132 + 0.00123 * arc - 0.00022 * cos(u * 8 * PI) * edge + h)
    }
    f.appearance(leather)
    f.patch(
      16,
      20,
      (u, v) => {
        const stripe = 0.038 * cos(PI * 8 * u) * sin(PI * v)
        return { p: pad(u, v), c: rgb(lining, 1 + stripe) }
      },
      lining,
      { uvScale: [0.169, 0.22] }
    )
    for (const end of [0, 1]) {
      const a = (u) => pad(u, end),
        b = (u) => pad(end, u)
      raised(f, a, (u) => pad(u, end, -0.0023), o.ink, 16)
      raised(f, b, (u) => pad(end, u, -0.0023), o.ink, 20)
      f.closework(1, () => {
        f.appearance(cord)
        border(f, a, 0.000518, rgb(lining, 0.79), 16, 5)
        border(f, b, 0.000576, rgb(lining, 0.73), 20, 5)
        stitch(f, (t) => pad(0.072 + 0.856 * end, t, 0.00027), hemp, 0.000228, 14)
      })
    }
  }
  const front = (u, v, h = 0) => {
    const a = (u - 0.5) * 2.335
    const t =
      0.643 + 0.132 * v + 0.073 * sin(a) - 0.064 * a * a - 0.041 * sin(u * PI * 2) + 0.021 * sin(PI * u)
    const pleat = 0.000386 * sin(6 * v + 1.93 * sin(3 * a))
    return at(a, t, 0.00154 - 0.00069 * cos(v * TAU) + pleat + h)
  }
  f.appearance(leather)
  f.patch(36, 9, (u, v) => front(u, v), rgb(lining, 1.059), { uvScale: [0.244, 0.082] })
  for (const end of [0, 1]) {
    raised(
      f,
      (u) => front(u, end),
      (u) => front(u, end, -0.0025),
      lining,
      36
    )
    raised(
      f,
      (u) => front(end, u),
      (u) => front(end, u, -0.0025),
      lining,
      9
    )
    f.appearance(cord)
    border(f, (t) => front(t, end, 0.00032), 0.000527, brown, 36, 5)
    f.closework(1, () => stitch(f, (t) => front(t, 0.131 + 0.738 * end, 0.00034), hemp, 0.000263, 25))
  }
}
function plates(f, o, at) {
  const white = o.type === 3
  const paint = white ? 0xd1c6b7 : blend(o.dark, o.mid, 0.425)
  const brass = rgb(o.gold, 0.918)
  const cap = white ? porcelain : chased
  for (let i = 0; i < 4; i++) {
    const k = i - 1.5
    const target = Math.asin(k * 0.476)
    const shield = (u, v, h = 0) => {
      const x = u * 2 - 1,
        sinV = sin(v * PI)
      const width = (0.127 + 0.134 * abs(target) * 0.409) * (0.826 + 0.36 * sinV)
      const a = PI + target * (0.592 + 0.416 * v) + x * width
      const t = 0.518 + 0.4 * v - 0.012 * abs(k) + 0.036 * (1 - v * 2) * x * x
      const height = 0.0019 + 0.00153 * (1 - x * x) + 0.00124 * sinV - 0.0014 * peak(v - 1, 0.072)
      return at(a, t, height + h)
    }
    f.appearance(cap, white ? 0.179 : 0.512)
    f.patch(
      11,
      15,
      (u, v) => ({
        p: shield(u, v),
        uv: [u * 0.32 + i * 0.316, 1 - v],
        c: rgb(paint, 0.761 + 0.237 * v + 0.047 * sin(PI * u))
      }),
      paint
    )
    f.appearance(leather)
    for (const u of [0, 1]) {
      raised(
        f,
        (x) => shield(x, u),
        (x) => shield(x, u, -0.004),
        o.ink,
        11
      )
      raised(
        f,
        (x) => shield(u, x),
        (x) => shield(u, x, -0.0023),
        o.ink,
        15
      )
    }
    f.appearance(metal, 0.846)
    for (const u of [0, 1]) {
      border(f, (t) => shield(u, t, 0.000153), 0.000639, brass, 17, 6)
      border(f, (t) => shield(t, u, 0.000153), 0.000562, brass, 12, 6)
    }
    f.ball(shield(0.5, 0.696, 0.000063), 0.00163, brass, 10, 6)
    f.closework(1, () => {
      for (const s of [-1, 1]) {
        const arc = curveAt([
          [0.5 + s * 0.303, 0.296, 0],
          [0.5 + s * 0.158, 0.422, 0],
          [0.5 + s * 0.272, 0.535, 0],
          [0.5, 0.592, 0]
        ])
        border(
          f,
          (t) => {
            const [u, v] = arc(t)
            return shield(u, v, 0.000284)
          },
          [0.000241, 0.000429, 0.000243],
          o.gold,
          14
        )
      }
    })
  }
  return paint
}
function clasp(f, o, at, paint) {
  const y = 0.539
  const brass = blend(o.gold, 0x894328, 0.198)
  // Four chased leaves are joined to the collar. The cusp falls
  // between the two middle fingers. A stone is set below the rivets.
  const gate = (q, r = 1, h = 0) => {
    const arc = cos(q) * (0.598 + 0.102 * cos(q * 4) + 0.047 * cos(8 * q)) * r
    return at(PI + arc, y + sin(q) * (0.188 + 0.043 * cos(4 * q)) * r, 0.0062 + 0.0017 * r + h)
  }
  f.appearance(lacquer, 0.514)
  f.patch(56, 9, (u, v) => gate(TAU * u, v), paint, { wrap: true, uvScale: [0.653, 0.342] })
  f.patch(56, 2, (u, v) => gate(TAU * u, 1, -0.00836 * v), rgb(paint, 0.623), { wrap: true })
  f.appearance(metal, 0.819)
  f.tube(
    steps(56, (u) => gate(u * TAU, 1)),
    0.00129,
    brass,
    7,
    { closed: true }
  )
  f.tube(
    steps(56, (u) => gate(u * TAU, 0.871, 0.0004)),
    0.000551,
    o.gold,
    5,
    { closed: true }
  )
  const centre = gate(0, 0, 0.0011)
  f.closework(2, () => {
    for (let i = 0; i < 4; i++) {
      const q = (i * PI) / 2
      for (const s of [-1, 1]) {
        const leaf = (u, v, h) => {
          const angle = q + s * (0.032 + 0.177 * u + 0.447 * (1 - v))
          const r = 0.366 + 0.393 * v - 0.111 * (u - 0.5) ** 2
          return gate(angle, r, 0.00057 + 0.00106 * sin(u * PI) + h)
        }
        f.appearance(metal, 0.738)
        f.patch(6, 11, (u, v) => leaf(u, v, 0), brass, { uvScale: [0.047, 0.119] })
        f.closework(1, () => {
          border(f, (t) => leaf(0.58, t, 0.00007), 0.000277, o.glint, 11, 5)
          const path = curveAt([
            [0.087, 0.549, 0],
            [0.298, 0.771, 0],
            [0.648, 0.698, 0],
            [0.736, 0.54, 0],
            [0.527, 0.466, 0]
          ])
          border(
            f,
            (t) => {
              const [a, r] = path(t)
              return gate(q + a * s, r, 0.00078)
            },
            [0.000486, 0.000391, 0.000201],
            o.gold,
            14,
            5
          )
        })
      }
      f.appearance(metal, 0.904)
      f.ball(gate(q, 0.768, 0.000451), 0.00159, brass, 10, 5)
    }
  })
  const gems = [0x218476, 0xb63822, 0x4a8e9f, 0xcb5372]
  cabochon(f, centre, [0.0086, 0.0119, 0.00463], gems[o.type], {
    normal: [0, 0.069, -1],
    sides: 23,
    cut: o.type === 2,
    claws: 4,
    rim: o.gold
  })
}
export function gauntlet(f, o, pose) {
  const at = pattern(pose)
  f.appearance(leather)
  f.patch(
    56,
    40,
    (u, v) => {
      const a = TAU * (u - 0.5)
      return { p: at(a, v), c: rgb(o.glove, 0.917 + 0.143 * peak(v - 0.57, 0.293) + 0.054 * cos(a)) }
    },
    o.glove,
    { wrap: true, reverse: true, uvScale: [0.977, 0.521] }
  )
  for (const t of [0, 1]) {
    const p = at(0, t)
    raised(
      f,
      (u) => at(TAU * u, t),
      () => [0, p[1], 0.00116],
      o.glove,
      56
    )
  }
  seam(f, o, at)
  suede(f, o, at)
  const paint = plates(f, o, at)
  clasp(f, o, at, paint)
}
