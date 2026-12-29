import * as T from 'three'
import { Forge, TAU, sub, mul, unit, cross, mix, cos, sin, abs, max, min, clamp } from './forge.js'

// Polygon tools shared by the timber frame, ceremonial objects and tailoring.
// Surface coordinates (u,v) generate smooth normals while preserving UV seams.
// A return value may be either xyz or {p,c,n,uv} with per-vertex overrides.
export const dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2]
export const point = (p, ...axes) => {
  let x = p[0],
    y = p[1],
    z = p[2]
  for (let i = 0; i < axes.length; i += 2) {
    const axis = axes[i],
      d = axes[i + 1]
    x += axis[0] * d
    y += axis[1] * d
    z += axis[2] * d
  }
  return [x, y, z]
}
export const steps = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i))
export function curve(points, segments = 4, closed = false) {
  const c = new T.CatmullRomCurve3(
    points.map((p) => new T.Vector3(...p)),
    closed
  )
  return c.getPoints(segments * (points.length - (closed ? 0 : 1))).map((p) => p.toArray())
}
export function curveAt(points) {
  const c = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return (t) => c.getPoint(clamp(t)).toArray()
}
function interp(v, t, j) {
  if (typeof v === 'number') return v
  if (typeof v === 'function') return v(t, j)
  const a = t * (v.length - 1),
    i = Math.floor(a)
  return mix(v[i], v[Math.min(v.length - 1, i + 1)], a - i)
}
export class Form extends Forge {
  constructor() {
    super()
    this.uv = []
    this.kinds = []
    this.kind = 0
  }
  appearance(kind = 0, metal = 0, emit = 0) {
    this.kind = kind
    this.style(metal, emit)
    return this
  }
  v(p, n, c, dye = 1, uv = null) {
    this.uv.push(uv ? uv[0] : p[0] + p[2] * 0.76, uv ? uv[1] : p[1] - p[2] * 0.624)
    this.kinds.push(this.kind)
    return super.v(p, n, c, dye)
  }
  patch(
    nx,
    ny,
    fn,
    color,
    { wrap = false, loop = false, reverse = false, uvScale = [1, 1], uvOrigin = [0, 0] } = {}
  ) {
    const start = this.p.length / 3,
      w = nx + 1
    const pts = [],
      attrs = []
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const s = fn(i / nx, j / ny, i, j)
        pts.push(s.p || s)
        attrs.push(s.p ? s : null)
      }
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const k = j * w + i,
          desc = attrs[k],
          idx = start + k
        const c = desc?.c ?? color
        let n = desc?.n
        if (!n) {
          const prev = pts[i === 0 ? (wrap ? k + nx - 1 : k) : k - 1]
          const next = pts[i === nx ? (wrap ? k - nx + 1 : k) : k + 1]
          const below = pts[j === 0 ? (loop ? k + (ny - 1) * w : k) : k - w]
          const above = pts[j === ny ? (loop ? k - (ny - 1) * w : k) : k + w]
          n = unit(cross(sub(above, below), sub(next, prev)))
          if (n[0] === 0 && n[1] === 0 && n[2] === 0) n = [0, j === 0 ? -1 : 1, 0]
        }
        this.v(
          pts[k],
          reverse ? mul(n, -1) : n,
          c,
          1,
          desc?.uv ?? [uvOrigin[0] + (i / nx) * uvScale[0], uvOrigin[1] + (j / ny) * uvScale[1]]
        )
        if (i < nx && j < ny) {
          if (reverse) this.ids.push(idx, idx + 1, idx + w, idx + w, idx + 1, idx + w + 1)
          else this.ids.push(idx, idx + w, idx + 1, idx + w, idx + w + 1, idx + 1)
        }
      }
    return this
  }
  // Parallel transport keeps the cross-sections aligned when the curve
  // turns through vertical. A closed section has a duplicated texture seam.
  tube(points, radius, color, n = 8, opts = {}) {
    let len = 0,
      prev = opts.ref
    const count = points.length - 1
    if (count < 1) return this
    const axes = points.map((pt, j) => {
      if (j) len += Math.hypot(...sub(pt, points[j - 1]))
      const a = unit(
        sub(
          points[j === count ? (opts.closed ? 1 : j) : j + 1],
          points[j === 0 ? (opts.closed ? count - 1 : 0) : j - 1]
        )
      )
      if (!prev || Math.abs(dot(a, prev)) > 0.99) prev = abs(a[0]) < 0.86 ? [1, 0, 0] : [0, 0, 1]
      const up = unit(cross(a, prev))
      const right = unit(cross(up, a))
      prev = right
      const r = interp(radius, j / count, j)
      return { up, right, r, a, dist: len }
    })
    return this.patch(
      n,
      count,
      (u, v, i, j) => {
        const { right, up, r, a, dist } = axes[j]
        const angle = u * TAU + (opts.phase || 0) + (opts.twist || 0) * v
        const l = cos(angle),
          b = sin(angle)
        const ar = opts.aspect ?? 1
        const d = point(points[j], right, l * r, up, b * r * ar)
        const front = axes[max(j - 1, 0)],
          back = axes[min(j + 1, count)]
        const slope = (front.r - back.r) / (back.dist - front.dist || 1)
        const norm = unit(point(mul(a, slope), right, l, up, b / ar))
        return {
          p: d,
          n: norm,
          c: opts.paint?.(u, v, i, j) ?? color,
          uv: [u * (opts.width ?? TAU * r), dist * (opts.scale ?? 1)]
        }
      },
      color,
      { wrap: true, loop: opts.closed }
    )
  }
  stroke(points, radius, color, n = 7, samples = 4, opts = {}) {
    return this.tube(curve(points, samples), radius, color, n, opts)
  }
  // Row data is height, radius, optional tint. Facets preserve intentional
  // ledges on turned bronze and hard chisel cuts on masonry.
  turn(p, rows, color, n = 16, angle = 0, flat = false) {
    const at = (a, r) => [p[0] + r[1] * cos(a), p[1] + r[0], p[2] + r[1] * sin(a)]
    let travel = 0
    for (let j = 1; j < rows.length; j++) {
      const a = rows[j - 1],
        b = rows[j],
        c = a[2] ?? color
      if (flat) {
        for (let i = 0; i < n; i++) {
          const l = angle + (i / n) * TAU,
            r = l + TAU / n
          this.quad(at(l, a), at(l, b), at(r, b), at(r, a), c)
        }
      } else {
        const length = Math.hypot(b[0] - a[0], a[1] - b[1])
        const slope = unit([b[0] - a[0], a[1] - b[1], 0])
        this.patch(
          n,
          1,
          (u, v) => {
            const alpha = angle + u * TAU
            return {
              p: at(alpha, v === 0 ? a : b),
              n: [cos(alpha) * slope[0], slope[1], sin(alpha) * slope[0]],
              uv: [u * TAU * 0.5 * (a[1] + b[1]), travel + v * length]
            }
          },
          c,
          { wrap: true }
        )
        travel += length
      }
    }
    return this
  }
  // A straight extruded profile with a bevel cut into each exposed edge.
  batten(a, b, r, color, depth = r, bevel = 0.14, ref = null) {
    const axis = unit(sub(b, a))
    const right = unit(cross(axis, ref || (abs(axis[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0])))
    const up = cross(right, axis)
    const cut = min(r, depth) * bevel
    const ring = [
      [depth - cut, r],
      [depth, r - cut],
      [depth, -r + cut],
      [depth - cut, -r],
      [-depth + cut, -r],
      [-depth, -r + cut],
      [-depth, r - cut],
      [-depth + cut, r]
    ]
    const p = ring.map(([w, h]) => point(a, right, w, up, h)),
      q = ring.map(([w, h]) => point(b, right, w, up, h))
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      this.quad(p[i], p[j], q[j], q[i], color)
      this.tri(a, p[j], p[i], color)
      this.tri(b, q[i], q[j], color)
    }
    return this
  }
  geometry() {
    const g = super.geometry()
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('finish', new T.Float32BufferAttribute(this.kinds, 1))
    return g
  }
}
