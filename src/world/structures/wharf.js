import * as T from 'three'
import { Form, steps } from '../../core/form.js'
import { TAU, PI, add, cos, mix, blend, polar, rng } from '../../core/forge.js'
import { frame, offerLamp, tiledRoof, hall } from './pavilion.js'
import { buildings } from './architecture.js'
import { landCaster } from '../../render/sunlight.js'
import { surround } from '../../render/indirect.js'
import { teaRoom } from './tearoom.js'
import { along, urn, trunk, hawser, basket } from './freight.js'
import { plaque, teahouse } from './woodwork.js'
import { shore } from '../shore.js'

const heartwood = 0x573224,
  cedar = 0x814632,
  oak = 0x8f5c36,
  grain = 0xb5854e
const shale = 0x60635e,
  red = 0x993627,
  green = 0x1c3937
const iron = 0x302622,
  brass = 0xb5803d,
  hay = 0x907144

// The ferry faces the approach from the water. Local Z comes towards
// the arena. Keeping the layout in metres also aligns the stairs, posts,
// sills and the landing plank with the crew of the moored boats.
export function landing(x, d, y = 0, yaw = 0, size = 1) {
  const at = frame(-x, -d, y, PI + yaw)
  return (u = 0, v = 0, w = 0) => at(u * size, v * size, w * size)
}
export function quayside(batch, ctx, parent, name) {
  const model = batch.make(parent, buildings(ctx, batch.lights))
  model.name = name
  model.layers.enable(2)
  model.layers.enable(landCaster)
  return model
}
const raised = (p, h) => [p[0], p[1] + h, p[2]]
function mooring(f, p, height, radius, lit = false) {
  const rise = (t) => raised(p, t)
  f.appearance(1).rod(rise(-1.696), rise(height), radius * 1.114, radius, heartwood, 12, true)
  f.appearance(0, 0.612)
  f.turn(
    rise(height),
    [
      [-0.043, radius * 1.07],
      [0, radius * 1.084],
      [0.012, radius],
      [0.016, 0.0]
    ],
    iron,
    12
  )
  f.turn(
    rise(height),
    [
      [-0.037, radius * 1.093],
      [-0.031, radius * 1.098]
    ],
    brass,
    12
  )
  f.appearance(0, 0.039)
  for (let i = 0; i < 3; i++) {
    const y = height - 0.096 - 0.022 * i
    f.tube(
      steps(15, (t) => add(rise(y + 0.003 * cos(t * TAU)), polar(t * TAU, radius + 0.012))),
      0.011,
      hay,
      5,
      { closed: true }
    )
  }
  if (lit) {
    f.appearance(1)
    f.batten(rise(height), rise(height + 1.513), 0.045, cedar)
    const k = rise(height + 1.443)
    f.batten(add(k, [-0.084, 0, 0]), add(k, [0.388, 0, 0]), 0.031, oak, 0.058)
    f.beam(rise(height + 1.157), add(k, [0.215, 0, 0]), 0.023, cedar)
    offerLamp(f, add(k, [0.312, 0, 0]), 0.148, 0.131)
  }
}
export function platform(f, A, width, length, boards, posts, seed = 632, rail = false) {
  const r = rng(seed),
    w = width * 0.5,
    d = length * 0.5
  const spacing = length / (posts - 1)
  f.appearance(1)
  for (const x of [-w + 0.178, 0, w - 0.178]) {
    f.batten(A(x, -0.153, -d - 0.097), A(x, -0.153, d + 0.097), 0.091, heartwood, 0.075)
  }
  for (let i = 0; i < posts; i++) {
    const z = d - i * spacing
    f.appearance(1).batten(A(-w - 0.113, -0.261, z), A(w + 0.113, -0.261, z), 0.103, cedar, 0.088)
    for (const side of [-1, 1]) {
      const p = A(side * (w - 0.121), 0, z)
      mooring(f, p, i === 0 ? 0.414 : 0.281 + 0.063 * r(), 0.093, !i && side === -1 && rail)
      f.appearance(1)
      if (i < posts - 1) {
        f.batten(
          A(side * (w - 0.237), -0.87, z),
          A(side * (w - 0.237), -0.212, z - spacing * 0.654),
          0.068,
          oak,
          0.061
        )
        f.batten(
          A(side * (w - 0.237), -0.87, z - spacing),
          A(side * (w - 0.237), -0.212, z - spacing * 0.654),
          0.062,
          oak,
          0.061
        )
        if (rail && i > 0) {
          const sag = 0.11 + 0.04 * r()
          f.appearance(0)
          f.tube(
            steps(9, (t) => A(side * (w - 0.121), 0.191 - sag * t * (1 - t) * 4, z - spacing * t)),
            0.016,
            hay,
            6
          )
        }
      }
    }
  }
  f.appearance(1)
  const along = length / boards
  for (let i = 0; i < boards; i++) {
    const z = d - (i + 0.5) * along
    const color = blend(oak, heartwood, 0.208 + r() * 0.552)
    const j = 0.006 * r()
    const left = A(-w + 0.044 * r(), -0.032 + j, z),
      right = A(w - 0.044 * r(), -0.032 + j, z + 0.009 * r())
    f.batten(left, right, 0.03, color, along * 0.485)
    f.appearance(0, 0.718)
    for (const u of [-w + 0.19, w - 0.19]) {
      const p = A(u, j, z)
      f.rod(raised(p, -0.009), raised(p, 0.002), 0.011, 0.012, iron, 6, true)
    }
    f.appearance(1)
  }
}

function wall(f, x0, x1, d, y, h = 1.38, depth = 0.621, seed = 365) {
  const r = rng(seed)
  const A = landing((x0 + x1) * 0.5, d, y),
    w = (x1 - x0) * 0.5
  const rows = Math.round(h / 0.285)
  const dy = h / rows
  f.appearance(4)
  for (let j = 0; j < rows; j++) {
    let x = -w
    const top = -dy * j - dy * 0.5
    while (x < w - 0.018) {
      const x1 = Math.min(w, x + 0.347 + 0.441 * r())
      const z = 0.023 * (r() - 0.5)
      const col = blend(0x56554d, j === 0 ? 0xb7a889 : 0x878674, r())
      f.batten(A(x + 0.003, top, z), A(x1 - 0.003, top, z), dy * 0.486, col, depth * 0.5 + r() * 0.016, 0.071)
      x = x1
    }
  }
}
function rail(f, A, s0, s1, y, z, count) {
  const x = (i) => mix(s0, s1, i / count)
  f.appearance(1)
  for (let i = 0; i <= count; i++) {
    const u = x(i)
    f.appearance(1)
    f.batten(A(u, y - 0.153, z), A(u, y + 0.763, z), 0.057, cedar)
    f.appearance(0, 0.57)
    f.rod(A(u, y + 0.749, z), A(u, y + 0.783, z), 0.083, 0.084, iron, 8, true)
    f.rod(A(u, y + 0.783, z), A(u, y + 0.816, z), 0.071, 0.031, brass, 8, true)
    if (i === count) continue
    f.appearance(1)
    f.batten(A(u, y + 0.621, z), A(x(i + 1), y + 0.621, z), 0.044, red, 0.059)
    f.beam(A(u, y + 0.159, z), A(x(i + 1), y + 0.159, z), 0.033, heartwood)
    for (let j = 1; j <= 3; j++) {
      const a = x(i + j / 4)
      f.beam(A(a, y + 0.171, z), A(a, y + 0.626, z), 0.022, oak, 0.026)
    }
  }
}
function gate(f, A) {
  for (let side of [-1, 1]) {
    const x = 1.261 * side
    for (let z of [-0.411, 0.411]) {
      f.appearance(4)
      f.turn(
        A(x, -0.203, z),
        [
          [0, 0.158],
          [0.216, 0.158],
          [0.274, 0.144],
          [0.337, 0.126],
          [0.355, 0.091]
        ],
        shale,
        10
      )
      f.appearance(1).rod(A(x, 0.127, z), A(x, 2.38, z), 0.119, 0.101, red, 16)
      f.appearance(0, 0.484)
      for (let y of [0.152, 0.241, 1.947, 2.023])
        f.rod(A(x, y, z), A(x, y + 0.044, z), 0.119, 0.122, brass, 12)
      f.appearance(1)
      for (let j = 0; j < 3; j++) {
        const t = 2.069 + j * 0.121
        const l = 0.123 + (j % 2 === 1 ? 0.379 : 0.182)
        const w = j % 2 === 0 ? 0.466 : 0.146
        f.batten(A(x - w, t, z), A(x + w, t, z), 0.061, j === 1 ? green : heartwood, 0.098)
        f.batten(A(x, t, z - l), A(x, t, z + l), 0.055, red, 0.087)
      }
    }
  }
  for (let side of [-1, 1]) {
    const z = 0.419 * side
    f.appearance(1)
    f.batten(A(-1.873, 2.362, z), A(1.873, 2.362, z), 0.116, red, 0.133)
    f.batten(A(-1.648, 2.481, z), A(1.648, 2.481, z), 0.041, grain, 0.145)
  }
  for (let side of [-1, 1]) {
    offerLamp(f, A(side * 1.634, 2.296, 0.606), 0.19, 0.207)
  }
  plaque(f, (x, y, z) => A(x, y + 2.207, z + 0.79), '落霞渡', 1.438, 0.446)
  tiledRoof(f, A, 2.485, 2.114, 1.167, 0.636, 0.381, true)
}
function yard(f) {
  const dock = landing(-5.994, 22.19, 0.767)
  f.appearance(4)
  f.batten(dock(-7.784, -0.573), dock(7.784, -0.573), 0.568, shale, 3.56)
  wall(f, -14, 2, 18.764, 0.773)
  for (let side of [-1, 1]) {
    const u = -6 + side * 7.863
    for (let i = 0; i < 14; i++) {
      const q = landing(u, 18.641 + i * 0.549, 0.762)
      f.batten(q(0, -0.627, -0.291), q(0, -0.627, 0.299), 0.622, shale, 0.153)
    }
  }
  const steps = landing(-1.52, 18.394, 0.132)
  for (let i = 0; i < 5; i++) {
    const y = (5 - i) * 0.1276
    f.batten(steps(-1.18, y - 0.347, i * 0.305), steps(1.18, y - 0.347, i * 0.305), 0.346, 0x77776a, 0.154)
  }
  gate(f, landing(-1.52, 19.341, 0.767))
  rail(f, dock, -7.933, -2.298, 0, 3.51, 5)
  rail(f, dock, -0.653, 3.173, 0, 3.51, 4)
  const access = landing(-7.47, 18.427, 0.186)
  for (let i = 0; i < 4; i++) {
    const y = (4 - i) * 0.147
    f.appearance(4)
    f.batten(access(-0.829, y - 0.32, i * 0.28), access(0.829, y - 0.32, i * 0.28), 0.319, 0x80796a, 0.141)
  }
  rail(f, dock, 5.827, 7.723, 0, 3.51, 2)
  platform(f, landing(-1.52, 14.393, 0.129), 2.646, 5.407, 29, 5, 1629, true)
  platform(f, landing(-7.92, 17.136, 0.183, PI * 0.5), 2.34, 9.967, 55, 8, 2371)
}

export function houses(ctx, parent) {
  const cast = []
  const village = new Form()
  yard(village)
  cast.push(quayside(village, ctx, parent, '渡头'))
  const store = new Form()
  teahouse(store, landing(-7.47, 22.319, 0.782))
  hall(store, landing(-12.608, 23.045, 0.876, -0.286, 1.548), 1.744, 2.18, 1, 517)
  cast.push(quayside(store, ctx, parent, '归雁茶肆'))
  const room = new Form()
  teaRoom(room, landing(-7.47, 22.319, 0.928))
  cast.push(quayside(room, ctx, parent, '茶堂'))
  const order = new Form()
  const deck = landing(-1.52, 14.393, 0.129)
  hawser(order, along(deck, -0.624, 0, 2.151, 1, -0.396))
  trunk(order, along(deck, 0.781, 0, 0.721, 1, 0.033))
  basket(order, along(deck, 0.796, 0.419, 0.722), 1)
  urn(order, along(deck, 0.718, 0.003, 1.275), 2)
  basket(order, along(deck, -0.763, 0.005, -0.061), 0)
  urn(order, along(deck, -0.763, 0.091, -0.061, 0.847), 4)
  const side = landing(-7.92, 17.136, 0.183)
  hawser(order, along(side, 0.47, 0, 0.843, 1, 0.217))
  for (let i = 0; i < 3; i++) trunk(order, along(side, -1.276 - i * 0.88, 0, -0.178, 1, 0.224 - 0.113 * i))
  trunk(order, along(side, -1.63, 0.42, -0.153, 1, -0.151))
  for (let j = 0; j < 6; j++)
    urn(order, along(side, 1.7 + (j % 3) * 0.562, 0, -0.535 + Math.floor(j / 3) * 0.5), j)
  basket(order, along(side, 2.32, 0, 0.609), 1)
  cast.push(quayside(order, ctx, parent, '货栈'))
  surround(cast, landing(-6.243, 19.161, 3.114), [18.127, 8.044, 16.335], 0.082)
}

function peninsula(ctx, parent) {
  const w = shore(ctx, parent, 61576)
  w.woods(-18.19, 20, 7.79, 5.14, 5.91, 0.613)
  w.woods(-12.126, 32.42, 10.94, 7.36, 6.91, 0.735)
  w.woods(-5.637, 31.78, 5.708, 4.885, 5.689, 0.849)
  w.woods(0.854, 27.9, 5.35, 3.54, 4.29, 0.817)
  w.place(-15.472, 14.423, 5.47, 1.13, 4.751, 6)
  w.tree(-12.849, 15.179, 1.447, 4.267, -1)
  w.tree(-15.711, 12.712, 1.947, 4.279)
  w.tree(0.776, 23.039, 1.774, 4.436, 1)
  w.tree(2.195, 21.678, 1.316, 3.28)
  w.finish()
  const east = shore(ctx, parent, 52337)
  east.woods(19.384, 7.936, 6.849, 6.621, 9.771, 0.617)
  east.woods(14.844, 18.28, 6.709, 4.545, 6.298, 0.758)
  east.woods(13.64, 26.31, 8.686, 5.814, 6.356, 0.726)
  east.woods(7.91, 20.644, 3.424, 1.441, 4.175, 1.29)
  east.tree(9.951, 14.76, 1.96, 3.94)
  east.tree(8.925, 17.131, 1.23, 3.769, -1)
  east.tree(13.71, 10.86, 2.12, 4.649)
  east.tree(16.92, 4.712, 2.53, 4.71, 1)
  east.finish()
}
export function harbour(ctx, parent) {
  const root = new T.Group()
  root.name = '归雁渡'
  parent.add(root)
  peninsula(ctx, root)
  houses(ctx, root)
  ctx.harbour = root
}
