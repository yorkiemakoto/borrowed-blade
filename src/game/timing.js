import { min, clamp, mix, ramp } from '../core/forge.js'

// The input grace period is a real gameplay promise. A late release cannot
// be shown by snapping a character to the top of a jump. Linger in the
// wind-up, then borrow time from the recovery, leaving rule time untouched.
export function sweepTiming() {
  let last = 0,
    spring = 0,
    blade = 0,
    atCut = false,
    delay = 0,
    launch = 0,
    start = 0
  let oldState = '',
    span = 0.43
  function sample(d) {
    const { state, age, progress: p, clock, move } = d
    const dt = clamp(clock - last, 0, 0.1)
    last = clock
    const was = oldState
    oldState = state
    if (move !== 'sweep' || !['cut', 'evade', 'hurt'].includes(state)) {
      atCut = false
      return { hero: d, rival: d }
    }
    const cut = (q, guard) => ({ move, state: 'cut', age: span * q, progress: q, held: guard })
    if (state === 'cut') {
      if (!atCut || was !== 'cut') {
        spring = 0
        blade = 0
        span = d.duration
        atCut = true
      }
      // The first bend of the knees precedes both a jump and a block.
      const planted = d.held && spring < 0.213
      const limit = planted ? 0.158 : 1
      spring = Math.max(spring, min(p, limit, spring + (1.92 * dt) / span))
      const grace = 0.048 * ramp(0, 0.13, age - span)
      blade = clamp(mix(p, spring, 0.364) + grace * (1 - spring))
      return { hero: cut(spring, planted), rival: cut(blade, d.held) }
    }
    if (!atCut) return { hero: d, rival: d }
    const evade = state === 'evade'
    if (was === 'cut') {
      launch = spring
      start = blade
      delay = evade ? ((1 - launch) * span) / 2.06 : (1 - blade) * span * 0.957
      if (delay < 0.019) delay = 0
    }
    const virtual = (duration) => {
      const a = clamp((age - delay) / (duration - delay), 0, 1) * duration
      return { state, move, hp: d.hp, other: d.other, held: d.held, age: a, progress: a / duration }
    }
    let hero, rival
    if (age < delay) {
      const q = age / delay
      rival = cut(mix(start, 1, q), !evade)
      hero = evade ? cut(mix(launch, 1, q), false) : cut(launch, d.held)
    } else {
      rival = virtual(d.duration)
      hero = evade ? rival : { ...rival, missedStep: launch }
    }
    return { hero, rival }
  }
  return sample
}
// The duel decides the result when its input window closes. Present that
// result on the first contact frame, including when the player releases in
// the grace period. This lives on the animation clock so pause is exact.
export function contactQueue(send) {
  let pending = null
  function signal(name, d) {
    if ((name === 'evade' || name === 'hurt') && d.move === 'sweep') {
      pending = { name, sequence: d.sequence }
      return
    }
    if (pending) {
      if (d.sequence === pending.sequence && name !== 'home' && name !== 'ready') return
      pending = null
    }
    send(name, d)
  }
  function pose(d, rival) {
    if (!pending || rival.state === 'cut') return
    const { name, sequence } = pending
    pending = null
    if (d.sequence === sequence && d.state === name) send(name, d)
  }
  return {
    signal,
    pose,
    get waiting() {
      return !!pending
    }
  }
}
// Keep the impact hold in an animation sample. Late input, assisted
// timing, subsequent moves and score still read the untouched duel clock.
export function impactPose(pair, reduced) {
  const { state, move, age } = pair.hero
  if (reduced || (state !== 'hit' && state !== 'hurt') || age > 0.551) return pair
  function timed(p) {
    const cut = state === 'hurt' ? 0.075 : p.burst ? 0.112 : 0.057
    const time = p.age - min(p.age, cut) * 0.79 * (1 - ramp(cut + 0.024, 0.55, p.age))
    return {
      move,
      state,
      age: time,
      progress: (p.progress * time) / (p.age || 1),
      hp: p.hp,
      other: p.other,
      held: p.held,
      burst: p.burst,
      missedStep: p.missedStep
    }
  }
  const hero = timed(pair.hero)
  return { hero, rival: pair.hero === pair.rival ? hero : timed(pair.rival) }
}
