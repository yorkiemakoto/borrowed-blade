import { Vector2, ShapeUtils } from 'three'
import glyphs from '../../assets/inlay.json' with { type: 'json' }
import { unit, cross, sub, rgb } from './forge.js'
import { metal } from '../actors/costume/wardrobe.js'

// Font contours are in a 1000-unit cell with positive Y upwards. Clockwise
// outlines enclose ink and counterclockwise ones leave counters. Nested
// contours, such as the smaller square in 回, require the innermost owner.
const cache = new Map()
function contains(ring, p) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
export function glyph(key) {
  if (cache.has(key)) return cache.get(key)
  const letters = [],
    holes = []
  for (const data of glyphs[key]) {
    const ring = Array.from({ length: data.length / 2 }, (_, j) => new Vector2(data[j * 2], data[j * 2 + 1]))
    const area = ShapeUtils.area(ring)
    if (area < 0) letters.push({ ring, area, counters: [] })
    else holes.push(ring)
  }
  letters.sort((a, b) => b.area - a.area)
  for (const hole of holes) {
    const region = letters.find((p) => contains(p.ring, hole[0]))
    if (!region) throw Error('Unattached counter on ' + key)
    region.counters.push(hole)
  }
  for (const cell of letters) {
    cell.indices = ShapeUtils.triangulateShape(cell.ring, cell.counters)
    cell.loops = [cell.ring, ...cell.counters]
    cell.points = cell.loops.flat()
  }
  cache.set(key, letters)
  return letters
}

export function inlaid(f, key, frame, size, dye, shade = 0.0) {
  raisedLetter(f, key, frame, size, dye, shade, true)
}

export function raisedLetter(f, key, frame, size, dye, shade = 0.0, weapon = false) {
  const scale = size * 0.001
  const h = weapon ? 0.00036 : size * 0.032,
    u = 0.000027
  const bevel = weapon ? 0.000103 : size * 0.0058
  const base = weapon ? -0.000073 : -0.0018
  const level = (last, draw) => (weapon ? f.closework(last, draw) : draw())
  level(1, () => {
    const centre = frame(0, 0, h)
    const normal = unit(cross(sub(frame(u, 0, h), centre), sub(frame(0, u, h), centre)))
    f.appearance(weapon ? metal : 0, weapon ? 0.861 : 0.64, shade)
    for (const { points, loops, indices } of glyph(key)) {
      const first = f.p.length / 3
      const cap = []
      for (const pt of points) {
        const q = frame(pt.x * scale, pt.y * scale, h)
        f.v(q, normal, dye, 1, [pt.x * 0.000066, pt.y * 0.000066])
        cap.push(q)
      }
      for (const [a, b, c] of indices) f.ids.push(first + a, first + b, first + c)
      level(0, () => {
        let j = 0
        for (const ring of loops) {
          const n = ring.length
          const rim = ring.map((point, i) => {
            const a = ring[(i + n - 1) % n],
              b = ring[(i + 1) % n]
            const x = b.x - a.x,
              y = b.y - a.y
            const w = bevel / (Math.hypot(x, y) || 1)
            return frame(point.x * scale - y * w, point.y * scale + x * w, base)
          })
          for (let i = 0; i < n; i++) {
            const k = (i + 1) % n
            f.quad(cap[j + i], cap[j + k], rim[k], rim[i], rgb(dye, 0.697))
          }
          j += n
        }
      })
    }
  })
}
