import { PI, TAU, sin, cos, abs, max, clamp } from '../core/forge.js'

// Measure the binding in a cross section normal to the steel. An angular
// position may touch the leather core, a lower ribbon or its raised edge.
export const gripStart = -0.285,
  gripEnd = -0.054,
  centre = -0.149
export const turns = (type) => [5.25, 5.75, 4.75, 6.25][type]
export const spread = (type) => (type === 2 ? 0.738 : type === 3 ? 0.822 : 0.886)
export const gripRatio = 0.918
export const coreRadius = (x) => {
  const t = clamp((x + 0.299) / 0.265)
  return 0.017 + 0.0023 * t - 0.00147 * sin(t * PI)
}
export const bindingRadius = (x, a, direction, delta, u) => {
  const lift = direction * cos(a * 2 + delta * direction)
  return coreRadius(x) + 0.00196 + 0.00109 * lift + 0.00054 * (1 - u * u)
}
export function gripRadius(type, x, angle) {
  const width = spread(type)
  const phi = ((x - gripStart) / (gripEnd - gripStart)) * TAU * turns(type) + PI * 0.25
  let r = coreRadius(x)
  for (const side of [-1, 1]) {
    const offset = angle - side * phi
    const d = offset - Math.round(offset / PI) * PI
    if (abs(d) > width) continue
    r = max(r, bindingRadius(x, phi, side, d, d / width))
  }
  return r
}
