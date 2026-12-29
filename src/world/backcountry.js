import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { site, octave, noise, grid } from './terrain.js'
import { rng, cos, sin, abs, mix, clamp, ramp, TAU } from '../core/forge.js'

// World-space terrain for the reverse angle. The visible pass stays
// open to the sunset. Each sector has a narrow bounding sphere, allowing
// the combat camera to skip the reverse slopes and their tree belts.
function polarPoint(a, d, y) {
  return site(sin(a) * d, cos(a) * d, y)
}

export function ridgePoint(angle, t, layer) {
  const distance = [123, 83, 54][layer],
    seed = layer * 23.267 + 197.246
  const a = angle + sin(t * 6.741 + seed) * 0.021
  const swell = octave(a * 4.107 + seed, t * 2.33 + seed)
  const rift = octave(a * 9.432 + swell + seed * 3.7, t * 2.414 + seed)
  const ledge = octave(a * 26.26 + seed, seed + t * 8.7)
  const strata = noise(a * 116 + seed, seed + 19.34 * t)
  const lift = 0.021 + 0.212 * swell + 0.09 * rift + 0.065 * ledge + 0.021 * strata
  const valley = ramp(0.01, 0.667, abs(angle - 3.25 - layer * 0.06))
  const dome = Math.pow(Math.max(0, sin(Math.PI * t)), 0.742)
  const broken = 0.684 + 0.611 * noise(angle * 2.71, seed * 4.89) + 0.143 * swell
  const rise = (0.58 + 0.39 * valley - 0.104 * layer) * broken
  const h = -1.49 + distance * (lift * (0.481 + 0.77 * rift) * dome * rise + 0.012 * strata)
  const d =
    distance * (0.857 + 0.281 * t - 0.227 * (rift - 0.48) - 0.31 * (swell - 0.48) + 0.082 * (ledge - 0.5))
  const azimuth = angle + 0.132 * (t - 0.5) * swell + 0.032 * ledge - 0.016
  return {
    point: polarPoint(azimuth, d, h),
    props: [0.061 + 0.683 * ledge + rift * 0.224, 0.27 + 0.41 * rift + 0.28 * dome, 0.16]
  }
}

export function backcountry(ctx, parent, material) {
  const sectors = 6
  for (let i = 0; i < sectors; i++) {
    const w = 3.912 / sectors,
      a = 1.211 + w * i
    const foliage = ctx.garden.outcrop(parent, 4906 + i * 269)
    const r = rng(496941 + i)
    const slopes = []
    for (let layer = 0; layer < 3; layer++) {
      const reach = layer === 2 ? 77 : 67
      slopes.push(
        grid(reach, 25, (s, t) => {
          const ridge = ridgePoint(a + s * w, t, layer)
          if (layer > 0 && t >= 0.137 && t < 0.687 && ridge.point[1] > 0 && r() < 0.34) {
            const h = (0.36 + r() * 0.82) * (layer === 1 ? 1.549 : 0.967)
            foliage.grow(ridge.point, h, 0.667)
          }
          return ridge
        })
      )
    }
    const mesh = new T.Mesh(mergeGeometries(slopes), material)
    mesh.name = '回雁岭'
    mesh.renderOrder = 9
    mesh.layers.enable(2)
    parent.add(mesh)
    foliage.finish()
  }
}

// Read the same survey at fractional grid coordinates. Using its cliffs,
// spurs, and cirques at different radii keeps silhouettes consistent with
// the high-resolution slope atlas away from the principal mountain.
function elevation(heights, u, v) {
  const [w, h] = heights
  const x = u * w,
    y = v * h
  const i = Math.min(w - 1, Math.floor(x)),
    j = Math.min(h - 1, Math.floor(y))
  const k = 2 + i + j * (w + 1)
  const low = mix(heights[k], heights[k + 1], x - i)
  const high = mix(heights[k + w + 1], heights[k + w + 2], x - i)
  return mix(low, high, y - j) * 0.125
}

export const glacierArcs = [
  // first angle, last angle, start U, end U, near radius, depth, vertical scale
  [0.568, 2.414, 0.931, 0.106, 31.7, 87.6, 0.0089],
  [2.01, 3.782, 0.081, 0.808, 23.4, 73.6, 0.0071],
  [3.411, TAU - 0.52, 0.954, 0.038, 34.2, 79.5, 0.0102]
]
export function glacierPoint(heights, j, s, t) {
  const [start, end, from, to, inner, depth, scale] = glacierArcs[j]
  const a = mix(start, end, s)
  const y = t * 0.899 + 0.023
  const warp = (noise(a * 2.4, j * 33.5) - 0.5) * 0.142
  const u = mix(from, to, s)
  const v = clamp(y + warp * sin(Math.PI * y))
  const z = elevation(heights, u, v)
  const crest = 0.922 + 0.419 * (noise(a * 3.49, j * 7) - 0.337)
  const ridges = ramp(0.0, 0.153, Math.min(s, 1 - s))
  const weight = crest * (0.438 + 0.562 * ridges)
  const height = scale * (z - 2115) * weight - 1.25 * (1 - ridges)
  const d = inner + depth * t + 4.82 * sin(4.71 * a + j * 1.377)
  return { point: polarPoint(a, d, height), props: [u, 1 - v, z * 0.001] }
}
export function glacierRim(ctx, parent, material) {
  const heights = new Uint16Array(ctx.library.divide)
  for (let j = 0; j < glacierArcs.length; j++) {
    const arc = glacierArcs[j]
    const horizontal = arc[2] < arc[3] ? 1 : -1
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: material.uniforms,
      defines: { RIM: horizontal },
      vertexShader: material.vertexShader,
      fragmentShader: material.fragmentShader
    })
    for (let i = 0; i < 3; i++) {
      const surface = grid(j === 2 ? 108 : 89, 121, (s, t) => glacierPoint(heights, j, (s + i) / 3, t))
      const peaks = new T.Mesh(surface, mat)
      peaks.name = '归云雪岭'
      peaks.renderOrder = 10
      peaks.layers.enable(2)
      parent.add(peaks)
    }
  }
}
