import * as T from 'three'
import { Form, curve, steps } from '../../core/form.js'
import { site } from '../terrain.js'
import {
  TAU,
  cos,
  sin,
  max,
  min,
  add,
  mul,
  unit,
  lerp,
  mix,
  sub,
  rgb,
  blend,
  polar,
  rng
} from '../../core/forge.js'
import { surround } from '../../render/indirect.js'
import { buildings } from './architecture.js'
import { landCaster } from '../../render/sunlight.js'

const lacquer = 0x892f1b,
  vermilion = 0xbc4522,
  dark = 0x33201d,
  beam = 0x5f3022,
  white = 0xc8ae8c
const slate = 0x273739,
  brass = 0xb7864a,
  copper = 0x755034,
  rose = 0xd73b19,
  jade = 0x22443e,
  leaf = 0x427869
const height = (p, y) => [p[0], p[1] + y, p[2]]

export function frame(x, d, y, yaw = 0) {
  const ca = cos(yaw),
    sa = sin(yaw)
  return (u, v, w = 0) => site(x + u * ca + w * sa, d + u * sa - w * ca, y + v)
}

export function offerLamp(f, p, r = 0.083, chain = 0.224, shade = 0xfe671c) {
  f.appearance(1).rod(p, height(p, -chain), 0.005, 0.005, beam, 5)
  const base = height(p, -chain - r * 1.14)
  f.appearance(0, 0.51)
  for (let s of [-1, 1]) {
    f.rod(height(base, 0.923 * s * r), height(base, 1.13 * s * r), r * 0.614, r * 0.431, copper, 10, true)
    f.rod(height(base, 1.106 * s * r), height(base, 1.143 * s * r), r * 0.619, r * 0.562, brass, 10)
  }
  const color = rgb(shade)
  f.appearance(5, 0.044, 1.942)
  const point = (a, t) => {
    const h = 2 * t - 1,
      angle = a * TAU
    return add(base, polar(angle, r * (1 - 0.501 * h * h), h * r))
  }
  f.patch(14, 9, (a, t) => ({ p: point(a, t), uv: [a, t] }), color, { wrap: true })
  f.appearance(1)
  for (let j of [0, 1]) {
    f.tube(
      steps(14, (a) => point(a, j === 0 ? 0.092 : 0.92)),
      r * 0.052,
      copper,
      5,
      { closed: true }
    )
  }
  ;(f.lights ??= []).push(new T.Vector4(...base, r))
  f.appearance(0, 0.18)
  f.rod(height(base, -1.12 * r), height(base, -1.402 * r), r * 0.087, r * 0.124, brass, 6)
  f.rod(height(base, -1.396 * r), height(base, -2.277 * r), r * 0.061, r * 0.134, rose, 6)
  return base
}

function bell(f, p, size) {
  f.appearance(0, 0.653)
  const base = height(p, -size * 1.76)
  f.rod(p, base, 0.006, 0.006, brass, 5)
  f.turn(
    base,
    [
      [-0.44, 0.49],
      [-0.32, 0.495],
      [-0.27, 0.405],
      [0.147, 0.266],
      [0.247, 0.108],
      [0.298, 0]
    ].map(([y, r]) => [y * size, r * size]),
    brass,
    8
  )
  f.rod(height(base, -size * 0.406), height(base, -size * 1.28), 0.004, 0.004, dark, 4)
  f.ball(height(base, -size * 1.35), 0.14 * size, copper, 6, 4)
}

// The ridge, four curved roof planes, rolled tile ends, underside and eave
// brackets are separate surfaces. Their corners meet on a common spline.
export function tiledRoof(f, A, y, w, d, rise, lift, bright = false) {
  const long = Math.max(0.012, w - d * 0.731)
  const roof = bright ? 0x30484b : slate
  for (let face = 0; face < 4; face++) {
    const side = face % 2 !== 0,
      s = face < 2 ? 1 : -1
    const loc = (u, t, extra = 0) => {
      const b = 2 * u - 1
      const edgeX = long + (w - long) * t
      const x = side ? s * edgeX : b * edgeX
      const z = side ? b * d * t : d * s * t
      const sweep = side ? Math.abs(b) * t : (Math.abs(b) * edgeX) / w
      const h = rise * (1 - t) ** 1.963 + lift * sweep ** 4.21 * t + 0.057 * (1 - t)
      return A(x, y + h + extra, z)
    }
    const courses = Math.floor((2 * (side ? d : w)) / 0.103)
    const gutter = steps(18, (t) => loc(t, 1))
    f.appearance(2, 0.086)
    f.patch(
      20,
      9,
      (u, v) => ({
        p: loc(u, v),
        uv: [u * courses + taper(v), v * 11],
        c: rgb(roof, 0.637 + v * 0.41 + 0.116 * cos(u * 6.28 * 4))
      }),
      roof
    )
    function taper(t) {
      return side ? 0.21 * t : 0
    }
    f.appearance(1)
    f.patch(16, 4, (u, v) => loc(u, v, -0.086), dark)
    f.patch(20, 1, (u, v) => loc(u, 1, -0.093 * v), vermilion)
    f.tube(gutter, 0.022, slate, 6)
    f.tube(
      steps(18, (t) => loc(t, 1, -0.084)),
      0.021,
      bright ? vermilion : beam,
      6
    )
    f.appearance(0, 0.41)
    f.tube(
      steps(18, (t) => loc(t, 1, -0.046)),
      0.013,
      brass,
      5
    )
    for (let i = 1; i < courses; i++) {
      const u = i / courses
      const a = loc(u, 1, 0.017)
      const axis = unit(sub(a, loc(u, 0.911, 0.017)))
      f.appearance(0, 0.14)
      f.rod(
        add(a, mul(axis, -0.041)),
        add(a, mul(axis, 0.038)),
        0.025,
        0.027,
        i % 8 === 0 ? brass : slate,
        6,
        true
      )
      if (i % 3 === 0) {
        f.appearance(2, 0.081)
        f.tube(
          steps(6, (t) => loc(u, 0.07 + t * 0.91, 0.019)),
          0.014,
          slate,
          5
        )
      }
      f.appearance(1)
      if (i % 2 === 1) f.beam(loc(u, 0.61, -0.1), loc(u, 0.982, -0.11), 0.019, beam, 0.028)
    }
    if (!side)
      for (let u of [0, 1]) {
        f.appearance(0, 0.124)
        const ridge = steps(12, (t) => loc(u, t, 0.031))
        const end = ridge.at(-1),
          axis = unit(sub(end, ridge.at(-2)))
        f.tube(
          [...ridge, add(end, mul(axis, 0.124)), add(add(end, mul(axis, 0.166)), [0, 0.092, 0])],
          (t) => 0.031 + 0.031 * t * t,
          slate,
          8
        )
        f.tube(
          ridge.map((p) => height(p, 0.042)),
          0.013,
          brass,
          6
        )
        for (let j = 0; j < 3; j++) {
          const foot = loc(u, 0.755 + j * 0.082, 0.061)
          const neck = add(foot, mul(axis, 0.042))
          f.rod(foot, height(neck, 0.061), 0.029, 0.016, brass, 5)
        }
        bell(f, loc(u, 0.991, -0.09), 0.071)
      }
  }
  const y0 = y + rise + 0.06
  f.appearance(0, 0.22)
  f.batten(A(-long, y0), A(long, y0), 0.044, slate, 0.041)
  for (let s of [-1, 1]) {
    const p = A(s * long, y0)
    f.stroke(
      [
        A(s * (long - 0.093), y0),
        height(p, 0.052),
        A(s * (long + 0.07), y0 + 0.173),
        A(s * (long + 0.041), y0 + 0.21)
      ],
      [0.048, 0.054, 0.021, 0.004],
      brass,
      7,
      3
    )
  }
}

export function hall(f, A, width, depth, floors, seed = 813, storm = false) {
  const r = rng(seed)
  const w = width * 0.5,
    d = depth * 0.5,
    step = 0.985,
    bays = width > 2.4 ? 5 : 3
  for (let k = 0; k < floors; k++) {
    const y = k * step,
      h = k === 0 ? 0.793 : 0.744,
      x = w - k * 0.091,
      z = d - k * 0.045
    f.appearance(1)
    for (let side = 0; side < 4; side++) {
      const odd = side % 2,
        s = side > 1 ? -1 : 1
      const count = odd ? 3 : bays
      const W = odd ? z : x,
        D = odd ? x : z
      const at = (u, b, e = 0) => (odd ? A(s * (D + e), b + y, u * W) : A(u * W, b + y, s * (D + e)))
      f.appearance(1)
      for (let j = 0; j <= count; j++) {
        const a = (j * 2) / count - 1,
          b = ((j + 1) * 2) / count - 1
        if (j !== count && k === 0) {
          f.batten(at(a, -0.063, 0.21), at(b, -0.063, 0.21), 0.067, beam, 0.263)
          f.batten(at(a, -0.147, 0.41), at(b, -0.147, 0.41), 0.044, lacquer, 0.097)
        }
        f.appearance(1)
        f.rod(at(a, -0.017), at(a, h + 0.088), 0.046, 0.039, lacquer, 8)
        f.rod(at(a, 0.007), at(a, 0.088), 0.059, 0.053, 0x67635a, 8)
        f.beam(at(a, h - 0.089, -0.034), at(a, h - 0.089, 0.261), 0.032, jade, 0.063)
        f.beam(at(a, h - 0.066, 0.088), at(a, h + 0.074, 0.284), 0.025, leaf, 0.033)
        f.beam(at(a - 0.046, h - 0.062, 0.094), at(a + 0.046, h - 0.062, 0.094), 0.027, brass)
        if (j === count) continue
        f.beam(at(a, h - 0.146), at(b, h - 0.146), 0.049, beam, 0.043)
        f.beam(at(a, h - 0.072), at(b, h - 0.072), 0.026, brass, 0.03)
        f.beam(at(a, h + 0.023), at(b, h + 0.023), 0.078, vermilion, 0.083)
        f.beam(at(a, 0.075), at(b, 0.075), 0.057, lacquer)
        f.beam(at(a, 0.17), at(b, 0.17), 0.024, dark)
        const lit = r()
        if (lit > 0.31 || j === Math.floor(count / 2)) {
          f.appearance(3, 0.0, 0.27 + 0.887 * lit)
          f.patch(
            1,
            1,
            (u, v) => ({ p: at(mix(a, b, u), mix(0.125, h - 0.154, v), -0.023), uv: [u * 2, v] }),
            0xf8ab47
          )
          f.appearance(1)
          for (let t of [0.33, 0.667])
            f.batten(at(mix(a, b, t), 0.136, 0.007), at(mix(a, b, t), h - 0.193, 0.007), 0.012, dark)
        } else {
          f.appearance(0)
          f.quad(
            at(a, 0.09, -0.032),
            at(b, 0.09, -0.032),
            at(b, h + 0.02, -0.032),
            at(a, h + 0.02, -0.032),
            storm ? 0x87503a : white
          )
        }
        if (!odd && s === 1 && (j % 2 === 0 || count === 3)) {
          offerLamp(f, at(mix(a, b, 0.5), h, 0.252), 0.088 + r() * 0.023, 0.139 + r() * 0.045)
        }
        if (k === 0) {
          f.appearance(1)
          f.beam(at(a, 0.0, 0.42), at(a, 0.36, 0.42), 0.029, lacquer)
          f.beam(at(a, 0.324, 0.42), at(b, 0.324, 0.42), 0.025, vermilion)
          f.beam(at(a, 0.104, 0.42), at(b, 0.104, 0.42), 0.016, beam)
          for (let l = 1; l < 4; l++)
            f.beam(at(mix(a, b, l / 4), 0.082, 0.42), at(mix(a, b, l / 4), 0.321, 0.42), 0.013, beam)
        }
      }
    }
    tiledRoof(
      f,
      A,
      y + h + 0.183,
      x + 0.468,
      z + 0.448,
      k + 1 === floors ? 0.427 : 0.24,
      k + 1 === floors ? 0.352 : 0.185
    )
  }
}
// Curved balcony and mountain road. The struts terminate inside the rock
// wall and reach underneath the outer stringer in pairs.
function gallery(f, points, width, east = false) {
  const walk = curve(points, 6),
    r = rng(2409)
  const pt = (i, x, y) => {
    const p = walk[i]
    const direction = unit(sub(walk[min(i + 1, walk.length - 1)], walk[max(0, i - 1)]))
    return add(p, [x * direction[2] * width, y, -direction[0] * width * x])
  }
  for (let i = 0; i < walk.length; i++) {
    f.appearance(1)
    if (i % 3 === 0) {
      const [x, y, z] = walk[i]
      const u = (x + 0.5) * 0.902 + z * 0.431,
        d = (x + 0.5) * 0.431 - z * 0.902
      const rock = site(east ? u + 1.019 : 7.08, d + (east ? 2.57 : 0.18), y)
      const tip = pt(i, 1.32, -0.126)
      const root = height(rock, -1.419),
        outside = pt(i, 1.04, -0.18)
      f.batten(height(rock, -0.147), tip, 0.057, beam)
      f.batten(root, outside, 0.066, beam)
      const braceEnd = lerp(root, outside, 0.518)
      f.batten(braceEnd, height(braceEnd, y - 0.16 - braceEnd[1]), 0.048, dark)
      f.batten(lerp(height(rock, -0.147), tip, 0.792), lerp(root, outside, 0.738), 0.04, beam)
      if (i % 9 === 0) {
        const leg = pt(i, 0.972, -0.175)
        f.batten(leg, [leg[0], -0.567, leg[2]], 0.061, dark)
        f.batten(height(leg, -0.838), pt(i, -1.012, -0.188), 0.056, beam)
        f.appearance(4)
        f.turn(
          [leg[0], 0, leg[2]],
          [
            [-0.4, 0.123],
            [0.008, 0.111],
            [0.082, 0.129],
            [0.139, 0.111],
            [0.171, 0.096]
          ],
          0x6a706f,
          8
        )
      }
      f.appearance(1)
    }
    if (i === walk.length - 1) break
    f.beam(pt(i, 0, -0.035), pt(i + 1, 0, -0.035), 0.038, 0x795036, width * 1.073)
    for (let d of [-1, 1]) {
      f.beam(pt(i, d, -0.12), pt(i + 1, d, -0.12), 0.061, beam)
      f.beam(pt(i, d, 0.045), pt(i + 1, d, 0.045), 0.033, lacquer)
      f.beam(pt(i, d, 0.36), pt(i + 1, d, 0.36), 0.028, vermilion)
      f.beam(pt(i, d, 0.015), pt(i, d, 0.409), 0.032, lacquer)
      f.beam(pt(i, d, 0.152), pt(i + 1, d, 0.152), 0.016, dark)
      if (i % 6 === 0 && d === 1) {
        f.batten(pt(i, d, 0.374), pt(i, d, 0.94), 0.033, beam)
        f.beam(pt(i, 0.873, 0.907), pt(i, 1.943, 0.942), 0.021, beam)
        offerLamp(f, pt(i, 1.812, 0.936), 0.085, 0.102 + r() * 0.069)
      }
    }
  }
}

export function suspension(f, l, r, dip, half = 0.391) {
  const length = Math.hypot(...sub(l, r)),
    dir = unit(sub(r, l)),
    n = Math.ceil(length / 0.192)
  const rng1 = rng(2091)
  const point = (a, s = 0, y = 0) =>
    add(lerp(l, r, a), [s * dir[2] * half, y - dip * 4 * a * (1 - a), -s * dir[0] * half])
  for (let side of [-1, 1]) {
    f.appearance(1)
    f.tube(
      steps(n, (t) => point(t, side, -0.093)),
      0.04,
      dark,
      6
    )
    f.tube(
      steps(n, (t) => point(t, side, 0.44 + 0.295 * (t - 0.5) ** 2)),
      0.025,
      beam,
      6
    )
    for (let k = 0; k <= n; k++) {
      const a = k / n
      const drop = k % 5 === 0
      f.rod(
        point(a, side, -0.085),
        point(a, side, 0.457 + 0.295 * (a - 0.5) ** 2),
        drop ? 0.026 : 0.009,
        drop ? 0.026 : 0.009,
        drop ? beam : 0x857450,
        5
      )
      if (k % 11 === 0 && k > 0 && k < n - 2 && side > 0) {
        f.rod(point(a, side, 0.406), point(a, side, 0.84), 0.017, 0.018, lacquer, 6)
        f.rod(point(a, side, 0.806), point(a, side * 1.44, 0.87), 0.014, 0.016, beam, 5)
        offerLamp(f, point(a, side * 1.44, 0.86), 0.066, 0.086)
      }
    }
  }
  f.appearance(1)
  for (let j = 0; j < n; j++) {
    const a = (j + 0.5) / n,
      w = 1.024 + rng1() * 0.134
    f.beam(
      point(a, -w, 0),
      point(a, w, 0.024 * (rng1() - 0.5)),
      0.027,
      blend(dark, 0x916239, rng1() * 0.83),
      (length / n) * 0.46
    )
  }
}
export function precipiceInn(ctx, parent) {
  const f = new Form()
  const lodge = frame(6.089, 13.594, 2.43, -0.38)
  hall(f, lodge, 2.726, 1.28, 2, 7213, true)
  f.appearance(1)
  for (let j = 0; j < 7; j++) {
    const t = (j / 6 - 0.5) * 2.761
    f.batten(lodge(t, -0.121, 1.096), lodge(t, -3.295, 1.096), 0.075, dark)
    f.batten(lodge(t, -0.179, 1.216), lodge(t, -0.179, -0.963), 0.086, lacquer)
    f.batten(lodge(t, -0.26, 1.108), lodge(t, -1.926, -1.122), 0.065, beam)
    if (j < 6) {
      f.beam(lodge(t, -0.717, 1.12), lodge(t + 0.46, -0.717, 1.12), 0.042, dark)
      f.beam(lodge(t, -0.273, 1.082), lodge(t + 0.46, -0.791, 1.082), 0.034, beam)
      f.beam(lodge(t, -0.778, 1.082), lodge(t + 0.46, -0.264, 1.082), 0.034, beam)
    }
  }
  const path = [
    lodge(-1.42, 0, 0.768),
    site(4.132, 14.96, 2.48),
    site(4.568, 16.497, 2.692),
    site(4.604, 18.486, 2.883),
    site(4.273, 20.217, 3.174),
    site(3.238, 21.676, 3.387),
    site(3.869, 22.837, 3.42)
  ]
  gallery(f, path, 0.339)
  gallery(
    f,
    [lodge(1.08, 0, 0.916), site(7.324, 11.14, 2.38), site(8.74, 10.633, 1.886), site(9.81, 10.28, 1.681)],
    0.348,
    true
  )
  suspension(f, site(-3.714, 20.69, 3.709), site(3.862, 22.45, 3.45), 0.527, 0.25)
  const m = f.make(parent, buildings(ctx, f.lights))
  m.name = '惊雷栈'
  m.layers.enable(2)
  m.layers.enable(landCaster)
  surround([m], frame(3.12, 16.457, 2.4), [15.6, 6.8, 14.2], 0.094, 0.792)
  return lodge
}
