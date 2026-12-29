import { mix, clamp, cos, sin } from '../core/forge.js'

// Wrist targets are relative to the hips in a right-handed action frame.
// The final three angles open the palm, turn the fingers and roll the wrist.
// A mirrored character uses the very same poses with its leading side swapped.
const open = 0,
  seal = 1,
  fist = 2
const hand = (x, y, z, pitch, yaw, roll, shape = seal, flare = 0.88) => [
  x,
  y,
  z,
  pitch,
  yaw,
  roll,
  shape,
  flare
]
const form = (twist, bend, tilt, gaze, near, far) => ({ twist, bend, tilt, gaze, near, far })
const rest = [
  form(
    0.327,
    0.071,
    0.024,
    0.025,
    hand(0.283, 0.253, 0.46, 0.336, 0.51, 0.112, open),
    hand(-0.332, 0.116, -0.166, 2.34, -1.202, 0.386, fist)
  ),
  form(
    0.485,
    0.116,
    0.067,
    -0.041,
    hand(0.303, 0.381, 0.532, 0.894, 0.21, -0.312),
    hand(-0.376, 0.159, -0.197, 2.37, -1.36, 0.141, fist)
  ),
  form(
    0.389,
    0.167,
    -0.053,
    0.039,
    hand(0.29, 0.23, 0.548, 1.091, -0.066, -0.21),
    hand(-0.367, 0.278, 0.286, 0.76, -0.61, 0.46, fist, 1.31)
  ),
  form(
    0.272,
    0.019,
    0.076,
    -0.086,
    hand(0.317, 0.446, 0.498, 0.567, 0.383, 0.231),
    hand(-0.473, 0.167, -0.278, 1.94, -1.16, 1.04, open)
  )
]
const draw = [
  form(
    -0.273,
    0.06,
    -0.083,
    0.083,
    hand(0.415, 0.417, 0.223, 0.442, 0.33, 0.37, seal, 1.26),
    hand(-0.152, 0.34, 0.459, 1.321, 0.28, -0.26, open)
  ),
  form(
    -0.294,
    0.152,
    0.053,
    0.056,
    hand(0.462, 0.529, 0.119, 0.39, 1.21, -0.36, seal, 1.36),
    hand(-0.183, 0.259, 0.504, 0.842, 0.576, -0.119, open)
  ),
  form(
    -0.378,
    0.242,
    -0.131,
    0.081,
    hand(0.429, 0.204, 0.283, 1.019, 0.886, 0.51, seal, 1.26),
    hand(-0.238, 0.411, 0.459, 0.196, -0.22, -0.121, open)
  ),
  form(
    -0.257,
    0.029,
    -0.121,
    -0.116,
    hand(0.533, 0.661, 0.137, 0.15, 1.376, -0.767, seal, 0.48),
    hand(-0.292, 0.287, 0.458, 1.151, -0.292, 0.077, open)
  )
]
const cast = [
  form(
    0.831,
    0.338,
    -0.162,
    0.092,
    hand(0.076, 0.477, 0.882, 1.507, 0.017, 0.028, seal, 0.56),
    hand(-0.489, 0.309, -0.526, 1.646, -2.175, 1.11, open)
  ),
  form(
    0.822,
    0.389,
    -0.103,
    0.093,
    hand(0.096, 0.417, 0.856, 1.73, -0.11, -0.13, seal, 0.49),
    hand(-0.472, 0.249, -0.473, 2.02, -2.23, 1.07, fist)
  ),
  form(
    0.699,
    0.336,
    -0.069,
    0.038,
    hand(0.133, 0.356, 0.848, 1.428, -0.11, 0.126, seal, 0.53),
    hand(-0.236, 0.291, 0.279, 0.116, -0.676, -0.113, open, 1.31)
  ),
  form(
    0.601,
    0.174,
    -0.193,
    -0.02,
    hand(0.142, 0.592, 0.79, 1.372, -0.19, 0.23, seal, 0.339),
    hand(-0.579, 0.507, -0.562, 1.32, -1.92, 1.13, open)
  )
]
const drawTwin = form(
  -0.108,
  0.062,
  -0.089,
  -0.073,
  hand(0.526, 0.512, 0.294, 0.293, 0.529, -0.614),
  hand(-0.527, 0.422, 0.292, 0.392, -0.522, 0.633)
)
const drawTrio = form(
  -0.342,
  0.041,
  -0.013,
  -0.119,
  hand(0.428, 0.856, 0.212, 0.241, 0.871, -0.457),
  hand(-0.13, 0.277, 0.434, 0.97, -0.142, -0.95, open, 1.48)
)
const drawSwift = form(
  -0.479,
  0.253,
  -0.118,
  0.081,
  hand(0.369, 0.207, 0.191, 0.891, 1.221, 0.376, fist),
  hand(-0.381, 0.407, 0.51, 1.632, -0.51, 0.213, seal)
)
const drawReturn = form(
  -0.092,
  0.126,
  0.023,
  0.056,
  hand(0.146, 0.413, 0.483, 0.139, 0.213, 0.82, seal, 1.36),
  hand(-0.158, 0.363, 0.371, 0.41, 0.238, -0.885, open, 1.48)
)
const gather = form(
  -0.165,
  0.098,
  -0.119,
  -0.108,
  hand(0.455, 0.778, 0.319, 0.36, 0.45, -0.525, seal, 0.513),
  hand(-0.528, 0.621, 0.277, 0.148, -0.478, 0.658, open, 0.452)
)
const twin = form(
  0.118,
  0.255,
  -0.043,
  0.029,
  hand(0.361, 0.475, 0.682, 1.731, 0.137, -0.348, seal),
  hand(-0.281, 0.357, 0.687, 1.373, -0.194, 0.378, seal)
)
const burst = form(
  0.723,
  0.267,
  -0.263,
  0.085,
  hand(0.084, 0.594, 0.891, 1.38, 0.014, -0.124),
  hand(-0.574, 0.602, -0.492, 1.719, -2.29, 1.159, open)
)
const guard = form(
  0.506,
  0.121,
  -0.039,
  0.049,
  hand(0.165, 0.367, 0.72, 0.086, -0.314, 0.125, open, 0.68),
  hand(-0.213, 0.357, 0.355, 0.232, 0.471, -0.28, seal, 1.17)
)
const hurt = form(
  0.031,
  -0.298,
  -0.183,
  -0.086,
  hand(0.631, 0.383, 0.227, 1.041, 0.782, -0.419, open),
  hand(-0.517, 0.46, -0.086, 1.29, -1.09, 0.776, open)
)
const fall = form(
  0.294,
  0.694,
  0.164,
  0.37,
  hand(0.281, 0.072, 0.547, 2.485, -0.131, -0.153, fist, 0.723),
  hand(-0.051, 0.199, 0.333, 0.836, 0.877, -0.927, open, 1.76)
)
const retreat = form(
  0.039,
  -0.111,
  -0.244,
  0.214,
  hand(0.627, 0.286, -0.089, 1.652, 1.573, -0.57, open),
  hand(-0.228, 0.491, 0.612, 0.639, -0.168, 0.567, seal)
)
const land = form(
  0.671,
  0.391,
  0.217,
  0.172,
  hand(0.272, 0.127, 0.673, 1.753, 0.162, -0.036, open),
  hand(-0.439, 0.473, -0.447, 1.021, -1.459, 0.51, open)
)
const release = form(
  0.14,
  -0.018,
  0.017,
  0.097,
  hand(0.274, -0.015, 0.189, 2.736, 0.498, -0.416, fist),
  hand(-0.352, 0.119, -0.269, 2.291, -1.537, 0.452, fist)
)

function blend(out, f, t) {
  if (t <= 0.00008) return
  t = clamp(t)
  out.twist = mix(out.twist, f.twist, t)
  out.bend = mix(out.bend, f.bend, t)
  out.tilt = mix(out.tilt, f.tilt, t)
  out.gaze = mix(out.gaze, f.gaze, t)
  function apply(dst, src) {
    for (let k = 0; k < dst.length; k++) if (k !== 6) dst[k] = mix(dst[k], src[k], t)
    if (t > 0.42) dst[6] = src[6]
  }
  apply(out.near, f.near)
  apply(out.far, f.far)
}
export function posture(type, t, p, step) {
  const hero = !type
  const {
    draw: wind = 0,
    cast: thrust = 0,
    guard: block = 0,
    charge = 0,
    hurt: blow = 0,
    fall: down = 0,
    rest: loose = 0,
    aimX = 0,
    aimY = 0,
    move,
    wave = 0
  } = p
  const ready = rest[type]
  const out = { ...ready, near: [...ready.near], far: [...ready.far] }
  const spin = sin(t * 1.91 + 0.489 * type),
    breath = sin(t * 2.44 + 1.893 * type)
  const cycle = cos(t * 1.62 + 1.232 * type)
  out.near[0] += 0.022 * cycle
  out.near[1] += 0.019 * breath
  out.near[2] += 0.028 * spin
  out.far[1] += 0.029 * breath
  out.far[2] -= 0.019 * spin
  out.twist += 0.038 * spin
  out.tilt += 0.021 * cycle
  out.bend += 0.014 * breath
  if (hero) {
    blend(out, guard, block)
    blend(out, draw[0], wind)
    blend(out, gather, charge)
    blend(out, p.volley ? burst : cast[0], thrust)
    blend(out, retreat, step.tuck)
    blend(out, land, step.brace)
  } else {
    blend(out, draw[type], wind)
    const style =
      move === 'fast'
        ? drawSwift
        : move === 'pair'
          ? drawTwin
          : move === 'triple'
            ? drawTrio
            : move === 'echo'
              ? drawReturn
              : null
    if (style) blend(out, style, wind)
    blend(out, gather, charge)
    blend(out, move === 'pair' ? twin : cast[type], thrust)
    if (wave) {
      out.near[0] += 0.163 * wave
      out.near[1] += 0.138 * wave
      out.near[2] -= 0.248 * wave
      out.near[3] -= 0.386 * wave
      out.far[1] -= 0.191 * wave
      out.far[2] += 0.17 * wave
      out.twist -= 0.254 * wave
    }
    blend(out, guard, block)
  }
  blend(out, hurt, blow)
  blend(out, fall, down)
  blend(out, release, loose)
  out.near[0] += 0.158 * aimX
  out.near[1] += 0.297 * aimY
  out.near[2] += 0.047 * aimX - 0.051 * Math.abs(aimY)
  out.near[4] -= 0.214 * aimX
  out.near[5] -= 0.175 * aimY
  out.gaze -= 0.136 * aimY
  out.gaze += 0.012 * breath
  out.twist -= 0.112 * aimX
  return out
}
