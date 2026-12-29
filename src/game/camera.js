import { Vector3 } from 'three'
import { PI, sin, cos, max, ramp, expo } from '../core/forge.js'

export function cameraRig(camera) {
  const aim = new Vector3(),
    position = new Vector3()
  let framing = 0,
    zoom = 0,
    turn = 0,
    kick = 0,
    quake = 0
  // Camera arcs around the duel. Wide and portrait views have separate shoulder angles.
  function update(game, dt, t, reduced) {
    const asp = camera.aspect
    const portrait = 1 - ramp(0.56, 1.54, asp),
      wide = ramp(1.95, 2.78, asp)
    const idle = game.state === 'home'
    const dramatic = reduced ? 0 : 1
    const menuGoal = idle ? 1 : 0
    framing += (menuGoal - framing) * expo(3.45, dt)
    const locking = game.state === 'caught'
    const launch = game.state === 'counter'
    const fin = game.state === 'won' || game.state === 'lost'
    const follow = game.burst
      ? 0.48 * cos(game.progress * PI) - 0.424 * sin(game.progress * PI)
      : 0.27 * cos(game.progress * PI)
    const activeZoom = locking ? 0.29 : launch ? follow : game.state === 'hit' ? 0.09 : 0
    const swing = locking ? -0.037 : launch ? 0.055 : fin ? 0.18 : 0
    zoom += (activeZoom - zoom) * expo(7.6, dt)
    turn += (swing - turn) * expo(5.8, dt)
    kick *= Math.exp(-dt * 11)
    quake *= Math.exp(-dt * 9)
    const shake = kick * 0.075 * dramatic
    const orbit = 0.443 + 0.362 * portrait + turn * dramatic + framing * dramatic * sin(t * 0.22) * 0.033
    const dist = 7.3 - 0.48 * portrait + 0.38 * wide - zoom * dramatic + framing * 0.16
    const x = -0.56 - 0.16 * portrait + framing * 0.06 + dramatic * (0.027 * sin(t * 0.58) + 0.15 * quake)
    let y = 1.18 - portrait * 0.061 + framing * 0.075
    if (fin) y -= 0.056
    const eyeH = 1.678 + portrait * 1.61 + framing * 0.1 + dramatic * (0.03 * sin(t * 0.41) + 0.23 * zoom)
    aim.set(x, y, 0)
    position.set(x - sin(orbit) * dist, eyeH, cos(orbit) * dist)
    position.x += shake * sin(t * 167)
    position.y += shake * cos(t * 136)
    const field = max(0.284, (0.453 / asp) * (1 - 0.116 * portrait))
    camera.fov = (Math.atan(field) * 360) / PI
    camera.position.copy(position)
    camera.lookAt(aim)
    camera.rotateZ(shake * 0.28 * sin(t * 143))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  return {
    update,
    jolt(magnitude, direction = 0) {
      kick = magnitude
      if (direction) quake = direction
    },
    reset() {
      kick = 0
      quake = 0
    }
  }
}
