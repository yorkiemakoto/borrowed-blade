import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { moves, spreadTime } from '../src/game/duel.js'
import { add, mul, sub } from '../src/core/forge.js'
import { restingBlade, incomingBlade, lockPose, releaseBlade, returnedBlade } from '../src/game/flight.js'
import { cameraRig } from '../src/game/camera.js'

const palm = new Vector3(-1.428, 1.29, 0.119),
  target = new Vector3(2.02, 1.255, -0.11)
const tail = (pose) => add(pose.tip, mul(pose.dir, -1.228 * pose.size))
const span = (a, b) => Math.hypot(...sub(a, b))
function same(a, b) {
  assert.ok(span(a.tip, b.tip) < 1e-5)
  assert.ok(span(tail(a), tail(b)) < 1e-5)
  assert.ok(Math.abs(a.roll - b.roll) < 1e-5)
}
test('tips, pommels and roll match at telegraph, arrival, partial catch and release', () => {
  for (const [move, { count: total, flight }] of Object.entries(moves)) {
    if (!total) continue
    for (const t of [0.61, 9.47])
      for (const rate of [0.63, 1]) {
        const span = flight * rate,
          d = { move, total, turn: 1 }
        const sample = (state, i, age, progress) =>
          incomingBlade({ ...d, state, age, progress }, i, t, palm, span)
        same(restingBlade(t), sample('tell', total >> 1, 0, 0))
        for (let i = 0; i < total; i++) {
          same(sample('tell', i, 1, 1), sample('inbound', i, 0, 0))
          same(sample('inbound', i, span, 1), sample('caught', i, 0, 0))
          same(sample('caught', i, i * spreadTime, 0.43), lockPose(palm, i, total, t))
          const count = i + 1
          const held = Array.from({ length: count }, (_, j) =>
            sample('caught', j, i * spreadTime + 0.062, 0.51)
          )
          for (const burst of [true, false])
            for (let j = 0; j < count; j++) {
              const from = releaseBlade(
                { burst, progress: 0, swords: count },
                j,
                held,
                palm,
                target,
                0.6,
                1.78
              )
              same(held[j], from)
            }
        }
      }
  }
})
test('a reflected blade pivots in place and the echo begins at its last pose', () => {
  const d = { move: 'echo', total: 1, swords: 1 },
    t = 4.3
  const from = releaseBlade({ ...d, progress: 1 }, 0, [lockPose(palm, 0, 1, t)], palm, target, 0.4, 1.54)
  same(returnedBlade({ ...d, progress: 0 }, t, from), from)
  same(
    returnedBlade({ ...d, progress: 1 }, t, from),
    incomingBlade({ ...d, state: 'inbound', age: 0 }, 0, t, palm, 0.83)
  )
})
test('the full formation clears all four frame edges, with or without camera motion', () => {
  const position = new Vector3(),
    dt = 1 / 60
  for (let aspect of [0.433, 0.65, 0.78, 1, 1.24, 1.5, 1.56, 1.6, 1.65, 1.78, 1.91, 2.33]) {
    const camera = new PerspectiveCamera(32, aspect, 0.03, 400)
    for (let reduce of [true, false])
      for (const aim of [-1, 1]) {
        const rig = cameraRig(camera)
        const swords = aim === 1 ? 3 : 1
        const locks = Array.from({ length: swords }, (_, i) => lockPose(palm, i, swords, 1))
        for (let tick = -45; tick <= 64; tick++) {
          const d = { state: tick < 0 ? 'caught' : 'counter', burst: tick >= 0, swords, progress: tick / 64 }
          rig.update(d, dt, 2 + tick * dt, reduce)
          if (tick < 0) continue
          for (let i = 0; i < 9; i++) {
            const pose = releaseBlade(d, i, locks, palm, target, aim, aspect)
            if (pose.size < 0.03) continue
            assert.ok(Math.abs(Math.hypot(...pose.dir) - 1) < 1e-6)
            for (const tip of [pose.tip, tail(pose)]) {
              position.set(...tip).project(camera)
              assert.ok(
                Math.max(Math.abs(position.x), Math.abs(position.y)) < 0.982,
                `${aspect} / ${reduce} / ${aim} / ${tick} / ${i} / ${position.toArray()}`
              )
            }
          }
        }
      }
  }
})
