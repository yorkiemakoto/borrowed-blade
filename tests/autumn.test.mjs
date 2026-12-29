import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { woodCurve, sections, heartwood } from '../src/world/foliage/arbor.js'
import { spurs, mapleGrid } from '../src/world/foliage/acer.js'
import { foxtail, reeds } from '../src/world/foliage/rushes.js'
import { rockLibrary } from '../src/render/library.js'
import { rockShelter } from '../src/world/erratic.js'
import { nearby } from '../src/render/visibility.js'

function verify(g) {
  const count = g.attributes.position.count
  assert.ok(count > 0)
  for (let attribute of Object.values(g.attributes)) {
    assert.ok(attribute.array.every(Number.isFinite))
    if (!attribute.data?.isInstancedInterleavedBuffer) assert.equal(attribute.count, count)
  }
  assert.equal(g.index.count % 3, 0)
  assert.ok(g.index.array.every((v) => v < count))
}
test('Root tangents remain orthogonal and every side shoot meets the curved parent', () => {
  const path = [
    [0, 0, 0],
    [0.11, 0.31, 0.04],
    [0.264, 0.62, 0.05],
    [0.17, 1, -0.04],
    [-0.013, 1.413, 0.09]
  ]
  const dense = woodCurve(path, 8),
    frames = sections(dense)
  for (let j = 0; j < path.length; j++) assert.deepEqual(path[j], dense[j * 8])
  for (const { tangent, right, out } of frames) {
    const a = new Vector3(...tangent),
      b = new Vector3(...right),
      c = new Vector3(...out)
    for (const v of [a, b, c]) assert.ok(Math.abs(v.length() - 1) < 1e-8)
    for (let v of [a.dot(b), b.dot(c), c.dot(a)]) assert.ok(Math.abs(v) < 1e-8)
  }
  const forest = new Group()
  const b = heartwood({ u: {}, library: {}, picture: { fullMirrors: false } })
  const joint = b.limb(path, [0.26, 0.21, 0.16, 0.119, 0.042], 15)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 8; j++) {
      assert.deepEqual(joint(i, j / 8), dense[i * 8 + j])
    }
  const p = joint(1, 0.787)
  const shoots = new Set([p])
  const sites = spurs(p, [0, 1, 0], 0.17, 0.128, (points, ...args) => {
    for (let tip of points) shoots.add(tip)
    b.limb(points, ...args)
  })
  for (let { p, axis } of sites) {
    assert.ok(shoots.has(p))
    assert.ok(Math.abs(Math.hypot(...axis) - 1) < 1e-7)
  }
  b.finish(forest)
  assert.deepEqual(
    forest.children.map((o) => o.name),
    ['老枫', '木芝']
  )
  for (const mesh of forest.children) verify(mesh.geometry)
})
test('A foxtail has a stem, grains and bristles, and each leaf level reaches its anchor', () => {
  const ear = foxtail()
  verify(ear)
  assert.deepEqual(new Set(ear.attributes.finish.array), new Set([1, 2, 3]))
  const { geo, draw } = mapleGrid()
  verify(geo)
  geo.computeBoundingSphere()
  const cam = new PerspectiveCamera()
  for (let z of [8, 0.31, 4, 1]) {
    cam.position.z = z
    draw(null, null, cam, geo)
    const { start, count } = geo.drawRange
    assert.equal(count, z <= 1 ? 120 : 6)
    const uv = geo.attributes.uv
    const indices = geo.index.array.subarray(start, start + count)
    assert.ok(indices.some((i) => uv.getY(i) === 0))
    assert.ok(indices.some((i) => uv.getY(i) === 1))
  }
  const bunch = reeds({ u: {} }, 27)
  for (let i = 0; i < 130; i++) bunch.grow([5, 0, 0.68], [1, 0, 0.31], [0, 0.36, 0], 0.86, 1, 0.65, 1)
  const root = new Group()
  bunch.finish(root)
  assert.equal(root.children.length, 2)
  for (let o of root.children) {
    const g = o.geometry
    verify(g)
    assert.ok(g.instanceCount > 0)
    for (let name of ['root', 'growth', 'dye']) assert.equal(g.attributes[name].count, g.instanceCount)
  }
})
test('The direction and amount of snow coincide at every rock seam', () => {
  const data = readFileSync(new URL('../assets/art/boulders.geom', import.meta.url))
  const rocks = rockLibrary(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
  let shared = 0
  for (let g of rocks) {
    rockShelter(g)
    const { position: p, shelter: a, uv } = g.attributes
    const pairs = new Map()
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].join('/')
      const normal = [a.getX(i), a.getY(i), a.getZ(i)]
      const q = [...normal, a.getW(i)]
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 0.0001)
      assert.ok(Math.abs(q[3]) <= 1)
      assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1)
      if (pairs.has(key)) {
        assert.deepEqual(pairs.get(key), q)
        shared++
      } else pairs.set(key, q)
    }
  }
  assert.ok(shared > 9000)
})
test('Only one rock resolution draws at a time, with hysteresis on a small lens motion', () => {
  const cam = new PerspectiveCamera(37, 1.5, 0.065, 200)
  const { high, low } = nearby([[new Matrix4()]])
  const option = { fullMirrors: false, tier: 0 }
  for (let [r, visible] of [
    [0.512, false],
    [0.61, true],
    [0.49, true],
    [0.37, false],
    [0.479, false]
  ]) {
    cam.position.z = cam.projectionMatrix.elements[5] / r
    assert.equal(low(0, cam, option), !visible)
    assert.equal(high(0, cam, option), visible)
    for (const layer of [1, 2, 3, 4, 5]) {
      cam.layers.set(layer)
      assert.equal(high(0, cam, option), false)
      assert.equal(low(0, cam, option), true)
    }
    cam.layers.set(0)
  }
})
