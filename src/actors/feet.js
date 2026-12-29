import { Matrix4, Vector3 } from 'three'
import { TAU, cos, sin, max, min, mix, abs, clamp } from '../core/forge.js'

// Contact and geometry share this perimeter. The vamp curves upward at the
// toe, so a boot rolled onto the toe cannot pivot on the end of a box.
export function sole(s, a, v = 0, d = 0) {
  const forward = sin(a),
    heel = Math.exp(-4 * (forward + 0.34) ** 2)
  const z = 0.143 * forward + 0.064
  const w = cos(a) * (0.078 + 0.005 * forward - 0.019 * heel + d)
  return [
    w - 0.004 * s * forward,
    -0.094 + v * 0.031 + 0.009 * max(0.0, forward) ** 6 + 0.002 * max(0, -forward) ** 6,
    z + sin(a) * d
  ]
}
const samples = [-1, 1].map((s) => Array.from({ length: 54 }, (_, i) => sole(s, (i * TAU) / 54)))
const frame = new Matrix4()
const pivot = new Vector3()
export function below(s, q) {
  const m = frame.makeRotationFromQuaternion(q).elements
  const outline = samples[s < 0 ? 0 : 1]
  let low = Infinity
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i]
    const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2]
    if (y < low) low = y
  }
  return low
}
export const supportLength = 0.467 + 0.447 - 0.004
export function arrangeFeet(limbs, pelvis, hips, pose, lead, base, floorAt) {
  // Positions are relative to the original stance in metres. Subtracting the
  // travelling origin once keeps a supporting leg fixed in the stage frame.
  let limit = 1.15
  for (const leg of limbs) {
    const front = leg.s === lead
    const mark = front ? pose.front : pose.rear
    const { foot, hip } = leg
    const yaw = lead * mark.yaw
    foot.rotation.set(mark.pitch, yaw, lead * mark.roll, 'YXZ')
    const arm = mark.pitch >= 0 ? 0.172 : -0.059
    pivot.set(0, -0.092, arm).applyQuaternion(foot.quaternion)
    const x = lead * mark.x + sin(yaw) * arm - pivot.x
    const z = mark.z + cos(yaw) * arm - pivot.z
    const floor = floorAt ? floorAt(base - lead * (z + 0.064 * cos(yaw)), lead * (x + 0.064 * sin(yaw))) : 0
    const y = floor - 0.0013 - below(leg.s, foot.quaternion) + mark.lift
    foot.position.set(x - lead * pose.side, y, z - pose.travel)
    hip.set(leg.s * 0.092, -0.011, -leg.s * lead * 0.013).applyQuaternion(hips.quaternion)
    const d = (foot.position.x - pelvis.x - hip.x) ** 2 + (foot.position.z - pelvis.z - hip.z) ** 2
    const rise = Math.sqrt(max(0.001, supportLength ** 2 - d))
    const cap = y - hip.y + rise
    limit = min(limit, cap)
  }
  // A narrow soft limit removes the visible kink at full extension.
  const soft = 0.033
  const compression = max(0.0, soft - abs(pelvis.y - limit))
  pelvis.y = min(pelvis.y, limit) - (compression * compression) / (4 * soft)
  hips.position.y = pelvis.y
  for (const l of limbs) l.hip.add(pelvis)
}
const v = new Vector3(),
  axis = new Vector3(),
  low = new Vector3(),
  across = new Vector3(),
  origin = new Vector3()
// The possible knees lie on the circle where two spheres meet. Solve
// the intersection with the pad's contact plane on that circle so neither
// the shin nor the thigh has to stretch to reach the floor.
export function kneeContact(hip, ankle, knee, height, amount) {
  axis.subVectors(ankle, hip).normalize()
  const dist = v.subVectors(knee, hip).dot(axis)
  origin.copy(hip).addScaledVector(axis, dist)
  const radius = knee.distanceTo(origin)
  if (radius < 0.0001) return
  low.set(0, -1, 0).addScaledVector(axis, axis.y)
  if (low.lengthSq() < 0.00001) return
  low.normalize()
  across.crossVectors(axis, low).normalize()
  v.subVectors(knee, origin)
  const sign = v.dot(across) < 0 ? -1 : 1
  const h = mix(knee.y, height, amount)
  const toward = clamp((h - origin.y) / low.y, -radius, radius)
  const side = Math.sqrt(max(0, radius * radius - toward * toward))
  knee
    .copy(origin)
    .addScaledVector(low, toward)
    .addScaledVector(across, side * sign)
}
