import * as T from 'three'
export const { sin, cos, PI, pow, max, min, sqrt, abs } = Math,
  TAU = PI * 2
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (t) => {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
export const ramp = (a, b, t) => smooth((t - a) / (b - a))
export const ease = (t) => 1 - (1 - clamp(t)) ** 3
export const expo = (speed, dt) => 1 - Math.exp(-speed * dt)
export const rng = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
]
export const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1))
export const lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const polar = (a, r, y = 0) => [cos(a) * r, y, sin(a) * r]
export const rgb = (c, k = 1) =>
  typeof c === 'number'
    ? [(((c >> 16) & 255) * k) / 255, (((c >> 8) & 255) * k) / 255, ((c & 255) * k) / 255]
    : mul(c, k)
export const blend = (a, b, t) => lerp(rgb(a), rgb(b), t)
export const vec = (c) => new T.Vector3(...rgb(c))
export const group = (parent, x = 0, y = 0, z = 0) => {
  const child = new T.Group()
  child.position.set(x, y, z)
  parent?.add(child)
  return child
}
export const layer = (obj, n) => {
  obj.traverse((o) => o.layers.enable(n))
  return obj
}

// Build one vertex-coloured, indexed mesh per rigid part.
// The two material parameters store metal response and self-illumination.
export class Forge {
  constructor() {
    this.p = []
    this.n = []
    this.c = []
    this.mat = []
    this.ids = []
    this.metal = 0
    this.glow = 0
  }
  style(metal = 0, glow = 0) {
    this.metal = metal
    this.glow = glow
    return this
  }
  v(p, n, c, u = 1) {
    this.p.push(...p)
    this.n.push(...n)
    this.c.push(...rgb(c, u))
    this.mat.push(this.metal, this.glow)
    return this.p.length / 3 - 1
  }
  tri(a, b, c, col, back) {
    const n = unit(cross(sub(b, a), sub(c, a))),
      i = this.v(a, n, col)
    this.v(b, n, col)
    this.v(c, n, col)
    this.ids.push(i, i + 1, i + 2)
    return this
  }
  quad(a, b, c, d, col) {
    let n = unit(cross(sub(b, a), sub(d, a)))
    if (!n[0] && !n[1] && !n[2]) n = unit(cross(sub(c, a), sub(d, a)))
    const i = this.v(a, n, col)
    this.v(b, n, col)
    this.v(c, n, col)
    this.v(d, n, col)
    this.ids.push(i, i + 1, i + 2, i, i + 2, i + 3)
    return this
  }
  box(p, size, col, yaw = 0) {
    const [x, y, z] = mul(size, 0.5),
      s = sin(yaw),
      c = cos(yaw)
    const f = (a, b, d) => add(p, [a * x * c + d * z * s, b * y, -a * x * s + d * z * c])
    let t = f(-1, 1, -1),
      u = f(-1, 1, 1),
      v = f(1, 1, 1),
      w = f(1, 1, -1)
    let g = f(-1, -1, -1),
      h = f(-1, -1, 1),
      i = f(1, -1, 1),
      j = f(1, -1, -1)
    this.quad(t, u, v, w, col)
    this.quad(g, j, i, h, col)
    this.quad(t, g, h, u, col)
    this.quad(u, h, i, v, col)
    this.quad(v, i, j, w, col)
    this.quad(w, j, g, t, col)
    return this
  }
  beam(a, b, r, col, depth = r) {
    const x = unit(sub(b, a)),
      z = unit(cross(x, abs(x[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0])),
      y = cross(z, x)
    const p = (base, s, t) => add(add(base, mul(z, depth * s)), mul(y, r * t))
    const l = [p(a, -1, -1), p(a, 1, -1), p(a, 1, 1), p(a, -1, 1)]
    const u = [p(b, -1, -1), p(b, 1, -1), p(b, 1, 1), p(b, -1, 1)]
    for (let i = 0; i < 4; i++) {
      let j = (i + 1) % 4
      this.quad(l[i], u[i], u[j], l[j], col)
    }
    this.quad(...l, col)
    this.quad(...u.reverse(), col)
    return this
  }
  rod(a, b, r, R, col, n = 8, cap = false) {
    const axis = unit(sub(b, a)),
      x = unit(cross(axis, abs(axis[1]) > 0.96 ? [1, 0, 0] : [0, 1, 0])),
      z = cross(axis, x)
    const slope = (r - R) / (Math.hypot(...sub(b, a)) || 1)
    let start = this.p.length / 3
    for (let i = 0; i < n; i++) {
      let h = (i * TAU) / n,
        u = add(mul(x, cos(h)), mul(z, sin(h))),
        nn = unit(add(u, mul(axis, slope)))
      const pa = add(a, mul(u, r)),
        pb = add(b, mul(u, R))
      this.v(pa, nn, col)
      this.v(pb, nn, col)
      let s = start + 2 * i,
        e = start + 2 * ((i + 1) % n)
      this.ids.push(s, e, s + 1, s + 1, e, e + 1)
    }
    if (cap)
      for (let i = 0; i < n; i++) {
        let a0 = (TAU * i) / n,
          a1 = (TAU * (i + 1)) / n
        const ring = (p, r, t) => add(add(p, mul(x, r * cos(t))), mul(z, r * sin(t)))
        if (r) this.tri(a, ring(a, r, a1), ring(a, r, a0), col)
        if (R) this.tri(b, ring(b, R, a0), ring(b, R, a1), col)
      }
    return this
  }
  pipe(points, r, col, n = 6, closed = false) {
    for (let i = 1; i < points.length; i++) this.rod(points[i - 1], points[i], r, r, col, n)
    if (closed) this.rod(points.at(-1), points[0], r, r, col, n)
    return this
  }
  ball(p, size, col, n = 12, m = 8) {
    if (typeof size === 'number') size = [size, size, size]
    let start = this.p.length / 3
    for (let j = 0; j <= m; j++) {
      const b = PI * (j / m - 0.5)
      for (let i = 0; i < n; i++) {
        let a = (i * TAU) / n,
          l = [cos(a) * cos(b), sin(b), sin(a) * cos(b)]
        const pos = add(
            p,
            l.map((v, i) => v * size[i])
          ),
          nn = unit(l.map((v, i) => v / size[i]))
        this.v(pos, nn, col)
        if (j < m) {
          let s = start + n * j + i,
            e = start + n * j + ((i + 1) % n)
          if (j !== 0) this.ids.push(s, s + n, e)
          if (j !== m - 1) this.ids.push(e, s + n, e + n)
        }
      }
    }
    return this
  }
  // Rows: height, x-radius, z-radius, x-offset, z-offset, optional colour.
  lathe(rows, col, n = 18, shape = null) {
    let prev, prevcol
    for (let j = 0; j < rows.length; j++) {
      const [y, xr, zr = xr, cx = 0, cz = 0, c = col] = rows[j],
        points = [],
        colors = []
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n,
          pt = [cx + xr * cos(a), y, cz + zr * sin(a)]
        const k = shape?.(pt, a, j, c, i) ?? c
        colors.push(k)
        points.push(pt)
      }
      if (prev) {
        const start = this.p.length / 3
        for (let i = 0; i < n; i++) {
          const d = (i + 1) % n,
            b = (i + n - 1) % n
          const rise = sub(points[i], prev[i])
          const normal = unit(cross(rise, add(sub(points[d], points[b]), sub(prev[d], prev[b]))))
          this.v(prev[i], normal, prevcol[i])
          this.v(points[i], normal, colors[i])
          let s = start + i * 2,
            e = start + d * 2
          this.ids.push(s, s + 1, e, s + 1, e + 1, e)
        }
      }
      prev = points
      prevcol = colors
    }
    return this
  }
  ring(p, r, R, col, n = 64, a0 = 0, a1 = TAU) {
    const at = (a, q) => add(p, polar(a, q))
    for (let i = 0; i < n; i++) {
      const a = mix(a0, a1, i / n),
        b = mix(a0, a1, (i + 1) / n)
      this.quad(at(a, r), at(b, r), at(b, R), at(a, R), col)
    }
    return this
  }
  geometry() {
    let geo = new T.BufferGeometry()
    for (let [key, v, size] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['pigment', this.c, 3],
      ['surface', this.mat, 2]
    ]) {
      geo.setAttribute(key, new T.Float32BufferAttribute(v, size))
    }
    geo.setIndex(this.ids)
    geo.computeBoundingSphere()
    return geo
  }
  make(parent, material, shadow = false) {
    let obj = new T.Mesh(this.geometry(), material)
    if (shadow) obj.layers.enable(1)
    parent?.add(obj)
    return obj
  }
}
