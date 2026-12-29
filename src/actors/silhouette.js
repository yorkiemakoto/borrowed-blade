import * as T from 'three'
import { max } from '../core/forge.js'

// A belt pendant rides on top of the moving coat. Project the actual
// brocade, its raised trim, and any lamellae on the side of the sash
// into hip coordinates. Use a rounded contact patch to bridge spaces
// between rows of vertices. The last constraint moves around the pivot
// on an arc, preserving the measured length of each tie.
export function coatContact(panel, positions, sign) {
  const ids = []
  for (let k = 0; k < panel.length; k++) {
    const p = panel[k]
    const u = sign < 0 ? p.u : 1 - p.u
    if (u > 0.034 && u < 0.459 && p.v < 0.826 && p.r >= -0.001) ids.push(k * 3)
  }
  const surface = new Float32Array(3 * ids.length)
  const sample = new T.Vector3(),
    point = new T.Vector3(),
    centre = new T.Vector3()
  const tangent = new T.Vector3(),
    outward = new T.Vector3(),
    down = new T.Vector3()
  const toHip = new T.Matrix4(),
    toLocal = new T.Matrix4()
  function prepare(hips) {
    hips.updateWorldMatrix(true, false)
    outward.set(sign, 0, 0).transformDirection(hips.matrixWorld)
    down.set(0, -1, 0).transformDirection(hips.matrixWorld)
    toHip.copy(hips.matrixWorld).invert()
    toLocal.copy(hips.matrix).invert()
    for (let i = 0; i < ids.length; i++) {
      sample.fromArray(positions, ids[i]).applyMatrix4(toLocal)
      const k = i * 3
      surface[k] = sign * sample.x
      surface[k + 1] = sample.y
      surface[k + 2] = sample.z
    }
  }
  function extent(y, z, r) {
    let support = 0
    const radius = r * r
    for (let i = 0; i < surface.length; i += 3) {
      const dy = surface[i + 1] - y
      if (dy > r || dy < -r) continue
      const dz = surface[i + 2] - z
      const depth = radius - dy * dy - dz * dz
      if (depth > 0) support = max(support, surface[i] + Math.sqrt(depth))
    }
    return support
  }
  function fit(axis, origin, length, part) {
    const { patch, offset, sections } = part
    const x0 = sign * centre.copy(origin).applyMatrix4(toHip).x
    const x = axis.dot(outward)
    tangent.copy(axis).addScaledVector(outward, -x)
    if (tangent.lengthSq() < 1e-7) tangent.copy(down)
    tangent.normalize()
    function clears(right) {
      point
        .copy(tangent)
        .multiplyScalar(Math.sqrt(max(0.0, 1 - right * right)))
        .addScaledVector(outward, right)
      for (const u of sections) {
        const step = length * u
        sample.copy(origin).addScaledVector(point, step).applyMatrix4(toHip)
        const outer = extent(sample.y, sample.z, patch) - offset
        if (x0 + step * right < outer) return false
      }
      return true
    }
    // The attachment rises while it swings outward. Solve for contact
    // along that arc, rather than treating the cloth as a vertical plane.
    if (x >= 0.991 || clears(x)) return
    let lo = x,
      hi = 0.991
    for (let i = 0; i < 10; i++) {
      const middle = (lo + hi) * 0.5
      if (clears(middle)) hi = middle
      else lo = middle
    }
    axis
      .copy(tangent)
      .multiplyScalar(Math.sqrt(1 - hi * hi))
      .addScaledVector(outward, hi)
  }
  return { prepare, fit, extent }
}
