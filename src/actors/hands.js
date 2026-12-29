import * as T from 'three'
import { PI, add, sub, unit, mul, cos, sin, expo } from '../core/forge.js'
import { articulation, poseControls } from './flexion.js'
import { gauntlet } from './costume/gauntlet.js'
import { finger } from './digits.js'
import { Model } from '../core/detail.js'
import { palmDepth, palmRise, hiltAngle } from './grip.js'
import { gripRadius, gripRatio, centre } from '../blades/binding.js'

// The palm faces +Z. All four shapes have identical topology and share the
// same nail beds, pads and glove cuffs, so they can be blended on the GPU.
const C = cos(hiltAngle),
  S = sin(hiltAngle)
const bendAround = (u, a, r) => [
  C * u - S * cos(a) * r,
  palmRise + S * u + C * cos(a) * r,
  palmDepth + sin(a) * r * gripRatio
]
export function inGrip(x, y, z) {
  const local = y - palmRise
  return [C * x + S * local, -S * x + C * local, (palmDepth - z) / gripRatio]
}
function conform(f, type) {
  for (let i = 0; i < f.p.length; i += 3) {
    const x = f.p[i],
      y = f.p[i + 1],
      z = f.p[i + 2]
    const [u, v, w] = inGrip(x, y, z)
    const r = Math.hypot(v, w)
    if (r > 0.027) continue
    const target = gripRadius(type, centre + u, Math.atan2(w, v))
    const d = target - r - 0.00026
    if (d <= 0) continue
    const k = d / (r || 1)
    f.p[i] -= S * v * k
    f.p[i + 1] += C * v * k
    f.p[i + 2] -= gripRatio * w * k
  }
}
export const radii = [0.00883, 0.00972, 0.01026, 0.00988, 0.01263]

const proportions = [0.494, 0.291, 0.215]
const lens = [0.061, 0.076, 0.082, 0.075]
// Base joints settle in the palm. Walk each phalanx around an elliptical
// cross-section, solving for its angle with the same segment length as
// in the open hand. Adjacent fingers can occupy different grip arcs.
function wrap(i, x) {
  const k = i - 1.5
  const path = [[x, [0.073, 0.079, 0.085, 0.089][i], [0.006, 0.002, 0.0002, 0.0047][i]]]
  const lane = x + 0.0007 + 0.000285 * k
  const radius = [0.0324 + 0.00044 * k, 0.0299 + 0.00063 * k, 0.027 + 0.00058 * k]
  let angle = -PI * 0.5
  for (let j = 0; j < 3; j++) {
    const length = lens[i] * proportions[j]
    const u = lane + [0.00606, 0.0069, 0.0025][j]
    const at = (a) => bendAround(u, a, radius[j])
    let lo = angle,
      hi = angle + 1.58
    for (let n = 0; n < 22; n++) {
      const mid = 0.5 * (hi + lo)
      if (Math.hypot(...sub(at(mid), path[j])) < length) lo = mid
      else hi = mid
    }
    angle = 0.5 * (hi + lo)
    path.push(at(angle))
  }
  return path
}
export function fingerPaths(pose) {
  const paths = []
  for (let i = 0; i < 4; i++) {
    const k = i - 1.5,
      x = k * 0.0209
    if (pose === 3) {
      paths.push(wrap(i, x))
      continue
    }
    const root = [x, [0.069, 0.078, 0.085, 0.084][i], 0.0002]
    const curl = pose === 0 ? 0.09 : pose === 1 ? (i < 2 ? 1 : 0.028) : 1
    const angles =
      curl === 1
        ? [
            1.147 - 0.039 * k,
            2.716 - 0.068 * k - (i === 0 ? 0.12 : 0),
            3.927 - 0.053 * k - (i === 0 ? 0.149 : 0)
          ]
        : [0.094 + 0.744 * curl, 0.166 + 1.99 * curl, 0.28 + 2.791 * curl]
    const spread =
      pose === 0 ? 0.136 * k : pose === 1 ? (i >= 2 ? (i === 2 ? 0.021 : -0.007) : 0.022 * k) : k * 0.012
    const path = [root]
    for (let j = 0; j < 3; j++) {
      const a = angles[j] + (0.067 - i * 0.021) * (1 - curl)
      const d = lens[i] * proportions[j]
      const vec = unit([spread * (1 - j * 0.208), cos(a), sin(a)])
      path.push(add(path.at(-1), mul(vec, d)))
    }
    paths.push(path)
  }
  const thumb =
    pose === 0
      ? [
          [0.023, 0.017, 0.011],
          [0.054, 0.037, 0.021],
          [0.073, 0.057, 0.023],
          [0.085, 0.078, 0.015]
        ]
      : pose === 1
        ? [
            [0.027, 0.022, 0.011],
            [0.043, 0.046, 0.033],
            [0.026, 0.062, 0.052],
            [0.003, 0.071, 0.055]
          ]
        : pose === 2
          ? [
              [0.029, 0.026, 0.015],
              [0.042, 0.048, 0.038],
              [0.032, 0.066, 0.061],
              [0.008, 0.077, 0.0675]
            ]
          : [
              [0.025, 0.022, 0.012],
              bendAround(0.034, -2.616, 0.039),
              bendAround(0.026, 2.971, 0.031),
              bendAround(0.014, 2.181, 0.0295)
            ]
  // The thumb opposes the others. Start at its contact point and solve
  // back towards the saddle, which is hidden under the padded leather.
  for (let j = 2; j >= 0; j--) {
    const axis = unit(sub(thumb[j], thumb[j + 1]))
    thumb[j] = add(thumb[j + 1], mul(axis, [0.0365, 0.03, 0.026][j]))
  }
  return [...paths, thumb]
}
function shape(o, pose) {
  const f = new Model(),
    parts = [0]
  gauntlet(f, o, pose)
  fingerPaths(pose).forEach((path, i) => {
    parts.push(f.p.length / 3)
    finger(f, o, path, radii[i], i === 4, pose, i)
  })
  parts.push(f.p.length / 3)
  if (pose === 3) conform(f, o.type)
  const g = f.geometry()
  g.userData.parts = parts
  return g
}

export function glovePattern(o) {
  const shapes = [shape(o, 0), shape(o, 1), shape(o, 2), shape(o, 3)]
  const g = shapes[0]
  for (let name of ['position', 'normal'])
    g.morphAttributes[name] = shapes.slice(1).map((m) => m.attributes[name])
  g.computeBoundingSphere()
  return articulation(g, [0, 1, 2, 3].map(fingerPaths), radii)
}

// Mirror only the local frame. The geometry and its morph buffers are
// shared by both hands, while each keeps its own changing weights.
export function glove(root, mat, { geometry, poses, bind }) {
  const mesh = new T.SkinnedMesh(geometry, mat)
  const bend = poseControls(mesh, poses, bind)
  bend()
  mesh.name = '掌与剑诀'
  mesh.layers.enable(1)
  root.add(mesh)
  const weights = mesh.morphTargetInfluences
  let last = -1
  return function apply(pose, dt) {
    if (last === pose) return
    const lerp = dt > 0 ? expo(32, dt) : 1
    for (let i = 0; i < 3; i++) {
      weights[i] += ((pose === i + 1 ? 1 : 0) - weights[i]) * lerp
      if (weights[i] < 0.0002) weights[i] = 0
      if (weights[i] > 0.9998) weights[i] = 1
    }
    last = weights.every((w, i) => w === (pose === i + 1 ? 1 : 0)) ? pose : -1
    bend()
  }
}
