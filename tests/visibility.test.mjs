import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Mesh, Scene, InstancedMesh, MeshBasicMaterial, BoxGeometry, Matrix4, Color } from 'three'
import { visibleBatch, coarseIndices, rockProfiles, useProfile } from '../src/render/visibility.js'
import { reflectionPass } from '../src/render/mirrors.js'
import { rockLibrary } from '../src/render/library.js'
import { bambooForest } from '../src/world/foliage/bamboo.js'

test('Separate views always compact from the original transforms and colors', () => {
  const instances = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 12)
  const matrix = new Matrix4(),
    color = new Color()
  for (let i = 0; i < 12; i++) {
    instances.setMatrixAt(i, matrix.makeTranslation(i * 4, 0, 0))
    instances.setColorAt(i, color.setRGB(i / 16, 0, 0.5))
  }
  const { update } = visibleBatch(instances)
  for (let lo of [4, 11, 3, 0, 12, 6, 0]) {
    const frustum = { intersectsSphere: (s) => s.center.x / 4 >= lo }
    assert.equal(update(frustum), 12 - lo)
    for (let j = lo; j < 12; j++) {
      instances.getMatrixAt(j - lo, matrix)
      instances.getColorAt(j - lo, color)
      assert.equal(matrix.elements[12], j * 4)
      assert.equal(color.r, j / 16)
    }
  }
  const before = instances.instanceMatrix.version
  assert.equal(update(), 12)
  assert.equal(instances.instanceMatrix.version, before)
})
test('Reflection grids close the last sector and never bridge separate cliffs', () => {
  const charts = [
    { nx: 9, ny: 5, wrapped: true },
    { nx: 5, ny: 8, wrapped: false }
  ]
  const indices = coarseIndices(charts)
  assert.equal(indices.length, (5 * 3 + 3 * 4) * 6)
  assert.equal(Math.max(...indices), 107)
  for (let i = 0; i < indices.length; i += 3) {
    const group = indices.slice(i, i + 3)
    assert.ok(group.every((v) => v < 54) || group.every((v) => v >= 54))
  }
  assert.deepEqual(indices.slice(24, 30), [8, 26, 0, 0, 26, 18])
})
test('Projected clothes track a change of sword finish and restore materials on failure', () => {
  const scene = new Scene(),
    a = new Mesh(),
    b = new Mesh()
  const suit = a.material
  const sword = b.material
  scene.add(a, b)
  suit.reflection = new MeshBasicMaterial()
  sword.reflection = new MeshBasicMaterial()
  const pass = reflectionPass(scene)
  pass({
    render() {
      assert.equal(a.material, suit.reflection)
      assert.equal(b.material, sword.reflection)
    }
  })
  assert.equal(a.material, suit)
  assert.equal(b.material, sword)
  const broken = (b.material = new MeshBasicMaterial())
  assert.throws(
    () =>
      pass({
        render() {
          assert.equal(a.material, suit.reflection)
          assert.equal(b.material, broken)
          throw new Error('interrupted')
        }
      }),
    /interrupted/
  )
  assert.equal(a.material, suit)
  assert.equal(b.material, broken)
  a.visible = false
  pass({
    render() {
      assert.equal(a.material, suit)
      assert.equal(b.material, broken)
    }
  })
})
test('Stone, bamboo and vine profiles never leak into the stage, ray tests or high detail passes', () => {
  const data = (key) => {
    const b = readFileSync(new URL('../assets/art/' + key + '.geom', import.meta.url))
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
  }
  const list = rockLibrary(data('boulders'))
  const ctx = { picture: { fullMirrors: false }, u: {} }
  const s = new Scene()
  rockProfiles(list, data('mirrorRock'))
  for (let i = 1; i < list.length; i += 2) {
    const obj = new Mesh(list[i])
    useProfile(obj, ctx)
    s.add(obj)
  }
  const grove = bambooForest(ctx, s)
  grove.ledge(0, 0, 0, 1, 1)
  grove.finish()
  assert.equal(s.children.length, 9)
  for (let obj of s.children) {
    const g = obj.geometry
    const n = g.attributes.position.count,
      all = g.drawRange.count
    assert.ok(g.index.array.every((v) => v < n))
    assert.equal(g.index.count % 3, 0)
    for (let full of [false, true]) {
      ctx.picture.fullMirrors = full
      for (let mask of [4, 8, 2, 1, 32, 16, 136]) {
        const camera = { layers: { mask } }
        obj.onBeforeRender(null, s, camera, g)
        if (!full && [4, 8].includes(mask)) {
          assert.equal(g.drawRange.start, all)
          assert.ok(g.drawRange.count > 0 && g.drawRange.count < all)
          assert.equal(all + g.drawRange.count, g.index.count)
        } else assert.deepEqual(g.drawRange, { start: 0, count: all })
        obj.onAfterRender(null, s, camera, g)
        assert.deepEqual(g.drawRange, { start: 0, count: all })
      }
    }
  }
})
