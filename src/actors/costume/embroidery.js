import * as T from 'three'
import { TAU, PI, cos, sin } from '../../core/forge.js'

// Textile plates made with paths instead of a font. Red is gilt cord, green
// is the glint of a raised stitch, blue is dyed yarn. A single sampler carries
// four woven designs, repeated locally in the garment's own UV coordinates.
export function threads() {
  const c = document.createElement('canvas')
  c.width = c.height = 2048
  const g = c.getContext('2d', { alpha: false })
  g.fillStyle = 'black'
  g.fillRect(0, 0, c.width, c.height)
  g.lineCap = 'round'
  g.lineJoin = 'round'
  const gold = '#ff5511',
    fine = '#ffcb09',
    silk = '#1309ee',
    shade = '#5a2313'
  function place(x, y, a, s, fn) {
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.scale(s, s)
    fn()
    g.restore()
  }
  function stroke(d, w = 5, col = gold, fill = false) {
    const path = new Path2D(d)
    g.lineWidth = w
    g.strokeStyle = col
    g.fillStyle = col
    if (fill) g.fill(path)
    else g.stroke(path)
  }
  function ring(d, w, col = gold, x = 0, y = 0) {
    g.strokeStyle = col
    g.lineWidth = w
    g.beginPath()
    g.arc(x, y, d, 0, TAU)
    g.stroke()
  }
  function curl(s = gold) {
    stroke(
      'M-122 62 C-8 54 -74 -79 38 -72 C155 -59 101 82 28 49 C-26 25 14 -45 52 -24 C71 -11 57 16 42 8',
      10,
      s
    )
    stroke('M-138 41 Q-93 37 -83 -7 C-73 -59 -31 -106 22 -97 M104 33 Q52 112 -39 66', 4, s)
    stroke('M-41 -40 Q-90 -53 -110 -22 Q-98 -48 -123 -67 Q-79 -94 -41 -40', 6, s, true)
  }
  function lotus(col = gold, n = 8) {
    for (let i = 0; i < n; i++)
      place(0, 0, (TAU * i) / n, 1, () => {
        stroke('M0 -13 Q-36 -53 -14 -81 L0 -113 Q46 -51 0 -13Z', 5, col)
        stroke('M0 -31 Q-12 -58 0 -88 Q16 -59 0 -31Z', 3, col, true)
        stroke('M16 -31 Q23 -93 55 -85 Q61 -72 52 -65 Q38 -66 45 -76', 3, col)
      })
    ring(16, 6, col)
    ring(4, 10, col)
  }
  function plate(x, y, fn) {
    g.save()
    g.translate(x * 1024, (1 - y) * 1024)
    g.beginPath()
    g.rect(0, 0, 1024, 1024)
    g.clip()
    fn()
    g.restore()
  }
  // Peony damask. The tessellation crosses the edges of the repeat.
  plate(0, 0, () => {
    for (let i = -1; i < 5; i++)
      for (let j = -1; j < 5; j++) {
        if ((i + j) % 2) continue
        place(i * 256, j * 256, 0, 1, () => {
          lotus(silk)
          ring(120, 6, silk)
          ring(133, 3, silk)
          for (let k = 0; k < 4; k++)
            place(0, 0, (k * PI) / 2, 1, () => {
              stroke('M-128 -128 C-65 -69 -41 -236 0 -246 C35 -213 65 -77 128 -128', 6, silk)
              stroke('M0 -219 Q33 -159 0 -143 Q-25 -160 0 -219', 4, silk)
              stroke('M-122 -92 Q-93 -119 -64 -137 M122 -92 Q93 -119 68 -135', 8, shade)
            })
        })
      }
    for (let j = 0; j <= 4; j++)
      for (let i = 0; i <= 4; i++)
        if ((i + j) % 2) place(256 * i, 256 * j, PI / 4, 0.52, () => lotus(gold, 4))
  })
  // An actual hem, with a light bead, thunder pattern, scrolls and scallops.
  plate(1, 0, () => {
    for (let y of [21, 52, 134, 189, 856, 949, 1002]) {
      stroke('M-1 ' + y + 'H1026', y === 52 || y === 949 ? 25 : 13, y === 189 ? silk : gold)
    }
    for (let j = -1; j <= 3; j++) {
      place(j * 512, 292, 0, 1, () => {
        stroke(
          'M0 36 H79 V-74 H204 V9 H128 V-35 H153 M210 100 H265 V-73 H414 V26 H346 V-19 H370 M416 80 H514',
          15,
          shade
        )
        stroke('M-2 167 Q130 43 256 167 T514 167', 10, gold)
        stroke('M-2 166 Q116 285 256 166 T514 166', 7, silk)
      })
      place(j * 512, 647, 0, 1.54, () => lotus(gold, 6))
      place(j * 512 + 256, 647, 0, 0.85, () => lotus(silk, 4))
      for (let q = 0; q < 3; q++)
        place(j * 512 + q * 170.666, 908, 0.0, 1, () => {
          stroke('M-57 0 L0 -23 L57 0 L0 23 Z', 7, fine)
        })
    }
  })
  function frame() {
    place(512, 512, 0, 1, () => {
      for (let r of [426, 452, 480]) ring(r, r === 452 ? 9 : 4, r === 480 ? silk : gold)
      for (let i = 0; i < 24; i++)
        place(0, 0, (i * TAU) / 24, 1, () => {
          stroke('M-55 -456 Q-22 -413 0 -456 Q20 -491 55 -456', 8, fine)
          stroke('M0 -414 L-15 -370 L0 -320 L15 -370 Z', 4, silk, true)
        })
    })
  }
  function plume(s) {
    stroke('M0 0 C-68 -34 -35 -179 17 -262 Q117 -87 0 0Z', 6, s)
    stroke('M0 0 Q-10 -154 17 -256', 4, s)
    for (let i = 0; i < 15; i++) {
      const t = i / 15,
        q = sin(PI * t) ** 0.71
      const x = 16 * t ** 2 - 5 * 4 * t * (1 - t),
        y = -216 * t - 12
      for (let a of [-1, 1]) {
        const d = sin(t * PI) ** 0.8
        stroke(
          'M' + x + ' ' + y + ' q ' + a * (17 + q * 12) + ' -22 ' + a * (16 + d * 25) + ' -46',
          i % 3 ? 3 : 6,
          s
        )
      }
    }
  }
  // Crane in flight. The pinions point inward as they fold along the spine.
  plate(0, 1, () => {
    frame()
    place(512, 512, -0.22, 1, () => {
      place(-124, 180, -0.44, 0.93, () => curl(silk))
      place(108, -265, -0.67, 0.76, () => curl(silk))
      place(180, 265, 0.04, 0.65, () => curl(silk))
      for (let s of [-1, 1]) {
        g.save()
        g.scale(s, 1)
        for (let j = 0; j < 9; j++) {
          const a = j / 8
          place(69 + 42 * a, 16 + 60 * a, 1.014 + a * 1.27 - 0.24 * s, 0.79 + 0.29 * sin(PI * a), () =>
            plume(j % 3 === 0 ? fine : gold)
          )
        }
        stroke('M0 14 C85 -74 153 -101 252 -99 Q123 -34 47 93Z', 2, gold, true)
        stroke('M0 28 Q163 -75 219 -81 M13 57 Q160 -40 234 -74', 6, shade)
        g.restore()
      }
      stroke(
        'M-27 103 Q-92 49 -55 -32 Q-32 -90 -74 -149 C-123 -219 -43 -278 37 -213 L3 -188 C-44 -210 -42 -167 -15 -136 Q118 27 8 119Z',
        9,
        gold,
        true
      )
      stroke('M20 -216 L191 -181 L20 -189 Z', 3, fine, true)
      ring(9, 9, shade, -2, -213)
      for (let s of [-1, 1]) stroke('M' + s * 14 + ' 94 q' + s * 16 + ' 138 ' + s * 78 + ' 269', 7, gold)
      stroke('M-52 67 L-54 166 L-5 204 L42 139 L38 73', 7, fine)
    })
  })
  plate(1, 1, () => {
    frame()
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8
      place(512 + cos(a) * 143, 512 + sin(a) * 143, a + PI / 2, 0.882, () => plume(i % 2 ? gold : fine))
      place(512 + cos(a + 0.41) * 285, 512 + sin(a + 0.41) * 285, a + 0.24, 0.62, () => curl(silk))
    }
    place(512, 512, 0, 1.31, () => lotus(fine))
    ring(169, 8, gold, 512, 512)
  })
  const t = new T.CanvasTexture(c)
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping
  t.anisotropy = 8
  t.name = '金线刺绣'
  return t
}
