import { TAU, add, lerp, polar, cos, sin, rgb, clamp, rng } from '../../core/forge.js'
import { steps } from '../../core/form.js'
import { loft } from '../../actors/costume/tailor.js'

// The oar turns around the pin in the gunwale. Its two handles, both hands,
// the sleeves and the leaning boatman share this pivot in the vertex shader.
export const pin = [1.022, 0.351, 0.301]
export function ferryman(f, variant) {
  const pond = variant === 1 ? 0x67594d : 0x335156
  const ink = 0x292223,
    thread = 0xb59566,
    hat = 0xad7742,
    skin = 0xb5794d
  const random = rng(473)
  const dark = rgb(pond, 0.55),
    ribbon = 0x934629,
    draw = 0x584031
  const start = () => f.p.length / 3
  const weights = []
  let k = start()
  function tag(x) {
    for (; k < start(); k++) weights[k] = typeof x === 'function' ? x(...f.p.slice(k * 3, k * 3 + 3)) : x
  }
  const blade = (t) => add(pin, [t * 0.37, -t, t * 0.56])
  const origin = [0.827, 0.283, -0.064]
  const yaw = 0.469,
    ca = cos(yaw),
    sa = sin(yaw)
  const place = ([x, y, z]) => add(origin, [ca * x + sa * z, y, -sa * x + ca * z])
  f.appearance(1).rod([0.993, 0.269, 0.282], pin, 0.022, 0.014, 0x855a36, 8)
  f.appearance(1, 0.56).turn(
    pin,
    [
      [-0.02, 0.022],
      [0.006, 0.023],
      [0.023, 0.016]
    ],
    0x967447,
    8
  )
  tag(0)
  const root = k
  const clothes = (rows, c, nx = 16, frequency = 7) => {
    return loft(f, rows, c, {
      nx,
      ny: 2 * rows.length,
      warp: (p, a, t) => {
        return add(
          p,
          polar(a, 0.0029 * sin(a * frequency + 1.52 * t) + 0.0015 * sin(a * (frequency + 4) - t * 3))
        )
      }
    })
  }
  // Splayed stance, soft cloth around both bent knees, wrapped calves.
  f.appearance(2)
  for (let s of [-1, 1]) {
    const h = 0.009 * s,
      x = 0.082 * s,
      z = -0.019 * s
    const foot = [x, 0.02 + h, z],
      calf = [0.085 * s, 0.119, 0.026 + z]
    f.ball(add(foot, [0.002, 0.002, 0.014]), [0.026, 0.018, 0.049], ink, 11, 7)
    f.ball(add(foot, [0.002, -0.008, 0.014]), [0.026, 0.009, 0.054], 0x7e5c39, 10, 4)
    f.tube([foot, calf, [s * 0.084, 0.166, 0.061 + z]], [0.02, 0.025, 0.029], dark, 10)
    for (let j = 0; j < 6; j++) {
      let at = lerp(foot, calf, 0.19 + j * 0.135)
      f.rod(
        at,
        add(at, [0.003, 0.007, 0.004]),
        0.022 + 0.001 * j,
        0.023 + 0.001 * j,
        j % 2 ? 0x65594c : 0x786635,
        8
      )
    }
    clothes(
      [
        [0.103, 0.028, 0.028, x, 0.017 + z],
        [0.12, 0.042, 0.038, x, 0.029 + z],
        [0.149, 0.046, 0.046, x, 0.047 + z],
        [0.177, 0.044, 0.047, s * 0.079, 0.041 + z],
        [0.211, 0.05, 0.05, s * 0.064, 0.012 + z],
        [0.273, 0.054, 0.058, s * 0.042, -0.007]
      ],
      rgb(pond, 0.686),
      13
    )
  }
  // Slashed hem, sash, lapels and a rolled garment at the base of the neck.
  const body = clothes(
    [
      [0.202, 0.106, 0.09, 0.0, -0.006],
      [0.222, 0.103, 0.083],
      [0.254, 0.092, 0.077],
      [0.291, 0.081, 0.068],
      [0.328, 0.078, 0.063, 0.0, 0.011],
      [0.363, 0.087, 0.068, 0.0, 0.017],
      [0.411, 0.094, 0.065, 0.0, 0.039],
      [0.445, 0.086, 0.054, 0.0, 0.051],
      [0.466, 0.049, 0.038, 0.0, 0.063],
      [0.464, 0.031, 0.024, 0.0, 0.071]
    ],
    pond,
    26,
    11
  )
  f.tube(
    steps(26, (u) => body(TAU * u, 0.027)),
    0.0045,
    dark,
    5,
    { closed: true }
  )
  f.rod([0, 0.406, 0.044], [0, 0.5, 0.085], 0.034, 0.028, skin, 11)
  for (let s of [-1, 1]) {
    const path = [
      [0.043 * s, 0.457, 0.068],
      [0.033 * s, 0.441, 0.098],
      [0.013 * s, 0.405 + 0.014 * s, 0.118],
      [-0.035 * s, 0.367 + 0.006 * s, 0.089],
      [-0.056 * s, 0.319, 0.062]
    ]
    f.stroke(path, [0.014, 0.013, 0.013, 0.011, 0.01], s === 1 ? 0xaa9c78 : dark, 7, 2, { aspect: 0.61 })
    f.stroke(
      path.map(([x, y, z]) => [x + s * 0.009, y, z + 0.003]),
      0.0043,
      dark,
      6,
      2
    )
  }
  clothes(
    [
      [0.286, 0.09, 0.077],
      [0.292, 0.088, 0.077],
      [0.321, 0.088, 0.071, 0, 0.01],
      [0.328, 0.083, 0.067, 0, 0.011]
    ],
    dark,
    22
  )
  f.tube(
    steps(24, (u) => [0.091 * cos(TAU * u), 0.304 + 0.003 * cos(TAU * 2 * u), 0.078 * sin(TAU * u) + 0.006]),
    0.007,
    ribbon,
    6,
    { closed: true }
  )
  f.ball([-0.072, 0.296, 0.049], 0.015, ribbon, 8, 4)
  f.stroke(
    [
      [-0.072, 0.296, 0.049],
      [-0.093, 0.264, 0.053],
      [-0.095, 0.194, 0.051]
    ],
    0.011,
    0x6e3023,
    5,
    2
  )
  tag((x, y) => 0.542 * clamp((y - 0.177) * 3.98))

  const face = [0, 0.497, 0.093]
  f.appearance(5)
  f.ball(face, [0.038, 0.051, 0.044], skin, 13, 9)
  f.ball(add(face, [0, 0.018, -0.014]), [0.045, 0.051, 0.052], ink, 13, 8)
  f.ball([0, 0.486, 0.137], [0.007, 0.012, 0.009], skin, 8, 6)
  f.ball([0, 0.472, 0.127], [0.023, 0.019, 0.012], rgb(skin, 0.72), 9, 6)
  for (let s of [-1, 1]) {
    f.ball(add(face, [s * 0.038, 0, -0.003]), [0.007, 0.014, 0.011], skin, 7, 5)
    f.stroke(
      [
        [0.009 * s, 0.5, 0.138],
        [0.016 * s, 0.501, 0.136],
        [0.027 * s, 0.502, 0.126]
      ],
      0.003,
      ink,
      5,
      2
    )
    f.stroke(
      [
        [0.009 * s, 0.508, 0.137],
        [0.018 * s, 0.511, 0.133],
        [0.031 * s, 0.507, 0.121]
      ],
      0.0035,
      ink,
      5,
      2
    )
    f.stroke(
      [
        [0, 0.479, 0.139],
        [0.012 * s, 0.476, 0.141],
        [0.023 * s, 0.46, 0.136]
      ],
      [0.004, 0.006, 0.005, 0.003, 0.0006],
      0x41322e,
      5
    )
    for (let i = 0; i < 6; i++) {
      const a = i * 0.0053
      f.stroke(
        [
          [s * a, 0.466 + i * 0.001, 0.134 - a * 0.39],
          [s * a * 0.895, 0.451, 0.135 - a * 0.13],
          [s * a * 0.5, 0.415 + random() * 0.019, 0.141]
        ],
        [0.005, 0.006, 0.0045, 0.00044],
        rgb(0x563f32, 0.845 + random() * 0.49),
        5,
        2
      )
    }
    f.tube(
      [
        [0.114 * s, 0.512, 0.079],
        [0.043 * s, 0.486, 0.075],
        [0, 0.432, 0.105]
      ],
      0.0027,
      draw,
      4
    )
    for (let i = 0; i < 4; i++)
      f.stroke(
        [
          [0.033 * s, 0.511, 0.083 - i * 0.007],
          [0.035 * s, 0.478, 0.061 - i * 0.01],
          [0.044 * s, 0.419, 0.023 - i * 0.006]
        ],
        [0.005, 0.009, 0.006, 0.0004],
        ink,
        5,
        3
      )
  }
  // Straw fibres on a low bamboo crown, tipped forward against the wind.
  const cap = [0, 0.513, 0.093]
  const straw = (v, a) =>
    add(cap, [0.135 * v * cos(a), 0.078 * (1 - v ** 0.73) - 0.022 * v * sin(a), 0.135 * v * sin(a)])
  f.appearance(6)
  f.patch(
    37,
    5,
    (a, b) => ({ p: straw(0.009 + 0.991 * b, a * TAU), c: rgb(hat, 0.758 + 0.44 * b + random() * 0.089) }),
    hat,
    { wrap: true }
  )
  for (let t of [0.273, 0.947, 1])
    f.tube(
      steps(36, (u) => straw(t, u * TAU)),
      t === 1 ? 0.004 : 0.0016,
      t === 1 ? draw : 0x956731,
      5,
      { closed: true }
    )
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24
    f.tube(
      steps(5, (v) => add(straw(0.054 + v * 0.94, a), [0, 0.00065, 0])),
      0.00145,
      rgb(thread, 0.72 + 0.421 * random()),
      4
    )
  }
  f.turn(
    straw(0, 0),
    [
      [-0.009, 0.012],
      [0, 0.009],
      [0.008, 0.005],
      [0.009, 0]
    ],
    dark,
    9
  )
  tag(0.542)
  for (let j = root * 3; j < f.p.length; j += 3) {
    const x = f.n[j],
      z = f.n[j + 2]
    const p = place(f.p.slice(j, j + 3))
    f.p[j] = p[0]
    f.p[j + 1] = p[1]
    f.p[j + 2] = p[2]
    f.n[j] = ca * x + sa * z
    f.n[j + 2] = -sa * x + ca * z
  }
  for (const s of [-1, 1]) {
    const shoulder = place([s * 0.077, 0.423, 0.056])
    const elbow = s === 1 ? [1.039, 0.624, 0.099] : [0.713, 0.646, 0.113]
    const t = s === 1 ? -0.221 : -0.34
    const hand = blade(t),
      fore = (j) => lerp(elbow, hand, j)
    f.appearance(2)
    f.ball(shoulder, [0.042, 0.037, 0.045], pond, 11, 7)
    tag(0.542)
    const arm = [
      shoulder,
      lerp(shoulder, elbow, 0.36),
      lerp(shoulder, elbow, 0.763),
      elbow,
      fore(0.26),
      fore(0.48),
      fore(0.677),
      fore(0.746)
    ]
    const n = 12
    f.tube(arm, [0.037, 0.047, 0.052, 0.054, 0.048, 0.046, 0.04, 0.036], pond, n, {
      paint: (a, b) => rgb(pond, 0.879 + 0.118 * sin(a * 31 + b * 3))
    })
    for (let i = 0; i < arm.length; i++) {
      const amt = 0.542 + (-t / 0.31 - 0.542) * clamp((i - 1) / 6)
      for (let j = 0; j <= n; j++) weights[k++] = amt
    }
    f.rod(fore(0.72), fore(0.814), 0.041, 0.039, dark, 12, true)
    f.rod(fore(0.685), fore(0.723), 0.042, 0.042, thread, 12)
    f.rod(fore(0.789), hand, 0.024, 0.017, skin, 11)
    tag(-t / 0.31)
    f.appearance(5).ball(hand, [0.021, 0.021, 0.019], skin, 9, 7)
    for (let i = 0; i < 4; i++) {
      f.ball(
        add(blade(t + (i - 1.45) * 0.009), [-0.009 * s, 0.005, 0.011]),
        [0.013, 0.0055, 0.008],
        skin,
        7,
        5
      )
    }
    f.ball(add(hand, [s * 0.018, 0.009, 0.004]), [0.009, 0.015, 0.009], skin, 7, 5)
    tag(2)
  }
  f.appearance(1)
  f.rod(blade(-0.44), blade(0.612), 0.01, 0.014, 0x875331, 9, true)
  f.batten(blade(0.243), blade(0.595), 0.012, 0x472a1e, 0.053, 0.25)
  for (let t of [-0.439, -0.168, 0.181, 0.223])
    f.rod(blade(t), blade(t + 0.021), 0.0155, 0.0155, thread, 8, true)
  tag(2)
  return weights
}

// Nets, cargo and a tied red paper lantern are part of the boat's mesh.
export function cargo(f, variant) {
  const cedar = 0x97512b,
    pine = 0x6e412a,
    reeds = 0xb6874f,
    brass = 0xb5884c,
    ink = 0x412a23
  const r = rng(123 + variant * 15)
  const along = (p, a, b = 0) => add(p, polar(a, 0.113, b))
  for (const s of [-1, 1]) {
    const j = [-0.208, 0.264, s * 0.194]
    f.appearance(1).turn(
      j,
      [
        [0, 0.06],
        [0.018, 0.088],
        [0.172, 0.115],
        [0.189, 0.109],
        [0.177, 0.093],
        [0.141, 0.081]
      ],
      reeds,
      12
    )
    for (let i = 0; i < 5; i++)
      f.tube(
        steps(16, (t) => add(j, polar(t * TAU, 0.092 + 0.006 * i, 0.039 + 0.033 * i))),
        0.006,
        0x77502b,
        4,
        { closed: true }
      )
    for (let i = 0; i < 9; i++)
      f.rod(
        add(j, polar((i * TAU) / 9, 0.078, 0.014)),
        along(j, (i * TAU) / 9, 0.19),
        0.007,
        0.005,
        rgb(pine, 0.66 + 0.67 * r()),
        5
      )
    if (s > 0)
      for (let a = 0; a < 5; a++) f.ball(add(j, polar((TAU * a) / 5, 0.048, 0.187)), 0.038, 0x9b5d25, 6, 4)
  }
  f.appearance(1)
  for (let i = 0; i < 3; i++) {
    const p = [-0.5 - 0.187 * i, 0.333, 0.048 * (i % 2)]
    f.batten(add(p, [0, 0.035, -0.169]), add(p, [0, 0.035, 0.169]), 0.068, cedar, 0.091)
    for (const s of [-1, 1])
      f.batten(add(p, [0, 0.109, 0.117 * s]), add(p, [0.014, 0.109, 0.117 * s]), 0.006, ink, 0.098)
  }
  f.tube(
    steps(83, (t) => [
      0.433 + (0.112 - 0.044 * t) * cos(t * TAU * 6),
      0.274 + t * 0.043,
      -0.103 + 0.091 * sin(t * TAU * 6)
    ]),
    0.011,
    0xb18f62,
    6
  )
  const q = [-1.695, 0.849, 0]
  f.appearance(1)
  f.stroke(
    [
      [-1.502, 0.39, 0.052],
      [-1.538, 0.872, 0.031],
      [-1.566, 1.022, 0.019],
      [-1.754, 1.029, 0.0]
    ],
    0.0135,
    pine,
    7
  )
  f.rod([-1.695, 0.963, 0], [-1.7, 1.036, 0], 0.005, 0.004, ink, 6)
  f.appearance(1, 0.58)
  f.turn(
    q,
    [
      [-0.107, 0.039],
      [-0.09, 0.051],
      [-0.078, 0.048],
      [0.091, 0.046],
      [0.111, 0.042]
    ],
    brass,
    10
  )
  f.appearance(2, 0.03, 2.37)
  f.turn(
    q,
    [
      [-0.09, 0.042, 0xf54d17],
      [-0.067, 0.063, 0xff8531],
      [-0.033, 0.074, 0xffae5b],
      [0.04, 0.074, 0xffbe54],
      [0.077, 0.059, 0xff6631],
      [0.093, 0.042]
    ],
    0xff9e5d,
    13
  )
  f.appearance(1)
  for (let i = 0; i < 8; i++)
    f.stroke(
      [
        add(q, polar((TAU * i) / 8, 0.043, -0.091)),
        add(q, polar((TAU * i) / 8, 0.074, -0.024)),
        add(q, polar((TAU * i) / 8, 0.074, 0.033)),
        add(q, polar((TAU * i) / 8, 0.041, 0.093))
      ],
      0.0028,
      ink,
      4,
      2
    )
  for (let i = 0; i < 7; i++)
    f.rod(
      add(q, polar((TAU * i) / 7, 0.006, -0.101)),
      add(q, polar((TAU * i) / 7, 0.018, -0.21 - 0.044 * r())),
      0.005,
      0.003,
      0x952a17,
      4
    )
}
