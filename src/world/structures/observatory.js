import { Form, steps, point } from '../../core/form.js'
import { PI, TAU, cos, sin, add, sub, mul, unit, lerp, rgb, rng } from '../../core/forge.js'
import { heading, stonefield } from '../terrain.js'
import { surround } from '../../render/indirect.js'
import { buildings } from './architecture.js'
import { frame, offerLamp } from './pavilion.js'
import { landCaster } from '../../render/sunlight.js'
import { icicles, driftAlong } from '../weather/hoarfrost.js'
import { dialSite } from './armillary.js'

const slate = 0x414855,
  pale = 0x858783,
  ash = 0x2e3137,
  wood = 0x53251b
const bronze = 0x745332,
  brass = 0xd6a35f
const centre = dialSite
const level = centre[2] - 2.058,
  yaw = 0.037
const origin = frame(centre[0], centre[1], level, yaw)
const raise = (p, y) => [p[0], p[1] + y, p[2]]
const axis = heading - yaw
const radial = (a, r, y = 0) => origin(sin(a) * r, y, cos(a) * r)
const normal = (a) => sub(radial(a, 1), origin(0, 0))
const basis =
  (p, a) =>
  (u, y, d = 0) =>
    point(raise(p, y), normal(a + PI / 2), u, normal(a), d)

function upright(f, p, h, a, lamp) {
  const local = basis(p, a)
  f.appearance(4, 0.04)
  f.turn(
    p,
    [
      [-0.036, 0.103],
      [0.042, 0.103],
      [0.078, 0.086],
      [0.087, 0.077],
      [h - 0.111, 0.064],
      [h - 0.089, 0.094],
      [h - 0.054, 0.097],
      [h, 0.062]
    ],
    slate,
    4,
    axis + PI * 0.25,
    true
  )
  f.appearance(0, 0.74)
  for (let y of [h - 0.076, 0.067])
    f.turn(
      p,
      [
        [y - 0.009, 0.094],
        [y + 0.009, 0.094]
      ],
      bronze,
      4,
      axis + PI * 0.25,
      true
    )
  f.appearance(4, 0.146).ball(local(0, h + 0.023), 0.068, pale, 10, 6)
  if (!lamp) return
  f.appearance(1)
  f.rod(local(0, h - 0.083), local(0, h + 0.67), 0.031, 0.023, wood, 9)
  f.batten(local(0, h + 0.641, -0.094), local(0, h + 0.661, 0.397), 0.021, wood)
  f.beam(local(0, h + 0.433), local(0, h + 0.655, 0.246), 0.0179, brass)
  f.appearance(0, 0.54)
  for (let v of [0.02, 0.353, 0.621, 0.689]) {
    f.turn(
      local(0, h + v),
      [
        [-0.017, 0.031],
        [-0.011, 0.042],
        [0.008, 0.042],
        [0.021, 0.033]
      ],
      brass,
      10
    )
  }
  f.appearance(0, 0.76, 0.084).ball(local(0, h + 0.738), [0.042, 0.067, 0.042], brass, 12, 6)
  offerLamp(f, local(0, h + 0.645, 0.31), 0.098, 0.076)
}
function stoneGrille(f, p, q, height) {
  const dx = unit(sub(q, p)),
    n = [-dx[2], 0, dx[0]]
  const line = (x, y, d = 0) => point(raise(lerp(p, q, x), y), n, d)
  f.appearance(4)
  for (let k = 0; k < 2; k++) {
    const h = k ? height - 0.132 : 0.11
    f.batten(line(0.015, h), line(0.985, h), 0.0314, slate, 0.038)
    f.batten(line(0.014, h + 0.038), line(0.986, h + 0.038), 0.0146, pale, 0.046)
  }
  driftAlong(f, line(-0.02, height - 0.083), line(1.03, height - 0.083), 0.065, 0.04, 6 + p[0])
  const h = height - 0.172,
    b = 0.158
  const part = (x, y, X, Y, d = 0.014) => f.batten(line(x, y), line(X, Y), d, pale)
  const nPanels = 4
  for (let k = 0; k < nPanels; k++) {
    const d = (k + 0.5) / nPanels
    const s = 0.42 / nPanels
    part(d - s, b, d - s, h)
    part(d + s, b, d + s, h)
    const y = (h + b) * 0.5
    for (let a of [-1, 1]) {
      part(d + s * a, y, d, b)
      part(d + s * a, y, d, h)
    }
    part(d, b, d, h, 0.009)
    part(d - s, y, d + s, y, 0.009)
    f.appearance(0, 0.75)
    f.ball(line(d, y), 0.034, bronze, 10, 7)
    f.appearance(4)
  }
}
function court(f) {
  const p = origin(0, 0)
  const fangle = axis + PI / 8
  f.appearance(4, 0.071)
  f.turn(
    p,
    [
      [-2.43, 2.688],
      [-1.79, 2.67],
      [-1.725, 2.674],
      [-1.61, 2.486],
      [-1.57, 2.446],
      [-0.411, 2.376],
      [-0.304, 2.533],
      [-0.272, 2.651],
      [-0.163, 2.651],
      [-0.113, 2.516],
      [-0.092, 2.754],
      [0, 2.754],
      [0, 0]
    ],
    slate,
    8,
    fangle,
    true
  )
  f.appearance(0, 0.71)
  f.turn(
    p,
    [
      [-0.311, 2.571],
      [-0.272, 2.653],
      [-0.256, 2.666],
      [-0.248, 2.658]
    ],
    bronze,
    8,
    fangle,
    true
  )
  f.turn(
    p,
    [
      [-1.717, 2.637],
      [-1.678, 2.618],
      [-1.655, 2.545]
    ],
    bronze,
    8,
    fangle,
    true
  )
  const r = rng(11316)
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4
    const at = basis(radial(a, 2.241), a)
    const left = radial(a - PI / 8, 2.549),
      right = radial(a + PI / 8, 2.549)
    f.appearance(4)
    for (let i = 0; i < 5; i++) {
      const n = i % 2 === 0 ? 4 : 5
      let start = -0.946
      for (let j = 0; j < n; j++) {
        const end = j === n - 1 ? 0.946 : start + (1.892 / n) * (0.84 + 0.31 * r())
        const y = -1.481 + 0.234 * i
        const w = 0.076 - i * 0.005
        f.batten(
          at(start + 0.006, y, -0.022),
          at(end - 0.005, y, -0.022),
          0.115,
          rgb(slate, 0.64 + 0.54 * r()),
          w,
          0.22
        )
        start = end
      }
    }
    const corner = radial(a - PI / 8, 2.445)
    f.batten(raise(corner, -1.72), raise(corner, -0.29), 0.096, pale, 0.088, 0.22)
    f.appearance(0, 0.516)
    for (let j = 0; j < 3; j++) {
      const t = j * 0.444 - 1.467
      f.turn(
        corner,
        [
          [t - 0.084, 0.117],
          [t - 0.063, 0.144],
          [t - 0.021, 0.148],
          [t + 0.007, 0.128]
        ],
        bronze,
        8
      )
    }
    // Gilt cloud panels on the projecting cornice.
    const lip = basis(radial(a, 2.451), a)
    for (let j = 0; j < 6; j++) {
      const t = (j - 2.5) * 0.326
      const line = steps(13, (u) => {
        const b = u * 2.36 * PI
        return lip(t + 0.122 * cos(b) * (1 - u * 0.88), -0.204 + sin(b) * (0.038 - 0.027 * u), 0.002)
      })
      f.tube(line, 0.0067, brass, 4)
    }
    if (k !== 1) {
      stoneGrille(f, left, right, 0.577)
      const ledge = basis(radial(a, 2.506), a)
      driftAlong(f, ledge(-1.128, 0.001), ledge(1.098, 0.001), 0.114, 0.063, 4.134 * k)
      icicles(
        f,
        ledge(-1.012, -0.079, 0.041),
        ledge(1.012, -0.079, 0.041),
        22,
        0.029,
        6283 + k,
        (v) => v < 0.14 || v > 0.89
      )
    }
    upright(f, left, 0.577, a - PI / 8, k === 0 || k === 2 || k === 3 || k === 7 || k === 5)
  }
}
function shrineSteps(f) {
  const a = PI / 4
  const at = basis(radial(a, 2.504), a)
  const width = 0.864
  const dz = 0.245,
    dy = 0.152,
    n = 13
  for (let i = 0; i < n; i++) {
    const t = i * dz,
      y = -i * dy
    f.appearance(4, 0.05)
    f.batten(
      at(-width, y - 0.096, t + 0.109),
      at(width, y - 0.096, t + 0.109),
      0.093,
      i % 2 ? slate : ash,
      0.139
    )
    f.batten(
      at(-width - 0.017, y - 0.024, t + 0.216),
      at(width + 0.017, y - 0.024, t + 0.216),
      0.026,
      pale,
      0.039
    )
    const reach = 0.219 + 0.273 * sin(2.407 * i) * 0.47
    for (let s of [-1, 1]) {
      const l = at(s * (width + 0.083), y + 0.006, t + 0.113),
        q = at(s * (width - reach), y + 0.006, t + 0.163)
      driftAlong(f, l, q, 0.181, 0.074, 21 + i * 1.416 + s)
    }
    if (i === 2 || i === 7 || i === 9) {
      driftAlong(f, at(-0.34, y + 0.006, t + 0.206), at(0.354, y + 0.006, t + 0.211), 0.064, 0.028, i + 5.646)
    }
    const height = 2.106 + y - 0.174
    const left = at(-0.804, y - 0.174 - height * 0.5, t + 0.079)
    const right = at(0.804, y - 0.174 - height * 0.5, t + 0.079)
    f.batten(left, right, height * 0.5, ash, 0.128, 0.057)
  }
  for (let side of [-1, 1]) {
    const ramp = (v, h = 0.0) => at(side * 0.975, -dy * v + h, 0.092 + dz * v)
    f.appearance(4)
    f.batten(ramp(0.0, -0.19), ramp(13, -0.19), 0.142, pale, 0.133)
    driftAlong(f, ramp(-0.1, -0.024), ramp(13.21, -0.024), 0.189, 0.087, 34 + side)
    icicles(
      f,
      add(ramp(0, -0.155), mul(normal(a + (side * PI) / 2), 0.121)),
      add(ramp(12, -0.155), mul(normal(a + (side * PI) / 2), 0.121)),
      16,
      0.019,
      217 + side
    )
    for (let v of [4, 8, 12]) upright(f, ramp(v, -0.064), 0.632, a + 0.5 * PI * side, v === 8)
    for (let k = 0; k < 12; k += 4) {
      const l = k === 0 ? at(side * 0.975, 0.0, -0.149) : ramp(k, -0.019)
      stoneGrille(f, l, ramp(k + 4, -0.019), 0.567)
    }
  }
}
export function observatory(ctx, parent) {
  const plinth = new Form()
  court(plinth)
  shrineSteps(plinth)
  const base = plinth.make(parent, buildings(ctx, plinth.lights))
  base.name = '候星台'
  base.layers.enable(2)
  base.layers.enable(landCaster)
  surround([base], origin, [10.49, 5.49, 10.97], 0.077, 0.613)
  const r = rng(5482)
  const stones = stonefield(ctx, parent)
  for (let i = 0; i < 48; i++) {
    const a = ((i + r() * 0.47) * TAU) / 48
    if (a > 0.491 && a < 0.973) continue
    const size = 0.23 + 0.631 * r()
    const x = radial(a, 2.312 + 0.58 * r(), -1.94)
    const h = size * (0.8 + 0.43 * r())
    stones.place(
      Math.floor(6 * r()),
      x,
      size,
      h,
      size * 0.69,
      r() * TAU,
      -0.21 + r() * 0.51,
      r() * 0.57,
      false
    )
  }
  stones.finish()
}
