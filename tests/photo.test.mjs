import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Object3D, Vector3 } from 'three'
import { sampleDepth, screenPoint } from '../src/render/depthPoint.js'
import { circle, aperturePixels } from '../src/render/iris.js'
import { cameraRig } from '../src/game/camera.js'
import { photoRig } from '../src/ui/photographer.js'

function equal(a, b, tolerance = 1e-7) {
  assert.ok(Math.abs(a - b) < tolerance, `${a} differs from ${b}`)
}
function scene(aspect = 16 / 9) {
  const camera = new PerspectiveCamera(39, aspect, 0.065, 200)
  cameraRig(camera).update({ state: 'caught' }, 0.01, 0.2, false)
  const figure = (dir) => {
    const root = new Object3D(),
      skull = new Object3D(),
      hips = new Object3D()
    root.position.x = -2.38 * dir
    root.rotation.y = (dir * Math.PI) / 2
    skull.position.y = 1.649
    hips.position.y = 0.918
    root.add(hips, skull)
    return { root, skull, torso: { hips } }
  }
  const weapon = new Object3D()
  weapon.position.set(-0.711, 1.211, 0.098)
  const rig = photoRig(camera, {
    hero: figure(1),
    other: figure(-1),
    swords: { objects: [{ root: weapon }] }
  })
  rig.snapshot()
  return { camera, rig, weapon }
}
test('Aperture changes sign at the focal plane and scales with the short side', () => {
  for (const amount of [0, 0.3, 0.64, 1]) {
    const f = aperturePixels(960, 540, amount)
    const g = aperturePixels(1080, 1920, amount)
    equal(g.gain, 2 * f.gain)
    const focus = 0.537
    for (const d of [0.08, 0.5, 0.537, 1.9, 15, 199]) {
      const r = circle(d, focus, f.gain, f.limit)
      assert.ok(Math.abs(r) <= f.limit)
      equal(r * 2, circle(d, focus, g.gain, g.limit))
      equal(Math.sign(r), amount ? Math.sign(d - focus) : 0)
    }
  }
})
test('Depth decoding picks the centre over nearby occluders, with a fallback for a sky pixel', () => {
  const data = new Uint8Array(36)
  function put(i, z) {
    const value = Math.floor((Math.log2(z) + 5) * 65536)
    data.set([value >>> 16, (value >>> 8) & 255, value & 255, 255], i * 4)
  }
  for (let k = 0; k < 9; k++) put(k, 200)
  for (let z = 0.065; z < 198; z *= 1.1) {
    put(4, z)
    put(3, 0.07941)
    equal(sampleDepth(data), z, z * 0.000011)
  }
  put(4, 200)
  equal(sampleDepth(data), 0.07941, 1e-6)
})
test('A tap unprojects logarithmic depth with the correct vertical axis and film shift', () => {
  for (const aspect of [390 / 844, 4 / 3, 32 / 9]) {
    const { camera } = scene(aspect)
    camera.filmOffset = 0.221
    camera.updateProjectionMatrix()
    for (const x of [0, 0.19, 0.79, 1])
      for (const y of [0, 0.22, 0.72, 1])
        for (const z of [0.29, 1, 6, 43]) {
          const p = screenPoint(camera, x, y, z)
          equal(-p.clone().applyMatrix4(camera.matrixWorldInverse).z, z)
          p.project(camera)
          equal((1 + p.x) * 0.5, x)
          equal((1 - p.y) * 0.5, y)
        }
  }
})
test('Photo reset reproduces combat framing in portrait, square and widescreen', () => {
  for (const aspect of [0.41, 0.91, 1.27, 1.68, 2.1]) {
    const { camera, rig } = scene(aspect)
    const position = camera.position.clone(),
      fov = camera.fov
    const direction = camera.getWorldDirection(new Vector3())
    for (let i = 1; i <= 3; i++)
      for (const close of [false, true]) {
        assert.equal(rig.choose(i, close), i)
        assert.ok(rig.apply() > 0.2)
        const p = rig.centre.clone().project(camera)
        equal(p.x, 0)
        equal(p.y, 0)
        assert.ok(p.z > 0 && p.z < 1)
      }
    rig.choose()
    rig.apply()
    equal(camera.fov, fov)
    equal(camera.position.distanceTo(position), 0)
    equal(camera.getWorldDirection(new Vector3()).distanceTo(direction), 0)
  }
})
test('Framing can move independently of focus, and unavailable swords fall back to landscape', () => {
  const { camera, rig, weapon } = scene()
  weapon.visible = false
  assert.equal(rig.choose(3), 0)
  weapon.visible = true
  weapon.scale.setScalar(0.06)
  assert.equal(rig.choose(3), 0)
  weapon.scale.setScalar(1)
  weapon.rotation.x = Math.PI * 0.5
  assert.equal(rig.choose(3, true), 3)
  rig.apply()
  assert.equal(rig.track(camera.position, false), false)
  const p = screenPoint(camera, 0.28, 0.71, 0.37)
  assert.equal(rig.track(p, false), true)
  equal(rig.apply(), 0.37)
  rig.slide(0.1, -0.05)
  rig.orbit(0.164, 0.193)
  rig.apply()
  equal(rig.target.distanceTo(p), 0)
  assert.ok(rig.track(p, true))
  rig.apply()
  assert.ok(rig.zoom > 1)
  equal(rig.centre.distanceTo(p), 0)
  rig.zoom = 33
  equal(rig.zoom, 10)
  rig.zoom = -1
  equal(rig.zoom, 0.75)
})
