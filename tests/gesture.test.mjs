import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Gesture, observe } from '../src/input/gesture.js'
const hand = (x = 0.35, y = 0.44, open = true) => ({ x, y, open, span: 0.14 })
test('open palm needs consecutive frames, missed frames are tolerated', () => {
  const g = new Gesture()
  assert.equal(g.sample(hand(), 10, false).held, false)
  assert.equal(g.sample(hand(), 60, false).held, true)
  assert.equal(g.sample(null, 210, false).held, true)
  assert.equal(g.sample(null, 250, false).held, false)
})
test('closing fingers releases faster than losing the camera track', () => {
  const g = new Gesture()
  g.sample(hand(), 0, false)
  g.sample(hand(), 45, false)
  assert.equal(g.sample(hand(0.3, 0.4, false), 139, false).held, false)
})
test('only a sufficiently horizontal swipe in the correct direction counts once', () => {
  const g = new Gesture()
  g.sample(hand(0.34), 0, true)
  for (let [x, y, t] of [
    [0.344, 0.47, 50],
    [0.352, 0.51, 100],
    [0.21, 0.52, 165],
    [0.34, 0.73, 214]
  ]) {
    assert.equal(g.sample(hand(x, y), t, true).right, false)
  }
  assert.equal(g.sample(hand(0.49, 0.74), 276, true).right, true)
  assert.equal(g.sample(hand(0.68, 0.7), 330, true).right, false)
  g.sample(hand(), 500, false)
  g.sample(hand(0.33), 520, true)
  assert.equal(g.sample(hand(0.52), 620, true).right, true)
})
test('a slow reposition, a single-frame jump and an early swing are ignored', () => {
  const g = new Gesture()
  assert.equal(g.sample(hand(0.16), 0, true).right, false)
  assert.equal(g.sample(hand(0.39), 450, true).right, false)
  assert.equal(g.sample(hand(0.92), 489, true).right, false)
  assert.equal(g.sample(hand(0.2), 543, false).right, false)
  assert.equal(g.sample(hand(0.41), 574, true).right, false)
})
test('camera coordinates are mirrored, bad landmark counts ignored', () => {
  assert.equal(observe([]), null)
  let points = Array.from({ length: 21 }, (_, i) => ({ x: 0.2, y: i === 0 ? 0.6 : 0.48 }))
  for (const i of [8, 12, 16, 20]) points[i].y = 0.18
  let obs = observe(points)
  assert.ok(obs.open)
  assert.ok(Math.abs(obs.x - 0.8) < 0.0001)
})
