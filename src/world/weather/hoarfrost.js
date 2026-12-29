import { PI, TAU, cos, sin, add, sub, mul, unit, mix, lerp, polar, rgb, rng } from '../../core/forge.js'
import { noise, octave } from '../terrain.js'

// Profiles 6 and 7 in the building material shade powder and clear ice.
// The snow curls down over the ledge, then vanishes underneath it.
const alabaster = 0xdce4ec
export function driftAlong(f, a, b, halfWidth, depth, seed = 13, side = 1) {
  const d = unit(sub(b, a)),
    normal = unit([-d[2], 0, d[0]])
  const length = Math.hypot(...sub(b, a))
  const n = Math.min(64, Math.max(8, Math.ceil(22 * length)))
  f.appearance(6, 0.0)
  f.patch(
    n,
    11,
    (u, v) => {
      const angle = -0.22 + v * (PI + 0.44)
      const h = Math.max(0, sin(PI * u)) ** 0.434
      const fold = octave(u * length * 3.1 + seed, v * 3.01 + 1)
      const bulge = (0.71 + 0.47 * fold) * h
      const drift = (0.129 * (fold - 0.5) + 0.163 * sin(11 * u + seed) + 0.043 * cos(26 * u)) * halfWidth
      const edge = mix(0.713, 1, fold) * side
      const lateral = cos(angle) * halfWidth * bulge * (cos(angle) > 0 ? 1 : edge)
      const cover = sin(angle) * depth * bulge * (0.49 + 0.83 * fold)
      const p = add(lerp(a, b, u), mul(normal, lateral + drift))
      p[1] += cover - 0.006
      return { p, c: rgb(alabaster, 0.822 + 0.235 * fold + 0.037 * noise(u * 51, v * 17)) }
    },
    alabaster
  )
}
export function icicles(f, a, b, count, scale, seed, avoid = () => false) {
  const r = rng(seed)
  for (let j = 0; j < count; j++) {
    const q = (j + 0.721 * r()) / count
    if (avoid(q)) continue
    const pt = lerp(a, b, q)
    const w = (0.53 + 0.63 * r()) * scale
    const h = w * (1.91 + 15 * r() ** 1.87)
    const lean = w * 0.43 * (r() - 0.5),
      lateral = w * 0.38 * (r() - 0.5)
    const seed = r() * 91
    const color = rgb(0xcacedd, 0.684 + r() * 0.31)
    f.appearance(7, 0.198, 0.13)
    f.patch(
      6,
      5,
      (u, v) => {
        const angle = u * TAU + lean * v * 28
        const radius = (1 - v) ** 0.778 * w * (0.527 + noise(seed + v * 8, cos(angle) * 2) * 0.61)
        const p = add(pt, polar(angle, radius, w * 0.47 - v * h))
        p[0] += lean * v
        p[2] += lateral * v
        return { p, c: rgb(color, 0.51 + 0.66 * v), uv: [u, v] }
      },
      color,
      { wrap: true }
    )
  }
}
