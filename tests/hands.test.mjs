import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3, MeshBasicMaterial } from 'three'
import { glovePattern, glove, fingerPaths, inGrip, radii } from '../src/actors/hands.js'
import { cloth } from '../src/actors/costume/costume.js'
import { fingerSurface } from '../src/actors/digits.js'
import { centre, gripRadius } from '../src/blades/binding.js'
import { prepareDetail } from '../src/core/detail.js'

function make(type) {
  const p = glovePattern(cloth[type])
  const root = new Group(),
    material = new MeshBasicMaterial()
  const apply = glove(root, material, p)
  const m = root.children[0]
  function close() {
    m.skeleton.dispose()
    material.dispose()
    p.geometry.dispose()
  }
  return { root, m, apply, close, parts: p.geometry.userData.parts }
}

test('the same fifteen phalanges form a palm, a sword sign, a fist and a tight grip', () => {
  const sizes = (frames) =>
    frames.flatMap((q) => q.slice(1).map((p, i) => new Vector3(...p).distanceTo(new Vector3(...q[i]))))
  const neutral = sizes(fingerPaths(0))
  assert.equal(neutral.length, 15)
  for (const pose of [1, 2, 3]) {
    const bent = sizes(fingerPaths(pose))
    for (let i = 0; i < 15; i++) assert.ok(Math.abs(bent[i] - neutral[i]) < 0.000001)
  }
})
test('fingers keep their volume and length halfway through every pair of poses', () => {
  const { root, m, apply, close, parts } = make(0)
  const { around, along } = fingerSurface
  const point = new Vector3(),
    other = new Vector3(),
    sum = new Vector3(),
    last = new Vector3()
  const sizes = []
  const ranges = prepareDetail(m.geometry)
  assert.ok(ranges[3].count < ranges[0].count * 0.1)
  for (let a = 0; a < 4; a++)
    for (let b = a + 1; b <= 3; b++)
      for (let step = 0; step <= 6; step++) {
        apply(a, 0)
        if (step > 0) apply(b, step === 6 ? 0 : -Math.log(1 - step / 6) / 32)
        root.updateMatrixWorld(true)
        for (let f = 0; f < 5; f++) {
          let length = 0
          for (let i = 0; i <= along; i++) {
            const begin = parts[f + 1] + i * (around + 1)
            sum.set(0, 0, 0)
            for (let j = 0; j < around / 2; j++) {
              m.getVertexPosition(begin + j, point)
              m.getVertexPosition(begin + j + around / 2, other)
              if (i < along * 0.72) assert.ok(point.distanceTo(other) > radii[f] * 1.26)
              sum.add(point).add(other)
            }
            sum.multiplyScalar(1 / around)
            if (i !== 0) length += last.distanceTo(sum)
            last.copy(sum)
          }
          sizes[f] ??= length
          assert.ok(Math.abs(length - sizes[f]) < 0.0023, `Finger ${f} folded between ${a} and ${b}`)
        }
      }
  close()
})
test('the palm and all fingers bear on the actual silk binding on each sword', () => {
  for (let type = 0; type < 4; type++) {
    const { root, m, apply, close, parts } = make(type)
    apply(3, 0)
    root.updateMatrixWorld(true)
    const point = new Vector3()
    for (let k = 0; k < 6; k++) {
      let nearest = 1,
        contact = 0
      for (let i = parts[k]; i < parts[k + 1]; i++) {
        m.getVertexPosition(i, point)
        const [u, v, w] = inGrip(point.x, point.y, point.z)
        const radius = gripRadius(type, centre + u, Math.atan2(w, v))
        const gap = Math.hypot(v, w) - radius
        nearest = Math.min(nearest, gap)
        if (gap < 0.0004) contact++
      }
      assert.ok(nearest > -0.000261 && nearest < 0.0001, `Unexpected contact distance ${nearest}`)
      assert.ok(contact >= 8, `Too few contact points on sword ${type}, part ${k}`)
    }
    close()
  }
})
