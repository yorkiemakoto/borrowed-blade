import { PI, TAU, cos, sin, abs, max, mix, unit, cross, sub, ramp, clamp, rgb, blend } from '../core/forge.js'
import { curve } from '../core/form.js'
import { metal, steel, jade, lacquer, enamel } from '../actors/costume/wardrobe.js'
import { border } from '../actors/costume/tailor.js'
import { inlaid } from '../core/inlay.js'

export const arrow = 0.851
// The original blades remain identifiable when they change hands. Only
// the light in the double fuller and in the fittings takes on a new hue.
export const schools = [
  {
    name: '回澜',
    tone: 0x16414b,
    stripe: 0x217466,
    bronze: 0x995b2a,
    metal: 0xd6a258,
    bright: 0xffdb98,
    guard: 0x257369,
    cord: 0x1e9382,
    gem: 0x41e6c8,
    depth: 0.014,
    span: 0.143
  },
  {
    name: '流火',
    tone: 0x63191a,
    stripe: 0xbd3020,
    bronze: 0x89391f,
    metal: 0xcb8548,
    bright: 0xffd681,
    guard: 0xaf351e,
    cord: 0xcf3219,
    gem: 0xff7326,
    depth: 0.0159,
    span: 0.165
  },
  {
    name: '奔雷',
    tone: 0x10243c,
    stripe: 0x285376,
    bronze: 0x785034,
    metal: 0xc1985c,
    bright: 0xffde99,
    guard: 0x2a6275,
    cord: 0xc98930,
    gem: 0x4abcd1,
    depth: 0.0179,
    span: 0.141
  },
  {
    name: '折梅',
    tone: 0x5f1f38,
    stripe: 0x993457,
    bronze: 0x9f693b,
    metal: 0xdabc89,
    bright: 0xffe7b7,
    guard: 0xeee4d5,
    cord: 0xe94f78,
    gem: 0xed3867,
    depth: 0.0133,
    span: 0.158
  }
]
// Distance from the point, and half-width, in millimetres. The second
// weapon broadens below the tip. The third has a pair of angular steps.
const widths = [
  [
    [0, 0],
    [79, 22],
    [136, 27],
    [211, 29],
    [316, 28],
    [407, 30],
    [511, 33],
    [620, 37],
    [712, 39],
    [769, 42],
    [807, 45],
    [851, 43]
  ],
  [
    [0, 0],
    [41, 14],
    [93, 26],
    [166, 36],
    [203, 37],
    [296, 34],
    [378, 32],
    [497, 34],
    [558, 37],
    [660, 40],
    [717, 45],
    [763, 48],
    [799, 45],
    [838, 48],
    [851, 45]
  ],
  [
    [0, 0],
    [47, 23],
    [86, 39],
    [106, 43],
    [124, 44],
    [295, 45],
    [373, 44],
    [457, 43],
    [544, 46],
    [678, 50],
    [751, 51],
    [783, 59],
    [799, 59],
    [819, 52],
    [851, 53]
  ],
  [
    [0, 0],
    [54, 10],
    [112, 17],
    [198, 23],
    [301, 27],
    [465, 30],
    [588, 34],
    [684, 37],
    [723, 40],
    [784, 45],
    [805, 44],
    [851, 42]
  ]
]
function breadth(type, t) {
  const rows = widths[type]
  const d = clamp(t / arrow) * 851
  let i = 1
  while (rows[i][0] < d && i < rows.length - 1) i++
  const a = rows[i - 1],
    b = rows[i]
  const q = (d - a[0]) / (b[0] - a[0])
  if (type === 2) return mix(a[1], b[1], q) * 0.001
  const before = rows[max(0, i - 2)],
    after = rows[Math.min(rows.length - 1, i + 1)]
  const h = b[0] - a[0]
  const m0 = ((b[1] - before[1]) / (b[0] - before[0])) * h
  const m1 = ((after[1] - a[1]) / (after[0] - a[0])) * h
  return (mix(a[1], b[1], q * q * (3 - 2 * q)) + (1 - q) * q * ((1 - q) * m0 - q * m1)) * 0.001
}
export function grind(type, d) {
  const w = breadth(type, d)
  const full = ramp(0.438, 0.563, d)
  const g = ramp(0.461, 0.571, d) * (1 - ramp(0.699, 0.766, d))
  const h = schools[type].depth * (0.266 * ramp(0, 0.117, d) + 0.493 * ramp(0.0, 0.264, d) + 0.241 * full)
  // Flatten a short length of the channel to take an inset tablet. The
  // channel rolls into the rear tang just before the shoulder of the guard.
  const bed = mix(w * 0.067, 0.0156, g)
  const grove = bed + w * 0.048
  const rail = grove + w * 0.061
  const spine = mix(w * 0.368, rail + 0.00367, g)
  const bevel = w * 0.822
  return { w, h, bed, grove, rail, spine, bevel, g }
}
function contour(type, d) {
  const { w, h, bed, grove, rail, spine, bevel } = grind(type, d)
  return [
    [0, 0.877 * h],
    [bed, 0.877 * h],
    [grove, h * 0.938],
    [rail, 1.056 * h],
    [spine, 1.033 * h],
    [spine + w * 0.032, h * 0.941],
    [bevel, 0.342 * h],
    [w * 0.866, 0.269 * h],
    [w * 0.983, 0.053 * h],
    [w, 0]
  ]
}
export function bladeDepth(type, d, width) {
  const y = abs(width)
  const rows = contour(type, d)
  for (let i = 1; i < rows.length; i++) {
    const [a, z] = rows[i - 1],
      [b, w] = rows[i]
    if (y <= b) return mix(z, w, clamp((y - a) / max(0.000001, b - a)))
  }
  return 0
}
function bevels(f, type, rows) {
  const c = schools[type]
  const edge = type === 3 ? 0xc4d7e7 : 0xbbc9d4
  const spine = type === 1 ? 0xbe8852 : type === 2 ? 0x9ab5bc : 0xaec9ce
  const bed = type === 3 ? 0x3f3646 : 0x22303c
  const ground = [
    [steel, 0.674, 0.016, bed],
    [jade, 0.181, 1.91, 0xffffff],
    [steel, 0.943, 0.056, 0x456476],
    [steel, 0.958, 0.038, spine],
    [steel, 0.973, 0.013, 0x4c6573],
    [steel, 0.912, 0.102, edge],
    [steel, 0.958, 0.031, 0x72818b],
    [steel, 0.871, 0.324, 0xe4fafb],
    [steel, 0.867, 0.851, 0xf6ffff]
  ]
  for (const s of [-1, 1])
    for (const face of [-1, 1]) {
      for (let i = 0; i < ground.length; i++) {
        const [finish, m, e, tone] = ground[i]
        const width = rows.length - 1
        const albedo = finish === steel && s < 0 ? rgb(tone, 0.818) : tone
        const row = (k, u) => {
          const { d, profile } = rows[k]
          const [x, z] = profile[i],
            [y, w] = profile[i + 1]
          return [-d, mix(x, y, u) * s, mix(z, w, u) * face]
        }
        f.appearance(finish, m, e)
        f.patch(
          1,
          width,
          (u, v, j, k) => {
            const p = row(k, u)
            const across = sub(row(max(k, 1), 1), row(max(k, 1), 0))
            const along = sub(row(Math.min(width, k + 1), u), row(max(k - 1, 0), u))
            const n = unit(cross(along, across))
            const tint = i === 0 ? blend(c.tone, bed, 0.341 + 0.42 * (1 - v)) : albedo
            const { profile } = rows[max(1, k)]
            const span = profile.at(-1)[0]
            const distance = mix(profile[i][0], profile[i + 1][0], u)
            return { p, n, uv: finish === steel ? [type, (s * distance) / span] : [p[0], p[1]], c: tint }
          },
          albedo
        )
      }
    }
}
function nameplate(f, type, face) {
  const { metal: gold, bright, bronze, name } = schools[type]
  const table = 0.877 * schools[type].depth
  const pointAt = (d, w, h = 0) => [-d, w * face, face * (table + h)]
  const tablet = type === 3 ? 0x41202e : type === 1 ? 0x4a1c22 : 0x0e2431
  // The script is oriented with the tip pointing downwards. Its side
  // is reversed on the far face so the mark reads in both directions.
  const plaque = (u, v, h = 0) => {
    const l = abs(u * 2 - 1)
    const x = (u * 2 - 1) * 0.01481
    const n = type === 2 ? 0.00772 * l : 0.00879 * l * l
    const d = mix(0.559 + n, 0.703 - n, v)
    return pointAt(d, x, 0.00069 + 0.000279 * (1 - l ** 9) + h)
  }
  f.appearance(lacquer, 0.521)
  f.patch(16, 5, (u, v) => plaque(u, v), tablet, { uvScale: [0.034, 0.137] })
  f.appearance(metal, 0.899)
  for (const side of [0, 1]) {
    const s = side === 0 ? -1 : 1
    border(f, (t) => plaque(side, t, 0.00018), [0.00071, 0.000623, 0.00071], gold, 16, 6)
    border(f, (t) => plaque(t, side, 0.00021), [0.00053, 0.00116, 0.00052], gold, 16, 6)
    f.closework(1, () => {
      border(f, (t) => plaque(0.5 + s * 0.43, 0.023 + t * 0.953, 0.00011), 0.000261, bronze, 10, 4)
      for (let i = 0; i < 11; i++) {
        const a = (i + 0.5) / 11
        f.ball(plaque(side, 0.08 + 0.84 * a, 0.00061), 0.000481, bright, 5, 3)
      }
    })
  }
  for (let k = 0; k < 2; k++) {
    const d = 0.651 - k * 0.0341
    const frame = (x, y, h) => pointAt(d + y, x, 0.00107 + h)
    inlaid(f, name[k], frame, 0.02257, bright, 0.19)
  }
  f.closework(1, () => {
    f.appearance(metal, 0.824, 0.173)
    for (let j of [-1, 1]) {
      const centre = j > 0 ? 0.683 : 0.585
      const at = (u, t, h = 0) => {
        const a = TAU * u + PI * 0.25
        return pointAt(centre + 0.0111 * t * sin(a), 0.00917 * t * cos(a), 0.00132 + h)
      }
      for (let k = 0; k < 4; k++) {
        const p = (k + 0.5) * 0.25
        const a = at(k * 0.25 + 0.03, 0.971),
          b = at(k * 0.25 + 0.22, 0.971)
        f.rod(a, b, 0.00051, 0.00051, gold, 5)
        f.rod(at(p, 0.663), at(p, 0.36), 0.000914, 0.000256, gold, 6)
      }
      f.appearance(jade, 0.221, 1.154)
      f.ball(pointAt(centre, 0, 0.00133), [0.00173, 0.00173, 0.00078], 0xffffff, 9, 6)
      f.appearance(metal, 0.831, 0.161)
    }
  })
}

function vein(f, type, face, sign) {
  const { bright, bronze, metal: gold } = schools[type]
  const at = (d, q, h = 0.00048) => {
    const { w, spine, bevel } = grind(type, d)
    const y = mix(spine + w * 0.032, bevel, q)
    return [-d, y * sign, (bladeDepth(type, d, y) + h) * face]
  }
  const line = (rows, r, dye, t, glow = 0, straight = false) => {
    const data = rows.map(([d, q]) => [d, 0.018 * q, 0])
    const path = straight ? data : curve(data, 4)
    f.appearance(t, t === jade ? 0.166 : 0.827, glow)
    f.tube(
      path.map(([d, q]) => at(d, q / 0.018)),
      r,
      dye,
      5
    )
  }
  f.closework(1, () => {
    f.appearance(metal, 0.776, 0.114)
    border(f, (t) => at(0.115 + 0.323 * t, 0.164), [0.00011, 0.000521, 0.00031, 0.000087], bronze, 24, 5)
    if (type === 2) {
      for (let i = 0; i < 4; i++) {
        const o = i * 0.0735
        const row = [
          [0.401 - o, 0.823],
          [0.39 - o, 0.287],
          [0.358 - o, 0.287],
          [0.365 - o, 0.663],
          [0.38 - o, 0.663],
          [0.378 - o, 0.46]
        ]
        line(row, 0.000871, i % 2 === 0 ? gold : 0xbcd2d4, metal, 0.114, true)
        line(
          [
            [0.39 - o, 0.773],
            [0.346 - o, 0.773],
            [0.336 - o, 0.459]
          ],
          0.000443,
          0xffffff,
          jade,
          0.731,
          true
        )
      }
    } else if (type === 0) {
      for (let i = 0; i < 4; i++) {
        const d = 0.404 - 0.071 * i
        line(
          [
            [d, 0.234],
            [d - 0.017, 0.644],
            [d - 0.042, 0.814],
            [d - 0.052, 0.643],
            [d - 0.039, 0.447],
            [d - 0.033, 0.581]
          ],
          [0.00019, 0.00116, 0.00079, 0.00011],
          gold,
          metal,
          0.079
        )
        line(
          [
            [d - 0.026, 0.223],
            [d - 0.057, 0.311],
            [d - 0.081, 0.746]
          ],
          [0.00013, 0.000771, 0.00007],
          0xffffff,
          jade,
          0.577
        )
      }
    } else if (type === 1) {
      for (let i = 0; i < 9; i++) {
        const d = 0.436 - 0.032 * i
        line(
          [
            [d, 0.161],
            [d - 0.021, 0.262],
            [d - 0.034, 0.59],
            [d - 0.049, 0.817]
          ],
          [0.00026, 0.00091, 0.000619, 0.000059],
          i % 2 === 0 ? gold : bright,
          metal,
          0.17
        )
        if (i % 2 === 1)
          line(
            [
              [d - 0.009, 0.212],
              [d - 0.033, 0.321],
              [d - 0.049, 0.631]
            ],
            [0.00014, 0.00076, 0.00017],
            0xffffff,
            jade,
            0.716
          )
      }
    } else {
      line(
        [
          [0.433, 0.47],
          [0.381, 0.631],
          [0.364, 0.487],
          [0.31, 0.516],
          [0.274, 0.29],
          [0.224, 0.438],
          [0.139, 0.227]
        ],
        [0.00033, 0.00084, 0.000631, 0.00014],
        bronze,
        metal,
        0.142
      )
      for (let i = 0; i < 6; i++) {
        const d = 0.416 - i * 0.0427
        const v = 0.377 + 0.142 * sin(5.79 * i)
        const weight = i % 3 ? 1 : 0.783
        line(
          [
            [d + 0.0121, 0.244],
            [d + 0.00141, 0.514],
            [d - 0.011, 0.74]
          ],
          [0.00018, 0.00059, 0.00017],
          bright,
          metal,
          0.116
        )
        f.appearance(enamel, 0.264, 0.082)
        for (let k = 0; k < 5; k++) {
          const a = (TAU * k) / 5 + 0.222
          const p = at(d + 0.00182 * cos(a) * weight, v + 0.117 * sin(a) * weight, 0.00063)
          f.ball(p, [0.00111 * weight, 0.00124 * weight, 0.00062], 0xae3656, 6, 4)
        }
        f.appearance(metal, 0.82, 0.407)
        f.ball(at(d, v, 0.000873), 0.00071, bright, 6, 4)
      }
    }
  })
  f.closework(2, () => {
    f.appearance(metal, 0.827, 0.191)
    border(f, (t) => at(0.473 + t * 0.313, 0.289, 0.00041), [0.00009, 0.00066, 0.00073, 0.00114], gold, 28, 5)
    border(f, (t) => at(0.649 + t * 0.136, 0.687, 0.00046), [0.000089, 0.000571, 0.00097], bright, 18, 5)
  })
}

export function forgeBlade(f, type) {
  const stations = widths[type].map((row) => row[0])
  for (let d = 11; d < 851; d += 17) if (stations.every((x) => abs(x - d) > 4)) stations.push(d)
  const rows = stations
    .sort((a, b) => a - b)
    .map((mm) => ({ d: mm * 0.001, profile: contour(type, mm * 0.001) }))
  bevels(f, type, rows)
  for (const face of [-1, 1]) {
    nameplate(f, type, face)
    for (const sign of [-1, 1]) vein(f, type, face, sign)
    f.appearance(jade, 0.174, 1.477)
    f.patch(
      4,
      39,
      (u, v) => {
        const d = 0.055 + 0.501 * v
        const { h } = grind(type, d)
        const w = 0.00124 * sin(PI * v) ** 0.78 * (0.477 + 0.654 * v)
        return [-d, w * (2 * u - 1), face * (h * 0.877 + 0.000387)]
      },
      0xffffff,
      { uvScale: [0.004, 0.51] }
    )
  }
}
