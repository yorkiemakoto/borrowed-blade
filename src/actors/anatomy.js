import * as T from 'three'
import { ramp } from '../core/forge.js'
import { bindHinges } from './costume/suspension.js'

// All three transforms live in the same pelvic rest space. Agreement at
// the two centres of rotation lets the belt stay with the feet while the
// breastplate and arms have an independent follow-through.
export function spine(root, form, material) {
  const geo = form.geometry(),
    p = geo.getAttribute('position')
  const indices = new Uint16Array(4 * p.count),
    weights = new Float32Array(4 * p.count)
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const lo = ramp(0.115, 0.219, y),
      hi = ramp(0.21, 0.309, y)
    const v = 4 * i
    indices[v + 1] = 1
    indices[v + 2] = 2
    weights[v] = 1 - lo
    weights[v + 1] = lo - hi
    weights[v + 2] = hi
  }
  geo.setAttribute('skinIndex', new T.BufferAttribute(indices, 4))
  geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
  const mesh = new T.SkinnedMesh(geo, material)
  const hips = new T.Bone(),
    middle = new T.Bone(),
    body = new T.Bone()
  hips.name = '腰胯'
  middle.name = '脊'
  body.name = '胸肩'
  mesh.name = '身甲'
  root.add(mesh, hips, middle, body)
  mesh.layers.enable(1)
  mesh.frustumCulled = false
  const bones = [hips, middle, body]
  const belt = bindHinges(form, hips, bones, indices, weights)
  mesh.bind(new T.Skeleton(bones))
  const diff = new T.Vector3()
  function joint(a, b, h, offset) {
    b.position.set(0, h, offset).applyQuaternion(a.quaternion).add(a.position)
    b.position.sub(diff.set(0, h, offset).applyQuaternion(b.quaternion))
  }
  function solve(pelvis, pitch, yaw, roll) {
    hips.position.copy(pelvis)
    hips.rotation.set(pitch, yaw, roll, 'YXZ')
    middle.quaternion.slerpQuaternions(hips.quaternion, body.quaternion, 0.556)
    joint(hips, middle, 0.151, -0.023)
    joint(middle, body, 0.259, -0.014)
  }
  function dispose() {
    mesh.skeleton.dispose()
  }
  return { body, hips, middle, solve, dispose, mesh, belt }
}
const fore = new T.Vector3(),
  upper = new T.Vector3(),
  fingers = new T.Vector3(),
  axis = new T.Vector3()
const down = new T.Vector3(0, -1, 0),
  up = new T.Vector3(0, 1, 0)
const neutral = new T.Quaternion(),
  bend = new T.Quaternion()
// Transport the sleeve's outer seam around the elbow. Pointing straight
// forward no longer flips a shoulder plate through half a revolution.
export function dressArm(l, shoulder, elbow, wrist, yaw) {
  upper.subVectors(elbow, shoulder).normalize()
  fore.subVectors(wrist, elbow).normalize()
  neutral.setFromAxisAngle(up, yaw)
  l.upper.position.copy(shoulder)
  l.upper.quaternion.setFromUnitVectors(down, upper).multiply(neutral)
  l.fore.position.copy(elbow)
  l.fore.quaternion.setFromUnitVectors(upper, fore).multiply(l.upper.quaternion)
}
export function flexWrist(l, limit) {
  fore.subVectors(l.wrist.position, l.fore.position).normalize()
  fingers.set(0, 1, 0).applyQuaternion(l.wrist.quaternion)
  const angle = Math.acos(Math.min(1, Math.max(-1, fore.dot(fingers))))
  if (angle <= limit) return
  axis.crossVectors(fingers, fore)
  if (axis.lengthSq() < 1e-9) axis.set(1, 0, 0)
  bend.setFromAxisAngle(axis.normalize(), angle - limit)
  l.wrist.quaternion.premultiply(bend)
}
