import {
  PI,
  TAU,
  sin,
  cos,
  abs,
  max,
  min,
  ramp,
  mix,
  unit,
  sub,
  blend,
  rgb,
  cross,
  clamp
} from '../core/forge.js'
import { curveAt, steps, point } from '../core/form.js'
import { peak, profile, border, stitch } from './costume/tailor.js'
import { skin, leather, cord, metal } from './costume/wardrobe.js'
import { hiltAngle } from './grip.js'

// s runs along the three phalanges. A transported frame keeps the nail
// on the back of the finger in every pose, even after it folds into the
// palm. The nail bed, wrinkles and the upper glove all use this section.
export function phalanges(knuckles, r, thumb, pose) {
  const spine = curveAt(knuckles)
  const pos = (s) => spine(s / 3)
  const end = pos(3)
  const dir = unit(sub(end, pos(2.997)))
  const normal =
    pose === 0 ? [0.79, -0.681, -0.446] : pose === 3 ? [0.238, -0.532, 0.791] : [0.512, -0.246, 0.86]
  let transverse = thumb
    ? unit(cross(normal, dir))
    : pose === 3
      ? [cos(hiltAngle), sin(hiltAngle), 0]
      : [1, 0, 0]
  const centres = []
  const count = 36
  let distance = 0,
    last = null
  for (let j = count; j >= 0; j--) {
    const s = (j / count) * 3
    const p = pos(s)
    const tangent = unit(sub(pos(s + 0.0039), pos(s - 0.0039)))
    const pad = unit(cross(transverse, tangent))
    transverse = unit(cross(tangent, pad))
    if (last) distance += Math.hypot(...sub(p, last))
    centres.push([...p, ...transverse, ...pad, distance])
    last = p
  }
  const frame = profile(centres.reverse())
  const length = Math.hypot(...sub(knuckles[3], knuckles[2]))
  const tipSize = 0.847 * r
  const along = (s) => {
    const a = frame(s / 3)
    const cap = clamp((s - 3) / 0.361)
    const angle = cap * PI * 0.5
    const gain = tipSize * sin(angle)
    const p = point(a, dir, gain)
    return {
      p,
      x: a.slice(3, 6),
      z: a.slice(6, 9),
      distance: distance - a[9] + gain,
      round: max(0.004, cos(angle))
    }
  }
  function field(a, s, h = 0, glove = false) {
    const { p, x, z, round } = along(s)
    const side = sin(a),
      back = cos(a)
    const outer = max(0, back),
      inside = max(0, -back)
    const knuckle = peak(s - 1, 0.215),
      joint = peak(s - 2, 0.188)
    const pad = peak(s - 2.738, 0.369)
    const print = peak(s - 2.819, 0.34)
    const wrinkle =
      peak(s - 1.967 - 0.047 * side ** 2, 0.028) + 0.53 * peak(s - 2.089 - 0.043 * side ** 2, 0.021)
    const fold = (outer ** 4 + inside ** 3) * 0.047 * wrinkle
    const breadth = 1.014 - 0.14 * clamp(s / 2.562) + 0.069 * knuckle + 0.051 * joint + 0.011 * pad
    const width = r * (breadth - fold)
    const mass =
      r *
      (0.988 -
        0.161 * clamp(s / 2.194) +
        0.147 * knuckle +
        0.084 * joint +
        (0.061 + 0.147 * pad) * inside +
        0.087 * print * inside -
        0.063 * pad * outer -
        fold)
    // The leather compresses at a shared seam between two fingers.
    const fitted = thumb ? 1 : 1 - (pose === 0 ? 0.072 : 0.199) * side ** 4 * (1 - ramp(1.07, 1.44, s))
    const relief = (width * (1 + 0.028 * back * back) + h) * side * fitted
    const height = -(mass * (1 - 0.052 * outer ** 3) + h) * back
    return point(p, x, round * relief, z, round * height)
  }
  return { at: field, along, length, r, tipSize, thumb }
}
function nailPlate(f, o, digit) {
  const { at, r, length, thumb } = digit
  const width = thumb ? 0.737 : 0.71
  const rise = min(0.895, ((thumb ? 1.067 : 1.164) * r) / length)
  const nail = (u, v, h = 0) => {
    const l = u * 2 - 1
    const sides = 0.723 + 0.277 * max(0, sin(v * PI)) ** 0.487
    const a = Math.asin(width * l * sides)
    const crown = 0.029 + 0.051 * (1 - l * l)
    const start = 3 - rise * (1 - 0.151 * l * l)
    const end = 3.138 - 0.052 * l * l
    const s = mix(start, end, v)
    const ledge = r * (0.014 + crown * sin(v * PI) + 0.044 * v + 0.021 * (1 - l * l)) + h
    return at(a, s, ledge)
  }
  const tint = blend(o.skin, 0xd18771, 0.457)
  f.appearance(skin, 0.091, -2)
  f.patch(
    17,
    13,
    (u, v) => {
      const a = 2 * u - 1
      const w = 0.212 + 0.141 * abs(a) + 0.096 * peak(v - 0.061, 0.081)
      const c = blend(tint, 0xffdfbc, w)
      return { p: nail(u, v), c, uv: [u, v] }
    },
    tint
  )
  f.closework(1, () => {
    f.appearance(skin, 0.014, -1)
    const pale = blend(tint, 0xffcfaa, 0.43)
    const shade = blend(o.skin, 0xab4239, 0.341)
    for (const u of [0, 1]) {
      f.patch(2, 13, (x, v) => nail(u, v, -r * 0.094 * x), shade, { uvScale: [0.026, 0.53] })
      border(f, (t) => nail(u, t, r * 0.014), [r * 0.014, r * 0.044, r * 0.03, r * 0.008], shade, 13, 5)
    }
    border(f, (t) => nail(t, 0.019, r * 0.014), [r * 0.011, r * 0.037, r * 0.034, r * 0.011], pale, 17, 5)
    f.appearance(skin, 0.069, -2)
    f.patch(17, 3, (u, v) => nail(u, 1, -v * r * 0.115), 0xe9b390, {
      uvOrigin: [0, 0.905],
      uvScale: [1, 0.078]
    })
  })
}
function folds(f, c, digit) {
  const { at, r, thumb } = digit
  for (const front of [true, false]) {
    const pigment = front ? blend(c, 0x863528, 0.471) : blend(c, 0x83382e, 0.263)
    const q = front ? PI : 0
    const sign = front ? 1 : -1
    f.closework(1, () => {
      for (let i = 0; i < 3; i++) {
        const t = (i - 1) * 0.113 + 2.01
        const span = (i === 1 ? 1.81 : 1.317) * (thumb ? 0.874 : 1)
        const crease = (u, v) => {
          const x = (u - 0.5) * span
          const grin = sign * 0.071 * (1 - cos(x * 1.86))
          const s = t + grin + 0.025 * (v - 0.5) * sin(PI * u) + 0.0091 * sin(x * 8 + i)
          return at(q + x, s, r * (0.0091 + 0.0064 * v))
        }
        f.appearance(skin, 0.0, -1)
        f.patch(16, 2, (u, v) => ({ p: crease(u, v), c: rgb(pigment, 0.813 + 0.211 * v) }), pigment, {
          uvScale: [0.37, 0.041]
        })
        border(f, (u) => crease(u, 0.079), [0.000026, 0.000117, 0.00002], c, 16, 4)
      }
    })
  }
}
export const fingerSurface = { around: 24, along: 43 }
export function finger(f, o, knuckles, r, thumb, pose, index) {
  const shape = phalanges(knuckles, r, thumb, pose)
  const { at } = shape
  const complexion = blend(o.skin, 0xc48b71, 0.231)
  f.appearance(skin, 0, -1)
  // More sections at the distal joint and nail. Knuckles retain a subtle
  // flush and the sides of the fingers darken where they touch.
  const section = profile([
    [0.0],
    [0.594],
    [1.07],
    [1.468],
    [1.768],
    [1.955],
    [2.093],
    [2.321],
    [2.544],
    [2.806],
    [3],
    [3.12],
    [3.241],
    [3.316],
    [3.361]
  ])
  f.patch(
    fingerSurface.around,
    fingerSurface.along,
    (u, v) => {
      const a = (u - 0.5) * TAU,
        s = section(v)[0]
      const exposed = ramp(thumb ? 0.887 : 1.164, thumb ? 1.38 : 1.581, s)
      const ruby = 0.037 + 0.141 * peak(s - 2, 0.173) + 0.114 * peak(s - 3.173, 0.326)
      const pad = max(0, -cos(a)) * peak(s - 2.719, 0.511)
      const touch = abs(sin(a)) ** 3
      const tone = blend(complexion, 0xb5483d, ruby)
      const ao = (0.76 + 0.24 * exposed) * (1 - 0.116 * touch + 0.06 * pad)
      return { p: at(a, s), c: rgb(tone, ao), uv: [u, s / 3.361] }
    },
    complexion,
    { wrap: true }
  )
  nailPlate(f, o, shape)
  folds(f, complexion, shape)
  cuff(f, o, shape, index)
}
// Bound in dark hide, each opening has a turned lip, waxed lining, and
// a small overlapping plate over the extensor side of the first joint.
function cuff(f, o, d, index) {
  const { at, r, thumb } = d
  const gilt = blend(o.gold, 0x926140, 0.403)
  const hide = blend(o.glove, 0x523229, 0.196)
  const wax = blend(o.glove, 0x75351c, 0.599)
  const lip = (a) => (thumb ? 0.92 : 1.149) + 0.093 * cos(a) - 0.034 * abs(sin(a))
  const sleeve = (a, u, h = 0) => {
    const back = max(0, cos(a))
    const seam = peak(abs(a) - 1.193, 0.122)
    const fold = sin(22.81 * u - 0.773 * cos(a * 3 + 0.476 * index)) * peak(u - 0.743, 0.234)
    const high = 0.151 + 0.023 * fold + 0.022 * seam + 0.053 * peak(u - 0.968, 0.041)
    const cover = 0.058 * back ** 3 + 0.095 * peak(u, 0.417)
    return at(a, lip(a) * u, r * (high + cover) + h)
  }
  f.appearance(leather)
  f.patch(
    26,
    15,
    (u, v) => {
      const a = (u - 0.5) * TAU
      return { p: sleeve(a, v), c: rgb(hide, 0.846 + 0.168 * v + 0.119 * cos(a)) }
    },
    hide,
    { wrap: true, uvScale: [0.184, 0.096] }
  )
  f.appearance(cord)
  f.patch(26, 4, (u, v) => sleeve((u - 0.5) * TAU, 0.931 + 0.07 * v, r * 0.024), wax, {
    wrap: true,
    uvScale: [0.129, 0.041]
  })
  f.patch(26, 2, (u, v) => sleeve((u - 0.5) * TAU, 1, r * (0.022 - 0.244 * v)), rgb(wax, 0.721), {
    wrap: true,
    uvScale: [0.129, 0.028]
  })
  f.appearance(metal, 0.627)
  f.patch(26, 2, (u, v) => sleeve((u - 0.5) * TAU, 0.923 + 0.022 * v, r * 0.034), gilt, {
    wrap: true,
    uvScale: [0.147, 0.019]
  })
  const top = (u, v, h = 0) => {
    const s = sin(PI * (0.094 + 0.743 * v))
    const w = 2 * u - 1
    const a = w * (0.44 + 0.407 * s)
    const t = 0.102 + 0.684 * v + 0.076 * abs(w) ** 1.24 * (1.13 - 2 * v)
    const rise = r * (0.064 + 0.102 * (1 - w * w) + 0.039 * s)
    return sleeve(a, t, rise + h)
  }
  f.appearance(leather)
  f.patch(10, 10, (u, v) => top(u, v), blend(o.glove, o.mid, 0.278), { uvScale: [0.065, 0.061] })
  f.closework(2, () => {
    for (let side = 0; side < 2; side++) {
      f.patch(1, 10, (u, v) => top(side, v, -u * r * 0.127), o.ink)
      f.patch(10, 1, (u, v) => top(u, side, -v * r * 0.261), o.ink)
    }
    f.appearance(metal, 0.848)
    const edge = [r * 0.011, r * 0.041, r * 0.041, r * 0.009]
    for (const x of [-1, 1]) {
      border(f, (t) => top(0.5 + x * 0.491, t), edge, gilt, 12, 5)
      border(f, (t) => top(t, x === 1 ? 1 : 0), edge, gilt, 10, 5)
    }
    f.ball(top(0.5, 0.69), r * 0.137, gilt, 10, 6)
  })
  f.closework(1, () => {
    for (const x of [-1, 1]) {
      f.appearance(metal, 0.807)
      border(
        f,
        (t) => top(0.5 + x * (0.337 - 0.199 * t), 0.347 + 0.342 * t - 0.071 * sin(PI * t), 0.00012),
        [0.000051, 0.000337, 0.000204],
        gilt,
        8,
        5
      )
      f.appearance(cord)
      border(f, (t) => sleeve(1.211 * x, 0.041 + 0.844 * t, r * 0.009), r * 0.045, wax, 14, 5)
      stitch(f, (t) => sleeve(x * 1.034, 0.108 + 0.737 * t, r * 0.016), 0xac865b, 0.000193, 7)
    }
    const seam = (a) => sleeve((a - 0.5) * TAU, 0.998, r * 0.013)
    f.appearance(cord)
    f.tube(steps(28, seam), r * 0.041, wax, 5, { closed: true })
  })
}
