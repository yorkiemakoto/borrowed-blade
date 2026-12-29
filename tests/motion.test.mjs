import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MeshBasicMaterial, Scene, Vector3 } from 'three'
import { Duel } from '../src/game/duel.js'
import { createActor } from '../src/actors/actor.js'
import { footwork } from '../src/actors/footwork.js'
import { sweepTiming, contactQueue } from '../src/game/timing.js'
import { sweepStroke, hiltLength } from '../src/actors/grip.js'
import { below } from '../src/actors/feet.js'
import { ribbon } from '../src/effects/wake.js'

const V = (...p) => new Vector3(...p)
function stage() {
  return {
    scene: new Scene(),
    actor: new MeshBasicMaterial(),
    u: { uTime: { value: 0 }, uRand: { value: null } }
  }
}
function checkHinges(actor) {
  const { headdress, blade, belt, legs, shoulders } = actor.hingeRig
  actor.root.updateMatrixWorld(true)
  const tip = V(),
    pivot = V()
  for (const part of [headdress, blade, belt]) {
    const solids = part === headdress ? shoulders : legs
    for (const h of part.hinges) {
      tip.copy(h.a).addScaledVector(h.d, h.len).applyMatrix4(h.bone.matrixWorld)
      pivot.copy(h.a).applyMatrix4(h.bone.matrixWorld)
      assert.ok(tip.distanceTo(h.tip) < 1e-6, h.label + ' is detached')
      assert.ok(Math.abs(tip.distanceTo(pivot) - h.len) < 1e-6)
      if (h.fabric) {
        const local = actor.torso.hips.worldToLocal(tip.clone())
        const { patch, offset } = h.fabric
        const contact = actor.hingeRig.contact.extent(local.y, local.z, patch) - offset
        assert.ok(Math.abs(local.x) >= contact - 0.001, h.label + ' behind the outer robe')
      }
      if (h.collide) {
        for (const solid of solids) {
          assert.ok(
            solid.center.distanceTo(tip) >= solid.radius + h.collide - 0.001,
            h.label + ' inside a body collider'
          )
        }
      }
    }
  }
}
function lowPoint(mesh) {
  const p = mesh.geometry.attributes.position,
    vertex = V()
  mesh.updateWorldMatrix(true, false)
  let y = Infinity
  for (let j = 0; j < p.count; j++)
    y = Math.min(y, vertex.fromBufferAttribute(p, j).applyMatrix4(mesh.matrixWorld).y)
  return y
}
test('the torso binds at the waist, rotates the chest and keeps the grounded knee on its pad', () => {
  const ctx = stage()
  for (let i = 0; i < 4; i++) {
    const actor = createActor(ctx, i)
    const { body, hips, middle, mesh } = actor.torso
    const weights = mesh.geometry.attributes.skinWeight
    for (let k = 0; k < weights.count; k++)
      assert.ok(Math.abs(weights.getX(k) + weights.getY(k) + weights.getZ(k) - 1) < 1e-6)
    const step = footwork({ state: i ? 'won' : 'lost', other: 0, hp: 0 }, i)
    actor.pose(1, 1 / 60, { step, fall: 1 })
    for (const [a, b, y, z] of [
      [hips, middle, 0.151, -0.023],
      [middle, body, 0.259, -0.014]
    ]) {
      const point = (j) => V(0, y, z).applyQuaternion(j.quaternion).add(j.position)
      assert.ok(point(a).distanceTo(point(b)) < 0.0001)
    }
    const knee = actor.limbs[i ? 0 : 1]
    assert.ok(Math.abs(lowPoint(knee.calf)) < 0.006)
    for (const part of actor.feet) assert.ok(Math.abs(lowPoint(part)) < 0.005)
    actor.dispose()
  }
  ctx.actor.dispose()
})
test('early and last-moment releases both give a continuous jump and the opponent plants before retreating', () => {
  const ctx = stage(),
    hero = createActor(ctx, 0),
    rival = createActor(ctx, 2)
  const point = V(),
    blade = V(),
    axis = V(),
    fore = V(),
    hand = V()
  for (const late of [false, true, null]) {
    const d = new Duel(),
      sample = sweepTiming()
    d.start(1)
    d.turn = 1
    d.guard(true)
    if (late === false) d.guard(false)
    let before = null,
      maxRise = 0,
      miss = 0,
      liftOff = 0
    for (let i = 0; i < 280; i++) {
      if (late && d.state === 'cut' && d.age > 0.44) d.guard(false)
      d.update(1 / 60)
      if (d.move !== 'sweep') break
      const pair = sample(d)
      if (d.state === 'tell' && d.progress < 0.94) continue
      const s = sweepStroke(pair.rival)
      hero.pose(d.clock, 1 / 60, { step: footwork(pair.hero, 0) })
      rival.pose(d.clock, 1 / 60, { step: footwork(pair.rival, 2), swing: s })
      checkHinges(hero)
      checkHinges(rival)
      const tracks = [...hero.limbs, ...rival.limbs].map((l) => {
        const pos = l.foot.getWorldPosition(V())
        const h = pos.y + below(l.s, l.foot.quaternion)
        assert.ok(h > -0.0025, 'shoe went through the stone')
        assert.ok(Math.abs(l.hip.distanceTo(l.knee) - 0.467) < 1e-5)
        assert.ok(Math.abs(l.knee.distanceTo(l.foot.position) - 0.447) < 1e-5)
        return { pos, flat: h < 0.002 && Math.abs(l.foot.quaternion.x) < 0.015 }
      })
      const altitude = Math.min(tracks[0].pos.y, tracks[1].pos.y)
      if (s && s.weight > 0.998 && s.extent > 0.95) {
        const arm = rival.limbs[1]
        arm.fore.getWorldPosition(fore)
        arm.wrist.getWorldPosition(hand)
        axis.set(0, 1, 0).transformDirection(arm.wrist.matrixWorld)
        assert.ok(axis.angleTo(hand.sub(fore)) < 0.826, 'sword wrist overbent')
        rival.grip(point, blade)
        point.addScaledVector(blade, hiltLength)
        if (point.x < -2.18 && Math.abs(point.z) < 0.34) {
          if (late !== null) assert.ok(altitude - point.y > 0.091)
          miss++
        }
      }
      if (before) {
        tracks.forEach(({ pos, flat }, k) => {
          if (flat && before[k].flat)
            assert.ok(pos.distanceTo(before[k].pos) < 0.006, 'supporting ankle slid')
        })
        maxRise = Math.max(maxRise, hero.root.position.y - liftOff)
      }
      liftOff = hero.root.position.y
      before = tracks
    }
    assert.ok(maxRise < 0.189, 'jump started with a discontinuity')
    assert.ok(miss >= 1, 'blade never crossed the line of attack')
    assert.equal(d.stats.dodges, late === null ? 0 : 1)
    assert.equal(d.hp, late === null ? 3 : 4)
  }
  hero.dispose()
  rival.dispose()
  ctx.actor.dispose()
})
test('sword wake follows measured poses and clears discontinuities', () => {
  const ctx = stage(),
    a = ribbon(ctx, 0xee9236, 32, 0.176)
  for (let j = 0; j < 24; j++) {
    const now = j / 74
    a.add(now, V(now, 1, 0), V(now * 6, 1, 0.8), 1)
    a.render(now)
  }
  assert.ok(a.mesh.visible)
  const g = a.mesh.geometry.attributes.position
  assert.ok(g.array.every(Number.isFinite))
  const first = V().fromBufferAttribute(g, 1)
  assert.ok(first.distanceTo(V((23 / 74) * 6.305, 1, 0.8488)) < 1e-5)
  a.render(0.54)
  assert.ok(!a.mesh.visible)
  a.add(0.59, V(), V(1, 0, 0), 1)
  a.render(0.59)
  assert.ok(!a.mesh.visible)
})
test('a late vault or missed guard presents exactly once as the edge reaches the player', () => {
  for (const gamepad of [true, false])
    for (const hz of [30, 60, 120]) {
      const events = [],
        sample = sweepTiming()
      const cues = contactQueue((name, d) => events.push({ name, at: d.clock }))
      const d = new Duel(cues.signal)
      d.start(1)
      d.turn = 1
      d.guard(true)
      let held = 0,
        seen = false
      for (let i = 0; i < hz * 4; i++) {
        if (d.state === 'cut' && gamepad && d.remaining === 0) d.guard(false)
        d.update(1 / hz)
        const { rival } = sample(d)
        if (cues.waiting && rival.state === 'cut') {
          if (!held) {
            d.pause()
            d.update(0.06)
            d.pause(false)
          }
          held++
          assert.ok(!events.some((e) => ['evade', 'hurt'].includes(e.name)))
        }
        const waiting = cues.waiting
        cues.pose(d, rival)
        if (waiting && !cues.waiting) {
          assert.ok(rival.age < 0.061 && rival.state !== 'cut')
          seen = true
        }
      }
      assert.ok(held >= 1 && seen)
      assert.equal(events.filter((e) => e.name === (gamepad ? 'evade' : 'hurt')).length, 1)
    }
})
