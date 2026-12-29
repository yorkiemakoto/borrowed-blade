import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Raycaster, Vector3 } from 'three'
import { iceFloes, winterMargin } from '../src/world/water/ice.js'
import { waveMap } from '../src/world/water/waves.js'
import { shingle, lightPool } from '../src/world/water/riverbed.js'
import { glacierArcs, glacierPoint, ridgePoint } from '../src/world/backcountry.js'
import { houses, landing } from '../src/world/structures/wharf.js'

function check(g, tag) {
  const count = g.attributes.position.count
  for (const [key, attribute] of Object.entries(g.attributes)) {
    assert.equal(attribute.count, count)
    assert.ok(attribute.array.every(Number.isFinite), tag + ' ' + key)
  }
  assert.ok(g.index.array.every((x) => x < count))
  assert.equal(g.index.count % 3, 0)
}
test('The landing, relief lettering and furnishings have complete, finite vertex data', () => {
  const pier = new Group()
  houses({ library: {}, u: {} }, pier)
  pier.updateMatrixWorld(true)
  assert.ok(pier.children.length >= 4)
  for (const mesh of pier.children) check(mesh.geometry, mesh.name)
  // Follow the path from the piles up the five steps to the archway.
  const section = landing(-1.52, 18.394, 0.132)
  const down = new Vector3(0, -1, 0)
  let previous
  for (let i = 0; i < 5; i++) {
    const ray = new Raycaster(new Vector3(...section(0, 1.1, i * 0.305)), down)
    const hits = ray.intersectObject(pier, true)
    assert.ok(hits.length)
    const y = hits[0].point.y
    if (i) assert.ok(Math.abs(y - previous + 0.1276) < 0.001)
    previous = y
  }
})
test('Three overlapping ranges cover the back of the pass without an open horizon', () => {
  const raw = readFileSync(new URL('../assets/art/divide.geom', import.meta.url))
  const buffer = new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2)
  for (let i = 0; i <= 240; i++) {
    const angle = 0.784 + (i / 240) * 4.7
    let high = -1
    for (const [j, [min, max]] of glacierArcs.entries()) {
      if (min <= angle && angle <= max) {
        for (let t = 0; t <= 40; t++) {
          const p = glacierPoint(buffer, j, (angle - min) / (max - min), t / 40).point
          assert.ok(p.every(Number.isFinite))
          high = Math.max(high, p[1])
        }
      }
    }
    assert.ok(high > 1.48, 'missing snow ridge at ' + angle)
    for (const j of [0, 1, 2]) {
      const q = ridgePoint(angle, 0.56, j)
      assert.ok(q.point.every(Number.isFinite) && q.point[1] > 0)
    }
  }
})
test('Outer floes use the same cracks and recede ahead of the grid boundary', () => {
  check(iceFloes(), 'inner')
  check(iceFloes(true), 'margin')
  for (let i = -16; i <= 16; i++) {
    assert.equal(winterMargin(33, i), 0)
    assert.equal(winterMargin(i, -28), 0)
    assert.equal(winterMargin(i, 47), 0)
  }
  assert.ok(winterMargin(4, -9) > 0.95)
})
test('Water has periodic relief and refraction redistributes flux in each focal layer', () => {
  const waves = waveMap(),
    rays = lightPool(waves)
  const gravel = shingle(192)
  for (const t of [rays, gravel]) {
    assert.equal(t.wrapS, t.wrapT)
    assert.ok(t.generateMipmaps)
    assert.equal(t.image.width * t.image.height * 4, t.image.data.length)
  }
  const sum = [0, 0, 0],
    peak = [0, 0, 0]
  for (const [k, v] of rays.image.data.entries()) {
    const j = k % 4
    if (j >= 3) continue
    sum[j] += v
    peak[j] = Math.max(peak[j], v)
  }
  for (const [j, q] of sum.entries()) {
    const energy = q / (53 * rays.image.width * rays.image.height)
    assert.ok(energy > 0.863 && energy <= 1.025)
    assert.ok(peak[j] > 231)
  }
})
