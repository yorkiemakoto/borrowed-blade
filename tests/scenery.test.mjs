import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Vector3, Triangle, Matrix4 } from 'three'
import { soleState, bootContact } from '../src/world/weather/snow.js'
import { prune } from '../src/world/foliage/plum.js'
import { armillary } from '../src/world/structures/armillary.js'
import { rangeGeometry } from '../src/world/summits.js'
import { reedSurface } from '../src/actors/costume/headgear.js'
import { ironSurface } from '../src/actors/costume/visors.js'
import { site } from '../src/world/terrain.js'

function verifyMesh(geo) {
  const pos = geo.getAttribute('position')
  for (const [name, attr] of Object.entries(geo.attributes)) {
    assert.equal(attr.count, pos.count, name)
    assert.ok(attr.array.every(Number.isFinite), name)
  }
  const indices = geo.getIndex().array
  assert.equal(indices.length % 3, 0)
  assert.ok(indices.every((i) => i >= 0 && i < pos.count))
}

// Minimum distance is to triangle faces and edges, not merely vertices.
// The only intentional overlaps are at the two spindle bearings.
function limits(mesh, bearing = 0) {
  const geo = mesh.geometry,
    indices = geo.getIndex().array
  const pos = geo.getAttribute('position')
  const tri = new Triangle(),
    out = new Vector3(),
    pivot = new Vector3()
  let min = Infinity,
    max = 0
  const near = (v) => v.x * v.x + v.z * v.z < bearing ** 2
  for (let j = 0; j < indices.length; j += 3) {
    tri.a.fromBufferAttribute(pos, indices[j])
    tri.b.fromBufferAttribute(pos, indices[j + 1])
    tri.c.fromBufferAttribute(pos, indices[j + 2])
    if (near(tri.a) && near(tri.b) && near(tri.c)) continue
    if (tri.getArea() < 1e-13) continue // collapsed edge at a turned tip
    tri.closestPointToPoint(pivot, out)
    min = Math.min(min, out.length())
    max = Math.max(max, tri.a.length(), tri.b.length(), tri.c.length())
  }
  return { min, max }
}
test('the celestial rings clear the post, scales and adjacent moving assemblies at all angles', () => {
  const ctx = { library: {}, u: {} }
  const tick = armillary(ctx, new Group())
  const { root, axis, inner, tube, sun } = ctx.instrument
  const [fixed, stand] = root.children
  root.traverse((node) => {
    if (node.geometry) verifyMesh(node.geometry)
  })
  const outer = Math.min(limits(fixed).min, limits(stand).min)
  const a = limits(axis, 0.113),
    b = limits(inner, 0.113),
    c = limits(tube, 0.113)
  assert.ok(outer - a.max > 0.014, 'stationary meridian to rotating equator')
  assert.ok(a.min - b.max > 0.016, 'ecliptic beads to equatorial connecting pins')
  assert.ok(b.min - c.max > 0.04, 'sight and balance to colure')
  const world = new Vector3()
  for (let i = 0; i <= 240; i++) {
    tick(i * 0.5)
    for (const part of [axis, inner, tube, sun]) {
      part.getWorldPosition(world)
      assert.ok(world.distanceTo(root.position) < 1e-5)
    }
  }
  root.traverse((node) => node.geometry?.dispose())
  axis.material.dispose()
})
test('the height grid spans the valley and contains a high illuminated pass', () => {
  const bytes = readFileSync(new URL('../assets/art/divide.geom', import.meta.url))
  const g = rangeGeometry(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  verifyMesh(g)
  g.computeBoundingBox()
  const box = g.boundingBox
  assert.ok(box.min.y < -0.4 && box.max.y > 17)
  assert.ok(box.min.x < -40 && box.max.x > 80)
  const position = g.attributes.position
  const expected = new Vector3(...site(-9940 * 0.008, (11000 - 6660) * 0.008 - 7.46))
  const first = new Vector3().fromBufferAttribute(position, 0)
  first.y = expected.y
  assert.ok(first.distanceTo(expected) < 0.0001)
  g.dispose()
})
test('water follows the continuous outer edges of the woven and metal hats', () => {
  for (const edge of [reedSurface, ironSurface]) {
    const sample = (a, r) => new Vector3(...edge(a, r))
    assert.ok(sample(0, 1).distanceTo(sample(2 * Math.PI, 1)) < 1e-9)
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * 2 * Math.PI
      const v = sample(a, 1),
        mid = sample(a, 0.58)
      const radius = Math.hypot(v.x, v.z)
      assert.ok(radius > 0.304 && radius < 0.412)
      assert.ok(v.y > 0 && mid.y > v.y)
    }
  }
})
test('footfalls follow boot orientation and land only after leaving the ground', () => {
  const boot = soleState()
  const m = new Matrix4().makeRotationY(Math.PI / 2).setPosition(-1.91, 0.093, 0.31)
  assert.equal(bootContact(boot, m.elements, 0), 1)
  assert.ok(Math.abs(boot.x + 1.846) < 1e-6)
  assert.ok(Math.abs(boot.z - 0.31) < 1e-6)
  assert.ok(boot.fx > 0.998)
  for (let k = 1; k <= 60; k++) assert.equal(bootContact(boot, m.elements, k / 60), 0)
  m.setPosition(-1.91, 0.16, 0.38)
  assert.equal(bootContact(boot, m.elements, 1.08), 0)
  assert.equal(boot.down, false)
  m.setPosition(-2.12, 0.097, 0.42)
  assert.equal(bootContact(boot, m.elements, 1.24), 2)
  assert.equal(bootContact(boot, m.elements, 1.245), 0)
  m.setPosition(-2.164, 0.097, 0.42)
  assert.equal(bootContact(boot, m.elements, 1.42), 1)
  m.makeRotationY(-Math.PI / 2).setPosition(-2.164, 0.097, 0.42)
  assert.equal(bootContact(boot, m.elements, 1.5), 1)
  assert.ok(boot.fx < -0.998)
})
test('the winter plum thins its blossoms around twigs and existing flowers', () => {
  const bloom = (x) => ({ p: [x, 0, 0], n: [0, 1, 0], s: 0.05, bud: false })
  const a = bloom(0.04),
    b = bloom(0.07),
    c = bloom(0.24),
    d = bloom(0.33)
  const result = prune([a, b, c, d], [[[0.24, 0.032, -0.084], [0.24, 0.032, 0.133], 0.007]])
  assert.deepEqual(result, [a, d])
})
