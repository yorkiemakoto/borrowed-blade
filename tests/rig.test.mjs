import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, MeshBasicMaterial, Vector3, DynamicDrawUsage } from 'three'
import { createActor, solveLimb } from '../src/actors/actor.js'

const p = (...v) => new Vector3(...v)
const finite = (vector) => vector.toArray().every(Number.isFinite)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)

test('arms keep both bone lengths through zero, straight and unreachable targets', () => {
  const start = p(0.2, 1.4, 0),
    mid = p()
  for (const delta of [
    [0, 0, 0],
    [0, -0.6, 0],
    [0.2, 0.4, 0.18],
    [42, -50, 7],
    [0, 0, -0.005]
  ]) {
    for (const pole of [p(0, 1, 0), p(), p(0.3, 0, -0.72)]) {
      const end = p(...delta).add(start)
      solveLimb(start, end, pole, 0.312, 0.284, mid)
      assert.ok(finite(mid) && finite(end))
      near(mid.distanceTo(start), 0.312)
      near(mid.distanceTo(end), 0.284)
    }
  }
})
test('the elbow bends to the selected side of the arm', () => {
  const start = p(),
    elbow = p()
  for (const sign of [-1, 1]) {
    solveLimb(start, p(0, 0.2, 0), p(sign, 0, 0), 0.29, 0.3, elbow)
    assert.ok(elbow.x * sign > 0)
    near(elbow.z, 0)
  }
})
test('a raised tracked palm changes the real world-space contact point', () => {
  const ctx = { scene: new Scene(), actor: new MeshBasicMaterial() }
  const hero = createActor(ctx, 0)
  hero.pose(1, 0.016, { guard: 1, aimY: -1 })
  const low = hero.anchor(p())
  hero.pose(1, 0.016, { guard: 1, aimY: 1 })
  const high = hero.anchor(p())
  assert.ok(high.y - low.y > 0.29)
  assert.ok(low.x < 0 && high.x < 0)
  hero.dispose()
  assert.equal(ctx.scene.children.length, 0)
  ctx.actor.dispose()
})
test('during a lunge the coat stays on the body and all four rigs stay finite', () => {
  const ctx = { scene: new Scene(), actor: new MeshBasicMaterial() }
  for (let type = 0; type < 4; type++) {
    const a = createActor(ctx, type)
    const robe = a.root.children.find((mesh) => {
      const attr = mesh.geometry?.attributes.position
      return attr?.usage === DynamicDrawUsage && attr.count > 500
    })
    assert.ok(robe)
    let dt = 1 / 60,
      t = 0
    for (let i = 0; i < 140; i++) {
      dt = [1 / 144, 1 / 60, 1 / 30, 0.075][i % 4]
      t += dt
      const pose =
        i < 45
          ? { dash: 3.02, turn: -1.27, cast: 1 }
          : i < 100
            ? { guard: 1, aimY: Math.sin(t), air: 0.76 }
            : { fall: 1 }
      a.pose(t, dt, pose)
      const loc = robe.geometry.attributes.position
      for (let j = 0; j < loc.count; j++) {
        assert.ok(Math.abs(loc.getZ(j)) < 1.25)
        assert.ok(Math.abs(loc.getX(j)) < 0.64)
        assert.ok(loc.getY(j) > -0.01 && loc.getY(j) < 1.15)
      }
      assert.ok(finite(a.anchor(p())))
      for (const node of a.root.children) {
        assert.ok(finite(node.position) && finite(node.quaternion))
      }
    }
    a.dispose()
    assert.equal(ctx.scene.children.length, 0)
  }
  ctx.actor.dispose()
})
