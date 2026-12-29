// Record genuine game frames offline, with the same synthesized effects as
// the player hears. Only input timing is scripted. Requires Chrome + ffmpeg.
import { chromium } from 'playwright-core'
import { once } from 'node:events'
import { spawn, execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const rate = 60,
  width = 1600,
  height = 900
const out = 'preview',
  tmp = '.cache/recording'
for (let dir of [out, tmp]) mkdirSync(dir, { recursive: true })
const file = tmp + '/video.mp4',
  pcm = tmp + '/effects.raw'
const dest = out + '/借剑-实机演示.mp4'
const chrome = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--disable-background-networking',
    '--enable-unsafe-swiftshader',
    '--use-fake-device-for-media-stream'
  ]
})
let ff
try {
  const page = await chrome.newPage({ viewport: { width, height }, offline: true })
  page.on('pageerror', (e) => console.error(e))
  await page.goto(new URL('../index.html?qa', import.meta.url).href)
  await page.locator('#play').waitFor()
  await page.evaluate(async () => {
    await document.fonts.ready
    window.qa.freeze = true
    const d = qa.game
    window.cues = []
    let i = 0
    qa.audio.event = (name, g) =>
      cues.push({ at: i / 60, name, stage: g.stage, move: g.move, burst: g.burst, perfect: g.perfect })
    const current = new WeakMap()
    const tick = () => qa.step(1 / 60)
    let covered = 0
    // The excerpt cuts from a normal counter to a sweep and a two-sword
    // counter. The third fight then plays through to the result uninterrupted.
    window.advanceFrame = async (frame) => {
      i = frame
      if (i === 96) d.start(0)
      if (i === 130) d.guard(true)
      if (d.level === 0 && d.state === 'hit' && d.age > 0.77) {
        const fn = qa.audio.event
        qa.audio.event = () => {}
        d.start(1)
        d.guard(true)
        for (let n = 0; n < 390 && d.turn < 2; n++) {
          if (d.state === 'caught' && d.age > 0.4) d.launch()
          tick()
        }
        if (d.turn !== 2 || d.move !== 'sweep') throw Error('sweep')
        qa.audio.event = fn
        fn('ready', d)
        fn('tell', d)
        document.querySelector('#damage').classList.remove('pop')
        covered = 1
      }
      if (d.level === 1 && d.turn >= 3 && d.state === 'hit' && d.age > 0.81) {
        d.start(2)
        d.guard(true)
        covered = 2
      }
      if (d.move === 'sweep' && d.state === 'tell' && d.age > 0.52) d.guard(false)
      if (['tell', 'inbound'].includes(d.state) && d.move !== 'sweep') {
        const late = d.level === 1 || (d.level === 2 && d.turn >= 4)
        if (!late || (d.state === 'inbound' && d.remaining <= 0.171)) d.guard(true)
      }
      if (d.state === 'caught' && d.age > 0.46 + 0.385 * (d.total - 1)) {
        d.launch()
        if (d.level === 1 || (d.level === 2 && d.turn >= 3)) d.guard(false)
      }
      tick()
      if (d.state === 'lost' || d.hp < 4) throw Error('missed stroke ' + d.level + ' ' + d.turn)
      for (let anim of document.getAnimations()) {
        if (!current.has(anim)) {
          anim.pause()
          current.set(anim, i)
        }
        anim.currentTime = ((i - current.get(anim)) * 1000) / 60
      }
      await new Promise(requestAnimationFrame)
      return {
        done: covered === 2 && d.state === 'won' && d.age >= 1.9,
        state: d.state,
        level: d.level,
        turn: d.turn
      }
    }
  })
  ff = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-framerate',
      String(rate),
      '-i',
      'pipe:0',
      '-vf',
      'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-c:v',
      'libx264',
      '-crf',
      '21',
      '-preset',
      'fast',
      '-threads',
      '5',
      '-an',
      file
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] }
  )
  let frames = 0,
    done = false
  const exit = once(ff, 'close')
  for (; frames < 3000 && !done; frames++) {
    const state = await page.evaluate((n) => window.advanceFrame(n), frames)
    done = state.done
    if (frames % 120 === 0) console.log((frames / 60).toFixed(1), state.level, state.turn, state.state)
    if (frames === 77) await page.screenshot({ path: out + '/封面.png' })
    const bytes = await page.screenshot({ type: 'jpeg', quality: 95, timeout: 15000 })
    if (!ff.stdin.write(bytes)) await once(ff.stdin, 'drain')
  }
  ff.stdin.end()
  if ((await exit)[0] !== 0 || !done) throw Error('Video encoding failed')
  const audio = await page.evaluate(async (frames) => {
    const ctx = new OfflineAudioContext(2, Math.round((44100 * frames) / 60), 44100)
    let now = 0
    const proxy = new Proxy(ctx, {
      get(o, k) {
        if (k === 'currentTime') return now
        if (k === 'state') return 'running'
        const value = Reflect.get(o, k, o)
        return typeof value === 'function' ? value.bind(o) : value
      }
    })
    window.AudioContext = function () {
      return proxy
    }
    const f = new qa.audio.constructor()
    f.arm()
    for (let cue of window.cues) {
      now = cue.at
      f.event(cue.name, cue)
    }
    const n = frames / 60
    f.gain.gain.setValueAtTime(0.68, n - 0.48)
    f.gain.gain.linearRampToValueAtTime(0, n - 0.006)
    const result = await ctx.startRendering(),
      a = result.getChannelData(0),
      b = result.getChannelData(1)
    const interleaved = new Int16Array(a.length * 2)
    const sample = (x) => Math.round(32765 * Math.max(-1, Math.min(1, x)))
    for (let i = 0; i < a.length; i++) {
      interleaved[2 * i] = sample(a[i])
      interleaved[2 * i + 1] = sample(b[i])
    }
    const bytes = new Uint8Array(interleaved.buffer)
    let chunks = []
    for (let i = 0; i < bytes.length; i += 24576)
      chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))))
    return chunks.join('')
  }, frames)
  writeFileSync(pcm, Buffer.from(audio, 'base64'))
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-i',
    file,
    '-f',
    's16le',
    '-ar',
    '44100',
    '-ac',
    '2',
    '-i',
    pcm,
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    '-shortest',
    dest
  ])
  console.log(dest, frames + ' frames, ' + (frames / rate).toFixed(2) + 's')
  rmSync(pcm)
  rmSync(file)
} finally {
  if (ff && ff.exitCode === null) ff.kill()
  await chrome.close()
}
