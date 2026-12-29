import { PI, sin, mix, clamp, ramp } from '../core/forge.js'

// The floor is in a shared action space. +z faces the opponent, +x is
// the leading side. A planted shoe keeps x and z constant even during a
// change of weight. Distances are in metres, angles in radians.
function foot(x, z, yaw) {
  return { x, z, yaw, lift: 0, pitch: 0, roll: 0 }
}
export function stance(type) {
  const long = type === 2,
    high = type === 3
  return {
    front: foot(high ? 0.139 : 0.156, high ? 0.319 : long ? 0.379 : 0.346, high ? 0.084 : 0.138),
    rear: foot(long ? -0.215 : -0.181, high ? -0.264 : long ? -0.362 : -0.323, high ? -0.69 : -0.858),
    travel: 0,
    side: 0,
    air: 0,
    lean: 0,
    strafe: 0,
    sink: long ? 0.041 : high ? -0.008 : 0.013,
    hipTurn: 0,
    hipPitch: 0,
    hipRoll: 0,
    tuck: 0,
    load: 0,
    stretch: 0,
    spin: 0,
    brace: 0,
    kneel: 0
  }
}
const arc = (x) => 4 * x * (1 - x)
const bell = (p, a, b, c) => ramp(a, b, p) * (1 - ramp(b, c, p))
function pivotTurn(m, angle, t) {
  m.yaw += angle * t
}
// Advance the lead leg with the hand, land, then transfer weight. In
// recovery the weight crosses back to the rear leg before the shoe lifts.
function counterStep(s, p, burst, recovery) {
  const forward = recovery ? 1 - ramp(0.11, 0.92, p) : ramp(burst ? 0.295 : 0.108, burst ? 0.761 : 0.556, p)
  const shift = recovery ? 1 - ramp(0.068, 0.772, p) : ramp(burst ? 0.362 : 0.153, burst ? 0.79 : 0.708, p)
  const load = recovery ? 0 : bell(p, 0, burst ? 0.232 : 0.152, burst ? 0.551 : 0.438)
  const brake = recovery ? 0 : bell(p, burst ? 0.594 : 0.462, burst ? 0.849 : 0.687, 1)
  const roll = arc(forward)
  const stride = burst ? 0.521 : 0.41
  s.front.z += forward * stride
  s.front.x += forward * 0.021 - 0.055 * roll
  s.front.lift += roll * (burst ? 0.167 : 0.111)
  s.front.pitch += roll * (0.071 + 0.457 * (0.5 - forward))
  pivotTurn(s.front, -0.117, forward)
  s.rear.pitch += shift * (burst ? 0.512 : 0.332)
  s.rear.roll += 0.061 * shift
  s.travel += shift * (burst ? 0.368 : 0.293) - 0.038 * load
  s.side += shift * 0.029
  s.lean += 0.024 * shift - 0.051 * load
  s.strafe += 0.035 * shift
  s.sink += 0.078 * load + 0.034 * roll + 0.103 * shift + 0.064 * brake
  s.hipTurn += 0.24 * load - 0.277 * shift
  s.hipRoll += 0.044 * load - 0.054 * shift
  s.load = load
  s.stretch = shift
  if (burst && !recovery) {
    const q = ramp(0.24, 0.819, p)
    s.air += 0.241 * arc(q)
    s.rear.lift += 0.131 * arc(q)
    s.rear.pitch += 0.303 * arc(q)
    s.front.lift += 0.11 * arc(q)
    s.sink += 0.058 * arc(q)
  }
}
// A short suspended bound bridges the three-metre attack. The landing
// foot arrives first. The following foot closes and takes the rotation.
function rush(s, p, retreat) {
  const q = retreat ? 1 - ramp(0.049, 0.968, p) : p
  const accel = ramp(0.153, 0.927, q)
  const load = retreat ? bell(q, 0, 0.109, 0.41) : 1 - ramp(0.101, 0.575, q)
  const plant = ramp(0.763, 0.936, q)
  const flight = arc(clamp((q - 0.213) / 0.574))
  const trail = bell(q, 0.15, 0.54, 0.879)
  const hop = arc(clamp((q - 0.168) / 0.818))
  const brakes = retreat ? bell(q, 0.032, 0.204, 0.356) : bell(q, 0.675, 0.866, 1.05)
  const side = sin(PI * q)
  const terminal = 3.02
  s.travel += terminal * accel - 0.105 * load
  s.side += -0.247 * side - 0.094 * plant
  s.air += (retreat ? 0.211 : 0.112) * flight
  const drive = ramp(0.042, 0.239, q)
  const plantFoot = ramp(0.743, 0.875, q)
  const follow = ramp(0.183, 0.374, q)
  const plantRear = ramp(0.818, 0.969, q)
  const reach = 0.173 * trail + 0.114 * plant
  s.front.z += mix((s.travel + reach) * drive, terminal + 0.143, plantFoot)
  s.front.x += mix((s.side - 0.054 * trail) * drive, -0.065, plantFoot)
  s.front.lift += (retreat ? 0.209 : 0.141) * arc(clamp((q - 0.022) / 0.882))
  s.front.pitch += trail * (0.387 - 0.487 * accel) - 0.12 * bell(q, 0.618, 0.744, 0.873)
  s.front.yaw += 0.39 * trail - 0.463 * plantFoot
  s.rear.z += mix((s.travel - 0.214 * trail) * follow, terminal - 0.127, plantRear)
  s.rear.x += mix((s.side - 0.093 * trail) * follow, -0.236, plantRear)
  s.rear.lift += (retreat ? 0.184 : 0.149) * hop
  s.rear.pitch += 0.67 * trail + 0.403 * plant
  s.rear.yaw += 0.314 * trail - 0.263 * plant
  s.lean += -0.061 * load + 0.091 * plant
  s.strafe += -0.037 * load + 0.029 * plant
  s.sink += 0.139 * load + 0.111 * flight + 0.107 * brakes + 0.141 * plant
  s.hipTurn += 0.376 * load - 0.513 * plant
  s.hipRoll += 0.096 * load - 0.118 * plant
  s.hipPitch += 0.162 * trail
  s.load = load
  s.stretch = plant
  s.spin = trail
}
// The takeoff and descent meet at the apex, across the rule transition
// from the attacking stroke to the dodge. The legs unfold at different
// times so the catching leg can absorb the landing.
function vault(s, p, landing) {
  const q = landing ? clamp(0.518 + (p * 0.482) / 0.432) : clamp(((p - 0.205) * 0.518) / 0.795)
  const lift = arc(q)
  const tuck = lift * lift
  const land = landing ? bell(p, 0.225, 0.479, 0.916) : 0
  const plant = landing ? 1 - ramp(0.391, 0.946, p) : ramp(0.026, 0.866, p)
  const crouch = landing ? 0 : bell(p, 0, 0.153, 0.357)
  const offset = landing ? 1 - ramp(0.527, 0.918, p) : ramp(0.214, 0.983, p)
  const rearStep = landing ? 1 - ramp(0.398, 0.839, p) : offset
  s.air += 0.626 * lift
  s.travel -= 0.206 * plant
  s.side += 0.171 * plant
  s.front.z -= 0.218 * offset + 0.084 * tuck
  s.front.x += 0.157 * offset + 0.068 * tuck
  s.front.lift += 0.372 * tuck + 0.088 * (landing ? arc(ramp(0.527, 0.918, p)) : 0)
  s.front.pitch += 0.401 * tuck - 0.098 * bell(q, 0.68, 0.866, 1)
  s.front.yaw += 0.32 * tuck
  s.front.roll += 0.124 * tuck
  s.rear.z += -0.197 * rearStep - 0.116 * lift
  s.rear.x += 0.216 * rearStep - 0.107 * tuck
  s.rear.lift += 0.147 * lift + 0.087 * tuck + 0.097 * (landing ? arc(ramp(0.398, 0.839, p)) : 0)
  s.rear.pitch += 0.911 * lift + 0.222 * crouch + 0.157 * land
  s.rear.yaw += 0.416 * lift
  s.lean += 0.051 * land - 0.073 * lift - 0.014 * crouch
  s.strafe -= 0.061 * lift
  s.sink += 0.184 * crouch + 0.121 * lift + 0.183 * land
  s.hipTurn += 0.311 * tuck - 0.11 * land
  s.hipPitch += 0.182 * land
  s.hipRoll += 0.209 * tuck
  s.tuck = tuck
  s.brace = land
}
// Recoil is caught on the rear foot. A last hit leaves that knee down
// and the toe flexed instead of folding the whole rigid figure forwards.
function recoil(s, a, last, finished = false) {
  const setback = finished ? 1 : ramp(0.02, 0.291, a) * (last ? 1 : 1 - ramp(0.367, 0.802, a))
  const recoil = finished ? 0 : bell(a, 0, 0.095, 0.486)
  const step = finished ? 1 : ramp(0.008, 0.235, a) * (last ? 1 : 1 - ramp(0.453, 0.833, a))
  const yieldLeg = finished ? 1 : last ? ramp(0.136, 0.923, a) : 0
  const bounce = finished ? 0 : last ? bell(a, 0.444, 0.718, 0.962) : 0
  const front = finished ? 1 : last ? ramp(0.121, 0.455, a) : 0
  s.travel -= 0.214 * setback + 0.035 * yieldLeg
  s.side -= 0.029 * setback
  s.rear.z -= 0.238 * step + 0.309 * yieldLeg
  s.rear.x -= 0.076 * step - 0.068 * yieldLeg
  s.rear.pitch += 0.221 * arc(step) + 1.102 * yieldLeg
  s.rear.yaw += 0.59 * yieldLeg
  s.rear.lift += 0.122 * arc(step)
  s.kneel = ramp(0.31, 0.989, yieldLeg)
  s.front.z -= 0.195 * front
  s.front.x += 0.033 * front
  s.front.lift += 0.085 * arc(front)
  s.front.pitch -= 0.158 * recoil
  s.front.yaw += 0.038 * front
  s.lean -= 0.078 * recoil + 0.032 * yieldLeg
  s.sink += 0.048 * recoil + 0.086 * setback + 0.283 * yieldLeg + 0.033 * bounce
  s.hipTurn += 0.11 * recoil + 0.117 * yieldLeg
  s.hipPitch += 0.129 * yieldLeg
  s.hipRoll += 0.089 * recoil - 0.069 * yieldLeg
}
// Lower-body cues are evaluated at rule time. Short-lived reaction
// smoothing for hands and sleeves never displaces a supporting boot.
function castingStep(s, d, type) {
  if (d.move === 'sweep' || !['tell', 'inbound'].includes(d.state)) return
  const p = d.progress,
    hold = d.state === 'tell'
  const draw = hold ? ramp(0.047, 0.84, p) : 1 - ramp(0.0, 0.278, p)
  const slow = d.move === 'slow',
    fast = d.move === 'fast',
    trio = d.move === 'triple'
  const pair = d.move === 'pair',
    echo = d.move === 'echo'
  const reach = fast ? 0.122 : slow ? 0.253 : pair ? 0.158 : trio ? 0.202 : echo ? 0.081 : 0.178
  const take = hold ? ramp(0.693, 1, p) * 0.67 : 0.67 + 0.33 * ramp(0.0, 0.241, p) - ramp(0.423, 0.958, p)
  const drive = hold ? 0.29 * ramp(0.752, 1, p) : 0.29 + 0.71 * ramp(0.0, 0.23, p) - ramp(0.327, 0.919, p)
  const anchor = hold ? ramp(0.03, 0.663, p) * (1 - ramp(0.792, 1, p)) : 0
  const strike = hold ? 0 : bell(p, 0.021, 0.168, 0.473)
  const suspended = type === 3 && (trio || slow)
  if (suspended) {
    const rise = hold ? ramp(0.189, 1, p) : 1 - ramp(0.147, 0.678, p)
    const float = arc(clamp(hold ? 0.551 * ramp(0.152, 1, p) : 0.551 + 0.449 * ramp(0.02, 0.726, p)))
    s.air += 0.108 * float
    s.front.z -= 0.071 * rise
    s.front.pitch += 0.408 * rise
    s.front.lift += 0.246 * rise
    s.front.x += 0.119 * rise
    s.rear.lift += 0.03 * rise
    s.rear.pitch += 0.22 * rise
    s.hipRoll += 0.118 * rise
    s.sink += 0.083 * rise + 0.072 * (hold ? bell(p, 0.0, 0.154, 0.377) : bell(p, 0.55, 0.723, 0.956))
  } else {
    s.front.z += reach * take
    s.front.lift += 0.058 * arc(take)
    s.front.pitch += 0.113 * arc(take)
    s.front.x -= 0.024 * take
    s.rear.pitch += 0.264 * drive
    s.travel += 0.761 * reach * drive
    s.side += 0.036 * take
    s.sink += (type === 2 ? 0.078 : 0.052) * drive + 0.031 * strike
  }
  s.hipTurn += 0.251 * draw - 0.197 * drive
  s.hipPitch += 0.084 * strike
  s.hipRoll += 0.053 * anchor
  s.sink += draw * (slow ? 0.097 : trio ? 0.008 : 0.039)
  s.lean -= 0.052 * draw - 0.045 * drive
  s.strafe += 0.019 * drive - 0.031 * anchor
  s.load = draw
  s.stretch = drive
}
export function footwork(d, type) {
  const hero = type === 0,
    s = stance(type),
    p = d.progress,
    a = d.age,
    state = d.state
  if (hero) {
    if (state === 'counter') counterStep(s, p, d.burst, false)
    else if (state === 'hit' || state === 'rebound')
      counterStep(s, clamp(a / (state === 'rebound' ? 0.596 : 0.752)), d.burst, true)
    if (state === 'cut') vault(s, p, false)
    if (state === 'evade') vault(s, p, true)
    if (state === 'hurt' || state === 'lost') {
      if (d.missedStep && a < 0.395) {
        const extra = stance(type)
        vault(extra, d.missedStep, false)
        const fade = 1 - ramp(0, 0.395, a)
        for (const key of [
          'travel',
          'side',
          'air',
          'lean',
          'strafe',
          'sink',
          'hipTurn',
          'hipPitch',
          'hipRoll',
          'tuck'
        ]) {
          s[key] = mix(s[key], extra[key], fade)
        }
        for (const side of ['front', 'rear']) {
          for (const key of Object.keys(extra[side])) s[side][key] = mix(s[side][key], extra[side][key], fade)
        }
      }
      recoil(s, a, d.hp === 0, state === 'lost')
    }
    if (state === 'caught') {
      const shock = bell(a, 0.0, 0.071, 0.439)
      s.lean -= 0.082 * shock
      s.sink += 0.093 * shock
      s.hipRoll += 0.063 * shock
      if (d.swords > 1) {
        const extra = bell(a - (d.swords - 1) * 0.385, 0, 0.076, 0.301)
        s.lean -= 0.051 * extra
        s.sink += 0.064 * extra
      }
    }
  } else {
    castingStep(s, d, type)
    if (state === 'tell' && d.move === 'sweep') {
      const weight = ramp(0.0, 0.883, p)
      s.travel -= 0.105 * weight
      s.lean -= 0.061 * weight
      s.strafe -= 0.037 * weight
      s.sink += 0.139 * weight
      s.hipTurn += 0.376 * weight
      s.hipRoll += 0.096 * weight
      s.load = weight
    } else if (state === 'cut') rush(s, p, false)
    else if (d.move === 'sweep' && (state === 'evade' || state === 'hurt')) rush(s, clamp(a / 0.745), true)
    if (state === 'hit' || state === 'won') recoil(s, a, d.other === 0, state === 'won')
    if (state === 'arrival') {
      const f = ramp(0.342, 0.79, p)
      const lift = arc(f)
      s.travel -= 0.812 * (1 - f)
      s.front.z += s.travel
      s.rear.z += s.travel - 0.11 * lift
      s.front.lift += 0.142 * lift
      s.rear.lift += 0.169 * lift
      s.rear.pitch += 0.487 * lift
      s.air = 0.42 * lift
      s.sink += 0.16 * bell(p, 0.61, 0.779, 0.961)
      s.hipTurn = 0.41 * (1 - f)
    }
  }
  return s
}
