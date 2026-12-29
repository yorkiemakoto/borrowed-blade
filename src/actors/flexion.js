import * as T from 'three'
import { ramp } from '../core/forge.js'
import { prepareDetail } from '../core/detail.js'
import { phalanges } from './digits.js'

// Each finger has three moving frames. Rotating their local joints in
// sequence avoids the vanishing fingertips of a linear shape blend that
// spans almost 180 degrees. A small corrective handles the flattened pad
// against the hilt, the shifting glove and changes of apparent length.
const V = (p = [0, 0, 0]) => new T.Vector3(...p)
const identity = new T.Matrix4()
function rig(paths, radii, pose) {
  const out = [{ frame: identity }]
  paths.forEach((path, i) => {
    const digit = phalanges(path, radii[i], i === 4, pose)
    let parent = 0
    for (let j = 0; j < 3; j++) {
      const start = V(path[j])
      const y = V(path[j + 1])
        .sub(start)
        .normalize()
      const z = V(digit.along(0.5 + j).x)
        .cross(y)
        .normalize()
      const x = V().crossVectors(y, z)
      const frame = new T.Matrix4().makeBasis(x, y, z).setPosition(start)
      const local = out[parent].frame.clone().invert().multiply(frame)
      const position = V().setFromMatrixPosition(local)
      const rotation = new T.Quaternion().setFromRotationMatrix(local)
      out.push({ frame, parent, position, rotation, y, start })
      parent = out.length - 1
    }
  })
  return out
}

function skin(geo, rest, parts) {
  const p = geo.attributes.position,
    n = p.count
  const bones = new Uint8Array(4 * n),
    weights = new Float32Array(4 * n)
  for (let k = 0; k < parts[1]; k++) weights[4 * k] = 1
  const point = V()
  for (let i = 0; i < 5; i++) {
    const j = i * 3 + 1
    const first = rest[j + 1],
      last = rest[j + 2]
    const t1 = V().addVectors(rest[j].y, first.y).normalize()
    const t2 = V().addVectors(first.y, last.y).normalize()
    const offset1 = first.start.dot(t1)
    const offset2 = last.start.dot(t2)
    for (let k = parts[i + 1]; k < parts[i + 2]; k++) {
      point.fromBufferAttribute(p, k)
      const a = point.dot(t1) - offset1
      const b = point.dot(t2) - offset2
      const next = a > -b
      const joint = next ? j + 1 : j
      const width = i === 4 ? 0.0096 : 0.0083
      const w = ramp(-width, width, next ? b : a)
      bones[4 * k] = joint
      bones[4 * k + 1] = joint + 1
      weights[4 * k] = 1 - w
      weights[4 * k + 1] = w
    }
  }
  geo.setAttribute('skinIndex', new T.BufferAttribute(bones, 4))
  geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
}
// Convert each of the three non-neutral poses to a small correction in
// the rest frame, using the exact inverse of the blended skin matrix.
// The original sculpted fingertips and nail beds are recovered at all
// four endpoints. UVs, seams and the identifying finish are unchanged.
function unpose(geo, index, poses, bind) {
  const transforms = poses.map((b, j) => b.frame.clone().multiply(bind[j]))
  const inverse = transforms.map((m) => m.clone().invert())
  const p = geo.morphAttributes.position[index],
    n = geo.morphAttributes.normal[index]
  const w = geo.attributes.skinWeight.array,
    j = geo.attributes.skinIndex.array
  const tmp = new T.Matrix4(),
    point = V()
  for (let k = geo.userData.parts[1]; k < p.count; k++) {
    const a = j[k * 4],
      b = j[k * 4 + 1]
    const t = w[k * 4 + 1]
    let inv
    if (t <= 0 || t >= 1) inv = inverse[t <= 0 ? a : b]
    else {
      const m = transforms[a].elements,
        r = transforms[b].elements
      for (let s = 0; s < 16; s++) tmp.elements[s] = m[s] + t * (r[s] - m[s])
      inv = tmp.invert()
    }
    point.fromBufferAttribute(p, k).applyMatrix4(inv)
    p.setXYZ(k, point.x, point.y, point.z)
    point.fromBufferAttribute(n, k).transformDirection(inv)
    n.setXYZ(k, point.x, point.y, point.z)
  }
}
export function articulation(geometry, paths, radii) {
  const poses = paths.map((path, i) => rig(path, radii, i))
  const rest = poses[0]
  const bind = rest.map((b) => b.frame.clone().invert())
  skin(geometry, rest, geometry.userData.parts)
  // Record the visible shapes before storing the inverse skin correction.
  prepareDetail(geometry)
  for (let i = 1; i < 4; i++) {
    for (let j = 1; j < rest.length; j++) {
      const q = poses[i][j].rotation
      if (rest[j].rotation.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w)
    }
    unpose(geometry, i - 1, poses[i], bind)
  }
  return { geometry, poses, bind }
}

export function poseControls(mesh, poses, bind) {
  const bones = poses[0].map(() => new T.Bone())
  mesh.add(bones[0])
  for (let j = 1; j < bones.length; j++) bones[poses[0][j].parent].add(bones[j])
  mesh.bind(new T.Skeleton(bones, bind), identity)
  mesh.boundingSphere = mesh.geometry.boundingSphere.clone()
  mesh.boundingSphere.radius += 0.066
  const m = mesh.morphTargetInfluences
  return function bend() {
    const base = 1 - m[0] - m[1] - m[2]
    for (let j = 1; j < bones.length; j++) {
      const bone = bones[j],
        p = bone.position,
        q = bone.quaternion
      const first = poses[0][j]
      p.copy(first.position).multiplyScalar(base)
      let sum = base
      q.copy(first.rotation)
      for (let i = 1; i <= 3; i++) {
        const t = m[i - 1]
        if (t <= 0) continue
        const b = poses[i][j]
        p.addScaledVector(b.position, t)
        sum += t
        q.slerp(b.rotation, t / sum)
      }
    }
  }
}
