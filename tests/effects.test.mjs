import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { edgeUniforms } from '../src/render/edgeLight.js'
import { sparks } from '../src/effects/embers.js'
import { sealGeometry, seal } from '../src/effects/seal.js'
import { airTrace } from '../src/effects/trace.js'
import { swordPool } from '../src/blades/arsenal.js'
import { releaseBlade, lockPose } from '../src/game/flight.js'
import { golden, jade } from '../src/effects/magic.js'
import { sub, mul } from '../src/core/forge.js'

function scene() {
  const u = {
    uTime: { value: 0 },
    uLight: { value: new T.Vector3() },
    uRand: { value: null },
    ...edgeUniforms()
  }
  const actor = new T.ShaderMaterial({ uniforms: { uCopper: { value: null }, uTarnish: { value: null } } })
  return { scene: new T.Scene(), u, actor, reduce: false }
}
test('spinning jade layers leave room for three tips and clear the inner band', () => {
  const [ring, inner, crown] = sealGeometry()
  const p = new T.Vector3()
  for (const g of [ring, inner, crown]) {
    for (const attr of ['position', 'normal', 'uv', 'finish', 'surface']) {
      assert.ok(g.attributes[attr].array.every(Number.isFinite))
    }
    for (let i = 0; i < g.attributes.position.count; i++) {
      p.fromBufferAttribute(g.attributes.position, i)
      assert.ok(Math.hypot(p.x, p.y) > 0.19)
      assert.ok(Math.abs(p.z) < 0.04)
    }
  }
  const ctx = scene(),
    wrist = new T.Group(),
    ward = seal(ctx, () => wrist)
  for (let i = 0; i < 30; i++) ward(p, i / 60, 1 / 60, true, false, false, false)
  assert.ok(ward.root.visible)
  for (let i = 0; i < 50; i++) ward(p, i / 60, 1 / 60, false, false, false, false)
  assert.ok(!ward.root.visible)
})
test('static blades leave no trail, moving edges fade and discontinuous poses clear their history', () => {
  const ctx = scene(),
    a = airTrace(ctx, 1),
    track = a.trails[0]
  const step = (frame, p) => {
    track.store(frame / 60, p, [1, 0, 0], jade, 1, 1, 0.784)
    a.update(frame / 60)
  }
  for (let j = 0; j < 8; j++) step(j, [0, 0, 0])
  assert.ok(!a.mesh.visible)
  for (let j = 8; j <= 20; j++) step(j, [0.2 * (j - 8), 1, 0])
  assert.ok(a.mesh.visible)
  for (const key of ['position', 'slope', 'uv', 'flux'])
    assert.ok(a.mesh.geometry.attributes[key].array.every(Number.isFinite))
  step(21, [8, 0, 0])
  assert.ok(!a.mesh.visible)
  for (let j = 22; j <= 29; j++) step(j, [8, 0.1 * (j - 21), 0])
  assert.ok(a.mesh.visible)
  a.update(0.75)
  assert.ok(!a.mesh.visible)
})
test('nine swords, their luminous edges and their fragments share the same orientation and lifetimes', () => {
  const ctx = scene(),
    pool = swordPool(ctx),
    fire = sparks(ctx)
  const palm = new T.Vector3(-1.5, 1.3, 0.2),
    target = new T.Vector3(2, 1.2, 0)
  const locks = [lockPose(palm, 0, 1, 1)]
  const v = new T.Vector3()
  const path = (i, p) =>
    releaseBlade({ swords: 1, burst: true, progress: p }, i, locks, palm, target, 0.33, 1.78)
  for (let j = 0; j < 61; j++) {
    ctx.u.uTime.value = j / 60
    pool.begin()
    for (let i = 0; i < 9; i++) {
      const blade = path(i, j / 60)
      pool.sword({ ...blade, color: i > 5 ? golden : jade })
      const { tip, dir, size } = blade
      if (size < 0.002) continue
      const o = pool.objects[i].root
      const nose = o.localToWorld(v.set(0, 0, 0))
      assert.ok(nose.distanceTo(new T.Vector3(...tip)) < 1e-5)
      const guard = o.localToWorld(v.set(-0.851, 0, 0))
      assert.ok(guard.distanceTo(new T.Vector3(...sub(tip, mul(dir, 0.851 * size)))) < 1e-5)
      const light = ctx.u.tangents.value[i]
      const start = ctx.u.sources.value[i]
      assert.ok(nose.set(start.x, start.y, start.z).distanceTo(o.position) < 1e-5)
      assert.ok(Math.abs(Math.hypot(light.x, light.y, light.z) - 0.818 * size) < 1e-5)
    }
    pool.end()
  }
  assert.equal(ctx.u.bladeCount.value, 9)
  pool.fracture(fire, (i) => path(i, 1), true)
  pool.begin()
  pool.end()
  fire.step(1)
  assert.ok(pool.objects.every((o) => o.root.visible && o.mesh.material !== ctx.actor))
  assert.ok(fire.shards.mesh.visible && fire.trails.mesh.visible)
  assert.equal(ctx.u.bladeCount.value, 0)
  ctx.u.uTime.value = 2.25
  pool.begin()
  pool.end()
  fire.step(2.25)
  assert.ok(pool.objects.every((o) => !o.root.visible))
  assert.ok(!fire.shards.mesh.visible && !fire.trails.mesh.visible)
})
