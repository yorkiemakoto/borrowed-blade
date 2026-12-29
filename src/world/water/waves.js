import * as T from 'three'
import { TAU, cos, sin, rng, clamp } from '../../core/forge.js'

// A small periodic spectrum. Store signed slopes, elevation and curvature
// separately. Integer wave numbers wrap at the tile boundary at every LOD.
// Short gravity waves advect at a different speed from the long swell.
export function waveMap() {
  const r = rng(9713),
    n = 256,
    count = n * n,
    values = new Float32Array(count * 4)
  const basis = new Float32Array(n)
  for (let i = 0; i < n; i++) basis[i] = sin((i * TAU) / n)
  for (let j = 0; j < 83; j++) {
    const a = (r() + r() + r() - 1.5) * 1.12
    const wavelength = 3.5 + 14.5 * r() ** 2
    const x = Math.round(wavelength * sin(a)),
      y = Math.round(wavelength * cos(a))
    const phase = Math.floor(n * r()),
      weight = (0.7 + r() * 0.52) * Math.pow(6 / wavelength, 1.14)
    const dx = x * weight,
      dy = y * weight,
      curvature = (x * x + y * y) * weight
    let p = 0
    for (let row = 0; row < n; row++)
      for (let col = 0, k = row * y + phase; col < n; col++, k += x) {
        const s = basis[k & 255],
          c = basis[(k + 64) & 255]
        values[p++] += c * dx
        values[p++] += c * dy
        values[p++] += s * weight
        values[p++] += s * curvature
      }
  }
  const rms = [0, 0, 0, 0]
  for (let i = 0; i < values.length; i++) rms[i & 3] += values[i] * values[i]
  const strength = rms.map((v) => Math.sqrt(count / v) * 41)
  const data = new Uint8Array(values.length)
  for (let i = 0; i < data.length; i++)
    data[i] = clamp(Math.round(127.5 + values[i] * strength[i & 3]), 0, 255)
  const tex = new T.DataTexture(data, n, n, T.RGBAFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

// Pack the same wave train for the hull transform and GPU displacement.
const waves = [
  [5.27, 0.018, 1.644, 0.34],
  [2.87, 0.009, 0.978, 1.61],
  [1.64, 0.005, 2.116, 3.493],
  [1.23, 0.0032, 0.316, 4.14]
].map(([length, amp, angle, phi]) => {
  const k = TAU / length
  return { kx: cos(angle) * k, kz: sin(angle) * k, amp, omega: Math.sqrt(k * 9.81), phi }
})
export function hullWave(x, z, t, rain) {
  let h = 0,
    dx = 0,
    dz = 0
  for (const { kx, kz, amp, omega, phi } of waves) {
    const a = x * kx + z * kz - omega * t + phi
    const d = cos(a) * amp
    h += sin(a) * amp
    dx += d * kx
    dz += d * kz
  }
  const k = 0.76 + rain * 0.85
  return [h * k, dx * k, dz * k]
}
const fixed = (x) => x.toFixed(6)
export const swell = `
  vec3 swell(vec2 p,float time,float rain){
    vec3 v=vec3(0.);
    vec2 q;float a;
    ${waves
      .map(
        ({ kx, kz, amp, omega, phi }) => `
      q=vec2(${fixed(kx)},${fixed(kz)});
      a=dot(p,q)-time*${fixed(omega)}+${fixed(phi)};
      v+=vec3(sin(a),cos(a)*q)*${fixed(amp)};`
      )
      .join('')}
    return v*(.76+.85*rain);
  }
`

// Equal-area spacing around the duel, widening gently toward the horizon.
export function waterGrid() {
  const g = new T.PlaneGeometry(2, 2, 176, 176)
  const v = g.getAttribute('position')
  const axis = (t) => t * (9.45 + 10.25 * t * t + 111.2 * t ** 10)
  for (let i = 0; i < v.count; i++) v.setXYZ(i, 3.18 + axis(v.getX(i)), 0, -6.6 - axis(v.getY(i)))
  g.computeBoundingSphere()
  return g
}
