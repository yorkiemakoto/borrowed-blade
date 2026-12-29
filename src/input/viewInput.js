import { clamp } from '../core/forge.js'

// One pointer orbits. A second one supplies both centred translation
// and pinch distance. Rebase any remaining pointer after a release to
// avoid a jump or a stray tap at the end of a two-finger gesture.
export function viewInput(canvas, { enabled, pan, turn, magnify, tap }) {
  const live = new Map()
  let lastTap = null
  function press(e) {
    if (!enabled() || ![0, 1, 2].includes(e.button) || live.size >= 2) return
    const p = { x: e.clientX, y: e.clientY, slide: e.shiftKey || e.button !== 0, moved: false }
    p.a = p.x
    p.b = p.y
    live.set(e.pointerId, p)
    if (live.size === 2) for (const q of live.values()) q.moved = true
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
    e.preventDefault()
  }
  function move(e) {
    const p = live.get(e.pointerId)
    if (!p || !enabled()) return
    const x = e.clientX,
      y = e.clientY
    if (!p.moved && Math.hypot(x - p.a, y - p.b) < (e.pointerType === 'touch' ? 6 : 3)) return
    p.moved = true
    const dx = (x - p.x) / canvas.clientWidth,
      dy = (y - p.y) / canvas.clientHeight
    const q = [...live.values()].find((other) => other !== p)
    if (q) {
      const d = Math.max(9, Math.hypot(q.x - p.x, q.y - p.y))
      const ratio = Math.hypot(q.x - x, q.y - y) / d
      pan(dx * 0.5, dy * 0.5)
      magnify(clamp(ratio, 0.68, 1.41))
    } else if (p.slide) pan(dx, dy)
    else turn(dx, dy)
    p.x = x
    p.y = y
  }
  function end(e) {
    const p = live.get(e.pointerId)
    if (!p) return
    if (e.type === 'pointerup' && enabled()) {
      move(e)
      if (!p.moved && !p.slide && tap) {
        const rect = canvas.getBoundingClientRect()
        const u = (p.x - rect.left) / rect.width,
          v = (p.y - rect.top) / rect.height
        const time = performance.now()
        const double =
          lastTap && time - lastTap.time < 385 && Math.hypot(lastTap.x - p.x, lastTap.y - p.y) < 24
        tap(u, v, !!double)
        lastTap = double ? null : { x: p.x, y: p.y, time }
      } else lastTap = null
    }
    live.delete(e.pointerId)
    for (const q of live.values()) {
      q.a = q.x
      q.b = q.y
      q.moved = true
    }
    if (e.type !== 'pointerup') lastTap = null
  }
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointermove', move)
  for (const event of ['pointercancel', 'pointerup', 'lostpointercapture'])
    canvas.addEventListener(event, end)
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!enabled() || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      const step = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
      magnify(Math.exp(-clamp(step * e.deltaY * 0.00123, -0.281, 0.281)))
    },
    { passive: false }
  )
  return function release() {
    for (const key of live.keys())
      try {
        canvas.releasePointerCapture(key)
      } catch {}
    live.clear()
    lastTap = null
  }
}
