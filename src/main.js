import { captureSurround } from './render/probes.js'
import { isolateInstances } from './render/visibility.js'
import { sunViews } from './render/sunlight.js'
import { graphicsPlan, monitor, pictureMode } from './render/graphics.js'
import { wardrobe } from './actors/costume/wardrobe.js'
import { groundCover } from './world/foliage/litter.js'
import { lens } from './render/lens.js'
import { makeWeather } from './world/weather/weather.js'
import { grove } from './world/foliage/grove.js'
import * as T from 'three'
import { createBattle } from './game/battle.js'
import { Duel, chapters } from './game/duel.js'
import { makeCourt } from './world/court.js'
import { makeLake } from './world/water/lake.js'
import { makeLandscape } from './world/landscape.js'
import { lighting, surface, sky, shadowPass } from './render/light.js'
import { HUD, $ } from './ui/hud.js'
import { input } from './input/control.js'
import { Foley } from './game/sound.js'
import { readLibrary } from './render/library.js'

async function startGame() {
  const url = new URLSearchParams(location.search)
  const test = url.has('qa')
  const query = Number(url.get('stage'))
  const first = Number.isInteger(query) && query < chapters.length && query >= 0 ? query : 0
  const canvas = $('view')
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance'
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, innerWidth / innerHeight, 0.065, 200)
  const library = await readLibrary()
  const { uniforms: u, setSky } = lighting(library)
  const ctx = {
    scene,
    camera,
    renderer,
    u,
    setSky,
    actor: wardrobe(u, library),
    world: surface(u, 'world'),
    distant: surface(u, 'far'),
    reduce: false
  }
  ctx.library = library
  ctx.hdr = renderer.extensions.has('EXT_color_buffer_float')
  const game = new Duel(),
    audio = new Foley(),
    ui = new HUD(ctx, game)
  audio.active = ui.settings.sound
  scene.add(sky(u))
  const landscape = makeLandscape(ctx)
  const flicker = grove(ctx)
  const weather = makeWeather(ctx, audio)
  isolateInstances(ctx)
  const lake = makeLake(ctx)
  const film = lens(ctx)
  const sunShadows = sunViews(ctx)
  const drawShadow = shadowPass(renderer, scene, u)
  ctx.court = makeCourt(ctx)
  ctx.wind = groundCover(ctx)
  const battle = createBattle(ctx, stageCue)
  ctx.probes = captureSurround(ctx)
  game.signal = battle.cues.signal
  function stageCue(name, d) {
    if (name === 'counter' || name === 'evade') ctx.wind(-2.31, 0, battle.time, name === 'evade' ? 0.84 : 1)
    if (name === 'hit') ctx.wind(2.31, 0, battle.time, 0.93)
    if (['counter', 'evade', 'hurt', 'hit'].includes(name)) {
      const first = name === 'hit' ? 2 : 0
      const feet = ctx.court.uSoles.value
      weather.impulse(feet[first], 0.53, 1.77)
      weather.impulse(feet[first + 1], 0.38, 0.92)
    }
    ui.event(name, d)
    audio.event(name, d)
  }
  const controls = input(ctx, game, ui, audio, battle)
  game.home(first)
  const meter = monitor()
  const portable = matchMedia('(pointer:coarse)').matches || navigator.hardwareConcurrency <= 4
  const sizeLimit = Math.min(
    renderer.capabilities.maxTextureSize,
    renderer.getContext().getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE),
    8192
  )
  let pressure = 0,
    previous = 0,
    frame = 0,
    failed = false,
    dirty = true
  ctx.invalidate = () => {
    dirty = true
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    const p = (ctx.picture = graphicsPlan(
      w,
      h,
      devicePixelRatio,
      ui.settings.quality,
      pressure,
      portable,
      sizeLimit
    ))
    renderer.setDrawingBufferSize(w, h, p.dpr)
    u.uDetail.value = p.quality
    lake.resize(canvas.width * p.scale, canvas.height * p.scale, p.mirror)
    film.resize()
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    dirty = true
    meter.reset()
  }
  ctx.setQuality = (name) => {
    ui.settings.quality = pictureMode(name)
    $('quality').value = ui.settings.quality
    pressure = 0
    resize()
  }
  ctx.setQuality(ui.settings.quality)
  await film.prime(battle.warmup())
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', () => {
    previous = 0
  })
  const diagnostics = { ctx, game, battle, ui, controls, audio, freeze: false, fps: 0 }
  if (test) window.qa = diagnostics
  function step(dt) {
    game.update(dt)
    controls.poll()
    battle.update(game, dt)
    flicker(battle.time)
    landscape(battle.time, game)
    weather.update(battle.time, ctx.region, battle)
    if (!battle.cues.waiting) ui.update()
  }
  function frameLoop(ms) {
    if (failed) return
    requestAnimationFrame(frameLoop)
    if (document.hidden) {
      previous = 0
      return
    }
    if (game.paused && !dirty) {
      previous = 0
      return
    }
    const real = previous ? (ms - previous) * 0.001 : 0.016
    if (real <= 0) return
    // Let the landscape idle at 30 fps. Combat and hand tracking are always
    // refreshed at the display rate. Repaint a paused scene after rotation.
    const idle = game.terminal && !controls.cam.live && !test && !dirty
    if (idle && previous && real < 0.031) return
    previous = ms
    if (!game.terminal && !game.paused && frame > 12) {
      const sample = meter.take(real)
      if (sample) {
        diagnostics.fps = sample.fps
        if (sample.slow && ctx.picture.tier < 4 && ui.settings.quality === 'auto' && !test) {
          pressure++
          resize()
        }
      }
    }
    if (controls.photo.active) controls.photo.apply()
    else if (!diagnostics.freeze && !game.paused) step(Math.min(0.075, real))
    else if (dirty) battle.update(game, 0)
    paint(frame)
    if (controls.photo.active) controls.photo.painted()
    dirty = false
    if (frame++ === 0) {
      $('loading').hidden = true
      $('hud').hidden = false
    }
  }
  function paint(index) {
    weather.draw()
    sunShadows()
    drawShadow(ctx.picture.shadows)
    lake.reflect(dirty || game.paused, index)
    ctx.probes(game)
    film.paint(!url.has('nofx'))
  }
  diagnostics.step = step
  diagnostics.paint = paint
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    failed = true
    if (controls.cam.live) controls.cam.stop()
    audio.silence(true)
    ui.close()
    $('hud').hidden = true
    $('photo').hidden = true
    errorDisplay('图形上下文暂时中断。重新加载可以恢复画面。')
  })
  requestAnimationFrame(frameLoop)
}
function errorDisplay(message) {
  $('loading').hidden = true
  $('bad').hidden = false
  if (message) $('bad').querySelector('p').textContent = message
}
document.querySelector('[data-act="reload"]').addEventListener('click', () => location.reload())
startGame().catch((e) => {
  console.error(e)
  errorDisplay()
})
