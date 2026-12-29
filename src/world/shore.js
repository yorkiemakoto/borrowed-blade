import * as T from 'three'
import { garden } from './foliage/flora.js'
import { site, around, heading, stonefield } from './terrain.js'
import { TAU, rng, cos, sin, min } from '../core/forge.js'

// A separate spatial batch for each small group of islands. Tree roots
// and grass follow the triangles of the local rocks. Planting on one
// bank never affects the seeded growth of the trees on the other side.
export function shore(ctx, group, seed) {
  const parent = new T.Group()
  parent.name = '石汀'
  group.add(parent)
  const plants = garden(ctx, parent, parent, seed + 71)
  const rocks = stonefield(ctx, parent),
    rand = rng(seed)
  const at = (x, d, y) => site(-x, -d, y)
  function place(x, d, w, h, b, id, turn = 0) {
    const p = at(x, d, -0.468)
    const surface = rocks.place(id, p, w, h + 0.468, b, -heading + turn, -0.06, 0.113, false)
    const radius = min(w, b)
    function root(u = 0, v = 0) {
      const [px, , pz] = at(x + w * u, d + b * v)
      const top = surface(px, pz)
      return top === null || top < -0.18 ? null : [px, top - 0.046, pz]
    }
    const count = Math.ceil(15 + 1.938 * radius)
    for (let j = 0; j < count; j++) {
      const a = (TAU * (j + rand() * 0.63)) / count,
        k = 0.639 + 0.48 * rand()
      const point = at(x + w * k * cos(a), d + b * k * sin(a), -0.441)
      const r = (0.114 + rand() * 0.216) * radius
      const height = 0.328 + h * (0.092 + 0.535 * rand())
      const sample = rocks.place(
        Math.floor(rand() * 6),
        point,
        r * (0.791 + 0.632 * rand()),
        height,
        r,
        TAU * rand(),
        rand() * 0.417,
        rand() * 0.23,
        false
      )
      if (rand() < 0.57) {
        const q = around(point, a - 0.01, r * 0.712, -0.033)
        rocks.place(
          Math.floor(rand() * 6),
          q,
          r * 0.624,
          0.364 + rand() * 0.421,
          r * 0.461,
          rand() * TAU,
          rand(),
          0.34,
          false
        )
      }
      const y = sample()
      if (y === null || y < -0.237) continue
      const bed = [point[0], y - 0.063, point[2]]
      plants.herbs(bed, 0.171 + rand() * 0.296, r * 0.271, 11, 0.56)
      if (y >= 0.32 && rand() < 0.476) plants.distant(bed, 0.709 + rand() * 1.461)
    }
    return root
  }
  function woods(x, d, w, h, b, load = 1, id = 6) {
    const base = place(x, d, w, h, b, id)
    const density = Math.ceil(w * b * load * 2.736)
    for (let j = 0; j < density; j++) {
      const a = TAU * rand(),
        t = Math.sqrt(rand()) * 0.897
      const p = base(t * cos(a), t * sin(a))
      if (!p) continue
      const height = 1.097 + 1.67 * rand() + 0.617 * rand() ** 2
      const scale = 1 - 0.49 * t
      if (j % 42 === 0 && load > 0.41) plants.pine(p, height * 1.31, 0.23 + 0.178 * rand(), rand() * TAU)
      else plants.distant(p, height * scale, 0.642 + rand() * 0.386)
      if (j % 3 === 0) plants.herbs(p, 0.34 * scale, 0.19, 6, 0.42)
    }
    return base
  }
  function tree(x, d, w, height, sign = 0) {
    const base = place(x, d, w, 0.416 + w * 0.263, w * 1.25, Math.floor(rand() * 6), rand() * TAU)
    const p = base() ?? at(x, d, 0.043)
    if (sign !== 0) plants.mapleTree(p, height, sign, 0.279 + rand() * 0.145, false)
    else plants.pine(p, height, 0.143 + 0.254 * rand(), 0.08 + rand() * TAU, true)
  }
  function finish() {
    rocks.finish()
    plants.finish()
  }
  return { woods, place, tree, finish, plants, rocks }
}
