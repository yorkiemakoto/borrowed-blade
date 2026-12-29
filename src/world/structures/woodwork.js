import { raisedLetter } from '../../core/inlay.js'
import { steps } from '../../core/form.js'
import { TAU, sub, unit, rgb, cos, sin, rng } from '../../core/forge.js'
import { offerLamp, tiledRoof } from './pavilion.js'

const ox = 0x873723,
  rust = 0x732e21,
  oil = 0x493025,
  ash = 0x2a211a,
  brown = 0x784128
const inky = 0x182521,
  light = 0xd1b792,
  blue = 0x164644,
  gold = 0xce933a,
  foil = 0xf6c872
const bronze = 0x78512f

export function plaque(f, A, word, w, h, vertical = false) {
  const x = w * 0.5,
    y = h * 0.5
  const rim = Math.min(w, h) * 0.095
  const radius = rim * 0.41
  f.appearance(1)
  f.batten(A(-x, 0, 0), A(x, 0, 0), y, oil, 0.042)
  f.batten(A(-x + rim, 0, 0.033), A(x - rim, 0, 0.033), y - rim, inky, 0.018)
  for (let s of [-1, 1]) {
    f.appearance(0, 0.69)
    f.batten(
      A(-x + radius, (y - radius) * s, 0.036),
      A(x - radius, (y - radius) * s, 0.036),
      radius * 0.792,
      gold,
      0.029
    )
    f.batten(
      A(s * (x - radius), -y + radius, 0.036),
      A(s * (x - radius), y - radius, 0.036),
      radius * 0.793,
      gold,
      0.029,
      0.14,
      unit(sub(A(1, 0, 0), A(0, 0, 0)))
    )
    f.rod(
      A(-x + 1.43 * rim, s * (y - 1.18 * rim), 0.047),
      A(x - 1.43 * rim, s * (y - 1.18 * rim), 0.047),
      rim * 0.079,
      rim * 0.079,
      gold,
      5
    )
    f.rod(
      A(s * (x - 1.49 * rim), -y + 1.18 * rim, 0.047),
      A(s * (x - 1.49 * rim), y - 1.18 * rim, 0.047),
      rim * 0.086,
      rim * 0.086,
      gold,
      5
    )
    for (let t of [-1, 1]) {
      const X = s * (x - rim * 0.91),
        Y = t * (y - rim * 0.93)
      f.ball(A(X, Y, 0.057), radius * 1.36, bronze, 10, 6)
      f.ball(A(X, Y, 0.077), radius * 0.65, foil, 8, 4)
    }
  }
  const advance = (vertical ? h - 0.49 * w : w - 0.49 * h) / word.length
  const size = Math.min(advance * 0.851, (vertical ? w : h) * 0.648)
  for (let j = 0; j < word.length; j++) {
    const offset = (j - (word.length - 1) * 0.5) * advance
    const layout = (u, v, z) => A(u + (vertical ? 0 : offset), v - (vertical ? offset : 0), z + 0.052)
    raisedLetter(f, word[j], layout, size, foil, 0.172)
  }
}

export function lattice(f, A, w, h, seed, lightLevel = 0.65) {
  const random = rng(seed)
  const x = w * 0.5,
    y = h * 0.5
  f.appearance(3, 0, lightLevel)
  f.patch(
    1,
    1,
    (u, t) => ({ p: A((u - 0.5) * w, (t - 0.5) * h, -0.04), uv: [u * 2.11, t] }),
    rgb(0xf3af60, 0.478 + 0.264 * lightLevel)
  )
  f.appearance(1)
  for (let side of [-1, 1]) {
    f.batten(A(-x, side * (y - 0.036), 0), A(x, side * (y - 0.036), 0), 0.041, oil, 0.058)
    f.batten(A(side * (x - 0.042), -y, 0), A(side * (x - 0.042), y, 0), 0.038, brown, 0.043)
    f.beam(A(-x, side * y * 0.781, 0.027), A(x, side * y * 0.781, 0.027), 0.012, rust)
  }
  for (let j = 0; j < 3; j++) {
    const c = (j - 1) * w * 0.273
    f.beam(A(c, -y + 0.018, 0.016), A(c, y - 0.02, 0.016), 0.018, oil, 0.022)
    if (random() < 0.299 || h < 0.565) continue
    const d = Math.min(0.114, w * 0.11)
    const pts = [
      [-d, 0],
      [0, d],
      [d, 0],
      [0, -d],
      [-d, 0]
    ]
    for (let a = 0; a < 4; a++) f.beam(A(...pts[a], 0.03), A(...pts[a + 1], 0.03), 0.014, brown)
    f.appearance(0, 0.424)
    f.ball(A(c, 0, 0.044), 0.019, gold, 7, 5)
    f.appearance(1)
  }
}

// Two separately framed shutters fold toward the street around the
// outer jamb. The bronze ring handle pivots from an eye on the stile.
function doorLeaf(f, A, s) {
  const a = 0.858
  const local = (u, v, w = 0) => A((0.716 - u * cos(a) + w * sin(a)) * s, v, u * sin(a) + w * cos(a))
  f.appearance(1)
  for (let i = 0; i < 4; i++) {
    const x = 0.081 + i * 0.163
    f.batten(local(x, 0.074), local(x, 1.942), 0.078, brown, 0.032)
  }
  for (let h of [0.178, 0.857, 1.936])
    f.batten(local(-0.016, h, 0.032), local(0.662, h, 0.032), 0.053, oil, 0.022)
  for (let k of [0.043, 0.611]) f.batten(local(k, 0.031, 0.023), local(k, 1.994, 0.023), 0.046, rust, 0.031)
  lattice(f, (u, v, w) => local(0.327 + u, 1.412 + v, 0.088 + w), 0.543, 0.907, 128, 0.016)
  f.appearance(0, 0.621)
  f.rod(local(0.569, 1.04, 0.097), local(0.569, 1.04, 0.139), 0.063, 0.032, bronze, 10, true)
  f.tube(
    steps(18, (t) => local(0.569 + 0.057 * cos(t * TAU), 0.99 + 0.057 * sin(t * TAU), 0.145)),
    0.008,
    gold,
    6,
    { closed: true }
  )
}

function brackets(f, A, span) {
  for (const s of [-1, 1]) {
    f.appearance(1)
    f.batten(A(-span, 0.023, s * 0.054), A(span, 0.023, s * 0.054), 0.041, blue, 0.053)
    f.batten(A(-span * 0.812, 0.105, s * 0.113), A(span * 0.812, 0.105, s * 0.113), 0.037, ox, 0.069)
    f.batten(A(-span * 0.32, 0.16, s * 0.143), A(span * 0.32, 0.16, s * 0.143), 0.041, gold, 0.083)
    f.beam(A(s * 0.069, -0.218, 0), A(s * span * 0.746, 0.019, 0), 0.036, brown, 0.043)
  }
}

export function teahouse(f, origin) {
  const r = rng(714),
    W = 3.226,
    D = 1.92
  const A = origin
  f.appearance(4)
  f.batten(A(-W - 0.329, 0.067), A(W + 0.329, 0.067), 0.066, 0x87816a, D + 0.333)
  f.appearance(1)
  f.batten(A(-W - 0.09, 2.34), A(W + 0.09, 2.34), 0.098, ash, D + 0.117)
  f.batten(A(-W - 0.14, 4.399), A(W + 0.14, 4.399), 0.067, oil, D + 0.124)
  for (let side = 0; side < 4; side++) {
    const s = side < 2 ? 1 : -1,
      odd = side % 2 !== 0
    const w = odd ? D : W,
      d = odd ? W : D
    const b = odd ? 3 : 5
    const span = (2 * w) / b
    for (let floor = 0; floor < 2; floor++) {
      const base = floor ? 2.444 : 0.149,
        head = floor ? 1.974 : 2.201
      const at = (u, v, p = 0) => (odd ? A((d + p) * s, base + v, u) : A(u, base + v, s * (d + p)))
      for (let j = 0; j <= b; j++) {
        const x = span * j - w
        const x0 = x + span * 0.5
        const front = side === 0
        f.appearance(4)
        f.rod(at(x, -0.032), at(x, 0.166), 0.127, 0.105, 0x504a3e, 10)
        f.appearance(1)
        f.rod(at(x, 0.141), at(x, head + 0.058), 0.099, 0.081, front ? ox : rust, 12)
        f.appearance(0, 0.473)
        f.rod(at(x, head - 0.269), at(x, head - 0.226), 0.097, 0.097, bronze, 10)
        f.rod(at(x, 0.17), at(x, 0.234), 0.108, 0.109, bronze, 10)
        if (front || odd) brackets(f, (u, v, w) => at(x + u, head - 0.177 + v, 0.067 + w), 0.321)
        if (j === b) continue
        f.appearance(1)
        f.batten(at(x, head - 0.071, 0.044), at(x + span, head - 0.071, 0.044), 0.088, rust, 0.079)
        if (j === 2 && !floor && front) {
          doorLeaf(f, (a, y, c) => at(x0 + a, y, c), 1)
          doorLeaf(f, (a, y, c) => at(x0 + a, y, c), -1)
          f.appearance(1)
          f.batten(at(x, 0.039), at(x + span, 0.039), 0.049, oil, 0.096)
          continue
        }
        const show = front || r() > 0.571
        const sill = show ? (floor ? 0.39 : 0.683) : head * 0.73
        f.appearance(0)
        f.quad(
          at(x, 0.008, -0.074),
          at(x + span, 0.008, -0.074),
          at(x + span, sill, -0.074),
          at(x, sill, -0.074),
          rgb(light, 0.631 + 0.239 * r())
        )
        f.appearance(1)
        for (let h of [0.117, sill - 0.048])
          f.batten(at(x, h, 0.009), at(x + span, h, 0.009), 0.056, oil, 0.063)
        if (!floor && front) {
          for (let j = 0; j < 7; j++) {
            const u = x + (span * (j + 0.51)) / 7
            f.beam(at(u, 0.114), at(u, sill - 0.046), span / 14.47, rgb(oil, 0.61 + 0.43 * r()), 0.039)
          }
        }
        const height = head - 0.108 - sill
        lattice(
          f,
          (u, v, w) => at(x0 + u, sill + height * 0.5 + v, w),
          span - 0.121,
          height,
          (side + 3) * 411 + j + floor * 183,
          0.031 + 0.846 * r() ** 2
        )
        if (!front) continue
        if ((!floor && Math.abs(j - 2) === 1) || (floor && j % 4 === 0)) {
          offerLamp(f, at(x0, head - 0.068, 0.471), floor ? 0.117 : 0.146, 0.183 + r() * 0.131)
        }
        if (floor) {
          f.appearance(1)
          f.batten(at(x, -0.063, 0.307), at(x + span, -0.063, 0.307), 0.058, oil, 0.334)
          f.beam(at(x, 0.01, 0.584), at(x, 0.603, 0.584), 0.044, oil)
          f.batten(at(x, 0.542, 0.584), at(x + span, 0.542, 0.584), 0.044, ox, 0.051)
          for (let u = 1; u < 5; u++) {
            const dx = x + (span * u) / 5
            f.beam(at(dx, 0.013, 0.584), at(dx, 0.537, 0.584), 0.019, rust)
          }
          if (j === b - 1) f.beam(at(x + span, 0.01, 0.584), at(x + span, 0.603, 0.584), 0.044, oil)
        }
      }
    }
  }
  tiledRoof(f, A, 2.454, W + 0.94, D + 0.91, 0.331, 0.321)
  tiledRoof(f, A, 4.546, W + 0.774, D + 0.792, 0.983, 0.61)
  plaque(f, (x, y, w) => A(x, 2.239 + y, D + 0.599 + w), '归雁楼', 1.617, 0.441)
  for (let side of [-1, 1]) {
    f.appearance(1)
    f.batten(A(0.497 * side, 2.234, D + 0.023), A(0.497 * side, 2.234, D + 0.58), 0.039, oil, 0.054)
  }
}
