import { chapters } from '../game/duel.js'
import { vision } from './vision.js'
import { $ } from '../ui/hud.js'
import { photoMode } from '../ui/photo.js'

export function input(ctx, d, ui, audio, battle) {
  const arena = $('view'),
    modal = $('panel')
  const photo = photoMode(ctx, d, ui, battle)
  let pointer = null,
    key = false,
    palm = false,
    trackingMotion = false
  let currentX = 0,
    currentY = 0,
    anchorX = 0,
    anchorY = 0
  const reach = (ctx.reach = { x: 0, y: 0 })
  const unit = (n) => Math.max(-1, Math.min(1, n))
  function aim(x = 0.5, y = 0.5) {
    reach.x = unit((x - 0.5) * 3.3)
    reach.y = unit((0.5 - y) * 3.6)
  }
  const held = () => pointer !== null || key || palm
  const apply = (lag = 0) => d.guard(held(), lag)
  const clear = () => {
    pointer = null
    key = false
    palm = false
    trackingMotion = false
    aim()
    apply()
  }
  function home(i = d.level) {
    clear()
    ui.close()
    d.home((i + chapters.length) % chapters.length)
    document.activeElement?.blur()
  }
  function start(i = d.level) {
    clear()
    ui.close()
    d.start(i)
    document.activeElement?.blur()
  }
  function advance() {
    start(d.state === 'won' ? (d.level + 1) % chapters.length : d.level)
  }
  const cam = vision(d, ui, {
    airStart() {
      if (!ui.mode) advance()
    },
    hand(v, lag, position) {
      if (!ui.mode && d.active) {
        palm = v
        if (pointer === null) {
          if (position) aim(position.x, position.y)
          else if (!v) aim()
        }
        apply(lag)
      }
    },
    swipe() {
      if (!ui.mode) d.launch()
    }
  })
  function pause() {
    if (!d.active || ui.mode) return
    d.pause(true)
    clear()
    ui.open('pause')
  }
  function resume() {
    clear()
    ui.close()
    d.pause(false)
    document.activeElement?.blur()
  }
  function close() {
    if ((ui.mode === 'help' || ui.mode === 'camera') && d.paused) ui.open('pause')
    else resume()
  }
  function sound(v) {
    ui.setAudio(v)
    audio.set(v)
    ui.save()
    audio.event('button', d)
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
      else ui.message('当前浏览器暂不支持全屏')
    } catch {
      ui.message('此处无法全屏，请直接在浏览器里打开游戏。')
    }
  }
  function command(act) {
    audio.arm()
    if (act !== 'sound') audio.event('button', d)
    switch (act) {
      case 'options':
        ui.open('options')
        break
      case 'help':
      case 'instructions':
        ui.open('help')
        break
      case 'start':
      case 'retry':
        start()
        break
      case 'advance':
        advance()
        break
      case 'pause':
        pause()
        break
      case 'photo':
        photo.enter()
        break
      case 'photo-back':
        photo.close()
        break
      case 'photo-save':
        photo.capture()
        break
      case 'photo-reset':
        photo.reset()
        break
      case 'camera':
        if (cam.live) cam.stop()
        else ui.open('camera')
        break
      case 'stop-camera':
        cam.stop()
        break
      case 'prev':
        home(d.level - 1)
        break
      case 'next':
        home(d.level + 1)
        break
      case 'home':
        home()
        break
      case 'confirm':
        if (ui.mode === 'camera') {
          if (d.paused) ui.open('pause')
          else ui.close()
          if (!cam.live) cam.start()
        } else close()
        break
      case 'cancelcam':
      case 'close':
        close()
        break
      case 'sound':
        sound(!ui.settings.sound)
        break
      case 'screen':
        fullscreen()
        break
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button[data-act]')
    if (el && !el.disabled) command(el.dataset.act)
  })
  modal.addEventListener('cancel', (e) => {
    e.preventDefault()
    close()
  })
  modal.addEventListener('click', (e) => {
    if (e.target !== modal) return
    const r = modal.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
  })
  $('quality').addEventListener('change', (e) => {
    ctx.setQuality(e.target.value)
    ui.save()
  })
  $('slow').addEventListener('change', (e) => {
    ui.settings.slow = d.slow = e.target.checked
    ui.save()
  })
  $('reduce').addEventListener('change', (e) => {
    ui.settings.reduce = ctx.reduce = e.target.checked
    ui.save()
  })
  $('sound').addEventListener('change', (e) => sound(e.target.checked))
  function down(e) {
    if (ui.mode || pointer !== null || !e.isPrimary || e.button !== 0) return
    if (d.terminal && d.state !== 'home') return
    if (d.state === 'home') start()
    audio.arm()
    document.activeElement?.blur()
    pointer = e.pointerId
    anchorX = currentX = e.clientX
    anchorY = currentY = e.clientY
    aim(currentX / arena.clientWidth, currentY / arena.clientHeight)
    trackingMotion = d.sliding
    try {
      arena.setPointerCapture(pointer)
    } catch {}
    apply()
  }
  function move(e) {
    if (e.pointerId !== pointer) return
    currentX = e.clientX
    currentY = e.clientY
    aim(currentX / arena.clientWidth, currentY / arena.clientHeight)
    if (!d.sliding) {
      anchorX = currentX
      anchorY = currentY
      return
    }
    const dx = currentX - anchorX,
      dy = currentY - anchorY
    if (dx > Math.max(22, Math.min(58, arena.clientWidth * 0.062)) && dx > Math.abs(dy) * 0.74) d.launch()
    if (dx < 0) {
      anchorX = currentX
      anchorY = currentY
    }
  }
  function up(e) {
    if (pointer !== e.pointerId) return
    if (e.type === 'pointerup') move(e)
    pointer = null
    aim()
    apply()
  }
  arena.addEventListener('pointerdown', down)
  arena.addEventListener('pointermove', move)
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) arena.addEventListener(event, up)
  arena.addEventListener('contextmenu', (e) => e.preventDefault())
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (photo.active) {
      photo.key(e)
      return
    }
    if (e.code === 'KeyP' && ui.mode === 'pause') {
      e.preventDefault()
      if (!e.repeat) resume()
      return
    }
    if (e.code === 'KeyT' && d.active && (!ui.mode || ui.mode === 'pause')) {
      e.preventDefault()
      if (!e.repeat) {
        if (!d.paused) pause()
        photo.enter()
      }
      return
    }
    if (ui.mode) return
    if (
      e.target.closest('button') &&
      ['Space', 'Enter'].includes(e.code) &&
      e.target.matches(':focus-visible')
    )
      return
    if (
      ![
        'Escape',
        'KeyP',
        'Space',
        'Enter',
        'ArrowRight',
        'ArrowLeft',
        'KeyD',
        'KeyM',
        'KeyF',
        'KeyR'
      ].includes(e.code)
    )
      return
    e.preventDefault()
    if (e.repeat) return
    audio.arm()
    switch (e.code) {
      case 'Escape':
      case 'KeyP':
        if (d.active) pause()
        else if (d.state !== 'home') home()
        break
      case 'KeyM':
        sound(!ui.settings.sound)
        break
      case 'KeyF':
        fullscreen()
        break
      case 'KeyR':
        start()
        break
      case 'ArrowLeft':
        if (d.state === 'home') home(d.level - 1)
        break
      case 'KeyD':
      case 'ArrowRight':
        if (d.state === 'home') home(d.level + 1)
        else d.launch()
        break
      case 'Enter':
        if (d.state === 'home') start()
        else if (d.terminal) advance()
        else d.launch()
        break
      case 'Space':
        if (d.state === 'home') start()
        else if (d.terminal) {
          if (d.age < 0.3) return
          advance()
        }
        key = true
        apply()
        break
    }
  })
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      key = false
      apply()
    }
  })
  document.addEventListener('visibilitychange', () => {
    audio.silence(document.hidden)
    if (document.hidden) {
      if (d.active) pause()
      if (cam.live) cam.stop('切换页面后，摄像头已自动关闭')
      clear()
    }
  })
  window.addEventListener('blur', () => {
    if (d.active && !d.paused && ui.cameraMode !== 'opening') pause()
    clear()
  })
  window.addEventListener('pagehide', () => {
    if (cam.live) cam.stop()
    audio.silence(true)
    clear()
  })
  window.addEventListener('pageshow', () => {
    if (!document.hidden) audio.silence(false)
  })
  return {
    cam,
    photo,
    command,
    clear,
    poll() {
      if (!d.sliding || !trackingMotion) {
        anchorX = currentX
        anchorY = currentY
      }
      trackingMotion = d.sliding
    }
  }
}
