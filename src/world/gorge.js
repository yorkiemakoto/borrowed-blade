import { bambooForest } from './foliage/bamboo.js'
import { precipiceInn } from './structures/pavilion.js'
import { watercourses } from './water/cataract.js'
import * as T from 'three'
import { reflectionSurface } from '../render/visibility.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { site, cragMaterial, grid, noise, octave, stonefield } from './terrain.js'
import { TAU, cos, sin, rng, abs, clamp, mix, smooth } from '../core/forge.js'
import { landCaster } from '../render/sunlight.js'

const facets = (n, p = 0.6) => Math.sign(n) * Math.pow(abs(n), p)

// Parallel bedding and vertical fractures break up the flat-topped walls.
// The near escarpments have a ledge at the brink of each cataract.
export function massifs(ctx, parent, seed = 1847) {
  const rand = rng(seed)
  const columns = [],
    charts = []
  function column(u, d, w, b, height, lean = 0, bank = 0, foot = -1.65, detail = 1) {
    const sides = detail === 1 ? 56 : 32
    const levels = detail === 1 ? 39 : 18
    const id = rand() * 32,
      heading = (rand() - 0.5) * 0.83
    const ledges = 3 + Math.floor(rand() * 5)
    const taper = rand() * 0.19 + 0.038
    const slant = rand() * 0.17 - 0.085
    const shape = rand() * 0.35 + 0.38
    const dx = 0.043 * (rand() - 0.5)
    const out = grid(
      sides,
      levels,
      (a, v, j, k) => {
        const t = clamp((v * levels) / (levels - 3)),
          angle = TAU * a
        const x = cos(angle),
          z = sin(angle)
        const q = facets(x, shape),
          r = facets(z, shape)
        const vein = octave(x * 2.15 + id + t * 0.185, z * 2.11 + t * 0.38)
        const rim = noise(x * 4.722 + id - t * 0.61, z * 5.62 - id * 0.76 + t * 1.78)
        const cleft = noise(x * 8.765 + id + t * 0.247, z * 8.465 - t * 0.215)
        const strata = t + 0.075 * (z * 0.54 + x * 0.93) + 0.086 * (vein - 0.513)
        const corrugation = noise(strata * ledges, x * 0.87 + z * 0.52 + id)
        const joint = smooth((0.297 - cleft) * 7.2)
        const striation = 0.064 * (noise(strata * 20.32 + vein, z * 3.16 + id) - 0.526)
        const indent = 0.058 * smooth((0.247 - corrugation) * 6.24)
        const relief = 0.612 + 0.528 * vein + 0.135 * rim - 0.149 * joint + 0.06 * cleft + striation - indent
        const bulge =
          0.991 + slant * t + 0.146 * (corrugation - 0.47) - t * t * taper + 0.032 * sin(t * 8.4 + id)
        const cap = Math.max(0, k - levels + 3) / 3
        const width = relief * bulge * (1.0 - cap ** 1.75)
        const summit = 0.26 * (octave(q * 1.386 + id + 7.42, r * 1.17) - 0.39) + dx * x + 0.048 * bank * r
        const chisel = (d > 27.6 && height > 3.1 ? 1 : 0) * t ** 3 * (1 - cap)
        const split = chisel * (0.602 * vein + 0.472 * rim + 0.386 * cleft - 1.02 * joint - 0.594 + 0.48 * q)
        const y =
          mix(foot, height, t) +
          split +
          Math.min(3.0, height - foot) *
            (t ** 3 * summit * (1.0 - cap) + 0.052 * (rim * cleft - 0.25) * (1.0 - cap) + cap * 0.049)
        const x1 = (q * cos(heading) - r * sin(heading)) * width
        const z1 = (r * cos(heading) + q * sin(heading)) * width
        const p = site(u + lean * t + w * x1, d + bank * t + b * z1, y)
        return {
          point: p,
          props: [
            0.164 + 0.4 * rim + 0.263 * vein - 0.167 * joint + 0.132 * corrugation,
            corrugation,
            2.0 + 0.5 * joint
          ]
        }
      },
      true
    )
    columns.push(out)
    charts.push({ nx: sides, ny: levels, wrapped: true })
    return function crest(angle, ring = 1) {
      const id = (levels - ring) * sides + (Math.round(angle * sides) % sides)
      const position = out.getAttribute('position')
      return [position.getX(id), position.getY(id), position.getZ(id)]
    }
  }
  function finish() {
    if (!columns.length) return
    const geo = mergeGeometries(columns)
    const m = new T.Mesh(geo, cragMaterial(ctx, true))
    m.layers.enable(landCaster)
    // Opaque pillars interpenetrate. Write only depth first to prevent the
    // same pixel running a full wet-rock shader for every concealed layer.
    const front = new T.ShaderMaterial({
      side: T.DoubleSide,
      colorWrite: false,
      vertexShader: m.material.vertexShader,
      fragmentShader: 'void main(){gl_FragColor=vec4(0.);}'
    })
    const shell = new T.Mesh(geo, front)
    shell.name = '峡壁深度'
    shell.renderOrder = -90
    m.renderOrder = 7
    m.name = '千仞岩'
    parent.add(m, shell)
    columns.length = 0
    reflectionSurface(m, charts)
    charts.length = 0
    return m
  }
  return { column, finish }
}
function rainCliffs(ctx, parent) {
  const { column, finish } = massifs(ctx, parent)
  const blocks = [
    // Deepest branch of the cleft and the narrow opening to the sky.
    [-13, 35, 6, 5, 15, -0.2],
    [-7, 38, 5.5, 5, 12, 0.8],
    [-3.84, 43, 4.42, 4.0, 6.73, 1.0],
    [7.97, 43, 4.8, 6, 7.613, -1.3],
    [12.17, 35, 5.438, 7, 14, -2.04],
    [-8.74, 26.21, 4.8, 3.7, 11.27, -1.1],
    [-4.332, 28.82, 2.96, 4.27, 6.6, -0.3],
    [-2.41, 30.2, 2.14, 3.43, 4.993, -1.12],
    [-1.25, 32.72, 1.28, 2.78, 3.7, -0.91],
    [6.51, 31.69, 2.93, 4.1, 8.04, 0.4],
    [4.46, 30.12, 1.65, 2.11, 4.1, 0.86],
    // Left bank with three stepped spills. Shallow shelves pierce the flow.
    [-10.43, 15.54, 4.65, 4.07, 12.38, -0.73],
    [-6.58, 15.92, 3.77, 3.309, 7.13, -0.54],
    [-5.04, 18.849, 2.76, 3.64, 8.68, -0.76],
    [-3.87, 20.69, 1.68, 3.12, 6.064, -0.46],
    [-3.4, 16.107, 1.223, 3.19, 3.64, -0.471],
    [-3.19, 14.43, 1.326, 1.518, 2.61, -0.26],
    [-6.67, 12.27, 1.582, 2.176, 4.676, -0.69],
    [-4.91, 12.98, 1.148, 1.92, 3.84, 0.13],
    [-4.729, 11.61, 1.002, 0.736, 1.476, -0.23],
    [-7.2, 10.33, 1.14, 1.324, 2.71, 0.076],
    [-10.974, 9.49, 2.33, 3.4, 7.29, 0.44],
    [-11.77, 6.18, 3.3, 4.46, 8.08, -0.63],
    // The right bastion clears a terrace for the cliff shrine.
    [13.46, 19.88, 5.164, 4.68, 11.43, 0.73],
    [9.55, 21.18, 4.39, 5.91, 10.68, 0.71],
    [8.05, 17.23, 2.79, 2.43, 7.48, 0.869],
    [7.09, 23.78, 2.515, 2.61, 7.74, 0.582],
    [4.21, 24.763, 1.625, 2.69, 5.12, 0.331],
    [3.928, 23.485, 0.986, 1.314, 2.37, 0.293],
    [9.987, 12.176, 2.814, 3.362, 7.664, 0.63],
    [8.391, 13.317, 1.371, 1.146, 3.064, 0.211],
    [6.449, 14.874, 2.01, 1.811, 1.843, 0.501],
    [12.064, 8.88, 2.766, 4.992, 9.486, -1.484]
  ]
  const pine = ctx.garden.outcrop(parent, 1459),
    crown = rng(241)
  const grow = (at, n, size = 1) => {
    for (let i = 0; i < n; i++) {
      const p = at(crown(), crown() > 0.45 ? 2 : 1)
      pine.grow(p, (0.316 + crown() ** 1.51 * 0.803) * size, 1.08)
    }
  }
  for (let a of blocks) {
    const top = column(...a)
    if (a[1] > 20 && a[4] > 1.87) grow(top, 22)
  }
  const r = rng(5147)
  for (let [u, d, x, z, h] of blocks) {
    if (d > 30 || h < 1.3) continue
    for (let i = 0; i < 4; i++) {
      const a = r() * TAU
      column(
        u + x * 0.904 * cos(a),
        d + z * 0.934 * sin(a),
        x * (0.13 + 0.143 * r()),
        z * (0.12 + 0.18 * r()),
        h * (0.24 + r() * 0.47),
        -0.25 + r() * 0.5,
        0,
        -1,
        0
      )
    }
  }
  // Fractured pinnacles behind the ravine. Smaller plants stand on the
  // actual upper rings of the columns so their roots follow the breaks.
  for (const [x, d, w, y, lean] of [
    [-2.86, 42.46, 2.02, 8.572, -0.36],
    [-0.622, 42.1, 1.456, 7.42, -0.62],
    [1.14, 43.34, 0.643, 6.83, -0.63],
    [4.6, 41.08, 1.779, 8.39, 0.46],
    [2.636, 40.596, 0.903, 6.95, 0.413],
    [-1.357, 32.417, 0.69, 4.929, -0.248],
    [3.746, 31.723, 0.772, 5.862, -0.19]
  ]) {
    const at = column(x, d, w, 0.97 * w, y, lean, 0, -1.56, 0)
    grow(at, 13, 0.91)
  }
  pine.finish()
  finish()
}
export function rainPass(ctx, parent) {
  rainCliffs(ctx, parent)
  const rocks = stonefield(ctx, parent)
  const green = bambooForest(ctx, parent)
  const rand = rng(946)
  const ridge = (x, d, y, w, h, count) => {
    for (let j = 0; j < count; j++) {
      const s = rand(),
        k = 0.451 + rand() * 0.74
      const height = h * (0.446 + rand() * 0.469)
      const tip = site(x + (s - 0.5) * w, d + (0.5 - rand()) * 0.622, y + height * (rand() - 0.82))
      const sample = rocks.place(
        Math.floor(rand() * 6),
        tip,
        0.244 * k + height * 0.53,
        height,
        0.366 * k + 0.475 * height,
        rand() * TAU,
        0.14 + rand() * 0.37,
        0.29 * rand() - 0.184,
        false
      )
      const top = sample()
      if (top !== null && top > -0.24) green.ledge(tip[0], top, tip[2], 0.211 * k + height * 0.496, 0.824)
    }
  }
  for (let a of [
    [-7.404, 10.592, 4.588, 1.885, 0.37, 13],
    [-6.83, 9.484, 2.684, 1.704, 0.322, 9],
    [-7.989, 10.404, 3.33, 0.38, 1.114, 6],
    [-4.764, 11.249, 3.632, 1.42, 0.346, 7],
    [-3.841, 11.58, 3.61, 1.72, 0.46, 9],
    [-3.56, 13.49, 2.77, 2.012, 0.81, 9],
    [-2.73, 13.38, 1.235, 1.27, 0.701, 8],
    [-4.25, 10.472, 0.684, 1.39, 0.843, 12],
    [-5.63, 9.419, 0.371, 3.61, 0.524, 17],
    [-3.23, 11.7, 0.311, 3.01, 0.624, 13],
    [4.253, 22.64, 5.076, 3.53, 0.437, 14],
    [3.62, 21.581, 0.251, 2.78, 0.651, 14],
    [6.328, 13.394, 1.325, 3.03, 0.696, 11],
    [8.811, 12.899, 2.772, 1.891, 0.516, 9],
    [5.367, 15.592, 0.31, 1.9, 0.431, 7],
    [5.481, 20.651, 3.344, 0.943, 0.843, 8],
    [6.41, 15.614, 4.712, 1.672, 0.646, 12]
  ])
    ridge(...a)
  rocks.finish()
  green.finish()
  precipiceInn(ctx, parent)
  return watercourses(ctx, parent)
}
