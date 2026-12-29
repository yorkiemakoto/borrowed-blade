import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera } from 'three'
import { head, cloth } from '../src/actors/costume/costume.js'
import { Model, prepareDetail, detailByDistance, levelFor } from '../src/core/detail.js'

test('the portrait, fight, shadow and reflection ranges share vertices without crossing UV or material seams', () => {
  const g = head(cloth[0]).geometry()
  const original = g.index.array,
    range = prepareDetail(g)
  assert.equal(range.length, 4)
  assert.deepEqual(original, g.index.array.subarray(0, original.length))
  const finish = g.attributes.finish.array
  const count = g.attributes.position.count
  let size = Infinity,
    last = 0
  for (const r of range) {
    assert.equal(r.start, last)
    assert.equal(r.count % 3, 0)
    assert.ok(r.count < size)
    for (let k = r.start; k < r.start + r.count; k += 3) {
      const a = g.index.array[k],
        b = g.index.array[k + 1],
        c = g.index.array[k + 2]
      assert.ok(a < count && b < count && c < count)
      assert.ok(a !== b && b !== c && a !== c)
      assert.ok(finish[a] === finish[b] && finish[b] === finish[c])
    }
    last += r.count
    size = r.count
  }
  assert.equal(last, g.index.count)
  assert.ok(size / original.length < 0.28)
  g.dispose()
})

test('the same piece can render in a mirror before a close-up with no lingering draw offset', () => {
  const f = new Model()
  f.rod([0, 0, 0], [0.01, 0.06, 0.04], 0.004, 0.002, 0x555352, 8, true)
  f.ball([0, 0, 0], 0.069, 0xfaa566, 76, 44)
  f.rod([2, 0, 0], [2, 0, 1], 0.0001, 0.0, 0x015f65, 8, true)
  const mesh = new Mesh(f.geometry(), new MeshBasicMaterial())
  const g = mesh.geometry
  detailByDistance(mesh)
  const levels = prepareDetail(g)
  const renderer = {
    getCurrentViewport(v) {
      v.set(0, 0, 1600, 960)
    }
  }
  const lens = new PerspectiveCamera(33, 16 / 9, 0.03, 600)
  for (const z of [1, 3, 6, 16, 0.33]) {
    const camera = z > 10 ? new OrthographicCamera(-6, 6, 6, -6, 0.1, 25) : lens
    camera.position.z = z
    camera.updateMatrixWorld(true)
    const step = camera.isPerspectiveCamera
      ? ((z - g.boundingSphere.center.z) * 2) / (960 * camera.projectionMatrix.elements[5])
      : 12 / 960
    mesh.onBeforeRender(renderer, null, camera, g)
    assert.deepEqual(g.drawRange, levels[levelFor(step)])
    mesh.onAfterRender(renderer, null, camera, g)
    assert.deepEqual(g.drawRange, levels[0])
  }
  mesh.material.dispose()
  g.dispose()
})
