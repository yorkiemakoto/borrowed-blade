// Separate canvas resolution from the scene sampling rate. Texture and
// framebuffer limits apply to both axes, including very wide split screens.
export const pictureMode = (x) => (x === 'silk' || x === 'speed' ? x : 'auto')
export function graphicsPlan(
  width,
  height,
  ratio,
  mode = 'auto',
  pressure = 0,
  portable = false,
  maxEdge = 8192
) {
  const w = Math.max(1, width),
    h = Math.max(1, height)
  const first = portable ? 1 : 0
  const i = mode === 'silk' ? 0 : mode === 'speed' ? 3 : Math.min(4, first + pressure)
  const pixels = (portable ? [2.24, 1.56, 1.06, 0.73, 0.43] : [2.56, 1.96, 1.43, 1.05, 0.62])[i] * 1e6
  const budget = mode === 'silk' && !portable ? 4.64e6 : pixels
  const available = Math.min(Math.sqrt(budget / (w * h)), maxEdge / Math.max(w, h))
  const dpr = Math.min(available, Math.max(1, ratio || 1), i > 2 ? 1.25 : 2)
  const scale = Math.max(1, Math.min(available / dpr, [2, 1.72, 1.32, 1, 1][i]))
  return {
    dpr,
    scale,
    tier: i,
    fullMirrors: mode === 'silk',
    samples: i === 4 ? 0 : 4,
    quality: [1, 1, 0.86, 0.7, 0.55][i],
    shadows: [2048, 2048, 1536, 1024, 768][i],
    mirror: mode === 'silk' ? 0.716 : [0.536, 0.5, 0.467, 0.46, 0.38][i],
    cadence: i < 3 ? 1 : 2,
    waterRate: mode === 'silk' ? 1 : 2
  }
}

// Only measure active play. Loading, terminal screens capped at 30 fps,
// tab changes and a single shader compilation must not lower quality.
export function monitor() {
  let elapsed = 0,
    frames = 0,
    late = 0
  function reset() {
    elapsed = 0
    frames = 0
    late = 0
  }
  function take(dt) {
    if (dt >= 0.25 || dt <= 0) return
    elapsed += dt
    frames++
    if (dt > 0.026) late++
    if (frames < 90 && elapsed < 3.6) return
    const result = { fps: Math.round(frames / elapsed), slow: late > frames * 0.285 }
    reset()
    return result
  }
  return { take, reset }
}
