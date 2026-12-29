import * as T from 'three'
import { PI, add, blend, clamp, expo, max, mix, ramp, rgb, rng, sin } from '../core/forge.js'
import { Model } from '../core/detail.js'
import { steps } from '../core/form.js'
import { peak } from './costume/tailor.js'
import { eye, hair, complexion as skin } from './costume/wardrobe.js'
import { facial, surfaceTone } from './face.js'

const inner = 0.0157,
  span = 0.0367,
  axis = inner + 0.454 * span,
  iris = 0.00696
const lashes = 0x21171c
// Eye opening in millimetre-scale local coordinates. Both margins meet
// along the same curve. The upper lid covers four fifths of the distance.
export function fissure(u, top, closed = 0) {
  const k = clamp(u)
  const width = max(0, sin(PI * k)) ** 0.842
  const corner = -0.00216 + 0.00617 * k + 0.00067 * width
  const upper = corner + 0.00469 * width * (1.163 - 0.397 * k)
  const lower = corner - 0.00445 * width * (0.841 + 0.325 * k) - 0.000405 * peak(k - 0.108, 0.092) * width
  const meet = mix(lower, upper, 0.194)
  return mix(top ? upper : lower, meet, closed)
}
function cornea(x, y) {
  const u = (x - inner) / span
  const dome = peak(x - axis, 0.0149) * peak(y - 0.0017, 0.0112)
  const canthus = ramp(-0.197, 0.104, u) * (1 - ramp(0.902, 1.18, u))
  return (0.0011 + 0.00674 * dome) * canthus
}
const tone = (o, x, y) => surfaceTone(o.skin, x, y, facial(x, y, true))
function margin(u, top, closed, dz = 0) {
  const x = inner + span * u,
    y = fissure(u, top, closed)
  return [x, y, facial(x, y) + cornea(x, y) + 0.00069 + dz]
}
function lid(f, o, s, upper, closed) {
  const side = ([x, y, z]) => [x * s, y, z]
  const above = upper ? 1 : -1
  const carve = (u, v) => {
    const t = u * 1.561 - 0.264
    const x = inner + span * t,
      h = peak(t - 0.492, 0.524)
    const opening = fissure(t, upper, closed)
    const offset = (upper ? 0.0168 + 0.0079 * closed : 0.0157) * (v * 0.427 + 0.573 * v * v)
    const y = opening + above * offset
    const crease = peak(offset - (0.0029 + 0.00115 * h + 0.0027 * closed), upper ? 0.00084 : 0.00149) * h
    const roll = peak(offset - 0.00137, 0.00131) * h
    const socket = cornea(x, y)
    const fade = (1 - ramp(0.274, 0.996, v)) * ramp(0.0, 0.167, u) * (1 - ramp(0.831, 1, u))
    const skinDepth =
      0.00071 +
      roll * (upper ? 0.00061 : 0.00041) -
      crease * (upper ? 0.000512 : 0.000313) * (1 - 0.81 * closed) +
      0.00043 * closed * peak(offset - 0.005, 0.0043) * h
    const rise = socket + skinDepth
    const z = facial(x, y) + mix(-0.000197, rise, fade)
    const color = tone(o, x, y)
    const line =
      (0.14 * roll + 0.476 * crease) * fade * (upper ? 0.929 : 0.573) * (1 - (upper ? 0.76 : 0.39) * closed)
    const warm = blend(color, 0x8a3623, (0.247 * h + 0.223 * roll) * ramp(0.221, 0.892, fade))
    return { p: [s * x, y, z], c: rgb(warm, 1 + 0.022 * fade - line) }
  }
  f.appearance(skin)
  const offset = f.p.length
  f.patch(72, 31, carve, o.skin)
  // At the join it is the direction of reflected light, more than the
  // position itself, that reveals a separate eyelid. Return gradually to
  // the exact cheek normal as the movable skin meets the facial surface.
  const h = 0.00037
  for (let i = offset; i < f.p.length; i += 3) {
    const x = f.p[i],
      y = f.p[i + 1],
      z = f.p[i + 2]
    const amount = 1 - ramp(0.00019, 0.00142, z - facial(x, y))
    if (amount === 0) continue
    const a = facial(x - h, y) - facial(x + h, y),
      b = facial(x, y - h) - facial(x, y + h)
    const scale = (f.n[i + 2] < 0 ? -1 : 1) / Math.hypot(a, b, 2 * h)
    f.n[i] = mix(f.n[i], a * scale, amount)
    f.n[i + 1] = mix(f.n[i + 1], b * scale, amount)
    f.n[i + 2] = mix(f.n[i + 2], 2 * h * scale, amount)
  }
  const tint = upper ? 0x351f21 : 0x8c4538
  // A wet, thin inner edge above the pink rim.
  f.patch(
    52,
    5,
    (u, v) => {
      const a = margin(u, upper, closed, -0.00076 + 0.00083 * v)
      const w = sin(PI * u)
      a[1] -= above * (1 - v) * 0.00054 * w
      return { p: side(a), c: blend(0xcc7a65, tint, v) }
    },
    tint
  )
  if (!upper) {
    f.appearance(skin, 0.12)
    f.tube(
      steps(40, (k) => side(margin(k, false, closed, 0.00019))),
      [0.00013, 0.000196, 0.000061],
      0xd78d73,
      5
    )
  }
  f.appearance(hair)
  f.tube(
    steps(46, (k) => side(margin(k, upper, closed, 0.00011))),
    upper
      ? [0.00009, 0.00057, 0.00074, 0.00071, 0.00063, 0.00005]
      : [0.00008, 0.000112, 0.00022, 0.00017, 0.00005],
    upper ? lashes : 0x5a3530,
    6
  )
  const r = rng(718 + (upper ? 11 : 19) + s)
  // Lashes grow in small, uneven fans. Roots are almost tangent to the
  // lid margin. A lower lash is thinner, shorter, and often more isolated.
  // Keep the same seed and topology at all three morph weights.
  const tufts = upper ? 21 : 15
  for (let j = 0; j < tufts; j++) {
    const at = 0.071 + (0.889 * (j + 0.93 * r())) / tufts
    const slope = mix(-0.309, 0.596, at) + 0.42 * (r() - 0.5)
    const attitude = (upper ? 0.36 : 0.581) + 0.37 * (r() - 0.5)
    const length =
      (0.00117 + 0.00309 * sin(at * PI) ** 0.738 + 0.00107 * at) * (0.781 + 0.482 * r()) * (upper ? 1 : 0.524)
    const count = upper ? 2 + Math.floor(r() * 4) : 1 + Math.floor(r() * 3)
    for (let k = 0; k < count; k++) {
      const spread = k / (count - 1 || 1) - 0.5
      const u = clamp(at + spread * 0.035 + 0.009 * (r() - 0.45), 0.046, 0.988)
      const a = margin(u, upper, closed, 0.000131)
      const l = length * (0.62 + 0.44 * r()) * (1 - 0.203 * Math.abs(spread))
      const sweep = (slope + 0.168 * spread + 0.118 * (r() - 0.51)) * l
      const outward = (slope + 0.372 * spread + 0.271 * (r() - 0.5)) * l
      const frizz = attitude + 0.262 * (r() - 0.51)
      const b = add(a, [sweep * 0.22, above * (upper ? 0.023 : 0.221) * l, 0.336 * l])
      const c = add(a, [sweep * 0.612, (above * frizz * 0.43 - (upper ? 0.472 * closed : 0)) * l, 0.764 * l])
      const d = add(a, [outward, (above * frizz - (upper ? 0.897 * closed : 0)) * l, 0.954 * l])
      const thick = (0.000071 + 0.000079 * r()) * (upper ? 1 : 0.716)
      const color = blend(upper ? lashes : 0x502623, 0x804e38, 0.251 * r())
      f.tube([side(a), side(b), side(c), side(d)], [thick, thick * 0.771, thick * 0.411, 0.000008], color, 4)
    }
  }
}
function eyeball(f, s) {
  f.appearance(eye)
  f.patch(
    59,
    19,
    (u, v) => {
      const x = inner + span * u,
        y = mix(fissure(u, false), fissure(u, true), v)
      const z = facial(x, y) + cornea(x, y)
      const c = blend(0xc27164, 0xfce7cf, ramp(0.003, 0.124, u) * (1 - ramp(0.711, 1, u)) * 0.93 + 0.041)
      return { p: [s * x, y, z], uv: [(s * (x - axis)) / iris, (y - 0.00246) / iris], c }
    },
    0xe6c1b4
  )
  // The lacrimal caruncle is tucked into the medial canthus.
  f.appearance(skin, 0.043)
  f.patch(
    9,
    5,
    (u, v) => {
      const t = 0.095 * u,
        x = inner + span * t,
        y = mix(fissure(t, false), fissure(t, true), v * (1 - u ** 2))
      return [s * x, y, facial(x, y) + cornea(x, y) + 0.000313 * sin(PI * v)]
    },
    0xb46255
  )
}
function eyebrow(f, s) {
  const r = rng(1372 + 19 * s)
  const shape = (u, v, z = 0) => {
    const q = clamp(u)
    const x = 0.00886 + 0.058 * u
    const ridge = sin(PI * q)
    const y = 0.00988 + 0.01589 * u + 0.00313 * ridge - 0.00302 * ramp(0.729, 1, u) + s * 0.000813 * ridge
    const envelope = (0.42 + 0.62 * ramp(-0.014, 0.151, q)) * (1 - ramp(0.506, 1.028, q))
    const h = y + v * (0.00329 * envelope + 0.00016)
    const lift = (0.00081 + 0.00105 * ridge) * (0.87 - 0.38 * v * v)
    return [x * s, h, facial(x, h) + lift + z]
  }
  f.appearance(hair)
  f.patch(
    52,
    9,
    (u, v) => {
      const k = 2 * v - 1
      const q = u + 0.011 * k * sin(u * 19.3)
      const fade = ramp(0.0, 0.106, u) * (1 - ramp(0.847, 1, u))
      const p = shape(q, k, -0.000073)
      const c = blend(0x6c3b30, 0x20191a, fade * (1 - 0.71 * k * k))
      return { p, c }
    },
    0x34201e
  )
  for (let j = 0; j < 148; j++) {
    const a = r() ** 1.136 * 0.948
    const b = -1.34 + r() * 2.45
    const length = (0.064 + 0.148 * r()) * (1 - 0.421 * a) * (0.311 + 0.689 * ramp(0.0, 0.313, a))
    const curl = (0.816 + 0.347 * r()) * ramp(0.34, 0.021, a) + 0.41 * r()
    const k = mix(b * 0.351 + curl, b * 0.66 - 0.066, ramp(0.0, 0.29, a))
    const rise = 0.000164 + r() * 0.00048
    const points = steps(6, (t) =>
      shape(
        a + length * t - 0.013,
        t < 0.001 ? b : mix(b, k, t) + sin(t * PI) * 0.184,
        rise * sin(t * PI) + 0.000073
      )
    )
    const width = 0.000103 + 0.000132 * r()
    const c = blend(0x130e13, 0x432d24, r() * 0.847)
    f.tube(points, [width * 0.63, width, width * 0.49, 0.000003], c, 4)
  }
}
function eyelids(o, closed) {
  const f = new Model()
  for (let s of [-1, 1]) {
    lid(f, o, s, true, closed)
    lid(f, o, s, false, closed)
  }
  return f.geometry()
}
export function blink(t) {
  const q = t % 12.721
  const at = (start, length) =>
    ramp(start, start + length * 0.384, q) * (1 - ramp(start + length * 0.467, start + length, q))
  return max(at(2.142, 0.171), at(6.827, 0.192), at(7.132, 0.158) * 0.77, at(10.951, 0.201))
}
export function expression(skull, material, o) {
  const fixed = new Model()
  for (let s of [-1, 1]) {
    eyeball(fixed, s)
    eyebrow(fixed, s)
  }
  const neutral = fixed.geometry(),
    drawn = neutral.attributes.position.clone()
  const finish = neutral.attributes.finish
  for (let i = 0; i < drawn.count; i++) {
    if (finish.getX(i) !== hair) continue
    const x = drawn.getX(i),
      y = drawn.getY(i),
      z = drawn.getZ(i)
    const t = (Math.abs(x) - 0.009) / 0.058
    const shift = 1 - ramp(0.0, 0.819, t)
    const w = x - Math.sign(x) * 0.0022 * shift,
      h = y - 0.0031 * shift + 0.00116 * (1 - shift)
    drawn.setXYZ(i, w, h, z + facial(w, h) - facial(x, y))
  }
  neutral.morphAttributes.position = [drawn]
  const eyes = new T.Mesh(neutral, material)
  eyes.name = '眼与眉'
  eyes.layers.enable(1)
  skull.add(eyes)
  const g = eyelids(o, 0)
  const positions = [eyelids(o, 0.5), eyelids(o, 1)]
  for (let key of ['position', 'normal']) g.morphAttributes[key] = positions.map((q) => q.attributes[key])
  const lids = new T.Mesh(g, material)
  lids.layers.enable(1)
  lids.name = '眼睑'
  skull.add(lids)
  const weights = lids.morphTargetInfluences
  const pupil = material.uniforms?.uGaze?.value
  const offset = new T.Vector3()
  function pose(t, p) {
    const concentration =
      0.026 + 0.071 * (p.guard || 0) + 0.047 * (p.draw || 0) + 0.094 * (p.cast || 0) + 0.163 * (p.charge || 0)
    const focus = clamp(
      0.171 +
        0.311 * (p.guard || 0) +
        0.324 * (p.cast || 0) +
        0.491 * (p.charge || 0) +
        0.768 * (p.hurt || 0) +
        0.104 * sin(t * 2.46)
    )
    eyes.morphTargetInfluences[0] = focus
    const close = max(blink(t), 0.968 * (p.hurt || 0), 0.961 * (p.fall || 0), concentration)
    if (pupil) {
      pupil.z = close
      pupil.w = focus
    }
    weights[0] = 1 - Math.abs(2 * close - 1)
    weights[1] = max(0, 2 * close - 1)
  }
  function track(point, dt, t) {
    if (!pupil) return
    offset.copy(point)
    skull.worldToLocal(offset)
    const x = offset.x / max(0.523, offset.z),
      y = (offset.y - 0.004) / max(0.523, offset.z)
    const fix = 0.015 * sin(t * 2.16) + 0.0066 * sin(t * 18.7)
    const k = dt === 0 ? 1 : expo(14, dt)
    pupil.x = mix(pupil.x, clamp(x * 1.45 + fix, -0.659, 0.659), k)
    pupil.y = mix(pupil.y, clamp(y * 1.189 + fix - 0.043, -0.396, 0.341), k)
  }
  return { pose, track, lids, eyes }
}
// Apparent motion below a visor stays in lens radii. Only the transmitted
// light changes on an impact. The glass can still catch the environment.
export function sentry(skull, material) {
  const lens = material.uniforms?.uThreat?.value
  const offset = new T.Vector3()
  if (lens) lens.set(0, 0, 0, 0)
  function pose(t, p) {
    if (!lens) return
    lens.z = clamp(0.793 * (p.hurt || 0) + (p.fall || 0))
    lens.w = clamp(
      0.101 +
        0.053 * sin(t * 2.31) +
        0.329 * (p.draw || 0) +
        0.754 * (p.cast || 0) +
        0.549 * (p.charge || 0) +
        0.533 * (p.swing?.weight || 0) +
        0.142 * (p.guard || 0)
    )
  }
  function track(target, dt, t) {
    if (!lens) return
    offset.copy(target)
    skull.worldToLocal(offset)
    const x = offset.x / max(0.597, offset.z)
    const y = offset.y / max(0.597, offset.z)
    const twitch = 0.021 * sin(t * 2.9) + 0.011 * sin(t * 15.7)
    const k = dt === 0 ? 1 : expo(16.3, dt)
    lens.x = mix(lens.x, clamp(x * 1.59 + twitch, -0.856, 0.856), k)
    lens.y = mix(lens.y, clamp(y * 1.037 + 0.042 + twitch, -0.43, 0.27), k)
  }
  return { pose, track }
}
