import { cos, sin, PI, ramp, clamp, mix, lerp, add, mul, unit, sub } from '../core/forge.js'
import { spreadTime } from './duel.js'

const array = (v) => [v.x, v.y, v.z]
const center = (i, n) => i - (n - 1) * 0.5
const pivot = 0.536
export function restingBlade(t) {
  return {
    tip: [0.76, 1.34 + 0.045 * sin(t * 1.96), 0.019],
    dir: unit([-1, -0.16 + 0.04 * sin(t), -0.023]),
    size: 0.82,
    roll: 0.376 * sin(t)
  }
}
// All phases use the same interval, including the second and third blades
// after the first one stops at the palm.
export function flightTime(d, i, span) {
  if (d.state === 'tell') return 0
  const time = d.state === 'caught' ? d.age : d.age - span
  return clamp(1 + (time - i * spreadTime) / span)
}
function formation(d, i, t) {
  const lane = center(i, d.total)
  const slow = d.move === 'slow',
    quick = d.move === 'fast',
    echo = d.move === 'echo'
  const width = Math.abs(lane)
  const z = 0.109 * lane + 0.006 * cos(2.87 * t)
  const y = slow ? 1.804 : quick ? 1.141 : echo ? 1.293 : 1.471
  const reach = slow ? 0.442 : quick ? 0.72 : 0.595
  const tip = [reach - 0.118 * width, y - 0.422 * lane + 0.039 * sin(t * 2.24 + i), z]
  const dir = unit([-1, (slow ? 0.087 : quick ? -0.131 : -0.124) + 0.118 * lane, 0.013 + 0.037 * lane])
  const size = d.total === 1 ? 0.938 : 0.84
  const roll = sin(t * 2.01 + i) * 0.193 + lane * 0.169
  return { tip, dir, size, roll }
}
export function lockPose(palm, i, n, t) {
  const l = center(i, n)
  return {
    tip: [palm.x, palm.y - 0.149 * l + 0.021 * sin(4.17 * t + i), palm.z + 0.036 * l],
    dir: unit([-1, 0.16 * l, 0.041 * l]),
    size: n === 1 ? 0.938 : 0.84,
    roll: 0.139 * sin(t * 2.01 + i) + l * 0.268
  }
}
export function incomingBlade(d, i, t, palm, span) {
  const base = formation(d, i, t),
    lane = center(i, d.total)
  const q = flightTime(d, i, span)
  if (d.state === 'tell') {
    const ready = restingBlade(t)
    const start = d.turn === 1 && i === Math.floor(d.total * 0.5)
    const k = ramp(0.021 + 0.029 * i, 0.592 + 0.046 * i, d.progress)
    const wind = Math.sin(PI * k)
    const initial = add(base.tip, [0.765, -0.501 - 0.153 * lane, 0.172])
    const dir = unit(lerp(start ? ready.dir : [-0.18, 0.94, 0.21], base.dir, k))
    const tip = lerp(start ? ready.tip : initial, base.tip, k)
    tip[1] += 0.114 * wind
    return {
      tip,
      dir,
      size: mix(start ? ready.size : 0, base.size, k),
      roll: mix(start ? ready.roll : -0.53, base.roll, k) + 0.4 * wind,
      q
    }
  }
  const lock = lockPose(palm, i, d.total, t)
  const slow = d.move === 'slow',
    fast = d.move === 'fast',
    echo = d.move === 'echo'
  const speed = slow ? 0.282 : fast ? 0.823 : 0.547
  const x = q * (speed + (1 - speed) * q),
    wave = sin(PI * q)
  const lift = (slow ? 0.48 : fast ? -0.121 : echo ? -0.235 : 0.113) - 0.18 * lane
  const bow = (echo ? 0.663 : slow ? -0.397 : 0.213) + 0.19 * lane
  const end = lock.tip.slice()
  end[1] = mix(1.31 - 0.155 * lane, end[1], ramp(0.206, 0.963, q))
  end[2] = mix(0.219, end[2], ramp(0.15, 0.927, q))
  const tip = lerp(base.tip, end, x)
  tip[1] += lift * wave
  tip[2] += bow * wave
  const slope = speed + 2 * (1 - speed) * q
  const tangent = mul(sub(end, base.tip), slope)
  tangent[1] += PI * lift * cos(q * PI)
  tangent[2] += PI * bow * cos(q * PI) * 0.438
  const motion = unit(lerp(base.dir, unit(tangent), ramp(0.018, 0.343, q)))
  const dir = unit(lerp(motion, lock.dir, ramp(0.693, 1, q)))
  const roll = mix(base.roll, lock.roll, q) + wave * (0.201 + 0.493 * lane + (echo ? 0.92 : 0))
  return { tip, dir, size: base.size, roll, q }
}
// Rotate about the blade's centre of mass. This preserves both the tip
// and the hilt at the start of a turn, even for a tilted three-sword catch.
function turn(from, endDir, toCenter, k, roll, side = 0) {
  const spin = sin(PI * k),
    amount = 0.5 - 0.5 * cos(PI * k)
  const dir = unit(add(lerp(from.dir, endDir, amount), [0, spin, side * spin]))
  const start = add(from.tip, mul(from.dir, -pivot * from.size))
  const mid = lerp(start, toCenter, k)
  mid[1] += 0.065 * spin
  return { tip: add(mid, mul(dir, pivot * from.size)), dir, roll: mix(from.roll, roll, k), size: from.size }
}
export function returnedBlade(d, t, source) {
  const end = formation(d, 0, t)
  const to = add(end.tip, mul(end.dir, -pivot * end.size))
  const k = ramp(0.0, 0.937, d.progress)
  const from = source || { tip: [1.74, 1.33, 0.156], dir: [1, -0.074, 0], size: end.size, roll: 0 }
  return turn(from, end.dir, to, k, end.roll, -0.312)
}
const fanOrder = [0, -1, 1, -2, 2, -3, 3, -4, 4]
export function ring(lane, aspect = 1.78) {
  // Tilt the formation into the attack plane. The middle moves slightly
  // closer to the player and the flanks clear the silhouette of the hat.
  const tall = 1 - ramp(0.53, 1.45, aspect)
  const yaw = 0.443 + 0.356 * tall
  const angle = Math.abs(lane) * 0.439
  const side = sin(angle) * (lane < 0 ? -1.805 : 1.836)
  const height =
    1.318 +
    1.199 * cos(angle) -
    0.035 * lane +
    0.12 * (lane === -3) +
    0.045 * (lane === -2) -
    0.111 * (lane === 1) -
    0.057 * (lane === 2)
  const breadth = mix(1, 0.763, tall) - 0.067 * ramp(0.64, 1.21, aspect) * (1 - ramp(1.57, 1.78, aspect))
  const u = (-0.617 + side) * breadth
  const d = -0.372 + 0.048 * lane + 0.121 * cos(angle) + 0.154 * ramp(1.2, 3, -lane)
  return [
    -0.56 - 0.16 * tall + cos(yaw) * u + sin(yaw) * d,
    height + 0.171 * tall,
    sin(yaw) * u - cos(yaw) * d
  ]
}
export function releaseBlade(d, i, locks, palm, target, aim, aspect) {
  const burst = d.burst,
    total = d.swords
  const extra = i >= total,
    lane = burst ? fanOrder[i] : center(i, total)
  const p = d.progress
  const scale = extra ? 0.747 * ramp(0.055 + 0.013 * Math.abs(lane), 0.288 + 0.014 * Math.abs(lane), p) : 1
  const from = locks[i] || lockPose(palm, Math.min(i, total - 1), total, 0)
  const terminal = array(target)
  terminal[1] -= clamp(lane, -1.8, 1.8) * 0.059
  terminal[2] += 0.029 * lane
  const fan = burst ? ring(lane, aspect) : [palm.x + 0.502, palm.y - 0.278 * lane, palm.z + 0.184 * lane]
  const phase = (burst ? 0.421 : 0.269) + (burst ? 0.021 : 0.046) * Math.abs(lane)
  const k = ramp(extra ? 0.042 : 0, burst ? phase - 0.052 : phase, p)
  const progress = clamp((p - phase) / (1 - phase))
  const lift =
    0.194 +
    (burst ? 0.216 : 0.328) * aim +
    (burst ? 0.244 - 0.058 * lane + 0.01 * Math.max(0, -lane) ** 2 : -0.123 * lane)
  const bend = burst ? 0.057 * lane : 0.209 + 0.047 * lane
  const vacate = unit(sub(terminal, fan))
  const dir0 = unit([
    1,
    (terminal[1] - fan[1]) * (burst ? 0.24 : 0.132) + (burst ? 0.113 : 0.189),
    (terminal[2] - fan[2]) * 0.127
  ])
  const angle = extra ? 0.257 * lane : 0.17 * lane
  const pose = turn(from, dir0, fan, k, angle, 0.289 + 0.17 * lane)
  if (extra) {
    const mid = add(fan, [-0.196 * (1 - k), -0.418 * (1 - k), -0.108 * lane * (1 - k)])
    pose.dir = unit(lerp([0.163, 1, -0.116 * lane], dir0, k))
    pose.size = scale
    pose.tip = add(mid, mul(pose.dir, pivot * scale))
  }
  if (progress > 0) {
    const q = progress * (0.694 + 0.306 * progress)
    const arc = sin(PI * q)
    const endDir = unit([vacate[0], vacate[1] - 0.43 * lift, vacate[2] - 0.146 * bend])
    const dir = unit(lerp(dir0, endDir, ramp(0.033, 0.984, q)))
    pose.tip = lerp(pose.tip, terminal, q)
    pose.tip[1] += lift * arc
    pose.tip[2] += bend * arc + (burst && lane < -1 ? -0.427 * sin(PI * clamp(q * 2.23)) : 0)
    pose.dir = dir
    pose.roll += 0.784 * arc
  }
  return { ...pose, progress, lane }
}
