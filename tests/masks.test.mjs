import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Group, Vector3, Vector4, Raycaster, DoubleSide, MeshBasicMaterial } from 'three'
import { mask, pattern } from '../src/actors/costume/masks.js'
import { head, cloth } from '../src/actors/costume/costume.js'
import { Model, prepareDetail } from '../src/core/detail.js'
import { sentry } from '../src/actors/expression.js'
import { ironSurface } from '../src/actors/costume/ironhat.js'
import { band, tress, hair, leather, velvet, spirit } from '../src/actors/costume/wardrobe.js'

test('all three cast masks have finite geometry and clear apertures at each camera distance', () => {
  const surface = new MeshBasicMaterial({ side: DoubleSide })
  const ray = new Raycaster(),
    start = new Vector3(),
    direction = new Vector3(0, 0, -1)
  for (const type of [1, 2, 3]) {
    const model = new Model()
    mask(model, cloth[type])
    const g = model.geometry()
    for (const [key, attr] of Object.entries(g.attributes)) {
      assert.ok(attr.array.every(Number.isFinite), `invalid ${key} on mask ${type}`)
    }
    const mesh = new Mesh(g, surface)
    const cut = pattern(type)
    for (const { start: offset, count } of prepareDetail(g)) {
      g.setDrawRange(offset, count)
      for (const side of [-1, 1])
        for (let j = 0; j <= 6; j++) {
          const [x, y] = cut.edge(side, 0.211 + (0.561 * j) / 6, 0.461)
          ray.set(start.set(x, y, 0.36), direction)
          const hit = ray.intersectObject(mesh)[0]
          assert.ok(hit?.face)
          assert.equal(g.attributes.finish.getX(hit.face.a), spirit)
        }
    }
    g.dispose()
  }
  surface.dispose()
})
test('lens tracking remains within the openings, brightens on a cast and dims on defeat', () => {
  const skull = new Group(),
    eye = new Vector4()
  const lens = sentry(skull, { uniforms: { uThreat: { value: eye } } })
  lens.pose(0, {})
  const resting = eye.w
  lens.pose(0, { cast: 0.96 })
  assert.ok(eye.w > resting + 0.61)
  skull.rotation.y = -Math.PI * 0.5
  lens.track(new Vector3(-2, -2, 14), 0, 0.071)
  assert.ok(eye.x > 0.8 && eye.x <= 0.856 && eye.y >= -0.43)
  lens.track(new Vector3(-4, 0, 0), 0.29, 0)
  assert.ok(Math.abs(eye.x) < 0.041 && Math.abs(eye.y) < 0.079)
  lens.pose(0.1, { hurt: 0.5, fall: 1 })
  assert.equal(eye.z, 1)
  lens.pose(0.2, {})
  assert.equal(eye.z, 0)
})
test('the cap, tied hair and brow band stay inside the iron hat beneath its outer inlay', () => {
  const skull = head(cloth[2])
  const inner = new Set([tress, hair, leather, band, velvet])
  let count = 0
  for (let i = 0; i < skull.kinds.length; i++) {
    if (!inner.has(skull.kinds[i])) continue
    const [x, y, z] = skull.p.slice(3 * i, 3 * i + 3)
    const v = (Math.hypot(x, z) - 0.048) / 0.277
    if (v < 0 || v > 0.815) continue
    assert.ok(y < ironSurface(Math.atan2(z, x), v, -0.012)[1])
    count++
  }
  assert.ok(count > 1000)
})
