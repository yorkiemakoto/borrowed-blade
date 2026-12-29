import * as T from 'three'
import { cameraRig } from './camera.js'
import { sweepStroke, hiltLength, handRoll } from '../actors/grip.js'
import { sweepTiming, contactQueue, impactPose } from './timing.js'
import { footwork } from '../actors/footwork.js'
import { createActor } from '../actors/actor.js'
import { rgb, sin, max, min, ease, ramp, smooth, PI, expo } from '../core/forge.js'
import { restingBlade, incomingBlade, returnedBlade, releaseBlade } from './flight.js'
import { seal } from '../effects/seal.js'
import { swordPool } from '../blades/arsenal.js'
import { impacts, jade, golden, flame, frost } from '../effects/magic.js'

const v3 = (...p) => new T.Vector3(...p)
const axes = [
  'cast',
  'draw',
  'guard',
  'fall',
  'hurt',
  'dash',
  'shift',
  'air',
  'charge',
  'turn',
  'rest',
  'lean',
  'aimX',
  'aimY'
]
const blank = () => Object.fromEntries(axes.map((k) => [k, 0]))
const glide = (p, f, dt, rate = 12) => {
  for (const k of axes)
    p[k] += ((f[k] || 0) - p[k]) * expo(k === 'cast' || k === 'hurt' ? rate * 1.65 : rate, dt)
}
const curve = (t, a, b, c) => ramp(a, b, t) * (1 - ramp(b, c, t))
const finger = v3(),
  backHand = v3(),
  target = v3(),
  point = v3()
const bladeColor = (d) => (d.stage === 2 ? frost : d.move === 'slow' ? golden : flame)

export function createBattle(ctx, onCue = () => {}) {
  const { scene, camera, u } = ctx
  const hero = createActor(ctx, 0)
  let other = createActor(ctx, 1),
    level = 0
  const spells = new T.Group()
  spells.name = '剑势'
  scene.add(spells)
  const effects = Object.assign(Object.create(ctx), { scene: spells })
  const swords = swordPool(effects),
    guard = seal(effects, () => hero.palm)
  const rivalGuard = seal(effects, () => other.palm, true),
    fx = impacts(effects)
  function warmup() {
    // Build a temporary draw list. Geometry and uniforms stay shared and
    // no simulated hand input, pose, game event or sound is needed.
    const set = new T.Scene(),
      unique = new Set()
    function show(geo, mat) {
      if (mat === ctx.actor || unique.has(mat)) return
      unique.add(mat)
      const m = new T.Mesh(geo, mat)
      m.frustumCulled = false
      set.add(m)
    }
    spells.traverse((m) => {
      if (m.isMesh) show(m.geometry, m.material)
    })
    show(swords.objects[0].mesh.geometry, swords.fragment)
    return set
  }
  const phaseClock = sweepTiming()
  let hp = blank(),
    op = blank(),
    t = 0,
    hold = 0
  const rig = cameraRig(camera)
  const cues = contactQueue((name, d) => {
    react(name, d)
    onCue(name, d)
  })
  const focus = v3(),
    carry = v3(),
    hit = v3()
  let arcHeight = 0,
    inboundSpan = 1,
    returned = null
  const locked = []
  function select(stage) {
    if (stage === level) return
    other.dispose()
    other = createActor(ctx, stage + 1)
    level = stage
    op = blank()
  }
  function react(name, g) {
    const less = ctx.reduce
    if (name === 'home' || name === 'ready') {
      fx.reset()
      swords.clear()
      guard.clear()
      rivalGuard.clear()
      rig.reset()
      hold = 0
      locked.length = 0
      returned = null
      select(g.stage)
      ctx.setSky(g.stage)
    }
    if (name === 'arrival') {
      select(g.stage)
      fx.reset()
      swords.clear()
    }
    if (name === 'rebound') {
      fx.hit(backHand, flame, less ? 9 : 48, 0.89, -0.58, name)
      rig.jolt(0.23)
    }
    if (name === 'inbound') {
      locked.length = 0
      inboundSpan = g.duration
      const launch = incomingBlade(g, 0, t, finger, inboundSpan)
      fx.sparks.burst(point.set(...launch.tip), bladeColor(g), less ? 4 : 17, 0.417, -0.26)
      rig.jolt(0.08)
    }
    if (name === 'caught' || name === 'stack') {
      if (name === 'caught') carry.copy(finger)
      const color = g.perfect ? golden : jade
      const contact = incomingBlade(g, g.swords - 1, t, finger, inboundSpan)
      fx.hit(
        point.set(...contact.tip),
        color,
        less ? 7 : g.perfect ? 70 : 34,
        g.perfect ? 0.99 : 0.73,
        0.36,
        name
      )
      hold = less ? 0 : g.perfect ? 0.068 : 0.045
      rig.jolt(g.perfect ? 0.27 : 0.1)
    }
    if (name === 'counter') {
      carry.copy(finger)
      arcHeight = hp.aimY
      fx.hit(finger, g.perfect || g.burst ? golden : jade, less ? 5 : 25, 0.82, 1, name)
    }
    if (name === 'cut') {
      rig.jolt(0.2)
    }
    if (name === 'evade' || (name === 'hurt' && g.move === 'sweep')) {
      other.grip(hit, bearing)
      hit.addScaledVector(bearing, hiltLength * 0.947)
    }
    if (name === 'evade') {
      fx.hit(hit, jade, less ? 6 : 21, 0.66, -0.82, name)
      rig.jolt(0.29)
    }
    if (name === 'hit') {
      other.impact(hit)
      const end = { swords: g.swords, progress: 1, burst: g.burst }
      swords.fracture(
        fx.sparks,
        (i) => releaseBlade(end, i, locked, carry, hit, arcHeight, camera.aspect),
        g.burst
      )
      fx.hit(
        hit,
        g.perfect || g.burst ? golden : jade,
        less ? 18 : g.burst ? 125 : g.perfect ? 83 : 57,
        g.burst ? 1.44 : g.perfect ? 1.11 : 0.97,
        1,
        name
      )
      hold = less ? 0 : g.burst ? 0.112 : 0.057
      rig.jolt(g.burst ? 0.71 : 0.43, 1)
    }
    if (name === 'hurt') {
      if (g.move !== 'sweep') {
        hero.impact(hit)
        swords.fracture(fx.sparks)
      }
      fx.hit(hit, flame, less ? 11 : 58, 1.06, -1, name)
      hold = less ? 0 : 0.075
      rig.jolt(0.5, -1)
    }
    if (name === 'fizzle') {
      swords.fracture(fx.sparks)
      fx.sparks.burst(finger, jade, 21, 0.48)
    }
  }

  function choreograph(d, dt, pair) {
    const H = {},
      O = {},
      p = pair.hero.progress,
      a = pair.hero.age,
      state = pair.hero.state
    const danger = d.move === 'sweep'
    if (state === 'arrival') {
      O.dash = -0.82 * (1 - ease(p))
      O.turn = 0.52 * (1 - ease(p))
      O.air = 0.47 * sin(p * PI)
      H.rest = 0.65 * (1 - p)
    }
    if (state === 'home') {
      H.rest = 0.22
      O.rest = 0.05
      O.draw = 0.21 + 0.068 * sin(t * 1.1)
    }
    if (pair.hero.held && ['ready', 'tell', 'inbound', 'cut'].includes(state)) H.guard = 1
    if (state === 'tell') {
      const snap = danger ? 0 : ramp(0.812, 1, p)
      O.draw = (0.27 + 0.72 * smooth(p * 1.31)) * (1 - 0.611 * snap)
      O.cast = 0.571 * snap
      O.charge = d.move === 'slow' ? curve(p, 0.06, 0.686, 0.999) * 0.95 : 0
      O.turn = danger ? 0.65 * smooth(p) : 0.046
      O.lean = danger ? 0.22 : 0.03
      O.shift = danger ? -0.38 * smooth(p) : 0
    }
    if (state === 'inbound') {
      O.cast = 1 - ramp(0.33, 0.97, p) * 0.77
      O.dash = sin(p * PI) * 0.17
      O.air = d.move === 'slow' ? 0.216 * sin(p * PI) : 0
    }
    if (state === 'cut') {
      const q = pair.rival.progress
      O.cast = 1
      O.turn = -1.27 * smooth(q)
      O.dash = smooth(q) * 3.02
      O.shift = -0.22 - 0.65 * sin(q * PI)
      O.lean = 0.18
      if (!pair.hero.held) {
        H.air = smooth(p) * 0.71
        H.draw = 0.58
        H.turn = -0.56 * p
        H.shift = 0.18 * p
        H.dash = -0.26 * p
      }
    }
    if (state === 'evade') {
      O.dash = 3.02 * (1 - smooth(p * 1.31))
      O.shift = -0.38 * sin(PI * p)
      O.turn = -1.27 * (1 - smooth(p))
      O.cast = max(0, 1 - p * 1.5)
      H.air = 0.76 * (1 - ramp(0.09, 0.72, p))
      H.turn = -0.54 * (1 - p)
      H.dash = -0.27 * (1 - p)
      H.shift = 0.28 * (1 - p)
      H.draw = 0.46 * (1 - p)
    }
    if (state === 'caught') {
      H.guard = 1
      H.draw = 0.23 * ramp(0.09, 0.42, a)
      H.dash = -0.08 * (1 - ramp(0.0, 0.45, a))
      O.rest = 0.25
      O.draw = 0.098
    }
    if (state === 'counter') {
      const release = d.burst ? 0.48 : 0.28
      H.draw = 1 - ramp(release * 0.73, release + 0.05, p)
      H.guard = 0.63 * (1 - smooth(p * 4))
      H.charge = d.burst ? curve(p, 0, 0.24, 0.55) : 0
      H.cast = ramp(release - 0.12, release + 0.05, p)
      H.dash = -0.13 + 0.58 * ramp(release - 0.067, release + 0.23, p)
      H.air = d.burst ? 0.335 * sin(PI * p) : 0
      O.guard = (d.move === 'echo' && !d.echoed && !d.burst && !d.perfect ? 1 : 0.43) * ramp(0.42, 0.9, p)
    }
    if (state === 'rebound') {
      O.guard = 1 - ramp(0.36, 0.91, p)
      O.draw = 0.73 * ramp(0.15, 0.96, p)
      H.cast = 0.79 * (1 - smooth(p * 1.5))
      H.dash = 0.45 * (1 - smooth(p * 1.51))
      H.guard = d.held ? 1 : 0
    }
    if (state === 'hit') {
      let last = d.other === 0
      O.hurt = 1 - ramp(0.081, 0.53, a)
      O.fall = last ? ramp(0.18, 1.11, a) : 0
      O.turn = 0.3 * O.hurt
      H.cast = 1 - ramp(0, 0.6, a)
      H.dash = 0.45 * (1 - ramp(0.03, 0.73, a))
      H.rest = last ? ramp(0.41, 1.05, a) : 0
    }
    if (state === 'hurt') {
      H.hurt = 1 - ramp(0.11, 0.61, a)
      H.fall = d.hp === 0 ? ramp(0.13, 0.82, a) : 0
      H.turn = -0.28 * H.hurt
      if (danger) {
        O.dash = 3.02 * (1 - ramp(0.09, 0.68, a))
        O.cast = 1 - ramp(0.07, 0.57, a)
        O.turn = -1.22 * (1 - ramp(0.0, 0.65, a))
      }
    }
    if (state === 'fizzle') {
      H.guard = (1 - p) * 0.68
      H.hurt = 0.23 * sin(p * PI)
    }
    if (state === 'won') {
      H.rest = 1
      O.fall = 1
    }
    if (state === 'lost') {
      H.fall = 1
      O.rest = 0.76
    }
    // High and low guards share the same forgiving catch window. They
    // physically move the wrist, the barrier and the sword's return arc.
    if (H.guard && ctx.reach) {
      H.aimX = H.guard * ctx.reach.x
      H.aimY = H.guard * ctx.reach.y
    }
    const response = state === 'cut' ? 23 : state === 'counter' ? 21 : 14
    glide(hp, H, dt, response)
    glide(op, O, dt, response)
    hp.volley = d.burst
    op.move = d.move
    op.wave = state === 'inbound' && d.move === 'triple' ? 0.91 * sin(PI * p * 2) ** 2 : 0
    op.swing = sweepStroke(pair.rival)
    hp.step = footwork(pair.hero, 0)
    op.step = footwork(pair.rival, level + 1)
    hero.pose(t, dt, hp)
    other.pose(t, dt, op)
    hero.anchor(finger)
    other.anchor(backHand)
    finger.x += 0.107
    finger.y += 0.01
    backHand.x -= 0.1
    ctx.court.uHero.value.copy(hero.root.position)
    ctx.court.uRival.value.copy(other.root.position)
    if (ctx.court.uSoles) {
      const feet = ctx.court.uSoles.value
      for (let i = 0; i < 2; i++) {
        hero.feet[i].getWorldPosition(feet[i])
        other.feet[i].getWorldPosition(feet[i + 2])
      }
    }
  }
  function illuminate(p, c, intensity) {
    u.uFx.value.copy(p)
    u.uFxColor.value.set(...rgb(c, intensity))
  }
  const hilt = v3(),
    cursor = v3(),
    bearing = v3()
  function bladeDance(g, dt, pose) {
    swords.begin(level + 1)
    const p = g.progress,
      a = g.age,
      state = g.state
    const incoming = bladeColor(g),
      caught = g.perfect ? golden : jade
    const gripping = state === 'caught',
      defending = pose.held && ['tell', 'inbound', 'cut'].includes(pose.state)
    guard(finger, t, dt, defending, gripping, g.perfect, ctx.reduce, g.swords)
    const blocked = g.move === 'echo' && !g.echoed && !g.perfect && !g.burst && state === 'counter'
    rivalGuard(backHand, t, dt, blocked && p > 0.6, state === 'rebound', false, ctx.reduce)
    u.uFxColor.value.setScalar(0)
    if (state === 'rebound') {
      swords.sword({ ...returnedBlade(g, t, returned), color: incoming, brightness: 1.04 })
      illuminate(backHand, flame, 0.7)
    }
    if (defending) illuminate(finger, jade, 0.16)
    if (state === 'home' || state === 'ready') {
      swords.sword({ ...restingBlade(t), color: incoming, brightness: 0.83 })
      illuminate(backHand, incoming, 0.24)
    }
    if (op.swing) {
      const { extent, prep, reach, phase } = op.swing
      other.grip(hilt, bearing)
      cursor.copy(hilt).addScaledVector(bearing, hiltLength * extent)
      swords.sword({
        tip: cursor.toArray(),
        dir: bearing.toArray(),
        size: extent,
        color: flame,
        roll: handRoll(other.palm, bearing),
        held: true,
        brightness: 0.376 + 0.42 * reach,
        wake: 0.019
      })
      if (!prep) fx.cut(t, hilt, cursor, (0.62 + 1.06 * reach) * extent * ramp(0.0, 0.48, phase))
      illuminate(point.lerpVectors(hilt, cursor, 0.68), flame, extent * (0.438 + 0.564 * reach))
    }
    if ((state === 'tell' || state === 'inbound' || gripping) && g.move !== 'sweep') {
      const first = state === 'tell',
        count = g.total
      const line = focus.copy(finger)
      if (state === 'inbound' && !g.held && p >= 0.76) {
        const miss = ramp(0.922, 1.016, a / g.duration) * (1 - hp.guard)
        line.lerp(hero.impact(target), miss)
      }
      for (let i = 0; i < count; i++) {
        if (gripping && i >= g.swords && !g.allowedExtra) continue
        const path = incomingBlade(g, i, t, line, inboundSpan)
        const { q, tip } = path
        const arrived = gripping && i < g.swords
        if (arrived) locked[i] = path
        const travel = sin(PI * q)
        const color = arrived ? caught : incoming
        const glow = first ? 0.86 : arrived ? (count > 1 ? 0.816 : 0.927) : 0.803 + 0.337 * travel
        swords.sword({ ...path, color, brightness: glow * path.size, wake: 0.07 + 0.699 * travel })
        if (!i) illuminate(hilt.set(...tip), color, (arrived ? 0.625 : 0.531) * path.size)
      }
    }
    if (state === 'counter') {
      const total = g.burst ? 9 : g.swords
      if (blocked) target.copy(backHand)
      else other.impact(target)
      for (let i = 0; i < total; i++) {
        const path = releaseBlade(g, i, locked, carry, target, arcHeight, camera.aspect)
        if (i === 0 && blocked)
          returned = releaseBlade(
            { progress: 1, swords: 1 },
            0,
            locked,
            carry,
            target,
            arcHeight,
            camera.aspect
          )
        const energy = sin(PI * path.progress)
        const color = g.perfect || (g.burst && i % 2 === 0) ? golden : jade
        swords.sword({
          ...path,
          color,
          type: i >= g.swords ? 0 : level + 1,
          wake: 0.081 + energy * (g.burst ? 0.697 : 1.092),
          brightness: g.burst ? 0.73 : total > 1 ? 0.881 : 1.018
        })
        if (i === 0) illuminate(point.set(...path.tip), color, 0.83)
      }
    }
    swords.end()
  }
  function update(d, dt) {
    const visual = dt - 0.79 * min(dt, hold)
    hold = max(0, hold - dt)
    t += visual
    u.uTime.value = t
    if (d.state === 'arrival') ctx.setSky(d.previousStage, d.stage, smooth(d.progress))
    else if (d.endless && d.state === 'tell' && d.age < 0.05) ctx.setSky(d.stage)
    const pair = impactPose(phaseClock(d), ctx.reduce)
    rig.update(d, dt, t, ctx.reduce)
    choreograph(d, visual, pair)
    cues.pose(d, pair.rival)
    fx.update(visual, t, ctx.reduce)
    bladeDance(d, visual, pair.hero)
    const follow = d.state === 'inbound' || d.state === 'caught' || (d.state === 'tell' && d.move !== 'sweep')
    const watch = swords.objects[0].root
    hero.gaze.track(follow && watch.visible ? watch.position : other.skull.getWorldPosition(focus), visual, t)
    const returned = d.state === 'counter' && watch.visible
    other.gaze.track(returned ? watch.position : hero.skull.getWorldPosition(focus), visual, t)
  }
  return {
    warmup,
    cues,
    update,
    select,
    swords,
    guard,
    rivalGuard,
    hero,
    get other() {
      return other
    },
    finger,
    fx,
    get time() {
      return t
    }
  }
}
