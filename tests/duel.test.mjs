import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chapters, Duel, maxLife, maxFocus, spreadTime } from '../src/game/duel.js'
const step = 1 / 60
function wait(d, condition, timeout = 9) {
  for (let i = 0; i < Math.ceil(timeout / step); i++) {
    if (typeof condition === 'string' ? d.state === condition : condition()) return
    d.update(step)
  }
  assert.fail('Timeout during ' + d.state + ' / ' + d.move + ' / ' + d.turn)
}
function readyAt(i = 0) {
  const d = new Duel()
  d.start(i)
  d.guard(true)
  wait(d, 'inbound')
  return d
}
test('starting, waiting, camera warm-up and pausing do not cost a life', () => {
  const d = new Duel()
  d.start()
  for (let i = 0; i < 600; i++) d.update(step)
  assert.equal(d.state, 'ready')
  assert.equal(d.turn, 0)
  d.guard(true)
  wait(d, 'inbound')
  d.pause()
  const before = JSON.stringify(d)
  for (let i = 0; i < 600; i++) {
    d.update(step)
    d.guard(true)
    d.launch()
  }
  assert.equal(JSON.stringify(d), before)
  d.pause(false)
  d.guard(true)
  wait(d, 'caught')
  assert.equal(d.hp, 4)
})
test('a normal catch can be released before swiping and only launched once', () => {
  const d = readyAt()
  wait(d, 'caught')
  d.guard(false)
  assert.equal(d.perfect, false)
  wait(d, () => d.age > 0.11)
  assert.equal(d.launch(), true)
  assert.equal(d.launch(), false)
  assert.equal(d.other, 6)
  wait(d, 'hit')
  assert.equal(d.other, 5)
  assert.equal(d.focus, 1)
})
test('late catch doubles damage and two perfect returns summon the burst', () => {
  const d = readyAt()
  d.guard(false)
  for (let i = 0; i < 2; i++) {
    wait(d, () => d.state === 'inbound' && d.remaining < 0.165)
    d.guard(true)
    wait(d, 'caught')
    assert.equal(d.perfect, true)
    d.launch()
    d.guard(false)
    wait(d, 'hit')
    assert.equal(d.power, i === 0 ? 2 : 4)
    assert.equal(d.focus, i === 0 ? 2 : 0)
  }
  wait(d, 'won')
  assert.equal(d.stats.perfect, 2)
  assert.equal(d.stats.bursts, 1)
})
test('early swipe buffering respects the short input window', () => {
  const d = readyAt()
  assert.equal(d.launch(), false)
  wait(d, () => d.remaining < 0.117)
  d.launch()
  d.guard(false)
  wait(d, 'counter')
  assert.equal(d.perfect, false)
})
test('late video frames have a bounded grace period at impact', () => {
  const d = readyAt()
  d.air = true
  d.guard(false)
  wait(d, () => d.age > d.duration + 0.106)
  d.guard(true)
  d.update(step)
  assert.equal(d.state, 'caught')
  const other = readyAt()
  other.guard(false)
  wait(other, 'hurt')
  other.guard(true)
  assert.equal(other.hp, 3)
  assert.equal(other.state, 'hurt')
})
test('a sweep is avoided only by releasing the guard', () => {
  for (let guard of [false, true]) {
    let d = readyAt(1)
    wait(d, 'caught')
    d.launch()
    wait(d, () => d.turn === 2)
    d.guard(guard)
    wait(d, guard ? 'hurt' : 'evade')
    assert.equal(d.hp, guard ? 3 : 4)
    assert.equal(d.stats.dodges, guard ? 0 : 1)
  }
})
test('multiple swords can be returned early or gathered patiently', () => {
  for (let count of [1, 2, 3]) {
    const d = readyAt(2)
    wait(d, 'caught')
    wait(d, () => d.age >= 0.08 + (count - 1) * spreadTime)
    d.guard(false)
    wait(d, () => d.age > 1.15)
    assert.equal(d.swords, count)
    d.launch()
    wait(d, 'hit')
    assert.equal(d.other, 12 - count)
  }
})
test('a normal echo is reflected once, a perfect return pierces it', () => {
  for (const perfect of [false, true]) {
    const d = readyAt(2)
    wait(d, 'caught')
    d.launch()
    wait(d, () => d.turn === 2)
    if (perfect) {
      d.guard(false)
      wait(d, () => d.state === 'inbound' && d.remaining < 0.18)
      d.guard(true)
    }
    wait(d, 'caught')
    d.launch()
    if (!perfect) {
      wait(d, 'rebound')
      assert.equal(d.other, 11)
      wait(d, 'caught')
      d.launch()
    }
    wait(d, 'hit')
    assert.equal(d.other, perfect ? 9 : 10)
  }
})
test('an idle player loses, can restart and no input survives the restart', () => {
  const d = readyAt()
  d.guard(false)
  wait(d, 'lost', 24)
  assert.equal(d.hp, 0)
  d.start()
  assert.equal(d.hp, 4)
  assert.equal(d.held, false)
  assert.equal(d.state, 'ready')
  assert.equal(d.stats.score, 0)
})
test('dropping a block does not injure a learner; timing out in endless mode does', () => {
  const d = readyAt()
  wait(d, 'caught')
  wait(d, 'fizzle')
  assert.equal(d.hp, 4)
  const e = readyAt(3)
  wait(e, 'caught')
  wait(e, 'hurt')
  assert.equal(e.hp, 3)
})
function scripted(d, dt, until) {
  d.guard(true)
  for (let i = 0; i < 50000 && !until(); i++) {
    d.guard(!(d.move === 'sweep' && ['tell', 'cut'].includes(d.state)))
    if (d.state === 'caught' && d.swords === d.total) d.launch()
    d.update(dt)
    assert.ok(d.hp >= 0 && d.hp <= maxLife)
    assert.ok(d.other >= 0 && d.other <= d.rivalHP)
    assert.ok(d.focus >= 0 && d.focus < maxFocus)
  }
  assert.ok(until())
}
test('all chapters can be won at 15 to 144 fps with touch, assisted and regular timings', () => {
  for (let level = 0; level < 3; level++)
    for (let fps of [15, 24, 30, 60, 90, 144])
      for (let slow of [false, true]) {
        const d = new Duel()
        d.slow = slow
        d.start(level)
        scripted(d, 1 / fps, () => d.terminal)
        assert.equal(d.state, 'won')
        assert.equal(d.hp, maxLife)
        assert.equal(d.stats.damage, chapters[level].hp)
      }
})
test('endless opponents cycle and accelerate, life restoration is capped', () => {
  const d = new Duel()
  d.start(3)
  d.hp = 2
  scripted(d, 1 / 30, () => d.cleared === 3)
  assert.equal(d.hp, 3)
  assert.equal(d.stage, 1)
  scripted(d, 1 / 30, () => d.cleared === 9)
  assert.equal(d.hp, 4)
  assert.equal(d.pace, 0.63)
  assert.ok(d.stats.score > 9000)
})
