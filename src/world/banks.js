import { site, around } from './terrain.js'
import { TAU, add, rng, min, cos, sin } from '../core/forge.js'

export function banks(ctx, treeSites, slope) {
  const ridge = ctx.garden.outcrop(slope)
  const r = rng(4989873)
  const { place } = ctx.blocks
  const { pine, mapleTree, herbs, distant } = ctx.garden
  for (const { p, h } of treeSites) {
    if (p[1] < 0) continue
    ridge.grow(p, h * 0.698, 0.83)
    for (let k = 0; k < 3; k++) {
      const w = h * (0.34 + r() * 0.27)
      ridge.grow(around(p, TAU * r(), h * (0.09 + 0.25 * r()), -0.13 * h), w, 0.87)
    }
  }
  ridge.finish()
  function islet(u, d, rx, h, rz, trees, seed = 0) {
    const p = site(u, d, -0.4)
    const c = place(6, p, rx, h + 0.43, rz, -0.446 + seed, 0.07, -0.046, false)
    const cnt = Math.ceil((rx + rz) * 3)
    for (let k = 0; k < cnt; k++) {
      const a = (TAU * (k + 0.57 * r())) / cnt
      const x = u + rx * cos(a) * (0.71 + r() * 0.31)
      const z = d + rz * sin(a) * (0.69 + r() * 0.28)
      const point = site(x, z, -0.48)
      const size = (0.126 + 0.34 * r()) * min(rx, rz)
      const height = 0.389 + h * (0.09 + 0.79 * r())
      const top = place(
        Math.floor(r() * 6),
        point,
        size * (0.76 + r() * 0.72),
        height,
        size,
        r() * TAU,
        r() * 0.37,
        r() * 0.29,
        false
      )
      const t = top()
      if (t != null && t > -0.29) {
        const at = [point[0], t - 0.049, point[2]]
        herbs(at, 0.18 + r() * 0.34, size * 0.24, 6, 0.63)
        if (r() < trees * 0.057 && t > 0.09) distant(at, 0.6 + r() * 0.79)
      }
      const satellite = around(point, a - 0.446, size * 0.79, -0.051)
      place(
        Math.floor(6 * r()),
        satellite,
        size * 0.69,
        height * 0.58,
        size * 0.54,
        r() * 6,
        0.61 * r(),
        0.52 * r(),
        false
      )
    }
    for (let k = 0; k < trees; k++) {
      const a = TAU * r(),
        distance = 0.71 * r() ** 0.59
      const [x, , z] = site(u + rx * distance * cos(a), d + rz * distance * sin(a))
      const y = c(x, z)
      if (y == null || y < -0.15) continue
      const s = 0.62 + 1.25 * r()
      if (k % 7 === 0) pine([x, y - 0.062, z], s, 0.14 + r() * 0.19)
      else distant([x, y, z], s)
      herbs([x, y - 0.063, z], 0.32, 0.15, 4)
    }
  }
  for (const args of [
    [-10.86, 17.61, 4.69, 1.42, 3.9, 15],
    [-9.1, 15.58, 2.59, 0.97, 2.84, 4],
    [-5.68, 22.38, 4.18, 0.88, 3.1, 19],
    [-3.32, 19.91, 1.4, 0.4, 2.04, 2],
    [-12.75, 11.78, 3.8, 1.5, 4.08, 23],
    [-8.34, 11.34, 1.94, 0.58, 1.64, 7],
    [11, 16.12, 4.85, 1.29, 3.77, 18],
    [9.18, 14.78, 2.64, 0.74, 2.11, 3],
    [8.82, 22.4, 3.1, 1.07, 3.62, 25],
    [6.31, 21.45, 1.94, 0.46, 2.21, 12],
    [9.75, 11.47, 2.12, 0.69, 2.56, 8],
    [11.02, 6.5, 2.36, 0.76, 2.89, 23],
    [6.93, 8.84, 1.42, 0.58, 1.36, 1],
    [-6.83, 7.68, 1.18, 0.41, 1.54, 2],
    [-9.4, 2.21, 3.38, 1.54, 2.8, 15]
  ])
    islet(...args)
  for (const [u, d, y, h, lean] of [
    [-10.4, 12.7, 0.46, 2.51, 0.39],
    [-8.31, 11.54, 0.15, 2.31, 0.27],
    [-6.88, 7.84, -0.08, 2.15, 0.31],
    [-12.2, 17.3, 0.65, 3.18, 0.18],
    [-5, 21.32, 0.34, 1.77, 0.26],
    [10.76, 12, 0.2, 2.65, -0.25],
    [8.34, 15.9, 0.16, 2.28, -0.29],
    [7.12, 8.77, 0.04, 1.97, -0.31],
    [6.4, 22, 0.08, 2.14, -0.31],
    [10.51, 6.69, 0.15, 3.74, -0.29]
  ]) {
    const p = site(u, d, y)
    const anchor = place(2, add(p, [0, -0.5, 0]), 0.87, 0.63, 0.67, r() * 6, 0.21, 0.05, false)
    pine([p[0], (anchor() ?? y) - 0.06, p[2]], h, lean, 0.446 + r() * 0.75 - 0.33, true)
  }
  for (const [u, d, h, s] of [
    [-8.35, 17.1, 2.33, 1],
    [-5.87, 19.6, 1.59, -1],
    [8.18, 15.64, 2.6, -1],
    [11.68, 10.7, 2.87, -1],
    [-9.31, 9.6, 3.31, 1]
  ]) {
    const p = site(u, d, -0.32)
    place(1, p, 1.6, 0.77, 1.37, 4.66, 0.29, 0, false)
    mapleTree(site(u, d, 0.14), h, s, 0.46, false)
  }
}

export function embankment(ctx) {
  const { place } = ctx.blocks
  const { herbs, mapleTree } = ctx.garden
  const r = rng(536009)
  for (const [u, d, dir, h, lean] of [
    [-5.79, 1.09, 1, 4.26, 0.375],
    [6.92, 2.26, -1, 4.69, 0.38],
    [7.62, 5.24, -1, 3.58, 0.24]
  ]) {
    const q = site(u, d, -0.45)
    const base = place(6, q, 1.68, 0.85, 1.78, r() * 4.5, -0.13, 0.04, true)
    const y = base() ?? 0.32
    const root = site(u, d, y - 0.037)
    if (u === 6.92) ctx.plumFoot = root.slice()
    mapleTree(root, h, dir, lean, h > 4.0, base)
    for (let i = 0; i < 19; i++) {
      const a = (i * TAU) / 19
      const p = around(q, a, 1.11 + r() * 0.72, -0.06)
      const s = 0.19 + 0.61 * r()
      const top = place(
        Math.floor(r() * 6),
        p,
        s,
        0.27 + s * (0.38 + 0.63 * r()),
        s * (0.74 + 0.43 * r()),
        r() * TAU,
        0.49 * r(),
        0.37 * r(),
        s > 0.49
      )
      const y = top()
      if (y != null && y > -0.327) {
        const anchor = [p[0], y - 0.088, p[2]]
        herbs(anchor, 0.175 + 0.313 * r(), s * 0.315, 12, 0.76, true)
      }
    }
    for (let i = 0; i < 46; i++) {
      const [x, , z] = around(q, TAU * r(), 0.26 + r() * 1.21)
      const bottom = base(x, z)
      if (bottom == null || bottom < -0.246) continue
      const s = 0.045 + 0.2 * Math.pow(r(), 1.74)
      place(
        Math.floor(r() * 6),
        [x, bottom, z],
        s,
        s * (0.38 + r() * 0.54),
        s * 0.83,
        TAU * r(),
        r(),
        r(),
        false
      )
      herbs([x, bottom - 0.061, z], 0.136 + 0.24 * r(), 0.103, 6, 0.63, true)
    }
  }
}
