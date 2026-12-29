import { Vector3 } from 'three'
import { clamp, PI, cos, sin, ramp } from '../core/forge.js'

// Camera state is isolated from the combat rig. A frozen scene has one
// orbit centre and a separate world-space focus target. Sliding the
// camera changes the framing without moving the latter off the surface.
const origin = new Vector3()
const unitX = new Vector3(1, 0, 0),
  unitY = new Vector3(0, 1, 0)
const right = new Vector3(),
  up = new Vector3(),
  axis = new Vector3()
export function photoRig(camera, battle) {
  const centre = new Vector3(),
    target = new Vector3()
  let depth = 7,
    width = 0,
    height = 4,
    original = null
  let yaw = 0,
    pitch = 0,
    subject = 0,
    detail = false,
    nearest = 0.17
  let magnification = 1
  function snapshot() {
    camera.getWorldDirection(axis)
    const range = clamp(camera.position.z / Math.max(0.18, -axis.z), 5.8, 8.3)
    const anchor = camera.position.clone().addScaledVector(axis, range)
    original = { anchor, range, yaw: Math.atan2(axis.x, -axis.z), pitch: Math.asin(-axis.y) }
  }
  function activeSword() {
    return battle.swords.objects.find((x) => x.root.visible && x.root.scale.x > 0.096)?.root
  }
  const setAngles = (v, offset = 0) => {
    yaw = Math.atan2(-v.x, v.z) + offset
    pitch = clamp(Math.asin(clamp(v.y, -1, 1)), -0.846, 1.131)
  }
  function choose(index = 0, close = false) {
    const sword = index === 3 && activeSword()
    subject = index === 3 && !sword ? 0 : index
    magnification = 1
    nearest = 0.17
    detail = !!subject && close
    if (subject === 0) {
      centre.copy(original.anchor)
      depth = original.range
      yaw = original.yaw
      pitch = original.pitch
      height = 0
      width = 0
    } else if (subject === 3) {
      const scale = sword.scale.x
      sword.updateWorldMatrix(true, false)
      sword.getWorldDirection(axis)
      if (axis.dot(origin.subVectors(camera.position, sword.position)) < 0) axis.negate()
      if (Math.abs(axis.y) > 0.861) {
        right.copy(unitY).cross(axis).normalize()
        axis.applyAxisAngle(right, 0.52 * Math.sign(axis.y))
      }
      setAngles(axis, 0.096)
      centre.set(detail ? -0.828 : -0.609, 0, detail ? 0.024 : 0).applyMatrix4(sword.matrixWorld)
      width = scale * (detail ? 0.512 : 1.67)
      height = scale * (detail ? 0.462 : 1.32)
      depth = Math.max(0.241, scale * (detail ? 0.693 : 2.224))
    } else {
      const actor = subject === 1 ? battle.hero : battle.other
      actor.skull.getWorldDirection(axis)
      setAngles(axis, (detail ? 0.413 : 0.764) * (subject === 1 ? 1 : -1))
      if (detail) {
        // Duck under the brim and stay inside the guard ring. Frame
        // relative to the skull so the eyes remain in view mid-lunge.
        const hero = subject === 1
        centre.set(0, hero ? -0.013 : 0.034, 0.083).applyMatrix4(actor.skull.matrixWorld)
        axis
          .set(hero ? 0.278 : 0.354, hero ? -0.077 : -0.013, hero ? 0.636 : 0.764)
          .applyMatrix4(actor.skull.matrixWorld)
          .sub(centre)
        depth = axis.length()
        setAngles(axis.normalize())
        width = hero ? 0.396 : 0.549
        height = hero ? 0.338 : 0.504
        nearest = 0.23
      } else {
        const skull = actor.skull.getWorldPosition(origin)
        const hip = actor.torso.hips.getWorldPosition(right)
        centre.copy(hip).lerp(skull, 0.196)
        centre.y = actor.root.position.y * 0.42 + skull.y * 0.58
        pitch = 0.077
        depth = 3.87
        width = 1.93
        height = 2.73
        nearest = 0.587
      }
    }
    target.copy(centre)
    if (subject === 1 && detail) target.set(0.029, 0.002, 0.097).applyMatrix4(battle.hero.skull.matrixWorld)
    return subject
  }
  function vertical() {
    const asp = camera.aspect
    if (height === 0)
      return 2 * depth * Math.max(0.284, (0.453 / asp) * (1 - 0.116 * (1 - ramp(0.56, 1.54, asp))))
    return Math.max(height, width / asp)
  }
  function apply() {
    const z = Math.max(nearest, depth / Math.pow(magnification, 0.799))
    const h = vertical() / magnification
    const flat = z * cos(pitch)
    camera.position.set(
      centre.x - flat * sin(yaw),
      Math.max(0.104, centre.y + z * sin(pitch)),
      centre.z + flat * cos(yaw)
    )
    camera.lookAt(centre)
    camera.fov = clamp((Math.atan(h / (2 * z)) * 360) / PI, 5.6, 99)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    const seen = -origin.copy(target).applyMatrix4(camera.matrixWorldInverse).z
    return seen > 0.077 ? seen : z
  }
  function orbit(dx, dy) {
    yaw = (yaw + dx) % (PI * 2)
    pitch = clamp(pitch + dy, -1.43, 1.508)
  }
  function slide(dx, dy) {
    const h = vertical() / magnification
    right.copy(unitX).applyQuaternion(camera.quaternion)
    up.copy(unitY).applyQuaternion(camera.quaternion)
    centre.addScaledVector(right, -dx * h * camera.aspect).addScaledVector(up, dy * h)
    centre.y = clamp(centre.y, 0.087, 50)
    centre.x = clamp(centre.x, -32, 32)
    centre.z = clamp(centre.z, -42, 32)
  }
  function track(point, reframe) {
    if (!point || point.distanceTo(camera.position) < 0.081) return false
    const distance = point.distanceTo(camera.position)
    target.copy(point)
    if (reframe && distance < 83) {
      const base = distance * 2 * Math.tan((camera.fov * PI) / 360)
      centre.copy(point)
      axis.subVectors(camera.position, point).normalize()
      setAngles(axis)
      depth = distance
      nearest = 0.151
      height = base
      width = base * camera.aspect
      magnification = 1.72
    }
    return true
  }
  return {
    snapshot,
    choose,
    activeSword,
    apply,
    orbit,
    slide,
    track,
    target,
    centre,
    get subject() {
      return subject
    },
    get close() {
      return detail
    },
    get zoom() {
      return magnification
    },
    set zoom(value) {
      magnification = clamp(value, 0.75, 10)
    }
  }
}
