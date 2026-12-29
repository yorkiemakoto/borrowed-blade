import { chapters } from '../game/duel.js'
import { $ } from './hud.js'
import { photoRig } from './photographer.js'
import { viewInput } from '../input/viewInput.js'

// The camera moves around a frozen simulation. The PNG source is always
// the scene's WebGL canvas, which never includes the tracking video or HUD.
export function photoMode(ctx, d, ui, battle) {
  const { camera } = ctx,
    canvas = $('view'),
    panel = $('photo')
  const rig = photoRig(camera, battle)
  const zoom = $('magnify'),
    iris = $('iris'),
    detail = $('detail-shot'),
    indicator = $('focus-mark')
  const select = [...panel.querySelectorAll('[data-aim]')]
  let active = false,
    save = false,
    outline = null
  function render() {
    $('zoom-label').textContent = rig.zoom.toFixed(1) + '×'
    $('iris-label').textContent = Number(iris.value) > 0 ? Math.round(Number(iris.value) * 100) + '%' : '关'
    ctx.invalidate()
  }
  function mark() {
    const p = rig.target.clone().project(camera)
    const z = -rig.target.clone().applyMatrix4(camera.matrixWorldInverse).z
    if (z <= 0) return
    $('focus-distance').textContent = z >= 198 ? '∞' : z.toFixed(z > 10 ? 1 : 2) + ' m'
    indicator.style.left = 50 + 50 * p.x + '%'
    indicator.style.top = 50 - 50 * p.y + '%'
    indicator.hidden = false
    outline?.cancel()
    outline = indicator.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1.24)', opacity: 0 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.12 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.65 },
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }
      ],
      { duration: ctx.reduce ? 720 : 1120, fill: 'forwards' }
    )
  }
  function aim(which = 0, close = false) {
    const subject = rig.choose(which, close)
    for (const el of select) {
      el.setAttribute('aria-pressed', Number(el.dataset.aim) === subject)
      if (el.dataset.aim === '3') el.disabled = !rig.activeSword()
    }
    detail.setAttribute('aria-pressed', rig.close)
    detail.disabled = !subject
    zoom.value = rig.zoom
    iris.value = subject ? (rig.close ? 0.89 : 0.42) : 0
    ctx.clearHistory()
    indicator.hidden = true
    render()
  }
  function reset() {
    aim()
  }
  function enter() {
    if (!d.paused || active) return
    ui.close()
    ui.mode = 'photo'
    active = true
    $('game').classList.add('photograph')
    panel.hidden = false
    rig.snapshot()
    reset()
    panel.querySelector('[data-act="photo-back"]').focus({ preventScroll: true })
  }
  function close() {
    if (!active) return
    active = false
    save = false
    release()
    outline?.cancel()
    ctx.focus.amount = 0
    ctx.clearHistory()
    $('game').classList.remove('photograph')
    panel.hidden = true
    ui.mode = null
    ui.open('pause')
    ctx.invalidate()
  }
  function apply() {
    ctx.focus.plane = rig.apply()
    ctx.focus.amount = Number(iris.value)
  }
  function orbit(dx, dy) {
    rig.orbit(dx, dy)
    render()
  }
  function magnify(ratio) {
    rig.zoom = rig.zoom * ratio
    zoom.value = rig.zoom
    render()
  }
  function slide(dx, dy) {
    rig.slide(dx, dy)
    render()
  }
  function tap(u, v, twice) {
    const p = ctx.depthPoint(u, v)
    if (!rig.track(p, twice)) return
    if (!Number(iris.value)) iris.value = 0.63
    if (twice) {
      zoom.value = rig.zoom
      apply()
    }
    mark()
    ctx.clearHistory()
    render()
  }
  const release = viewInput(canvas, {
    enabled: () => active,
    turn: (u, v) => orbit(u * 3.17, v * 1.716),
    pan: slide,
    magnify,
    tap
  })
  zoom.addEventListener('input', () => {
    rig.zoom = Number(zoom.value)
    render()
  })
  iris.addEventListener('input', () => {
    ctx.clearHistory()
    render()
  })
  for (const el of select) el.addEventListener('click', () => aim(Number(el.dataset.aim)))
  detail.addEventListener('click', () => aim(rig.subject, !rig.close))
  function capture() {
    if (!active || save) return
    save = true
    ctx.invalidate()
  }
  function painted() {
    if (!save) return
    save = false
    const stage = chapters[d.stage].place
    const name = '借剑-' + stage + '-' + new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-') + '.png'
    canvas.toBlob((blob) => {
      if (!blob) {
        ui.message('保存失败，请再试一次')
        return
      }
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.href = url
      link.download = name
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      ui.message('已生成场景图，不含摄像头画面', 2)
    }, 'image/png')
  }
  function key(e) {
    if (!active) return
    if ((e.target === zoom || e.target === iris) && e.code.startsWith('Arrow')) return
    switch (e.code) {
      case 'ArrowLeft':
        if (e.shiftKey) slide(-0.025, 0)
        else orbit(-0.044, 0)
        break
      case 'ArrowRight':
        if (e.shiftKey) slide(0.025, 0)
        else orbit(0.044, 0)
        break
      case 'ArrowUp':
        if (e.shiftKey) slide(0, -0.025)
        else orbit(0, 0.033)
        break
      case 'ArrowDown':
        if (e.shiftKey) slide(0, 0.025)
        else orbit(0, -0.033)
        break
      case 'Minus':
        magnify(1 / 1.104)
        break
      case 'Equal':
        magnify(1.104)
        break
      case 'Digit0':
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
        aim(Number(e.code.slice(-1)))
        break
      case 'KeyC':
        if (!e.repeat && rig.subject) aim(rig.subject, !rig.close)
        break
      case 'KeyF':
        if (!e.repeat) tap(0.5, 0.5, false)
        break
      case 'KeyR':
        reset()
        break
      case 'KeyS':
        if (!e.repeat) capture()
        break
      case 'KeyT':
      case 'Escape':
        if (!e.repeat) close()
        break
      default:
        return
    }
    e.preventDefault()
  }
  return {
    enter,
    close,
    key,
    apply,
    painted,
    capture,
    reset,
    rig,
    get active() {
      return active
    }
  }
}
