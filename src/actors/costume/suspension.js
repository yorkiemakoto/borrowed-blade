import * as T from 'three'
import { sin, cos, abs, max, ramp } from '../../core/forge.js'

const V = (...values) => new T.Vector3(...values)

// Attach a range of vertices to a point mass. The coordinate system is the
// rest space used by the parent bone. Signed distance along the rest axis is
// used only for flexible root weighting, never to stretch a rigid fitting.
export function hang(f, start, origin, tip, params = {}) {
  const a = V(...origin),
    d = V(...tip).sub(a),
    len = d.length()
  if (!(len > 1e-5)) throw Error('Missing length of hanging part')
  f.hinges ??= []
  const constraint = {
    a,
    d: d.normalize(),
    len,
    first: start,
    end: f.p.length / 3,
    gravity: 9.81,
    stiffness: 36,
    damping: 5,
    limit: 1.26,
    gust: 1,
    flex: 0,
    ...params
  }
  f.hinges.push(constraint)
  return constraint
}

// The sphere traced by a pendant intersects an obstacle in a circle.
// Clamp to that circle instead of projecting through it and shortening
// the string. Work with unit direction vectors for all the constraints.
const away = V()
export function clearance(axis, a, length, centre, radius) {
  away.subVectors(centre, a)
  const d = away.length()
  if (d < 1e-6 || d >= radius + length) return
  const bound = (length * length + d * d - radius * radius) / (2 * length * d)
  if (bound >= 1) return
  away.multiplyScalar(1 / d)
  const c = away.dot(axis)
  if (c <= bound) return
  if (bound <= -1) {
    axis.copy(away).negate()
    return
  }
  axis.addScaledVector(away, -c)
  if (axis.lengthSq() < 1e-8) {
    axis.set(abs(away.x) < 0.93 ? 1 : 0, abs(away.x) < 0.93 ? 0 : 1, 0)
    axis.addScaledVector(away, -axis.dot(away))
  }
  axis.setLength(Math.sqrt(max(0, 1 - bound * bound))).addScaledVector(away, bound)
}

// When two pieces of armour overlap, each contact bounds a spherical
// cap. A feasible closest direction lies either on one rim or at the
// intersection of two rims. Evaluate those corners only when necessary.
const caps = Array.from({ length: 5 }, () => ({ n: V(), cosine: 1 }))
const corner = V(),
  floor = V(),
  wing = V(),
  best = V(),
  toward = V()
export function simultaneous(axis, pivot, length, obstacles, margin, v = 1) {
  let count = 0
  for (const obstacle of obstacles) {
    const centre = obstacle.previous
      ? sample.lerpVectors(obstacle.previous, obstacle.center, v)
      : obstacle.center
    const cap = caps[count] ?? (caps[count] = { n: V(), cosine: 1 })
    const n = cap.n.subVectors(centre, pivot)
    const r = obstacle.radius + margin,
      d = n.length()
    if (d < 1e-6 || d >= r + length) continue
    const cosine = (length * length + d * d - r * r) / (2 * length * d)
    if (cosine < 1) {
      n.multiplyScalar(1 / d)
      cap.cosine = max(-1, cosine)
      count++
    }
  }
  if (count === 0) return
  let score = -Infinity
  const consider = (q) => {
    let penalty = 0
    for (let i = 0; i < count; i++) {
      const cap = caps[i]
      penalty += max(0, q.dot(cap.n) - cap.cosine - 1e-8)
    }
    const value = q.dot(axis) - penalty * 1e4
    if (value > score) {
      best.copy(q)
      score = value
    }
  }
  consider(axis)
  for (let i = 0; i < count; i++) {
    const a = caps[i],
      A = a.cosine
    toward.copy(axis).addScaledVector(a.n, -axis.dot(a.n))
    if (toward.lengthSq() > 1e-10) {
      toward.setLength(Math.sqrt(max(0, 1 - A * A))).addScaledVector(a.n, A)
      consider(toward)
    }
    for (let j = 0; j < i; j++) {
      const b = caps[j],
        B = b.cosine,
        q = b.n.dot(a.n)
      const d = 1 - q * q
      if (d < 1e-7) continue
      floor
        .copy(a.n)
        .multiplyScalar((A - q * B) / d)
        .addScaledVector(b.n, (B - q * A) / d)
      const span = 1 - floor.lengthSq()
      if (span < 0) continue
      wing.crossVectors(a.n, b.n).setLength(Math.sqrt(span))
      consider(corner.copy(floor).add(wing))
      consider(corner.copy(floor).sub(wing))
    }
  }
  axis.copy(best).normalize()
}

const rest = V(),
  dir = V(),
  world = V(),
  now = V(),
  old = V(),
  current = V(),
  del = V()
const from = V(),
  turn = V(),
  gravity = V(),
  sample = V(),
  toLocal = new T.Matrix4()

function cone(axis, ideal, h) {
  const alignment = axis.dot(ideal)
  if (alignment < h.minDot) {
    axis.addScaledVector(ideal, -alignment)
    if (axis.lengthSq() < 1e-9) {
      axis.copy(ideal)
    } else {
      axis.setLength(h.span).addScaledVector(ideal, h.minDot)
    }
  }
}

function advance(h, t, dt, wind, colliders, fabric) {
  const { a, d, bone, tip, vel, pos, last, len } = h
  const mount = bone.parent.matrixWorld
  world.copy(a).applyMatrix4(mount)
  rest.copy(d).transformDirection(mount)
  const reset = !h.live || dt > 0.124 || world.distanceToSquared(pos) > 0.24
  if (reset) {
    tip.copy(world).addScaledVector(rest, len)
    vel.setScalar(0)
    pos.copy(world)
    last.copy(rest)
    h.live = true
  }
  // Interpolate the moving socket. A high-rate internal step lets a
  // 30 Hz phone and a 120 Hz laptop share the same spring constants.
  const count = max(1, Math.ceil(dt * 144)),
    step = dt / count
  const rate = Math.exp(-step * h.damping),
    seed = h.phase
  gravity.set(
    0.679 * sin(t * 4.72 + seed) + 0.281 * sin(t * 9.41 + seed),
    0.365 * sin(t * 3.19 + 0.64 * seed),
    -0.811 - 0.453 * cos(t * 2.47 + seed) - wind * 6.49
  )
  gravity.transformDirection(mount)
  gravity.multiplyScalar(h.gust * (1.549 + 5.13 * wind))
  gravity.y -= h.gravity
  for (let pass = 1; pass <= count; pass++) {
    const v = pass / count
    now.lerpVectors(pos, world, v)
    dir.lerpVectors(last, rest, v).normalize()
    if (dir.lengthSq() < 0.001) dir.copy(rest)
    old.copy(tip)
    del.copy(now).addScaledVector(dir, len).sub(tip)
    vel.addScaledVector(del, h.stiffness * step)
    vel.addScaledVector(gravity, step).multiplyScalar(rate)
    tip.addScaledVector(vel, step)
    current.subVectors(tip, now).normalize()
    if (current.lengthSq() < 0.5) current.copy(dir)
    cone(current, dir, h)
    if (h.collide && colliders) {
      // The cone is a limit for a free swing. Hard contact may carry
      // a strand farther out. Reapplying the cone here would push it
      // back through the pauldron near the peak of a lunge.
      for (let i = 0; i < 2; i++) {
        let touch = false
        for (const obstacle of colliders) {
          const centre =
            obstacle.previous && !reset
              ? sample.lerpVectors(obstacle.previous, obstacle.center, v)
              : obstacle.center
          const range = obstacle.radius + h.collide
          if (del.copy(now).addScaledVector(current, len).distanceToSquared(centre) < range * range - 1e-9) {
            clearance(current, now, len, centre, range)
            touch = true
          }
        }
        if (!touch) break
        if (i === 1) simultaneous(current, now, len, colliders, h.collide, reset ? 1 : v)
      }
    }
    if (fabric && h.fabric && pass === count) fabric.fit(current, now, len, h.fabric)
    tip.copy(now).addScaledVector(current, len)
    if (step > 1e-7) {
      // Remove radial velocity at the length constraint. Preserve the
      // velocity of the pivot itself, including a lunging step.
      vel.subVectors(tip, old).multiplyScalar(1 / step)
      del.subVectors(world, pos).multiplyScalar(1 / dt)
      vel.addScaledVector(current, del.dot(current) - vel.dot(current))
      if (vel.lengthSq() > 144) vel.setLength(12)
    }
  }
  last.copy(rest)
  pos.copy(world)
  toLocal.copy(mount).invert()
  turn.copy(current).transformDirection(toLocal)
  bone.quaternion.setFromUnitVectors(d, turn)
  bone.position.copy(a).sub(from.copy(a).applyQuaternion(bone.quaternion))
  if (h.parentLink) bone.updateMatrixWorld(true)
}

export function bindHinges(form, root, bones, indices, weights, base = 0) {
  const hinges = form.hinges || []
  const vertex = V()
  for (let j = 0; j < hinges.length; j++) {
    const h = hinges[j]
    const { a, d, len, flex, link } = h
    const index = bones.length
    const bone = new T.Bone()
    bone.name = h.label || '垂饰'
    if (link) link.parentLink = true
    Object.assign(h, {
      bone,
      index,
      minDot: cos(h.limit),
      span: sin(h.limit),
      phase: 4.723 * j + 0.91,
      tip: V(),
      vel: V(),
      pos: V(),
      last: V(),
      live: false
    })
    bones.push(bone)
    const target = link ? link.bone : root
    target.add(bone)
    for (let i = h.first; i < h.end; i++) {
      const p = i * 4
      let amount = 1
      if (flex > 0) {
        const along =
          vertex
            .fromArray(form.p, 3 * i)
            .sub(a)
            .dot(d) / len
        amount = ramp(0.0, flex, along)
      }
      indices[p] = link ? link.index : base
      weights[p] = 1 - amount
      indices[p + 1] = index
      weights[p + 1] = amount
      indices[p + 2] = 0
      weights[p + 2] = 0
    }
  }
  function update(t, dt, wind = 0, colliders, fabric) {
    root.updateWorldMatrix(true, false)
    for (const h of hinges) advance(h, t, dt, wind, colliders, fabric)
  }
  return { update, hinges }
}

export function jointed(parent, form, material) {
  const geo = form.geometry(),
    count = geo.attributes.position.count
  const mesh = new T.SkinnedMesh(geo, material)
  const indices = new Uint16Array(4 * count),
    weights = new Float32Array(4 * count)
  for (let i = 0; i < count; i++) weights[i * 4] = 1
  const base = new T.Bone()
  mesh.add(base)
  const bones = [base]
  const rig = bindHinges(form, base, bones, indices, weights)
  if (form.pins) {
    const index = bones.length,
      pin = new T.Bone()
    pin.name = '佩剑悬带'
    bones.push(pin)
    base.add(pin)
    for (const { first, end, weights: amount } of form.pins) {
      for (let j = first; j < end; j++) {
        const w = amount[j - first]
        indices[4 * j + 1] = index
        weights[4 * j] = 1 - w
        weights[4 * j + 1] = w
      }
    }
    rig.sway = (angle) => {
      mesh.rotation.x = angle
      pin.rotation.x = -angle
    }
  }
  geo.setAttribute('skinIndex', new T.BufferAttribute(indices, 4))
  geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
  mesh.bind(new T.Skeleton(bones))
  mesh.layers.enable(1)
  mesh.frustumCulled = false
  parent.add(mesh)
  return {
    ...rig,
    mesh,
    dispose() {
      mesh.skeleton.dispose()
    }
  }
}
