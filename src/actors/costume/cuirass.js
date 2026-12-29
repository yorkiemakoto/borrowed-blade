import { PI, TAU, cos, sin, abs, mix, ramp, rgb, blend, add, rng } from '../../core/forge.js'
import { cabochon } from '../../blades/jeweller.js'
import { steps, curve } from '../../core/form.js'
import { profile, border, peak } from './tailor.js'
import { leather, lacquer, chased, metal, cord, enamel, porcelain, band } from './wardrobe.js'

function colours(o) {
  const storm = o.type === 2,
    frost = o.type === 3
  const plate = frost ? 0xe7dcd0 : storm ? 0x243641 : 0x6f211c
  const stripe = frost ? 0xe4b989 : storm ? 0x2f5c62 : 0x903324
  const bronze = frost ? 0x9d663d : storm ? 0x8e5e31 : 0x8a5529
  const rim = frost ? 0xc99c60 : storm ? 0xcc9953 : 0xbd8440
  const lamp = frost ? 0x7b2943 : storm ? 0x334c61 : 0xb13b2b
  return { plate, stripe, bronze, rim, lamp, storm, frost, body: frost ? porcelain : chased }
}
const liner = 0x281e1b
// Three staggered rows sit on a flexible backing below the ribs. The
// return on each lapped edge has a real underside, even from below.
function skirt(f, o, colors) {
  const { plate, stripe, rim, frost, body } = colors
  const field = rng(12483 + o.type)
  const n = 24
  const shell = (a, h, d = 0) => {
    const rise = h - 0.185
    const reach = 0.186 + 0.087 * rise + 0.005 * sin(a * 3 + h * 7)
    const width = 0.144 + 0.171 * rise + 0.005 * cos(3 * a - h * 4)
    return [sin(a) * (reach + d), h, cos(a) * (width + d) + 0.006]
  }
  f.appearance(leather)
  f.patch(60, 11, (u, v) => shell(u * TAU, 0.128 + 0.257 * v, 0.0018 + 0.002 * sin(v * PI)), liner, {
    wrap: true,
    uvScale: [1.56, 0.42]
  })
  for (let row = 0; row < 3; row++) {
    for (let j = 0; j < n; j++) {
      const b = ((j + 0.5 * (row % 2)) / n) * TAU
      const low = 0.141 + 0.053 * row + 0.009 * sin(b * 2 - 0.37) + 0.003 * cos(4 * b + 0.19)
      const width = TAU / n
      const section = (u, v, k = 0) => {
        const a = b + (u - 0.5) * width * 1.077 + 0.022 * (v - 0.5)
        const x = abs(2 * u - 1)
        const scallop = (0.0087 * x ** 3 + 0.00131 * cos(u * TAU * 2.0)) * (1 - v)
        const y = low + v * 0.081 + scallop + 0.006 * (u - 0.5) * sin(b * 3)
        const flare = 0.009 * (1 - v) + 0.0046 * sin(u * PI) + 0.00171 * sin(v * PI)
        return shell(a, y, k + flare + 0.0043 * (1 - u) + row * 0.00263)
      }
      const tone = rgb(row % 2 === 1 ? stripe : plate, 0.817 + 0.18 * field())
      f.appearance(body, frost ? 0.176 : 0.591)
      f.patch(
        7,
        6,
        (u, v) => ({
          p: section(u, v),
          uv: [u * 0.589 + 0.019 * (j % 2), v * 1.33],
          c: rgb(tone, 0.683 + 0.336 * peak(v - 0.216, 0.267) - 0.153 * v)
        }),
        tone
      )
      f.appearance(metal, 0.797)
      f.patch(7, 1, (u, v) => section(u, 0.003, -0.0046 * v), rim)
      f.patch(1, 5, (u, v) => section(0.994, v, -0.0046 * u), 0x673f2b)
      border(f, (u) => section(u, 0.039, 0.00082), 0.001386, o.gold, 7, 4)
      const eye = (q, t, h = 0) => section(q, t, 0.00116 + h)
      if (row !== 2 || sin(b) < -0.22) {
        f.appearance(metal, 0.781)
        const stud = eye(0.241, 0.294)
        f.ball(stud, 0.00422, rim, 7, 5)
        f.ball(eye(0.241, 0.294, 0.00271), 0.00277, 0xe2b464, 6, 4)
        const x = 0.659
        for (const t of [0.242, 0.62]) {
          f.appearance(metal, 0.791)
          f.ball(eye(x, t), 0.00441, 0x77482a, 6, 4)
          f.appearance(leather)
          f.ball(eye(x, t, 0.00187), 0.00368, 0x20141a, 6, 4)
        }
        f.appearance(cord)
        const s = eye(x, 0.242),
          t = eye(x, 0.62)
        const thread = curve(
          [s, eye(x - 0.057, 0.268, 0.0054), eye(x + 0.036, 0.392, 0.0057), eye(x, 0.591, 0.00465), t],
          2
        )
        f.tube(thread, 0.00236, rgb(o.scarf, 0.76 + 0.241 * field()), 5, { width: 0.251, scale: 12 })
      }
    }
  }
}
function plateSurface(sign) {
  return (u, v, d = 0) => {
    const angle = u * 1.61
    const side = sin(angle),
      front = cos(angle)
    const a = ramp(0.016, 0.58, u)
    const low = 0.252 + 0.064 * a - 0.024 * ramp(0.611, 1, u)
    const top = 0.418 + 0.048 * a - 0.013 * side ** 5 + 0.006 * sin(u * PI * 2.1)
    const h = mix(low, top, v) + 0.004 * sin(PI * u) * sin(PI * v)
    const ridge = 0.007 * sin(PI * v) + 0.004 * peak(v - 0.477, 0.289)
    const edge = 0.0037 * peak(v - 0.018, 0.066) + 0.0023 * peak(v - 0.98, 0.07)
    const x = 0.213 + 0.009 * v + 0.007 * side * front
    const reach = 0.188 + 0.004 * v - 0.01 * v ** 4
    return [sign * side * (x + d + ridge + edge), h, front * (reach + d + ridge + edge) + 0.003]
  }
}

// The face of a thin inlay is a strip with its own central ridge, a
// rolled edge either side and an undercut. The silhouette sits above
// the underlying armour, never terminating inside a neighbouring fold.
function raised(f, shape, material, tone, rim, factor = 1) {
  f.appearance(material, material === porcelain ? 0.131 : 0.727)
  f.patch(
    27,
    7,
    (u, v, i) => {
      const k = abs(2 * v - 1)
      return {
        p: shape(u, v, (0.00047 + 0.0039 * (1 - k) + 0.00137 * (1 - k) ** 7) * factor),
        c: rgb(tone, 0.741 + 0.244 * (1 - k) + 0.3 * k ** 7),
        uv: [u * 1.53, 0.139 + v * 0.59]
      }
    },
    tone
  )
  f.appearance(metal, 0.84)
  for (const v of [0, 1]) {
    const rail = steps(27, (u) => shape(u, v, 0.0007))
    f.tube(rail, [0.00046, 0.00118 * factor, 0.00152 * factor, 0.00107 * factor, 0.00042], rim, 5)
  }
}

function wings(f, o, c) {
  const { stripe, bronze, plate, body, rim, frost } = c
  for (const s of [-1, 1]) {
    const cover = plateSurface(s)
    f.appearance(body, frost ? 0.174 : 0.561)
    f.patch(
      42,
      18,
      (u, v) => {
        const shade = 0.764 + 0.191 * peak(v - 0.51, 0.376) + 0.039 * cos(39 * u)
        return { p: cover(u, v), c: rgb(plate, shade), uv: [u * 2.14, v * 1.284] }
      },
      plate
    )
    f.appearance(leather, 0.104)
    f.patch(36, 10, (u, v) => cover(u, v, -0.012), liner)
    f.appearance(metal, 0.78)
    for (const t of [0, 1]) {
      f.patch(43, 3, (u, v) => cover(u, t, -v * 0.012), bronze)
      const rail = (v) => border(f, (u) => cover(u, v, 0.00161), t ? 0.00283 : 0.00232, rim, 43, 6)
      rail(t)
      rail(t ? 0.953 : 0.057)
    }
    f.patch(1, 17, (u, v) => cover(1, v, -0.009 * u), bronze)
    f.appearance(band, 0.357)
    f.patch(
      34,
      6,
      (u, v) => ({ p: cover(u, 0.702 + 0.221 * v, 0.00271 + 0.00104 * sin(PI * v)), uv: [u * 1.83, v] }),
      frost ? 0x7a3b4d : o.dark
    )
    f.appearance(metal, 0.866)
    border(f, (u) => cover(u, 0.693, 0.00284), 0.00193, rim, 41, 5)
    // The raised upper flange closes on the collar and sweeps under
    // the shoulder, rolling over the return even on the inside edge.
    for (let j = 0; j < 8; j++) {
      const t = 0.162 + 0.098 * j,
        p = cover(t, 0.805, 0.00477)
      f.appearance(metal, 0.854)
      f.ball(p, 0.0042, bronze, 10, 6)
      f.ball(cover(t, 0.805, 0.00769), 0.00299, o.glint, 7, 4)
    }
    if (c.storm) {
      for (let row = 0; row < 2; row++) {
        const band = 0.188 + row * 0.286
        const shape = (u, v, h) => {
          const t = 0.139 + 0.762 * u
          const zig = (0.5 - abs(((u * 4.0) % 1) - 0.5)) * 0.173
          return cover(t, band + 0.095 * v + 0.052 * sin(u * PI) + zig, 0.005 + h + v * 0.001)
        }
        raised(f, shape, enamel, row === 0 ? 0x273047 : 0x35617a, rim, 1.29)
      }
      f.appearance(metal, 0.774)
      for (let j = 0; j < 4; j++) {
        const t = 0.264 + 0.184 * j
        const p = steps(9, (u) => cover(t + 0.074 * (0.5 - u), 0.249 + 0.329 * u, 0.00737))
        f.tube(p, [0.00234, 0.00513, 0.00229, 0.00061], o.gold, 5)
      }
    } else {
      for (let j = 0; j < 4; j++) {
        const phase = 0.198 * j - 0.016
        const leaf = (u, v, h = 0) => {
          const k = 0.063 + (0.783 - j * 0.078) * u
          const center = 0.145 + 0.117 * j + 0.156 * u + 0.087 * sin(u * PI + phase) + 0.123 * u ** 5
          const w = (0.014 + 0.088 * sin(PI * u) ** 0.943) * (1 - 0.859 * u ** 7)
          const offset = 0.0051 + 0.00187 * (3 - j) + 0.0035 * sin(PI * u)
          return cover(k, center + w * (2 * v - 1), offset + h)
        }
        const tint = frost ? (j % 2 ? 0xe0caa9 : 0xf0eee4) : j % 2 ? 0x602423 : stripe
        raised(f, leaf, body, tint, j % 2 ? rim : o.gold, 1.04)
        f.appearance(metal, 0.798)
        border(f, (u) => leaf(u, 0.5, 0.0058), 0.00091, j % 2 ? bronze : rim, 29, 5)
        for (let x = 0; x < 5; x++) {
          const t = 0.226 + x * 0.117
          const vane = steps(5, (v) => leaf(t + 0.044 * v, 0.488 - 0.391 * v, 0.00521 - 0.00323 * v))
          f.tube(vane, [0.00108, 0.00065, 0.00013], o.gold, 4)
        }
      }
    }
    // The rear yoke joins the cuirass beneath both articulated pauldrons.
    const back = (u, v, h = 0) => {
      const alpha = u * 1.531
      const h0 = 0.291 - 0.057 * sin(alpha) ** 1.42
      const h1 = 0.451 + 0.023 * sin(2 * alpha)
      const a = 0.218 + 0.008 * sin(v * PI) + h
      const z = 0.159 + 0.013 * sin(PI * v) + h
      return [s * a * cos(alpha), mix(h0, h1, v), -0.003 - z * sin(alpha)]
    }
    f.appearance(body, frost ? 0.104 : 0.529)
    f.patch(32, 15, (u, v) => ({ p: back(u, v), uv: [u * 1.814, v * 1.092] }), rgb(plate, 0.811))
    f.appearance(metal, 0.814)
    for (const t of [0.021, 0.093, 0.928, 0.987]) border(f, (u) => back(u, t, 0.00163), 0.00279, rim, 32, 5)
    f.appearance(leather)
    f.patch(6, 18, (u, v) => back(0.49 + 0.124 * u - 0.131 * v, v, 0.005 + 0.003 * sin(u * PI)), o.ink)
    f.appearance(cord)
    for (const t of [0.491, 0.613]) border(f, (v) => back(t - 0.131 * v, v, 0.0058), 0.00184, rim, 23, 6)
    f.appearance(metal, 0.828)
    for (let i = 0; i < 6; i++) {
      const v = (i + 0.5) / 6
      f.ball(back(0.553 - 0.131 * v, v, 0.008), 0.00448, o.gold, 7, 4)
    }
  }
}
export function cuirass(f, o) {
  const c = colours(o)
  skirt(f, o, c)
  wings(f, o, c)
  heart(f, o, c)
}
// Recessed bronze mirror surrounded by three individually chased bezels.
// The colours echo the weapon's gem, while the relief is cut for each
// fighter: curved quills, the thunder trigrams or plum blossoms.
function heart(f, o, c) {
  const { plate, stripe, rim, bronze, storm, frost } = c
  const at = (angle, r, h = 0) => [cos(angle) * r, 0.348 + sin(angle) * r, 0.205 + h]
  const contour = (a, s = 1) =>
    storm
      ? 0.942 / cos(((a + PI / 8) % (PI / 4)) - PI / 8)
      : frost
        ? 1 + s * 0.046 * cos(5 * a - PI * 0.5)
        : 1 + s * 0.022 * cos(11 * a)
  const n = storm ? 64 : frost ? 90 : 88
  const rimPoint = (a, r, d = 0, k = 1) => at(a, r * contour(a, k), d)
  const borderAt = (r, d, w, col, k = 1) => {
    f.tube(
      steps(n, (t) => rimPoint(t * TAU, r, d, k)),
      w,
      col,
      7,
      { closed: true }
    )
  }
  const rimSection = profile([
    [0.065, -0.018],
    [0.079, -0.016],
    [0.084, -0.008],
    [0.083, -0.002],
    [0.079, 0.0045],
    [0.073, 0.0087],
    [0.066, 0.012],
    [0.06, 0.0115],
    [0.054, 0.014],
    [0.051, 0.017],
    [0.049, 0.013]
  ])
  f.appearance(metal, 0.871)
  f.patch(
    n,
    23,
    (u, v) => {
      const a = u * TAU,
        [r, h] = rimSection(v)
      return {
        p: rimPoint(a, r, h),
        c: blend(bronze, rim, 0.42 + 0.274 * sin(14 * v) - 0.071 * cos(21 * a)),
        uv: [u * 1.637, v * 0.127]
      }
    },
    rim,
    { wrap: true }
  )
  borderAt(0.081, 0.003, 0.00237, o.gold)
  borderAt(0.0724, 0.0095, 0.00159, bronze)
  borderAt(0.0533, 0.0153, 0.00276, rim)
  borderAt(0.0496, 0.0169, 0.00102, o.glint)
  const under = frost ? 0x5b2739 : storm ? 0x162839 : 0x40151c
  f.appearance(chased, 0.479)
  f.patch(
    n,
    6,
    (u, v) => ({
      p: rimPoint(u * TAU, 0.0551 * v, 0.0126 + 0.00257 * (1 - v * v)),
      uv: [0.5 + 0.5 * v * cos(u * TAU), 0.5 + 0.5 * v * sin(u * TAU)]
    }),
    under,
    { wrap: true }
  )
  f.appearance(enamel, 0.529)
  f.patch(
    n,
    5,
    (u, v) => rimPoint(u * TAU, 0.059 + v * 0.0114, 0.0121 + 0.00164 * sin(v * PI)),
    frost ? 0x91414c : storm ? 0x21414a : 0x721f17,
    { wrap: true }
  )
  f.appearance(metal, 0.81)
  for (const [r, h] of [
    [0.059, 0.01267],
    [0.0706, 0.012]
  ])
    borderAt(r, h, 0.00161, rim)
  const count = storm ? 8 : frost ? 10 : 11
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) * TAU) / count
    const p = rimPoint(a, 0.064, 0.01382)
    f.appearance(metal, 0.884)
    f.ball(p, [0.00421, 0.00421, 0.00261], bronze, 12, 7)
    f.ball(add(p, [0, 0, 0.00191]), [0.00272, 0.00272, 0.00203], o.glint, 11, 7)
    const path = steps(11, (u) =>
      rimPoint(a + ((0.161 + u * 0.668) * TAU) / count, 0.064 + 0.00313 * sin(TAU * u), 0.01432)
    )
    f.tube(path, [0.000182, 0.00137, 0.00089, 0.000177], rim, 7)
    f.appearance(metal, 0.798)
    const seal = rimPoint(a, 0.076, 0.0064)
    f.ball(seal, [0.00281, 0.00281, 0.00214], rim, 8, 5)
  }
  if (storm) {
    for (let i = 0; i < 8; i++) {
      const a = ((0.5 + i) * TAU) / 8
      const data = [7, 6, 5, 4, 0, 1, 2, 3][i]
      f.appearance(metal, 0.894)
      for (let j = 0; j < 3; j++) {
        const size = 0.0124 - 0.0019 * j
        const r = 0.0411 - 0.00484 * j
        const pt = (u) => add(at(a, r, 0.0162), [-sin(a) * u * size, cos(a) * u * size, 0])
        if (data & (1 << j)) f.batten(pt(-1), pt(1), 0.00143, o.glint, 0.00106, 0.31, [0, 0, 1])
        else for (let s of [-1, 1]) f.batten(pt(s * 0.151), pt(s), 0.00143, rim, 0.00106, 0.31, [0, 0, 1])
      }
      f.batten(
        at(a + PI / 8, 0.0302, 0.0164),
        at(a + PI / 8, 0.0433, 0.0149),
        0.0011,
        rim,
        0.0016,
        0.14,
        [0, 0, 1]
      )
    }
    borderAt(0.0278, 0.0164, 0.00179, rim)
    cabochon(f, at(0, 0, 0.017), [0.0218, 0.0236, 0.0122], 0xfb9e29, {
      cut: true,
      sides: 8,
      rim,
      claws: 4,
      weight: 0.087
    })
  } else if (frost) {
    for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5 + PI * 0.5
      const petal = (u, v, h = 0) => {
        const x = u * 2 - 1
        const r = 0.011 + 0.0317 * v - 0.00613 * x * x * v + 0.00184 * cos(PI * x * 1.71) * v ** 3
        const b = x * (0.266 + 0.31 * sin(v * PI))
        return at(a + b, r, 0.01561 + 0.0091 * sin(PI * v) ** 0.676 * (1 - x * x) + h)
      }
      f.appearance(porcelain, 0.127)
      f.patch(11, 13, (u, v) => ({ p: petal(u, v), c: blend(0xb16c6b, 0xf2edda, v ** 0.527) }), plate)
      f.appearance(metal, 0.827)
      for (const x of [0, 1]) border(f, (t) => petal(x, t, 0.00062), 0.00109, o.gold, 13, 5)
      border(f, (t) => petal(t, 1, 0.00051), 0.00132, rim, 11, 5)
      for (let j = 0; j < 3; j++) {
        const p = petal(0.266 + 0.234 * j, 0.531 + 0.078 * cos(j + 0.72), 0.00411)
        f.rod(at(a, 0.009, 0.023), p, 0.00072, 0.00047, o.gold, 5)
        f.ball(p, 0.00159, o.glint, 9, 6)
      }
    }
    cabochon(f, at(0, 0, 0.0246), [0.0146, 0.0156, 0.0091], 0xeb2254, { rim, claws: 5, weight: 0.052 })
  } else {
    for (let k = 0; k < 11; k++) {
      const a = (k * TAU) / 11
      const feather = (u, v, h = 0) => {
        const z = v * 2 - 1
        const arrow = 0.231 * sin(u * PI) ** 0.72 + 0.017
        const angle = a + 0.481 * u - 0.161 * sin(PI * u) + z * arrow
        const r = 0.021 + u * 0.0253
        return at(angle, r, 0.0151 + 0.004 * sin(u * PI) + h)
      }
      raised(f, feather, k % 2 ? metal : lacquer, k % 2 ? rim : stripe, o.gold, 0.646)
    }
    cabochon(f, at(0, 0, 0.0196), [0.0226, 0.0217, 0.0135], 0xf16319, { rim, claws: 6, weight: 0.09 })
  }
}
