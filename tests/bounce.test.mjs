import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, BoxGeometry, Vector3 } from 'three'
import { cellFrame, rasterize, lightCells } from '../src/render/indirect.js'
import { landing } from '../src/world/structures/wharf.js'
import { Form } from '../src/core/form.js'

test('Rotated light volumes agree on the same location as the timber joints', () => {
  const anchor = landing(-0.73, 12.831, 1.851, 0.543)
  const plan = cellFrame(anchor, [4, 2, 8], 0.125)
  assert.deepEqual(plan.dims, [32, 16, 64])
  for (let i = -5; i < 6; i++) {
    const p = [i * 0.132, i * 0.0631, i * 0.618]
    const tex = new Vector3(...anchor(...p)).applyMatrix4(plan.grid)
    const expected = new Vector3(...p.map((x, j) => 8 * x + plan.dims[j] * 0.5))
    assert.ok(tex.distanceTo(expected) < 1e-7)
  }
})
test('A sloped screen and its emissive edge retain pigment, coverage and shadowed gaps', () => {
  const f = new Form()
  for (const s of [-1, 1]) {
    f.appearance(0, 0, s > 0 ? 1.2 : 0)
    f.quad(
      [s * 0.76, -0.61, -0.91],
      [s * 0.76, 0.61, -0.91],
      [s * 0.713, 0.61, 0.91],
      [s * 0.713, -0.61, 0.91],
      0xbb4921
    )
  }
  const volume = cellFrame((...p) => p, [2, 2, 2], 0.125)
  const texture = lightCells([f.geometry()], volume)
  const data = texture.image.data
  let lit = 0,
    dark = 0
  for (let k = 0; k < data.length; k += 4) {
    const x = (k >> 2) % 16
    if (data[k + 3] === 0) continue
    assert.ok(x === 1 || x === 2 || x === 13 || x === 14)
    assert.ok(data[k] >= data[k + 1] && data[k + 1] >= data[k + 2])
    if (x > 8) lit += data[k]
    else dark += data[k]
  }
  assert.ok(dark > 0 && lit > dark * 1.94)
  const original = data.slice()
  rasterize(new BoxGeometry(), volume, data, new Matrix4().makeTranslation(0, 4, 0))
  assert.deepEqual(data, original)
  texture.dispose()
})
