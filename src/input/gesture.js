// Camera coordinates are normalized by the frame width. The user sees a mirror,
// so a decrease of camera X always means a swipe to the player's right.
export function observe(points, aspect = 4 / 3) {
  if (!points || points.length !== 21) return null
  const d = (a, b) => Math.hypot(points[a].x - points[b].x, (points[a].y - points[b].y) / aspect)
  let extended = 0
  for (const tip of [8, 12, 16, 20]) {
    if (d(tip, 0) > d(tip - 2, 0) * 1.13 && d(tip, tip - 3) > d(tip - 2, tip - 3) * 1.32) extended++
  }
  const center = (k) => [0, 5, 9, 13, 17].reduce((sum, i) => sum + points[i][k], 0) / 5
  const span = Math.max(d(5, 17), d(0, 9))
  return { x: 1 - center('x'), y: center('y') / aspect, span, open: extended >= 3 && span > 0.044 }
}
export class Gesture {
  constructor() {
    this.clear()
  }
  clear() {
    this.open = false
    this.count = 0
    this.last = -10000
    this.began = 0
    this.path = []
    this.used = false
    this.prev = null
    this.gap = 0
  }
  sample(obs, time, window) {
    let right = false,
      wasOpen = this.open
    if (obs?.open) {
      if (!this.count || time - this.last > 170) {
        this.began = time
        this.count = 0
      }
      this.last = time
      this.count++
      if (this.count >= 2) this.open = true
    } else {
      this.count = 0
      if (time - this.last > (obs ? 72 : 171)) this.open = false
    }
    if (!window) {
      this.path = []
      this.used = false
    } else if (obs && !this.used) {
      if (this.prev && Math.abs(obs.x - this.prev.x) > 0.32) this.path = []
      this.path = this.path.filter((p) => time - p.time <= 390)
      const shift = Math.max(0.079, Math.min(0.164, obs.span * 0.64))
      if (
        this.path.some((p) => {
          const dx = obs.x - p.x
          return dx > shift && dx > Math.abs(obs.y - p.y) * 0.9 && time - p.time >= 26
        })
      ) {
        this.used = true
        right = true
      }
      this.path.push({ ...obs, time })
    }
    if (!obs && time - this.last > 179) this.path = []
    this.prev = obs
    return {
      held: this.open,
      changed: this.open !== wasOpen,
      right,
      lag: this.open ? Math.max(0, time - this.began) / 1000 : 0
    }
  }
}
