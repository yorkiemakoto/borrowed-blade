import * as T from 'three'
import { coatContact } from '../silhouette.js'
import { PI, TAU, cos, sin, rgb, blend, clamp, max, min, mix, smooth } from '../../core/forge.js'
import { damask, metal, band, couching, crane, phoenix, lacquer, cord } from './wardrobe.js'
import { peak } from './tailor.js'

// All strips of a garment are bound to the same simulated surface. Cloth,
// embroidery, the lining and the gilt rolled edge therefore cannot drift apart.
export function clothBatch(parent, material, name) {
  const position = [],
    tints = [],
    traits = [],
    indices = [],
    uv = [],
    finish = [],
    panels = []
  function panel(nx, ny, kind, color, mapping, spec = 0) {
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          v = j / ny,
          sample = mapping(u, v, i, j)
        const index = position.length / 3
        position.push(0, 0, 0)
        tints.push(...rgb(sample.c ?? color))
        traits.push(sample.metal ?? spec, 0)
        uv.push(...(sample.st ?? [u, v]))
        finish.push(kind)
        panels.push(sample)
        if (i < nx && j < ny)
          indices.push(index, index + 1, index + nx + 1, index + 1, index + nx + 2, index + nx + 1)
      }
  }
  function finishMesh() {
    const g = new T.BufferGeometry()
    for (let [key, list, size] of [
      ['position', position, 3],
      ['pigment', tints, 3],
      ['surface', traits, 2],
      ['uv', uv, 2],
      ['finish', finish, 1]
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(list, size))
    g.attributes.position.setUsage(T.DynamicDrawUsage)
    g.setIndex(indices)
    g.setAttribute(
      'normal',
      new T.BufferAttribute(new Float32Array(position.length), 3).setUsage(T.DynamicDrawUsage)
    )
    const m = new T.Mesh(g, material)
    m.name = name
    m.layers.enable(1)
    m.layers.enable(2)
    m.frustumCulled = false
    parent.add(m)
    return { geometry: g, all: panels, mesh: m }
  }
  return { panel, finishMesh }
}
const V = () => new T.Vector3()
function makeHem(parent, mat, o) {
  const hero = !o.type,
    ivory = o.type === 3
  const { panel, finishMesh } = clothBatch(parent, mat, '袍裾')
  const base = hero ? 0x194449 : ivory ? 0xe0d2be : o.dark
  // A short, lighter lining and two full-length outer panels. The flare
  // opens at the back from a small box pleat just below the waist.
  panel(60, 22, damask, o.ink, (u, v) => ({
    u: 0.037 + 0.926 * u,
    v: 0.926 * v,
    r: -0.008,
    st: [u * 3, v],
    c: rgb(o.ink, 0.77 + 0.32 * v)
  }))
  for (let side of [-1, 1]) {
    const fold = (u, v, height = 0) => {
      const overlap = 0.022 - 0.045 * smooth((v - 0.22) * 1.24)
      const s = side < 0 ? mix(0.003, 0.5 + overlap, u) : mix(0.997, 0.5 - overlap, u)
      const q = 0.93 + 0.036 * sin(PI * u) + 0.036 * u
      return { u: s, v: v * q, r: 0.0031 + height + side * 0.0024 }
    }
    panel(40, 31, couching, base, (u, v) => {
      const x = fold(u, v)
      const c = blend(base, hero ? o.mid : o.bright, (0.42 + 0.21 * cos(u * 27)) * peak(u - 0.27, 0.34))
      const ao = 0.719 + 0.199 * v + 0.094 * cos(u * 49 + 0.12 * v)
      return { ...x, st: [u * 1.34, v * 1.251], c: rgb(c, ao) }
    })
    // Mitred brocade facing and two folded edges.
    panel(
      52,
      8,
      band,
      hero ? o.ink : ivory ? 0x8d6c64 : o.mid,
      (u, v) => {
        const x = fold(u, 0.873 + 0.126 * v, 0.006)
        return { ...x, st: [u * 3.63, v] }
      },
      0.09
    )
    for (let t of [0.842, 0.869, 0.997]) {
      panel(
        48,
        1,
        cord,
        t > 0.9 ? base : o.gold,
        (u, v) => {
          const x = fold(u, t - 0.003 + v * (t > 0.91 ? 0.011 : 0.006), 0.0094)
          return { ...x, st: [u * 2.4, v] }
        },
        t < 0.92 ? 0.48 : 0.04
      )
    }
    for (let s of [0, 1]) {
      const w = s ? 0.046 : 0.071
      panel(7, 34, band, hero ? o.ink : o.dark, (u, v) => {
        const t = s === 0 ? u * w : 1 - w + u * w
        return { ...fold(t, v, 0.0123), st: [v * 2.86, u] }
      })
      for (let x of [0.0, 0.93]) {
        panel(
          1,
          35,
          cord,
          o.gold,
          (u, v) => {
            let t = s === 0 ? x * w : 0.99 - w + x * w
            return { ...fold(t + u * 0.006, v, 0.0137), st: [u, v] }
          },
          0.57
        )
      }
    }
  }
  // A darker centre panel carries the school's crest. Armoured challengers
  // have stiffened, individually bound side tassets.
  const panelAt = (u, v, r = 0) => {
    const x = u * 2 - 1
    let edge = v * (0.968 - 0.093 * x * x)
    return { u: 0.5 + x * (0.105 - 0.052 * v), v: edge, r: 0.022 + 0.007 * sin(u * PI) + r }
  }
  panel(21, 24, damask, hero ? o.dark : ivory ? o.ink : o.mid, (u, v) => ({
    ...panelAt(u, v),
    st: [u * 0.571, v * 1.52]
  }))
  panel(22, 16, hero ? crane : phoenix, hero ? o.dark : ivory ? o.ink : o.mid, (u, v) => ({
    ...panelAt(u, 0.492 + 0.421 * v, 0.00271),
    st: [u, 1 - v]
  }))
  for (let side of [-1, 1]) {
    const trim = (u, v) => panelAt(side < 0 ? 0.073 * u : 0.927 + 0.073 * u, v, 0.0043)
    panel(4, 30, band, o.ink, (u, v) => ({ ...trim(u, v), st: [v * 2.19, u] }), 0.12)
  }
  panel(24, 2, cord, o.gold, (u, v) => ({ ...panelAt(u, 0.973 + 0.011 * v, 0.0052), st: [u, v] }), 0.56)
  if (!hero) {
    for (let s of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const edge = (u, v, d = 0) => {
          const x = 0.129 + j * 0.093 + 0.087 * u
          const h = v * (0.402 + 0.212 * j * 0.37 + 0.071 * sin(PI * u)) + 0.021 * j
          return { u: s > 0 ? x : 1 - x, v: h, r: 0.024 + 0.0114 * sin(PI * u) + d + 0.011 * v }
        }
        const color = ivory ? 0xb6a185 : o.type === 2 ? 0x263748 : 0x57211f
        panel(12, 16, lacquer, color, (u, v) => ({ ...edge(u, v), st: [u * 0.51, v * 2] }), 0.59)
        for (let y of [0.269, 0.456, 0.643, 0.83, 0.972]) {
          panel(12, 1, metal, o.gold, (u, v) => ({ ...edge(u, y + v * 0.019, 0.0062) }), 0.856)
        }
        for (let x of [0.046, 0.92])
          panel(1, 16, cord, o.gold, (u, v) => ({ ...edge(x + 0.046 * u, v, 0.0046) }), 0.531)
      }
  }
  return finishMesh()
}
export function makeRobe(root, mat, o, lead) {
  const hero = !o.type
  const { all, geometry: g } = makeHem(root, mat, o)
  const coordinates = g.attributes.position.array
  // Sleeve and guard movement drive a spring. Clamped substeps keep frame
  // stalls and slow motion from injecting energy into the hem.
  const nx = 80,
    ny = 31,
    n = (nx + 1) * (ny + 1),
    stride = nx + 1
  const cage = new Float32Array(n * 6)
  const bind = all.map(({ u, v, r }) => {
    const x = clamp(u) * nx,
      y = clamp(v) * ny
    const i = min(nx - 1, x | 0),
      j = min(ny - 1, y | 0)
    return { k: (j * stride + i) * 6, l: x - i, h: y - j, r }
  })
  let flex = 0,
    vel = 0,
    swing = 0,
    drift = 0
  const q = V(),
    belt = V(),
    dir = V(),
    diff = V()
  const line = [V(), V()]
  function animate(time, dt, pelvis, wind, fall, dash, legs, body) {
    const travel = Math.tanh(dash)
    const count = max(1, Math.ceil(dt / 0.013))
    for (let k = 0; k < count; k++) {
      vel += (((wind - flex) * 53 - vel * 8.9) * dt) / count
      flex += (vel * dt) / count
      drift += (((body.rotation.y - swing) * 38 - 9.46 * drift) * dt) / count
      swing += (drift * dt) / count
    }
    for (let j = 0; j < 2; j++) line[j].subVectors(legs[j].knee, legs[j].hip)
    const torso = body.quaternion
    for (let j = 0; j <= ny; j++) {
      const v = j / ny,
        ease = smooth((v - 0.02) * 1.74)
      const flare = smooth((v - 0.008) * 3.19)
      const swingAngle = swing * 0.32 * v + (0.081 + 0.147 * flex) * sin(time * 1.5 - 3 * v) * v * v
      for (let i = 0; i <= nx; i++) {
        const u = i / nx,
          theta = (u - 0.5) * TAU * (1 - 0.128 * v - 0.154 * v ** 2) - PI * 0.5 - swingAngle
        const side = cos(theta),
          z = sin(theta),
          rear = 0.5 - 0.5 * z
        const p = sin(17 * theta + 0.93 * sin(theta * 5) + 0.66 * sin(v * 5.7 + time * 1.61))
        const pleat = 0.0315 * (p + 0.42 * cos(theta * 32 + v * 1.31)) * sin(v * PI * 0.94)
        const kink = 0.006 * sin(27 * theta + time + 2 * v) + 0.005 * cos(9 * theta - v * 6.08)
        const ripple = (pleat + kink) * (0.43 + 0.7 * v)
        const sweep = sin(v * 6.7 + theta * 3 - time * 2.6)
        const width = 0.166 + (0.064 + 0.061 * v + 0.017 * side * side) * flare + 0.036 * sin(v * PI) + ripple
        const depth = 0.127 + (0.077 + v * 0.173) * flare + 0.055 * sin(PI * v) + ripple
        const billow = 0.177 + 0.142 * flex + 0.051 * cos(time * 2.6 + theta)
        const x = side * width,
          zp = z * depth - rear * v ** 1.79 * billow
        const length =
          (0.391 + 0.381 * rear + 0.054 * side * side - 0.043 * flex) * (1 - 0.31 * fall) * (hero ? 1 : 0.921)
        const y = 0.039 - v * length + 0.023 * sweep * v * v + 0.016 * flare * cos(theta * 4 + 1.41 * v)
        belt.set(x, y, zp).applyQuaternion(torso)
        const driftX =
          side * 0.027 * flare + lead * 0.049 * z * v + v * v * (0.034 * sweep + 0.013 * sin(time * 2.6))
        q.set(
          mix(belt.x, x + driftX, ease),
          mix(belt.y, y, ease),
          mix(belt.z, zp - travel * v * 0.105, ease)
        ).add(pelvis)
        // Project the underskirt out of the thigh capsule before adding the
        // facing, including when the character kneels or leaves the ground.
        for (let h = 0; h < 2; h++) {
          const l = line[h]
          diff.subVectors(q, legs[h].hip)
          const ratio = clamp(diff.dot(l) / l.lengthSq())
          diff.addScaledVector(l, -ratio)
          const radius = (0.132 - 0.022 * ratio ** 2) * flare
          if (diff.lengthSq() < radius * radius) q.addScaledVector(diff, radius / (diff.length() || 1) - 1)
        }
        const idx = (j * stride + i) * 6
        dir.set(side, 0, z).applyQuaternion(torso)
        const cut = 0.14 + 0.86 * smooth(v * 7.89)
        cage[idx] = q.x
        cage[idx + 1] = max(0.036, q.y)
        cage[idx + 2] = q.z
        cage[idx + 3] = mix(dir.x, side, ease) * cut
        cage[idx + 4] = 0.22 * v * cut
        cage[idx + 5] = mix(dir.z, z, ease) * cut
      }
    }
    const step = stride * 6
    for (let j = 0; j < bind.length; j++) {
      const { k, l, h, r } = bind[j]
      const next = k + step
      for (let d = 0; d < 3; d++) {
        const a = k + d,
          b = next + d
        const u = mix(cage[a] + r * cage[a + 3], cage[a + 6] + r * cage[a + 9], l)
        const v = mix(cage[b] + r * cage[b + 3], cage[b + 6] + r * cage[b + 9], l)
        coordinates[j * 3 + d] = mix(u, v, h)
      }
    }
    g.attributes.position.needsUpdate = true
    g.computeVertexNormals()
  }
  animate.contact = coatContact(all, coordinates, lead)
  return animate
}
