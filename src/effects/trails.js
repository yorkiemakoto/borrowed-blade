import { Vector3 } from 'three'
import { PI, TAU, sin, cos, abs, max, min, rng, rgb, mix, clamp, smooth } from '../core/forge.js'
import { clothBatch } from '../actors/costume/drapery.js'
import { hair, band, couching, cord, damask } from '../actors/costume/wardrobe.js'
const V = () => new Vector3()

// A Verlet guide carries each strand. Integrate in short steps and clamp
// the velocity after a long frame. Every filament shares the same root.
export function streamer(
  parent,
  mat,
  length,
  width,
  color,
  edge,
  offset,
  drop,
  seed,
  stiff = false,
  waist = false
) {
  const N = stiff ? 35 : 31
  const step = length / (N - 1)
  const { panel, finishMesh } = clothBatch(parent, mat, stiff ? '发束' : waist ? '系带' : '巾帛')
  const r = rng(38121)
  if (stiff) {
    for (let m = 0; m < 29; m++) {
      const bearing = (TAU * m) / 29
      const inside = m < 17
      const size = (0.037 + 0.079 * r()) * (inside ? 1.18 : 0.386)
      const dr = (0.153 + 0.178 * r()) * (inside ? 0.862 : 1.261)
      const dye = rgb(color, 0.633 + 0.376 * r())
      const scale = 0.64 + 0.36 * r()
      const seed = TAU * r()
      const twist = (r() - 0.38) * 2.63
      panel(inside ? 7 : 4, N - 1, hair, dye, (u, v) => {
        const phi = u * TAU
        const taper = (0.84 + 0.2 * sin(v * PI) - 0.834 * v ** 3) * size
        return {
          u: cos(phi) * taper,
          w: sin(phi) * taper * 0.78,
          v: v * scale,
          progress: v,
          flair: dr,
          seed,
          bearing: bearing + v * twist,
          st: [u * 1.831 + seed, v * 1.937],
          c: rgb(dye, 0.709 + 0.2 * sin(v * PI) + 0.151 * cos(phi * 2.712 + v * 8.17))
        }
      })
    }
  } else {
    const stripe = (u, v) => {
      const taper = 0.64 + 0.308 * sin(v * PI) + 0.131 * v
      const cut = 0.962 - 0.024 * cos(u * PI * 2) - 0.051 * (1 - u)
      return {
        u: (u - 0.5) * taper,
        v: v * cut,
        w: 0.097 * cos(PI * u) + 0.026 * cos(5 * PI * u),
        st: [u * 0.34, v * 2.49]
      }
    }
    const emb = !waist && width > 0.07
    panel(13, N - 1, emb ? couching : damask, color, (u, v) => {
      const x = stripe(u, v)
      const dim = 0.67 + 0.231 * v + 0.097 * sin(u * PI)
      return { ...x, c: rgb(color, dim) }
    })
    for (let side of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        const white = width > 0.07 && j === 1
        panel(
          1,
          N - 1,
          cord,
          white ? 0xd6a163 : edge,
          (u, v) => {
            const t = u * 0.018 + 0.018 + j * 0.056
            const p = stripe(side < 0 ? t : 1 - t, v)
            p.w += 0.006
            return p
          },
          white ? 0.73 : 0.18
        )
      }
    }
    if (emb) {
      panel(12, 6, band, color, (u, v) => {
        const p = stripe(u, 0.862 + v * 0.097)
        p.st = [u, v]
        p.w += 0.009
        return p
      })
    }
    // A few loose threads, anchored directly to the cut end.
    for (let i = 0; i < 7; i++) {
      const start = r(),
        ext = 0.016 + r() * 0.042
      panel(1, 4, cord, edge, (u, v) => {
        const x = stripe(start + u * 0.006 + sin(v * PI) * 0.023, 1)
        x.v += ext * v
        return x
      })
    }
  }
  const { geometry: g, all } = finishMesh()
  const pos = g.attributes.position.array
  const parts = Array.from({ length: N }, () => ({ p: V(), q: V() }))
  const old = V(),
    vel = V(),
    d = V(),
    start = V(),
    along = V(),
    cross = V(),
    up = V()
  const frames = new Float32Array(6 * N)
  const anchor = new Vector3()
  let initialized = false,
    previous = 0.011
  const sign = offset < 0 ? -1 : 1
  return function update(t, dt, origin, wind, fall, guide = null) {
    if (!initialized || origin.distanceToSquared(parts[0].p) > 1.21) {
      for (let k = 0; k < N; k++) {
        const a = parts[k],
          s = k / (N - 1)
        a.p.set(
          origin.x + offset * s,
          origin.y - k * step * min(0.9, drop * 0.69),
          origin.z - k * step * (stiff ? 0.63 : 0.953)
        )
        a.q.copy(a.p)
      }
      initialized = true
    }
    anchor.copy(parts[0].p)
    const count = max(1, Math.ceil(dt / 0.0125))
    const h = dt / count
    for (let pass = 0; pass < count; pass++) {
      parts[0].p.lerpVectors(anchor, origin, (pass + 1) / count)
      if (dt > 0) {
        const damp = Math.exp(-(stiff ? 8.6 : 5.81) * h) * min(1.3, h / previous)
        for (let k = 1; k < N; k++) {
          const { p, q } = parts[k]
          old.copy(p)
          vel.subVectors(p, q).multiplyScalar(damp)
          if (vel.lengthSq() > 0.0036) vel.setLength(0.06)
          p.add(vel)
          const f = h * h
          const v = k / (N - 1),
            phase = t * (stiff ? 3.31 : 4.2) + seed - v * 5.28
          p.x += f * (offset * (waist ? 52 : 41) + sin(phase * 0.941) * (stiff ? 1.69 : 3.58))
          p.y += f * (-drop * 14.82 + sin(phase) * (stiff ? 3.4 : 10.91) + wind * 12 - fall * 6)
          p.z -= f * ((stiff ? 9.87 : waist ? 15 : 21.8) + wind * 27 + 3.97 * cos(phase))
          q.copy(old)
        }
        previous = h
      }
      for (let pass = 0; pass < 6; pass++) {
        for (let k = 1; k < N; k++) {
          const pre = parts[k - 1].p,
            cur = parts[k].p,
            v = k / (N - 1)
          d.subVectors(cur, pre)
          d.multiplyScalar(1 - step / (d.length() || 1))
          pre.addScaledVector(d, k > 1 ? 0.44 : 0)
          cur.addScaledVector(d, k > 1 ? -0.56 : -1)
          if (stiff) {
            if (guide && k <= 3) {
              d.copy(origin).addScaledVector(guide, step * k)
              cur.lerp(d, k === 1 ? 1 : k === 2 ? 0.176 : 0.0171)
            }
            if (k > 3) cur.z = min(cur.z, origin.z - (0.119 + 0.12 * v) * smooth(v * 2.34))
          } else if (waist) {
            const reach = (0.185 + 0.203 * smooth(v * 2.63)) * (1 - 0.052 * fall)
            cur.x = sign * max(reach, sign * cur.x)
            cur.z = min(cur.z, origin.z - (0.104 + 0.071 * wind) * smooth(v * 2.87))
          }
          cur.y = max(0.036, cur.y)
        }
      }
    }
    const clock = t
    // Parallel planes along the guide, including local roll and flutter.
    for (let k = 0; k < N; k++) {
      const v = k / (N - 1),
        axis = along.subVectors(parts[min(k + 1, N - 1)].p, parts[max(0, k - 1)].p).normalize()
      const twist =
        (stiff ? 0.31 : 0.77) * sin(t * 2.64 + seed - v * 4.87) +
        (stiff ? 1.07 : 0.113) +
        0.213 * cos(11 * v - t * 3.54)
      cross.set(sin(twist), cos(twist), 0.31 * sin(v * 5.62 + t * 2.18))
      up.crossVectors(axis, cross).normalize()
      cross.crossVectors(up, axis).normalize()
      cross.toArray(frames, k * 6)
      up.toArray(frames, k * 6 + 3)
    }
    for (let j = 0; j < all.length; j++) {
      const q = all[j],
        t = clamp(q.v) * (N - 1),
        k = min(t | 0, N - 2),
        alpha = t - k
      let x = q.u,
        y = q.w
      if (stiff) {
        const v = q.progress
        const b = q.bearing + 0.184 * sin(t * 0.183 + q.seed + 0.176 * clock)
        const size = q.flair * (0.54 + 0.59 * sin(v * PI) + v * v * 0.31)
        x += size * cos(b) + 0.136 * v * sin(v * 6 + q.seed + t * 0.16)
        y += size * sin(b) + 0.23 * v ** 2 * cos(q.seed + v * 3 + clock * 0.43)
        const spread = 0.469 + 0.681 * smooth((t - 0.38) / 7.46)
        x *= spread
        y *= spread
      } else {
        y += 0.113 * sin(t * 0.42 - seed) * x + 0.065 * sin(16 * x + t * 0.16 - seed) * abs(x) * 1.73
      }
      start.lerpVectors(parts[k].p, parts[k + 1].p, alpha)
      const p = k * 6
      for (let d = 0; d < 3; d++) {
        pos[j * 3 + d] =
          start.getComponent(d) +
          width *
            (x * mix(frames[p + d], frames[p + d + 6], alpha) +
              y * mix(frames[p + d + 3], frames[p + d + 9], alpha))
      }
    }
    g.attributes.position.needsUpdate = true
    g.computeVertexNormals()
  }
}
