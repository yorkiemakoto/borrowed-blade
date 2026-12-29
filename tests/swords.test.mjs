import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, MeshBasicMaterial, Group, DoubleSide, Mesh, Raycaster } from 'three'
import { cloth } from '../src/actors/costume/costume.js'
import { prepareDetail } from '../src/core/detail.js'
import { jointed } from '../src/actors/costume/suspension.js'
import { metal } from '../src/actors/costume/wardrobe.js'
import { schools, arrow, grind, bladeDepth } from '../src/blades/blade.js'
import { glyph } from '../src/core/inlay.js'
import { bladeMesh, scabbard } from '../src/blades/sword.js'
import { sheathProfile } from '../src/blades/sheath.js'

// Aim through the centre of a broad stroke so this test checks both the
// glyph's counters and the final mesh with its guard and settings fitted.
function ink(key) {
  const points = []
  for (const shape of glyph(key)) {
    for (const ids of shape.indices) {
      const [p, q, r] = ids.map((i) => shape.points[i])
      const area = Math.abs((p.x - q.x) * (p.y - r.y) - (p.y - q.y) * (p.x - r.x))
      points.push({
        area,
        p: p
          .clone()
          .add(q)
          .add(r)
          .multiplyScalar(0.02257 / 3000)
      })
    }
  }
  points.sort((a, b) => b.area - a.area)
  return points.slice(0, 3).map((sample) => sample.p)
}
test('on both sides of all four blades the inscription can be read clear of the guard', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide })
  const cast = new Raycaster()
  for (let type = 0; type < 4; type++) {
    const g = bladeMesh(type),
      m = new Mesh(g, material)
    const levels = prepareDetail(g)
    assert.ok(levels[2].count / 3 < 20000)
    assert.ok(levels[3].count / 3 < 9000)
    for (const attr of Object.values(g.attributes)) {
      assert.ok(attr.array.every(Number.isFinite))
    }
    assert.ok(g.index.array.every((i) => i < g.attributes.position.count))
    for (const { start, count } of levels.slice(0, 2)) {
      g.setDrawRange(start, count)
      for (const s of [-1, 1])
        for (let k = 0; k < 2; k++) {
          const key = schools[type].name[k]
          const samples = ink(key)
          assert.equal(samples.length, 3)
          for (const p of samples) {
            cast.set(new Vector3(-0.651 + 0.0341 * k - p.y, s * p.x, s * 0.24), new Vector3(0, 0, -s))
            const hit = cast.intersectObject(m, false)[0]
            assert.ok(hit?.face, key)
            const index = hit.face.a
            assert.equal(g.attributes.finish.getX(index), metal + 32, key)
            assert.ok(Math.abs(g.attributes.surface.getY(index) - 0.19) < 0.00001, key)
          }
        }
    }
    g.dispose()
  }
  material.dispose()
})

test('even the widest distal shoulder fits through every preceding scabbard section', () => {
  for (let type = 0; type < 4; type++) {
    const { section } = sheathProfile(type)
    let span = 0,
      ridge = 0
    for (let j = 0; j <= 851; j++) {
      const d = j * 0.001
      const { w, h } = grind(type, d)
      const { width, depth } = section(arrow - d)
      span = Math.max(span, w)
      ridge = Math.max(ridge, h * 1.068)
      assert.ok(width - 0.0035 > span + 0.0032)
      assert.ok(depth - 0.00344 > ridge + 0.0026)
      for (const y of [0, w * 0.21, w * 0.463, w * 0.736, w * 0.913, w]) {
        const z = bladeDepth(type, d, y)
        const aperture = (y / (width - 0.0035)) ** 3 + (z / (depth - 0.00344)) ** 3
        assert.ok(aperture < 1, schools[type].name + ' ' + j + ' mm')
      }
    }
  }
})

test('two independent straps follow the moving sheath but retain both upper belt fastenings', () => {
  const hips = new Group(),
    material = new MeshBasicMaterial()
  hips.rotation.set(0.214, 0.837, 0.017)
  hips.position.set(-2.09, 0.829, 0.032)
  const f = scabbard(cloth[0], 1)
  const { mesh, sway, dispose } = jointed(hips, f, material)
  const p = new Vector3(),
    q = new Vector3()
  for (const a of [-0.1, 0.087, 0.141, 0.235]) {
    sway(a)
    hips.updateMatrixWorld(true)
    for (const { first, fixed, end, weights } of f.pins) {
      let stationary = 0,
        attached = 0
      for (let i = first; i < end; i += 7) {
        const blend = weights[i - first]
        if (blend === 1) stationary++
        else if (blend === 0) attached++
        else continue
        if (i < fixed) assert.equal(blend, 1)
        mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld)
        q.fromBufferAttribute(mesh.geometry.attributes.position, i)
        q.applyMatrix4(blend ? hips.matrixWorld : mesh.matrixWorld)
        assert.ok(q.distanceTo(p) < 0.000001)
      }
      assert.ok(stationary > 10 && attached > 10)
    }
  }
  dispose()
  mesh.geometry.dispose()
  material.dispose()
})
