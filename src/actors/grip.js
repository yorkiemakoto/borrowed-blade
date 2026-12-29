import * as T from 'three'
import { PI, cos, sin, clamp, ramp } from '../core/forge.js'

// Distance on the blade from its point to the centre of the silk grip.
export const hiltLength = 0.851 + 0.149
export const palmDepth = 0.043
export const palmRise = 0.076
export const hiltAngle = 0.378
const dx = cos(hiltAngle),
  dy = sin(hiltAngle)
const V = () => new T.Vector3()
const normal = V(),
  x = V(),
  y = V(),
  tangent = V(),
  offset = V()
const frame = new T.Matrix4()
const bend = (p, a, b, c) => ramp(a, b, p) * (1 - ramp(b, c, p))

// Four fingers encircle a skew line, not the centre line of the forearm.
// The angle leaves the sword pointing over the index knuckle when the
// wrist is neutral. In the model the right palm mirrors its local X.
export function gripLine(wrist, point, dir) {
  point.set(0, palmRise, palmDepth)
  wrist.localToWorld(point)
  const e = wrist.matrixWorld.elements
  dir.set(e[0] * dx + e[4] * dy, e[1] * dx + e[5] * dy, e[2] * dx + e[6] * dy).normalize()
}
// In the weapon's YZX frame the local +Y axis points at the cutting
// edge. Retain the palm's twist as well as its grip line, including the
// mirror across the right hand. Near vertical, atan2 uses both tangents.
export function handRoll(wrist, axis) {
  const m = wrist.matrixWorld.elements
  tangent.set(m[4], m[5], m[6]).normalize()
  const yaw = -Math.atan2(axis.z, axis.x)
  const pitch = Math.asin(clamp(axis.y, -1, 1))
  y.set(-sin(pitch) * cos(yaw), cos(pitch), sin(pitch) * sin(yaw))
  x.set(sin(yaw), 0, cos(yaw))
  return Math.atan2(tangent.dot(x), tangent.dot(y))
}
export function wristAxis(pitch, bearing, roll, q) {
  const ca = cos(bearing),
    sa = sin(bearing),
    cp = cos(pitch),
    sp = sin(pitch)
  // 'normal' points along the actual sword. 'tangent' is the direction
  // of a finger fully extended past the weapon, before closing the fist.
  normal.set(sa * cp, sp, ca * cp)
  tangent.set(-ca, 0, sa).applyAxisAngle(normal, roll)
  x.copy(normal).multiplyScalar(-dx).addScaledVector(tangent, dy)
  y.copy(normal).multiplyScalar(dy).addScaledVector(tangent, dx)
  tangent.crossVectors(x, y).normalize()
  q.setFromRotationMatrix(frame.makeBasis(x, y, tangent))
}
export function alignGrip(swing, q, pos) {
  wristAxis(swing.pitch, swing.bearing, swing.roll, q)
  offset.set(0, palmRise, palmDepth).applyQuaternion(q)
  pos.set(swing.x, swing.y, swing.z).sub(offset)
}
// The wind-up, rushing step and recovery share one stroke. The blade
// crosses the line of attack exactly as the game decides dodge or hit.
export function sweepStroke(d) {
  if (d.move !== 'sweep') return null
  const prep = d.state === 'tell',
    cut = d.state === 'cut',
    exit = d.state === 'evade' || d.state === 'hurt'
  if (!(prep || cut || (exit && d.age < 0.392))) return null
  const a = exit ? d.age : 0
  const wind = prep ? ramp(0.129, 0.932, d.progress) : 1
  const p = prep ? 0 : cut ? d.progress : 1
  const weight = prep ? ramp(0.011, 0.377, d.progress) : 1 - ramp(0.26, 0.392, a)
  const extent = prep ? ramp(0.186, 0.457, d.progress) : 1 - ramp(0.116, 0.268, a)
  const stroke = ramp(0.235, 1, p),
    raise = bend(p, 0.0, 0.316, 0.767)
  const cross = ramp(0, 0.218, a)
  const around = clamp((p - 0.196) / 0.804)
  const follow = 1 - (1 - cross) ** 1.34
  const thrust = sin(PI * around)
  const reach = bend(p + a * 2.39, 0.458, 0.973, 1.583)
  // The hands are in the actor's unrotated action space; the moving
  // shoulders are solved towards them after the two foot plants.
  const x = 0.402 + 0.185 * wind - 0.021 * raise + 0.135 * thrust - 0.465 * stroke - 0.473 * follow
  const y = 1.119 + 0.301 * wind - 0.026 * raise - 0.632 * ramp(0.061, 0.97, p) + 0.183 * cross
  const z = 0.413 - 0.396 * wind + 0.698 * stroke - 0.441 * follow
  const bearing =
    0.748 +
    1.604 * wind +
    0.095 * raise -
    2.288 * around ** 1.48 -
    1.502 * (1 - (1 - clamp(a / 0.229)) ** 1.63)
  const pitch = 0.18 + 0.445 * wind + 0.206 * raise - 0.729 * stroke + 0.387 * cross
  const roll = -0.973 + 0.956 * (1 - wind) + 0.126 * raise + 1.296 * ramp(0.152, 0.733, p) + 0.143 * cross
  return {
    x,
    y,
    z,
    bearing,
    pitch,
    roll,
    weight,
    extent,
    p,
    wind,
    cross,
    follow,
    raise,
    reach,
    prep,
    phase: p + a * 2.56
  }
}
