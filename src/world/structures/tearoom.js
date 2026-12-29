import { scroll } from './scroll.js'
import { rgb, rng } from '../../core/forge.js'
import { offerLamp } from './pavilion.js'
import { plaque } from './woodwork.js'
import { along, urn, basket, trunk, tea, table, cup, stool } from './freight.js'

const timber = 0x4d2b1b,
  liquor = 0xa85724,
  iron = 0x261818
function cabinet(f, A) {
  f.appearance(1)
  f.batten(A(-1.42, 1.027, -0.28), A(1.42, 1.027, -0.28), 0.911, iron, 0.039)
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.693
    f.batten(A(x, 0.09), A(x, 1.947), 0.035, timber, 0.312)
  }
  for (let j = 0; j < 4; j++) {
    const y = 0.102 + j * 0.596
    f.batten(A(-1.398, y), A(1.398, y), 0.033, 0x573121, 0.316)
  }
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 4; i++) {
      const h = 0.135 + j * 0.596,
        u = (i - 1.5) * 0.693
      if ((j === 2 && i === 1) || (j === 1 && i === 2)) {
        for (let k = 0; k < 3; k++) {
          cup(f, along(A, u + (k - 1) * 0.172, h, 0.183, 1.23), 0xb98759, false)
          cup(f, along(A, u + (k - 1) * 0.161, h + 0.025, 0.173, 1.21), 0xe5c481, false)
        }
        continue
      }
      urn(f, along(A, u, h, 0.018, 0.878 + ((i + j) % 4) * 0.063), i + j)
    }
}
function counter(f, A) {
  f.appearance(1)
  for (let j = 0; j < 13; j++) {
    let x = 0.177 * (j - 6)
    f.batten(A(x, 0.031), A(x, 0.923), 0.087, rgb(liquor, 0.5 + 0.086 * (j % 5)), 0.256)
  }
  for (let s of [-1, 1]) {
    f.batten(A(-1.169, 0.193, 0.276 * s), A(1.169, 0.193, 0.276 * s), 0.132, timber, 0.021)
    f.batten(A(-1.189, 0.814, 0.266 * s), A(1.189, 0.814, 0.266 * s), 0.047, iron, 0.031)
  }
  f.batten(A(-1.197, 0.953), A(1.197, 0.953), 0.052, 0x682f1c, 0.312)
  basket(f, along(A, 0.781, 1.007), 1)
  tea(f, along(A, -0.624, 1.006, -0.011))
}
export function teaRoom(f, A) {
  const r = rng(3931)
  f.appearance(1)
  for (let i = 0; i < 22; i++) {
    const a = (i - 10.5) * 0.177
    f.batten(A(-3.146, -0.017, a), A(3.146, -0.017, a), 0.022, rgb(0x694928, 0.77 + 0.32 * r()), 0.087)
  }
  for (let x of [-2.77, -1.42, 0, 1.397, 2.718]) {
    f.batten(A(x, 2.052, -1.89), A(x, 2.052, 1.91), 0.068, 0x502722, 0.066)
  }
  for (let i of [-1, 1]) {
    offerLamp(f, A(0.936 * i, 2.041, 0.706), 0.141, 0.183, 0xffaf4d)
    offerLamp(f, A(1.912 * i, 2.041, -0.66), 0.153, 0.246, 0xffa25a)
    const x = i * 2.117
    scroll(f, along(A, x, 1.187, -1.638), 0.854, 1.281)
    f.appearance(1)
    for (let j = 0; j <= 7; j++) {
      const w = -1.536 + j * 0.421
      f.batten(A(i * 3.067, 0.037, w), A(i * 3.067, 1.164, w), 0.025, timber)
      if (j < 7)
        for (let s of [-1, 1]) {
          f.beam(A(i * 3.067, 0.614, w + 0.041), A(i * 3.067, 0.614 + s * 0.354, w + 0.21), 0.014, timber)
          f.beam(A(i * 3.067, 0.614, w + 0.371), A(i * 3.067, 0.614 + s * 0.354, w + 0.21), 0.014, timber)
        }
    }
    for (let y of [0.042, 1.166]) {
      f.batten(A(i * 3.067, y, -1.811), A(i * 3.067, y, 1.719), 0.047, timber)
      f.batten(A(i * 1.568, y * 0.416, -1.681), A(i * 3.079, y * 0.416, -1.681), 0.042, timber)
    }
    table(f, along(A, x, 0.005, 0.504, 1, i * 0.317))
    for (let a of [-1, 1]) stool(f, along(A, x + a * 0.561, 0.005, 1.166, 1, 0.255))
  }
  const centre = offerLamp(f, A(0, 2.076, -0.294), 0.132, 0.23, 0xffa044)
  cabinet(f, along(A, 0.178, 0, -1.474))
  counter(f, along(A, 0.086, 0.009, -0.591))
  plaque(f, (u, v, w) => A(u, v + 0.559, w - 0.302), '茶', 0.398, 0.424)
  trunk(f, along(A, 2.61, 0.0, -1.266))
  return centre
}
