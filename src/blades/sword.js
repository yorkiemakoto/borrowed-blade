import { Model } from '../core/detail.js'
import { forgeBlade } from './blade.js'
import { point } from '../core/form.js'
import { unit, sub, cross } from '../core/forge.js'
import { baldric, swordKnot } from './hanger.js'
import { casework } from './sheath.js'
import { hilt } from './guards.js'

export function bladeMesh(type) {
  const f = new Model()
  forgeBlade(f, type)
  hilt(f, type)
  // Distinguish an emitting blade from a scabbard, including its hardware.
  // Otherwise the line source tints its own fittings more than the ground.
  for (let i = 0; i < f.kinds.length; i++) f.kinds[i] += 32
  return f.geometry()
}

// Build in the weapon's coordinate frame, then place on the rear hip.
// The same crossguard is visible in the scabbard and during flight.
export function scabbard(o, s) {
  const f = new Model()
  const anchor = [s * 0.248, 0.033, 0.148],
    end = [s * 0.299, -0.321, -0.766]
  const x = unit(sub(end, anchor)),
    z = unit(cross(x, [0, 1, 0])),
    y = cross(z, x)
  const transform = ([a, b, c]) => point(anchor, x, a, y, b, z, c)
  hilt(f, o.type, false)
  const shape = casework(f, o.type)
  for (let i = 0; i < f.p.length; i += 3) {
    const p = transform(f.p.slice(i, i + 3))
    const n = point([0, 0, 0], x, f.n[i], y, f.n[i + 1], z, f.n[i + 2])
    for (let j = 0; j < 3; j++) {
      f.p[i + j] = p[j]
      f.n[i + j] = n[j]
    }
  }
  // Fasten the frog to both loops. A silk sword knot hangs from the pommel.
  baldric(f, o, s, x, y, z, transform, shape)
  swordKnot(f, o, s, transform)
  return f
}
