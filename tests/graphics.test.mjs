import test from 'node:test'
import assert from 'node:assert/strict'
import { graphicsPlan, pictureMode, monitor } from '../src/render/graphics.js'

test('Canvas resolution, supersampling and memory budgets adjust independently', () => {
  for (const [w, h, r] of [
    [360, 640, 3],
    [1440, 900, 2],
    [1920, 1080, 1],
    [3840, 2160, 2],
    [3000, 400, 1],
    [844, 390, 3]
  ]) {
    for (const phone of [true, false]) {
      let previous = Infinity
      for (let p = 0; p <= 4; p++) {
        const { dpr, scale } = graphicsPlan(w, h, r, 'auto', p, phone, 2048)
        const factor = dpr * scale
        assert.ok(scale >= 1 && scale <= 2)
        assert.ok(dpr <= r && dpr <= 2 && dpr > 0)
        assert.ok(factor * Math.max(w, h) <= 2048.001)
        assert.ok(w * h * factor * factor <= (phone ? 1560001 : 3020001))
        assert.ok(factor <= previous + 0.000001)
        previous = factor
      }
    }
  }
  const small = graphicsPlan(704, 396, 1)
  assert.equal(small.scale, 2)
  const retina = graphicsPlan(704, 396, 2)
  assert.ok(retina.scale > 1 && retina.scale < small.scale)
  assert.equal(retina.dpr, 2)
})
test('The explicit quality settings are independent of adaptive pressure', () => {
  for (const setting of ['silk', 'speed']) {
    const plan = (p) => graphicsPlan(1800, 1200, 1, setting, p)
    assert.deepEqual(plan(0), plan(4))
    assert.equal(pictureMode(setting), setting)
  }
  assert.equal(pictureMode('bad'), 'auto')
  assert.equal(pictureMode(null), 'auto')
})
test('Only sustained slow frames signal the adaptive renderer', () => {
  const m = monitor()
  for (let i = 0; i < 150; i++) assert.equal(m.take(0.35), undefined)
  for (let i = 0; i < 89; i++) assert.equal(m.take(1 / 60), undefined)
  assert.equal(m.take(0.1).slow, false)
  m.reset()
  let sample
  for (let i = 0; i < 90; i++) sample = m.take(1 / 30)
  assert.deepEqual(sample, { slow: true, fps: 30 })
})
