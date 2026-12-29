import { PI, sin, abs, max, min, rgb, sub, unit, cross } from '../../core/forge.js'
import { curve, steps, point } from '../../core/form.js'
import { metal, lacquer, porcelain } from './wardrobe.js'
import { mask } from './masks.js'
import { coil, queueTie, pearlComb, browBand, vane, fillet } from './crownwork.js'

// A raised, fluted feather with a spine, an inset and two burnished bevels.
// The same motif is cut into the mask, crown and shoulder guards.
export function pinion(f, path, width, normal, color, gold, ivory = false, small = false) {
  const points = curve(path, small ? 3 : 5)
  const frames = points.map((p, i) => {
    const tangent = unit(sub(points[min(i + 1, points.length - 1)], points[max(0, i - 1)]))
    const across = unit(cross(normal, tangent)),
      n = unit(cross(tangent, across))
    return [across, n]
  })
  const rows = points.length - 1
  const form = (x, t, i) => {
    const [side, n] = frames[i]
    const l =
      width * (0.047 + 0.92 * sin(PI * t ** 0.76) ** 0.692 + 0.404 * (1 - t) ** 4) * (1 - 0.82 * t ** 8)
    const notch = abs(x) > 0.86 && i % 3 === 0 ? 0.91 : 1
    const ridge = 1 - abs(x)
    return point(points[i], side, x * l * notch, n, l * (0.14 + 0.433 * ridge + 0.128 * ridge ** 7))
  }
  f.appearance(ivory ? porcelain : lacquer, ivory ? 0.16 : 0.633)
  f.patch(
    small ? 4 : 8,
    rows,
    (u, t, i, j) => {
      const x = u * 2 - 1
      return { p: form(x, t, j), c: rgb(color, 0.71 + 0.52 * abs(x) + 0.179 * (1 - abs(x)) ** 4) }
    },
    color
  )
  f.appearance(metal, 0.906)
  for (let x of [-1, 0, 1]) {
    f.tube(
      steps(rows, (v, j) => form(x, v, j)),
      [0.044 * width, 0.106 * width, 0.05 * width, 0.008 * width],
      gold,
      small ? 4 : 5
    )
  }
  if (!small) {
    for (let j = 2; j < rows - 3; j += 2)
      for (let s of [-1, 1]) {
        const a = form(0, j / rows, j),
          b = form(0.84 * s, (j + 2) / rows, j + 2)
        f.rod(a, b, width * 0.042, 0.00009, gold, 4)
      }
  }
}

export { ironSurface } from './ironhat.js'
import { rainHat } from './ironhat.js'
function diadem(f, o) {
  const red = o.type === 1,
    storm = o.type === 2,
    white = o.type === 3
  if (storm) return rainHat(f, o)
  coil(f, o)
  const plumage = red ? 0x9c2d21 : 0xe5d4bf
  const crest = red ? 0x7f4120 : 0xd6b475
  const highlight = red ? o.gold : o.glint
  browBand(f, o)
  for (let s of [-1, 1]) {
    const dup = (p) => [p[0] * s, p[1], p[2]]
    if (red) {
      const horn = [
        [0.086, 0.062, 0.067],
        [0.133, 0.093, 0.045],
        [0.161, 0.155, 0.004],
        [0.185, 0.219, -0.066],
        [0.17, 0.257, -0.104]
      ].map(dup)
      f.appearance(metal, 0.83)
      fillet(
        f,
        horn,
        [0.023, 0.031, 0.027, 0.015, 0.006, 0.00038],
        [s * 0.4, 0.05, 1],
        0x9f582b,
        0x772020,
        o.gold
      )
      for (let j = -1; j <= 1; j++) {
        const length = 0.16 + j * 0.044
        vane(
          f,
          [
            [0.076, 0.056, 0.086],
            [0.111, 0.133, 0.069],
            [0.154 + j * 0.024, 0.166, 0.026],
            [0.18 + j * 0.021, 0.091 + length, -0.108 + j * 0.021]
          ].map(dup),
          0.0212,
          [s * 0.417, 0.21, 1],
          j === 0 ? plumage : crest,
          highlight
        )
      }
      vane(
        f,
        [
          [0.097, 0.032, 0.05],
          [0.153, 0.042, -0.014],
          [0.17, 0.081, -0.113],
          [0.134, 0.144, -0.19]
        ].map(dup),
        0.026,
        [s, 0, 0.27],
        crest,
        o.gold
      )
      for (let i = 0; i < 3; i++) {
        const a = 0.053 + i * 0.052
        vane(
          f,
          [
            [0.037, 0.116, -0.08],
            [0.092, 0.169, -0.147],
            [0.126, 0.172 + a * 0.48, -0.265],
            [0.129, 0.147 + a, -0.33 - i * 0.022]
          ].map(dup),
          0.018,
          [s, 0.58, 0.18],
          i === 1 ? plumage : 0x5e1b16,
          highlight,
          false,
          true
        )
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const t = i / 5
        vane(
          f,
          [
            [0.073, 0.063, 0.061],
            [0.093 + t * 0.063, 0.132, 0.034],
            [0.125 + t * 0.068, 0.196 - 0.069 * t, -0.036],
            [0.103 + 0.158 * t, 0.319 - t * 0.177, -0.117 - 0.131 * t]
          ].map(dup),
          0.025,
          [s * 0.46, 0.2, 1],
          plumage,
          highlight,
          true
        )
      }
      pearlComb(f, o, s)
    }
    vane(
      f,
      [
        [0.0, 0.071, 0.132],
        [0.045, 0.103, 0.118],
        [0.073, 0.162, 0.091],
        [0.02, 0.197, 0.063]
      ].map(dup),
      0.02,
      [s * 0.29, 0.23, 1],
      plumage,
      o.gold,
      white
    )
  }
  vane(
    f,
    [
      [0, 0.08, 0.136],
      [0, 0.131, 0.117],
      [0, 0.191, 0.092],
      [0, white ? 0.272 : 0.233, 0.032]
    ],
    0.029,
    [0, 0.36, 1],
    plumage,
    o.glint,
    white
  )
}
export function visor(f, o) {
  mask(f, o)
  queueTie(f, o)
  diadem(f, o)
}
