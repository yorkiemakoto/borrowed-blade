import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3, Vector4, Raycaster, DoubleSide, MeshBasicMaterial, MathUtils } from 'three'
import { cloth } from '../src/actors/costume/costume.js'
import { blink, fissure, expression } from '../src/actors/expression.js'
import { clearance, simultaneous } from '../src/actors/costume/suspension.js'

const V = (...p) => new Vector3(...p)

test('the eyelids cover the corneas throughout a blink, leaving the open span visible', () => {
  const head = new Group(),
    material = new MeshBasicMaterial({ side: DoubleSide })
  const gaze = new Vector4()
  material.uniforms = { uGaze: { value: gaze } }
  const e = expression(head, material, cloth[0])
  const p = V(),
    dir = V(0, 0, -1),
    cast = new Raycaster()
  for (const closed of [0, 0.25, 0.5, 0.75, 1]) {
    e.lids.morphTargetInfluences[0] = 1 - Math.abs(2 * closed - 1)
    e.lids.morphTargetInfluences[1] = Math.max(0, 2 * closed - 1)
    for (const s of [-1, 1])
      for (let j = 1; j < 18; j++)
        for (let k = 1; k < 7; k++) {
          const u = j / 18,
            top = fissure(u, true, closed),
            low = fissure(u, false, closed)
          const y = MathUtils.lerp(fissure(u, false), fissure(u, true), k / 7)
          cast.set(p.set(s * (0.0157 + 0.0367 * u), y, 0.19), dir)
          const a = cast.intersectObject(e.lids)[0],
            b = cast.intersectObject(e.eyes)[0]
          const visible = !!b && (!a || a.distance > b.distance)
          if (closed === 1 || y > top + 0.00042 || y < low - 0.00042) assert.equal(visible, false)
          if (y > low + 0.00104 && y < top - 0.00104) assert.equal(visible, true)
        }
  }
  assert.equal(blink(2.211), 1)
  e.pose(2.211, {})
  assert.equal(e.lids.morphTargetInfluences[1], 1)
  assert.equal(gaze.z, 1)
  head.rotation.y = Math.PI * 0.5
  e.track(V(3, 1, 0), 0, 0)
  assert.ok(Math.abs(gaze.x) < 0.02)
  assert.ok(gaze.y > 0.25)
  e.track(V(2, -1, -3), 0, 0)
  assert.ok(gaze.x > 0.55 && gaze.y < -0.28)
  e.lids.geometry.dispose()
  e.eyes.geometry.dispose()
  material.dispose()
})

test('a flexible attachment keeps its full length against two overlapping shoulder surfaces', () => {
  const a = V(),
    len = 0.155
  const obstacles = [
    { center: V(-0.061, -0.158, -0.124), radius: 0.118 },
    { center: V(-0.091, -0.164, 0.078), radius: 0.119 }
  ]
  const centre = V(0.1, 0, 0)
  const axis = V(1, 0, 0)
  clearance(axis, a, len, centre, 0.135)
  assert.ok(Math.abs(axis.length() - 1) < 1e-9)
  assert.ok(Math.abs(axis.clone().multiplyScalar(len).distanceTo(centre) - 0.135) < 1e-8)
  for (let k = 0; k < 91; k++) {
    axis.set(-0.19, -1, Math.sin(k * 5.483) * 0.826).normalize()
    simultaneous(axis, a, len, obstacles, 0.009)
    assert.ok(Math.abs(axis.length() - 1) < 1e-7)
    const p = axis.multiplyScalar(len)
    for (const ob of obstacles) assert.ok(p.distanceTo(ob.center) > ob.radius + 0.00899)
  }
})
