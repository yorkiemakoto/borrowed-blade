import * as T from 'three'
import { Form } from './form.js'

// Keep the original vertex order, UV seams, bone weights and morph
// targets at every distance. Each additional draw range is only an
// index buffer. The shadow map, the lake, and the playing camera may
// choose different levels without re-uploading any attributes.
const panels = new WeakMap()
const levels = new WeakMap()

export class Model extends Form {
  constructor() {
    super()
    this.surfaces = []
  }
  patch(nx, ny, fn, color, options) {
    this.surfaces.push({
      first: this.ids.length,
      start: this.p.length / 3,
      nx,
      ny,
      count: 6 * nx * ny,
      wrap: options?.wrap,
      loop: options?.loop,
      reverse: options?.reverse
    })
    return super.patch(nx, ny, fn, color, options)
  }
  tube(points, radius, color, sides, opts) {
    const i = this.surfaces.length
    super.tube(points, radius, color, sides, opts)
    if (this.surfaces.length > i && typeof radius !== 'function') {
      const p = this.surfaces[i]
      p.radius = typeof radius === 'number' ? radius : Math.max(...radius)
      p.circular = true
    }
    return this
  }
  ball(p, size, col, n = 12, m = 8) {
    this.surfaces.push({
      first: this.ids.length,
      start: this.p.length / 3,
      nx: n,
      ny: m,
      count: 6 * n * (m - 1),
      wrap: true,
      ball: true,
      radius: typeof size === 'number' ? size : Math.max(...size)
    })
    return super.ball(p, size, col, n, m)
  }
  rod(a, b, r, R, col, n = 8, cap = false) {
    this.surfaces.push({
      first: this.ids.length,
      start: this.p.length / 3,
      nx: n,
      ny: 1,
      count: 6 * n + (cap ? n * 3 * ((r ? 1 : 0) + (R ? 1 : 0)) : 0),
      radius: Math.max(r, R),
      rod: true
    })
    return super.rod(a, b, r, R, col, n, cap)
  }
  // Recessed lettering, thread knots and very small fittings can
  // disappear before the surrounding silhouette loses its curvature.
  // Unstructured triangles between patches must stay in the same range.
  closework(last, draw) {
    const first = this.ids.length,
      from = this.surfaces.length
    const out = draw()
    const sequence = this.surfaces.splice(from)
    let index = first
    const span = (end) => {
      if (end > index) this.surfaces.push({ first: index, count: end - index, last, raw: true })
    }
    for (const p of sequence) {
      span(p.first)
      p.last = Math.min(last, p.last ?? last)
      this.surfaces.push(p)
      index = p.first + p.count
    }
    span(this.ids.length)
    return out
  }
  geometry() {
    const g = super.geometry()
    panels.set(g, this.surfaces)
    return g
  }
}

const modes = [
  { error: 0.000362, hair: 0.000149, omit: 0.000119 },
  { error: 0.00123, hair: 0.000437, omit: 0.000394 },
  { error: 0.00316, hair: 0.00118, omit: 0.00096 }
]
const { abs, min, max, floor, round } = Math
function section(n, steps) {
  const arr = []
  for (let i = 0; i <= steps; i++) arr.push(round((i * n) / steps))
  return arr
}
function circular(n, radius, error, lower = 4) {
  const target = Math.ceil(Math.PI / Math.acos(max(-1, 1 - error / max(radius, 0.000001))))
  return section(n, min(n, max(lower, target)))
}

// Check the chord error on representative rows of each parametric patch.
// This keeps high curvature at the toe, shoulder, or tip of a lock even
// when most vertices on the straight part of a seam disappear.
function intervals(a, start, stride, n, other, spans, closed, poses) {
  const leading = []
  let off = 0
  if (other <= 4) {
    for (let i = 0; i <= other; i++) leading.push(3 * (start + i * spans))
  } else {
    for (let i = 0; i <= 5; i++) leading.push(3 * (start + round((i * other) / 5) * spans))
  }
  const hint = closed ? min(n, 4) : 1
  const result = modes.map(() => [0])
  const delta = stride * 3
  function split(lo, hi, levels) {
    const m = floor((lo + hi) * 0.5)
    let remaining = levels
    if (hi - lo > 1) {
      let error = 0
      const w = (m - lo) / (hi - lo),
        w0 = 1 - w
      for (let j = 0; j < leading.length; j++) {
        const v = leading[j]
        const l = v + lo * delta,
          r = v + hi * delta,
          c = v + m * delta
        const dx = a[c] - a[l] * w0 - a[r] * w
        const dy = a[c + 1] - a[l + 1] * w0 - a[r + 1] * w
        const dz = a[c + 2] - a[l + 2] * w0 - a[r + 2] * w
        error = max(error, dx * dx + dy * dy + dz * dz)
        // A hand can be almost straight in the bind pose and wrap a
        // complete grip in the fourth. Bound the chord in every pose.
        if (poses)
          for (const b of poses) {
            const ax = b[c] - b[l] * w0 - b[r] * w
            const ay = b[c + 1] - b[l + 1] * w0 - b[r + 1] * w
            const az = b[c + 2] - b[l + 2] * w0 - b[r + 2] * w
            error = max(error, ax * ax + ay * ay + az * az)
          }
      }
      while (remaining && hi - lo <= 9 && error <= modes[remaining - 1].error ** 2) remaining--
      if (remaining) {
        split(lo, m, remaining)
        split(m, hi, remaining)
      }
    } else remaining = 0
    for (let k = remaining; k < levels; k++) result[k].push(hi)
  }
  for (let j = 0; j < hint; j++) {
    const next = round((n * (j + 1)) / hint)
    split(off, next, modes.length)
    off = next
  }
  return result
}

function tessellate(g, patches) {
  const source = g.index.array
  const dest = modes.map(() => new source.constructor(source.length))
  const count = new Uint32Array(modes.length)
  const a = g.attributes.position.array
  const poses = g.morphAttributes.position?.map((q) => q.array)
  let cursor = 0
  function copyTo(mode, first, last) {
    if (first === last) return
    dest[mode].set(source.subarray(first, last), count[mode])
    count[mode] += last - first
  }
  for (const s of patches) {
    const { first, nx, ny, start, radius, rod, ball, reverse, wrap, loop } = s
    const width = ball ? nx : nx + 1
    const u =
      s.raw || s.last === 0 || rod || s.circular || ball
        ? null
        : intervals(a, start, 1, nx, ny, width, wrap, poses)
    const v = s.raw || s.last === 0 || rod || ball ? null : intervals(a, start, width, ny, nx, 1, loop, poses)
    for (let i = 0; i < modes.length; i++) {
      const cfg = modes[i]
      copyTo(i, cursor, first)
      if (s.last !== undefined && i >= s.last) continue
      if (s.raw) {
        copyTo(i, first, first + s.count)
        continue
      }
      if (radius && radius < (s.circular ? cfg.hair : cfg.omit)) continue
      if (rod) {
        copyTo(i, first, first + s.count)
        continue
      }
      const X = u ? u[i] : circular(nx, radius, cfg.error)
      const Y = v ? v[i] : circular(ny, 2 * radius, cfg.error * 3, 3)
      if (X.length > nx && Y.length > ny) {
        copyTo(i, first, first + s.count)
        continue
      }
      const out = dest[i]
      let end = count[i]
      for (let y = 1; y < Y.length; y++) {
        const row = start + Y[y - 1] * width,
          row2 = start + Y[y] * width
        for (let x = 1; x < X.length; x++) {
          const lo = X[x - 1],
            hi = ball && X[x] === nx ? 0 : X[x]
          const p = row + lo,
            q = row + hi,
            r = row2 + lo,
            t = row2 + hi
          if (!ball || y > 1) {
            out[end++] = p
            out[end++] = reverse ? q : r
            out[end++] = reverse ? r : q
          }
          if (!ball || y < Y.length - 1) {
            out[end++] = r
            out[end++] = reverse ? q : t
            out[end++] = reverse ? t : q
          }
        }
      }
      count[i] = end
    }
    cursor = first + s.count
  }
  for (let i = 0; i < modes.length; i++) copyTo(i, cursor, source.length)
  const all = new source.constructor(count.reduce((a, b) => a + b, source.length))
  all.set(source)
  let offset = source.length
  const ranges = [{ start: 0, count: source.length }]
  for (let i = 0; i < modes.length; i++) {
    ranges.push({ start: offset, count: count[i] })
    all.set(dest[i].subarray(0, count[i]), offset)
    offset += count[i]
  }
  g.setIndex(new T.BufferAttribute(all, 1))
  g.setDrawRange(0, source.length)
  levels.set(g, ranges)
}
export function prepareDetail(g) {
  const list = panels.get(g)
  if (list) {
    tessellate(g, list)
    panels.delete(g)
  }
  return levels.get(g)
}

const viewport = new T.Vector4(),
  centre = new T.Vector3()
export function levelFor(pixel) {
  return pixel < 0.000912 ? 0 : pixel < 0.00223 ? 1 : pixel < 0.00489 ? 2 : 3
}
function choose(renderer, scene, camera, geometry) {
  const ranges = levels.get(geometry)
  if (!ranges) return
  renderer.getCurrentViewport(viewport)
  const scale = this.matrixWorld.getMaxScaleOnAxis()
  centre
    .copy(geometry.boundingSphere.center)
    .applyMatrix4(this.matrixWorld)
    .applyMatrix4(camera.matrixWorldInverse)
  const depth = camera.isPerspectiveCamera ? max(0.001, -centre.z) : 1
  const spacing = (2 * depth) / max(0.001, scale * viewport.w * abs(camera.projectionMatrix.elements[5]))
  const level = levelFor(spacing)
  const range = ranges[level]
  geometry.setDrawRange(range.start, range.count)
}
function restore(renderer, scene, camera, geometry) {
  const ranges = levels.get(geometry)
  if (ranges) geometry.setDrawRange(0, ranges[0].count)
}
export function detailByDistance(mesh) {
  if (!mesh.geometry || !prepareDetail(mesh.geometry)) return
  mesh.onBeforeRender = choose
  mesh.onAfterRender = restore
}
