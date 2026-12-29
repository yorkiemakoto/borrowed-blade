import * as T from 'three'
import { PI, rgb, ramp, cos, sin, max, abs, clamp, mix, group } from '../core/forge.js'
import * as forms from './costume/costume.js'
import { alignGrip, gripLine } from './grip.js'
import { posture } from './posture.js'
import { stance } from './footwork.js'
import { arrangeFeet, kneeContact } from './feet.js'
import { spine, dressArm, flexWrist } from './anatomy.js'
import { expression, sentry } from './expression.js'
import { tailSocket } from './costume/crownwork.js'
import { glove, glovePattern } from './hands.js'
import { detailByDistance } from '../core/detail.js'
import { sashPin } from './costume/tunic.js'
import { jointed } from './costume/suspension.js'

const V = (x, y, z) => new T.Vector3(x, y, z)

const WARM = V(0, 1, 0)
const basis = new T.Matrix4()
const temp = Array.from({ length: 8 }, () => V())

// A two-bone chain with a pole vector keeps elbows and knees on the correct
// side of the body, including frames where the arm is nearly straight.
export function solveLimb(start, end, pole, l1, l2, point) {
  const path = temp[0].subVectors(end, start),
    d = clamp(path.length(), abs(l1 - l2) + 0.001, l1 + l2 - 0.0007)
  if (path.lengthSq() < 1e-9) path.set(0, -1, 0)
  path.normalize()
  const normal = temp[1].copy(pole).addScaledVector(path, -pole.dot(path))
  if (normal.lengthSq() < 1e-8) normal.crossVectors(path, abs(path.y) < 0.98 ? WARM : temp[2].set(1, 0, 0))
  normal.normalize()
  const along = (d * d + l1 * l1 - l2 * l2) / (2 * d),
    height = Math.sqrt(max(0, l1 * l1 - along * along))
  point.copy(start).addScaledVector(path, along).addScaledVector(normal, height)
  end.copy(start).addScaledVector(path, d)
  return point
}
function orient(part, a, b, front) {
  const y = temp[2].subVectors(a, b).normalize(),
    x = temp[3].crossVectors(y, front)
  if (x.lengthSq() < 0.00001) x.crossVectors(y, temp[4].set(1, 0, 0))
  x.normalize()
  const z = temp[4].crossVectors(x, y).normalize()
  part.position.copy(a)
  part.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z))
}

import { makeRobe } from './costume/drapery.js'
import { streamer } from '../effects/trails.js'

export function createActor(ctx, type) {
  const o = forms.cloth[type],
    hero = !type,
    lead = hero ? -1 : 1
  const root = group(ctx.scene)
  root.name = hero ? '归舟' : '守剑人'
  const mat = ctx.actor
  const fixed = (parent, f) => f.make(parent, mat, true)
  const torso = spine(root, forms.tunic(o), mat)
  const { body, hips } = torso
  const headdress = jointed(body, forms.head(o), mat)
  const skull = headdress.mesh
  skull.position.set(0, 0.649, 0.028)
  const gaze = hero ? expression(skull, mat, o) : sentry(skull, mat)
  const blade = jointed(hips, forms.scabbard(o, -lead), mat)
  const robe = makeRobe(root, mat, o, lead)
  const scarf = streamer(root, mat, hero ? 1.07 : 0.887, 0.103, o.scarf, o.edge, lead * 0.15, 0.42, 1)
  const tie = streamer(root, mat, hero ? 0.71 : 0.81, 0.051, o.scarf, o.bright, -lead * 0.18, 0.89, 3.5)
  const tiePoint = tailSocket(type),
    bound = V(...tiePoint.point),
    axis = V(...tiePoint.direction),
    guide = V()
  const hair = streamer(
    root,
    mat,
    hero ? 0.579 : 0.881,
    hero ? 0.071 : 0.145,
    o.hair,
    rgb(o.hair, 0.68),
    lead * 0.16,
    1.5,
    0.52,
    true
  )
  const ribbonOrigin = V(...sashPin(o))
  const waistSilk = streamer(root, mat, 0.682, 0.069, o.mid, o.gold, lead * 0.14, 1.26, 1.7, false, true)
  const limbs = [],
    pair = glovePattern(o)
  for (let s of [-1, 1]) {
    const upper = fixed(root, forms.upperArm(o, s)),
      fore = fixed(root, forms.forearm(o, s))
    const thigh = fixed(root, forms.thigh(o, s)),
      calf = fixed(root, forms.shin(o, s)),
      foot = fixed(root, forms.shoe(o, s))
    const wrist = group(root),
      hands = glove(wrist, mat, pair)
    // The thumb on the opposite hand is mirrored only across the palm.
    wrist.scale.x = s === -1 ? 1 : -1
    limbs.push({ s, upper, fore, thigh, calf, foot, wrist, hands, hip: V(), knee: V() })
  }
  const pelvis = V(),
    neck = V(),
    ankle = V(),
    knee = V(),
    hip = V(),
    shoulder = V(),
    elbow = V(),
    wrist = V(),
    pole = V(),
    front = V(),
    strand = V()
  const base = hero ? -2.43 : 2.43
  const gripQ = new T.Quaternion(),
    gripP = V()
  const shapes = (radii) => radii.map((radius) => ({ radius, center: V(), previous: V() }))
  const shoulders = shapes([0.111, 0.107, 0.118, 0.118, 0.119])
  const legs = shapes([0.178, 0.113, 0.113, 0.111, 0.111])
  const hingeRig = { headdress, blade, belt: torso.belt, shoulders, legs, contact: robe.contact }
  function adornments(t, dt, wind) {
    // Register obstacles in world space after the IK and spine have
    // settled. The forearm, upper thigh and knee can all sweep under a
    // moving tassel during a counter, even if the pelvis is stationary.
    skull.updateWorldMatrix(true, false)
    shoulders[0].center.set(0, -0.017, 0.011).applyMatrix4(skull.matrixWorld)
    shoulders[1].center.set(0, -0.087, 0.014).applyMatrix4(skull.matrixWorld)
    shoulders[4].center.set(0, 0.481, -0.042).applyMatrix4(body.matrixWorld)
    legs[0].center.copy(pelvis).applyMatrix4(root.matrixWorld)
    for (let i = 0; i < 2; i++) {
      const l = limbs[i]
      shoulders[i + 2].center.copy(l.upper.position).applyMatrix4(root.matrixWorld)
      legs[i + 1].center.lerpVectors(l.hip, l.knee, 0.479).applyMatrix4(root.matrixWorld)
      legs[i + 3].center.copy(l.knee).applyMatrix4(root.matrixWorld)
    }
    headdress.update(t, dt, wind, shoulders)
    blade.update(t, dt, wind, legs)
    robe.contact.prepare(hips)
    torso.belt.update(t, dt, wind, legs, robe.contact)
    for (const ob of shoulders) ob.previous.copy(ob.center)
    for (const ob of legs) ob.previous.copy(ob.center)
  }
  let vel = 0,
    bob = 0
  function pose(t, dt, p = {}) {
    const {
      draw = 0,
      guard = 0,
      cast = 0,
      hurt = 0,
      fall = 0,
      dash = 0,
      shift = 0,
      air = 0,
      charge = 0,
      lean = 0,
      turn = 0
    } = p
    const breath = sin(t * 2.81 + (hero ? 0 : 2.7)),
      sway = sin(t * 1.91)
    const step = p.step || stance(type)
    const swing = p.swing,
      weight = swing?.weight || 0
    const frame = posture(type, t, p, step)
    gaze.pose(t, p)
    if (!p.step) {
      step.travel = dash
      step.side = shift
      step.air = air
      step.front.z += dash
      step.rear.z += dash
      step.front.x += shift
      step.rear.x += shift
      step.sink += 0.083 * cast + 0.111 * hurt + 0.284 * fall + 0.087 * charge + 0.13 * air
    }
    const wind = Math.tanh(
      cast * 0.72 +
        charge * 0.26 +
        dash * 0.673 +
        hurt * 0.43 +
        step.air * 0.43 +
        step.spin +
        0.33 * step.stretch
    )
    const push = cast * 0.052 - draw * 0.039 - hurt * 0.031 + guard * 0.048 + step.lean
    root.position.set(base - lead * step.travel, step.air, step.side)
    root.rotation.y = -lead * PI * 0.5
    const settle = 0.052 * guard + 0.041 * draw + 0.043 * charge
    const count = Math.max(1, Math.ceil(dt / 0.016))
    for (let j = 0; j < count; j++) {
      vel += (((settle - bob) * 243 - vel * 22.6) * dt) / count
      bob += (vel * dt) / count
    }
    let low = step.sink + bob
    pelvis.set(
      lead * (step.strafe - 0.015),
      0.924 + breath * 0.01 - low,
      clamp(push + 0.011 * sway, -0.143, 0.135)
    )
    body.rotation.order = 'YXZ'
    body.rotation.y = turn - lead * frame.twist
    body.rotation.x = frame.bend + lean
    body.rotation.z = lead * (frame.tilt + step.hipRoll * 0.39)
    if (swing) {
      const { wind, raise, p: phase, follow } = swing
      const sweep = ramp(0.153, 0.962, phase)
      body.rotation.y = mix(body.rotation.y, -0.29 + 0.894 * wind - 1.488 * sweep - 0.306 * follow, weight)
      body.rotation.x = mix(body.rotation.x, 0.18 + 0.196 * raise + 0.151 * sweep - 0.046 * follow, weight)
      body.rotation.z = mix(body.rotation.z, 0.14 - 0.37 * sweep + 0.105 * follow, weight)
      alignGrip(swing, gripQ, gripP)
    }
    const pitch = body.rotation.x * 0.226 + step.hipPitch
    const bearing = lead * (-0.178 + 0.086 * draw + 0.057 * hurt + 0.081 * fall + step.hipTurn)
    const roll = lead * (step.hipRoll + 0.024 * draw - 0.026 * cast)
    hips.rotation.set(pitch, bearing, roll, 'YXZ')
    arrangeFeet(limbs, pelvis, hips, step, lead, base, ctx.floorAt)
    torso.solve(pelvis, pitch, bearing, roll)
    low = 0.926 - pelvis.y
    skull.rotation.set(
      -body.rotation.x * 0.874 + frame.gaze,
      clamp(-body.rotation.y * 0.843, -0.88, 0.88) + 0.044 * sin(t * 1.62),
      -body.rotation.z * 0.729,
      'YXZ'
    )
    blade.sway(0.06 * breath + 0.15 * cast + 0.06 * hurt)
    for (const l of limbs) {
      const { s } = l,
        leadSide = s === lead
      const mark = leadSide ? step.front : step.rear
      hip.copy(l.hip)
      ankle.copy(l.foot.position)
      const toward = lead * mark.yaw
      pole.set(
        s * (leadSide ? 0.139 : 0.269) + sin(toward) * 0.562 - 0.115 * lead * step.stretch,
        0,
        cos(toward) * 0.31 + 0.69
      )
      solveLimb(hip, ankle, pole, 0.467, 0.447, knee)
      if (!leadSide && step.kneel > 0) {
        const floor = ctx.floorAt?.(base - lead * (step.travel + knee.z), step.side + lead * knee.x) || 0
        kneeContact(hip, ankle, knee, 0.085 + floor, step.kneel)
      }
      l.knee.copy(knee)
      l.foot.position.copy(ankle)
      front.set(0.22 * s + sin(toward) * 0.67, 0, 0.62 + 0.38 * cos(toward))
      orient(l.thigh, hip, knee, front)
      orient(l.calf, knee, ankle, front)
      shoulder
        .set(s * 0.198, 0.455, 0.003)
        .applyQuaternion(body.quaternion)
        .add(body.position)
      const limb = leadSide ? frame.near : frame.far
      const [x, y, z, rx, ry, rz, grip, spread] = limb
      wrist.set(lead * x + pelvis.x, pelvis.y + y + 0.226 * low, z + pelvis.z)
      pole.set(s * spread, leadSide ? -1.35 : -1.18, leadSide ? -0.456 : -0.806)
      if (turn !== 0) wrist.applyAxisAngle(WARM, turn)
      if (swing) {
        if (leadSide) {
          wrist.lerp(gripP, weight)
          front.set(0, -1, 0).applyQuaternion(gripQ)
          front.x += 0.308
          front.y -= 0.348
          front.z -= 0.193
          pole.lerp(front, weight)
        } else {
          pole.lerp(front.set(-1.28, -1.05, -0.56), weight)
          wrist.lerp(
            front.set(
              -0.313 - 0.329 * swing.reach,
              1.027 + 0.38 * swing.wind - 0.09 * swing.reach,
              0.381 - 0.85 * swing.reach - 0.411 * swing.follow
            ),
            weight
          )
        }
      }
      solveLimb(shoulder, wrist, pole, 0.312, 0.284, elbow)
      dressArm(l, shoulder, elbow, wrist, body.rotation.y * 0.81)
      l.wrist.position.copy(wrist)
      const hand = weight > 0.25 ? (leadSide ? 3 : 1) : grip
      l.hands(hand, dt)
      l.wrist.rotation.set(rx, turn + lead * ry, lead * rz, 'YXZ')
      if (weight > 0 && leadSide) l.wrist.quaternion.slerp(gripQ, weight)
      else flexWrist(l, hand === 0 ? 1.406 : hand === 1 ? 0.87 : 0.7)
    }
    neck.set(0, 0.514, -0.142).applyQuaternion(body.quaternion).add(body.position)
    scarf(t, dt, neck, wind, fall)
    tie(t, dt, neck, wind, fall)
    strand
      .copy(bound)
      .applyQuaternion(skull.quaternion)
      .add(skull.position)
      .applyQuaternion(body.quaternion)
      .add(body.position)
    guide.copy(axis).applyQuaternion(skull.quaternion).applyQuaternion(body.quaternion)
    hair(t, dt, strand, wind, fall, guide)
    strand.copy(ribbonOrigin).applyQuaternion(hips.quaternion).add(pelvis)
    waistSilk(t, dt, strand, wind, fall)
    robe(t, dt, pelvis, wind, fall, dash, limbs, hips)
    adornments(t, dt, wind)
  }
  pose(0, 0)
  root.traverse((node) => {
    node.layers.enable(2)
    detailByDistance(node)
  })
  const palm = limbs[hero ? 0 : 1].wrist
  return {
    root,
    pose,
    palm,
    gaze,
    body,
    skull,
    torso,
    limbs,
    hingeRig,
    feet: limbs.map((l) => l.foot),
    anchor(v) {
      v.set(0, 0.071, 0.037)
      return palm.localToWorld(v)
    },
    grip(point, dir) {
      gripLine(palm, point, dir)
    },
    impact(v) {
      v.set(0, 0.339, hero ? 0.157 : 0.204)
      return body.localToWorld(v)
    },
    dispose() {
      torso.dispose()
      blade.dispose()
      headdress.dispose()
      root.removeFromParent()
      root.traverse((o) => {
        if (o.geometry !== pair.geometry) o.geometry?.dispose()
        else o.skeleton.dispose()
      })
      pair.geometry.dispose()
    }
  }
}
