// Offline integration check against the actual single-file release.
// Uses synthetic touch and denied permissions. No hardware is accessed.
import assert from 'node:assert/strict'
import { launchBrowser, monitorPage } from './browserSupport.mjs'
import { readFileSync } from 'node:fs'
const file = new URL('../index.html?qa=1', import.meta.url)
const html = readFileSync(file, 'utf8')
for (const asset of ['api', 'loader', 'wasm', 'model'])
  assert.ok(html.includes('id="data-' + asset + '"'), asset)
const browser = await launchBrowser()
try {
  const page = await browser.newPage({
    offline: true,
    hasTouch: true,
    viewport: { width: 1260, height: 760 }
  })
  page.setDefaultTimeout(13000)
  const { error, requests } = await monitorPage(page)
  const read = (fn, arg) => page.evaluate(fn, arg)
  const action = (a, within = '') =>
    page.locator((within ? within + ' ' : '') + '[data-act="' + a + '"]').click()
  const wait = (s) => page.waitForFunction((s) => qa.game.state === s, s)
  const move = (x, y) => page.mouse.move(x, y)
  const ready = async () => {
    await page.locator('#play').waitFor()
    await read(async () => {
      await document.fonts.ready
    })
    assert.equal(await read(() => document.getElementById('bad').hidden), true)
    assert.equal(await read(() => !!qa.ctx.renderer.getContext().getParameter), true)
    assert.equal(await read(() => window.access.length), 0)
  }
  const change = async (width, height) => {
    await page.setViewportSize({ width, height })
    await page.waitForFunction((a) => Math.abs(qa.ctx.camera.aspect - a) < 0.0001, width / height)
  }
  const visibleLayout = async (sel) => {
    const bad = await read(
      (sel) =>
        [...document.querySelectorAll(sel)]
          .filter((el) => {
            const { x, y, right, bottom, width, height } = el.getBoundingClientRect()
            return (
              width &&
              height &&
              (x < -0.5 || y < -0.5 || right > innerWidth + 0.5 || bottom > innerHeight + 0.5)
            )
          })
          .map((el) => el.id || el.dataset.act || el.className),
      sel
    )
    assert.deepEqual(bad, [], 'outside viewport ' + JSON.stringify(page.viewportSize()) + ' ' + bad)
  }
  await page.goto(file.href)
  await ready()
  for (const size of [
    [320, 568],
    [375, 667],
    [390, 844],
    [844, 390],
    [667, 375],
    [740, 740],
    [928, 768],
    [1920, 1080],
    [1260, 760]
  ]) {
    await change(...size)
    await visibleLayout('#tools button,#start-row button,#title,#levels,.micro')
  }
  console.log('✓ Offline WebGL2 startup and nine viewport sizes')
  await action('options')
  await page.locator('#quality').selectOption('speed')
  assert.equal(await read(() => qa.ctx.picture.tier), 3)
  await action('confirm')
  assert.equal(await read(() => qa.game.state), 'home')
  await action('help')
  assert.equal(await read(() => qa.ui.mode), 'help')
  await page.keyboard.press('Escape')
  await page.locator('#panel').waitFor({ state: 'hidden' })
  await action('camera', '#front')
  assert.equal(await read(() => access.length), 0)
  await action('cancelcam')
  assert.equal(await read(() => access.length), 0)
  await action('camera', '#front')
  await action('confirm')
  await page.locator('#message').waitFor()
  assert.ok((await page.locator('#message').textContent()).includes('权限'))
  assert.deepEqual(await read(() => [access.length, access[0].audio, qa.game.air, qa.controls.cam.live]), [
    1,
    false,
    false,
    false
  ])
  console.log('✓ Camera consent, cancellation, denial and input fallback')
  await page.keyboard.press('ArrowRight')
  assert.equal(await read(() => qa.game.level), 1)
  await page.keyboard.press('ArrowLeft')
  assert.equal(await read(() => qa.game.level), 0)
  await action('start')
  await page.keyboard.down('Space')
  await wait('inbound')
  await page.keyboard.press('Escape')
  await page.keyboard.up('Space')
  const now = await read(() => qa.game.clock)
  assert.equal(await read(() => qa.game.paused), true)
  await change(390, 844)
  await page.locator('#quality').selectOption('silk')
  assert.equal(await read(() => qa.ctx.picture.tier), 0)
  await action('instructions')
  await action('confirm')
  assert.equal(await read(() => qa.ui.mode), 'pause')
  await page.locator('#slow').check()
  await page.locator('#reduce').check()
  await page.locator('#sound').uncheck()
  assert.deepEqual(await read(() => [qa.game.clock, qa.game.slow, qa.ctx.reduce, qa.audio.active]), [
    now,
    true,
    true,
    false
  ])
  await action('confirm')
  await page.keyboard.down('Space')
  await wait('caught')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.up('Space')
  await wait('hit')
  assert.equal(await read(() => qa.game.other), 5)
  await page.keyboard.press('p')
  await action('home', '#panel')
  await page.reload()
  await ready()
  assert.equal(await page.locator('#quality').inputValue(), 'silk')
  assert.equal(await read(() => qa.ctx.picture.tier), 0)
  await action('options')
  await page.locator('#quality').selectOption('auto')
  await action('confirm')
  assert.deepEqual(await read(() => [qa.game.slow, qa.ctx.reduce, qa.audio.active]), [true, true, false])
  console.log('✓ Keyboard parry, pause, resize, help and saved preferences')
  // Deliver native touch events through Chromium so the browser's gesture
  // recognition, touch-action and pointer capture participate in the test.
  await page.locator('#play').tap()
  await wait('ready')
  const client = await page.context().newCDPSession(page)
  const touch = (type, x) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === null ? [] : [{ id: 1, x, y: 390, radiusX: 6, radiusY: 6 }]
    })
  await touch('touchStart', 104)
  await wait('caught')
  await visibleLayout('#meters,.name,.charge,#prompt,#tools button,#chain')
  await touch('touchMove', 128)
  await touch('touchMove', 225)
  await touch('touchEnd', null)
  await client.detach()
  await wait('hit')
  assert.deepEqual(await read(() => [qa.game.hp, qa.game.other, qa.game.held]), [4, 5, false])
  await action('pause')
  await page.locator('#slow').uncheck()
  await page.locator('#reduce').uncheck()
  await page.locator('#sound').check()
  const frame = await read(() => qa.game.clock)
  await action('photo')
  assert.equal(await read(() => qa.controls.photo.active), true)
  for (const size of [
    [320, 568],
    [667, 375],
    [946, 555],
    [390, 844]
  ]) {
    await change(...size)
    await visibleLayout('#photo button,.shot-row,#magnify,#iris')
  }
  const snap = () =>
    read(() => {
      const { subject, close, zoom, centre, target } = qa.controls.photo.rig
      return { subject, close, zoom, aim: centre.toArray(), at: target.toArray(), clock: qa.game.clock }
    })
  await page.keyboard.press('1')
  await page.keyboard.press('c')
  await page.waitForFunction(() => qa.ctx.focus.amount > 0.8)
  assert.equal((await snap()).close, true)
  await page.touchscreen.tap(195, 421)
  await page.locator('#focus-mark').waitFor()
  const distance = parseFloat(await page.locator('#focus-distance').textContent())
  assert.ok(distance > 0.12 && distance < 1.1, 'no hero at centre of close-up')
  const { at } = await snap()
  const pinch = await page.context().newCDPSession(page)
  const two = (type, d) =>
    pinch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: d
        ? [
            { id: 11, x: 195 - d, y: 426 },
            { id: 12, x: 195 + d, y: 426 }
          ]
        : []
    })
  await two('touchStart', 49)
  await two('touchMove', 61)
  await two('touchMove', 76)
  await two('touchEnd', 0)
  await pinch.detach()
  const pinched = await snap()
  assert.ok(pinched.zoom > 1.33)
  assert.deepEqual(pinched.at, at)
  assert.equal(pinched.clock, frame)
  await page.keyboard.press('0')
  await page.waitForFunction(() => !qa.ctx.focus.amount)
  await page.keyboard.press('2')
  await page.locator('#detail-shot').tap()
  await page.waitForFunction(() => qa.ctx.focus.amount > 0.8)
  await page.mouse.dblclick(194, 399)
  assert.ok((await snap()).zoom > 1.5)
  await page.keyboard.press('f')
  await page.keyboard.press('r')
  assert.equal((await snap()).subject, 0)
  assert.equal((await snap()).zoom, 1)
  const photo = async (point) => {
    await page.locator('[data-aim="' + point + '"]').click()
    const result = page.waitForEvent('download')
    await action('photo-save')
    const file = await result
    assert.match(file.suggestedFilename(), /^借剑-落霞渡-.*\.png$/)
    const data = readFileSync(await file.path())
    assert.equal(data.readUInt32BE(0), 0x89504e47)
    assert.equal(data.readUInt32BE(16), 390)
    assert.equal(data.readUInt32BE(20), 844)
    assert.ok(data.length > 40000, 'empty scene')
    return data
  }
  const hero = await photo(1)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Equal')
  const foe = await photo(2)
  assert.equal(hero.equals(foe), false)
  await action('photo-reset')
  await page.keyboard.press('Escape')
  assert.deepEqual(await read(() => [qa.ui.mode, qa.game.clock]), ['pause', frame])
  await action('confirm')
  await page.waitForFunction((t) => qa.game.clock > t, frame)
  await page.keyboard.press('t')
  assert.equal(await read(() => qa.controls.photo.active), true)
  await action('photo-back')
  await action('home', '#panel')
  console.log('✓ Portrait touch, swipe, frozen camera, distinct PNG files and resume')
  await change(1180, 650)
  await move(326, 342)
  await page.mouse.down()
  await wait('caught')
  await page.keyboard.press('t')
  await page.keyboard.press('3')
  assert.equal((await snap()).subject, 3)
  await page.keyboard.press('c')
  assert.equal((await snap()).close, true)
  await page.keyboard.press('Escape')
  await page.keyboard.press('p')
  await page.mouse.up()
  await page.mouse.down()
  await move(411, 352)
  await page.mouse.up()
  await wait('hit')
  assert.equal(await read(() => qa.game.stats.hits), 1)
  await read(() => {
    qa.freeze = true
    window.tick = () => qa.step(1 / 30)
    for (let n = 0; n < 750 && !qa.game.terminal; n++) tick()
  })
  await wait('lost')
  await action('advance')
  assert.deepEqual(await read(() => [qa.game.hp, qa.game.turn, qa.game.state]), [4, 0, 'ready'])
  console.log('✓ Mouse from title, damage, loss, retry and health reset')
  for (let level = 0; level < 3; level++) {
    assert.equal(await read(() => qa.game.level), level)
    await read(() => {
      const d = qa.game
      d.guard(true)
      for (let n = 0; n < 1800 && !d.terminal; n++) {
        d.guard(d.move !== 'sweep')
        if (d.state === 'caught' && d.swords === d.total) d.launch()
        tick()
      }
    })
    await wait('won')
    assert.equal(await read(() => qa.game.hp), 4)
    assert.equal(await page.locator('#result-rank').innerText(), '无伤')
    await visibleLayout('#result-actions button,#ends .textbtn,#result-label')
    assert.ok(await read((i) => JSON.parse(localStorage.getItem('jiejian:v1'))['win' + i] > 0, level))
    await action('advance')
  }
  assert.equal(await read(() => qa.game.endless), true)
  await read(() => {
    const d = qa.game
    d.guard(true)
    for (let n = 0; n < 7200 && !d.terminal; n++) {
      d.guard(d.cleared < 3 && d.move !== 'sweep')
      if (d.state === 'caught' && d.swords === d.total) d.launch()
      tick()
    }
  })
  await wait('lost')
  assert.equal(await read(() => qa.game.cleared), 3)
  await action('home', '#ends')
  assert.equal(await page.locator('#stage-win').isVisible(), false)
  assert.match(await page.locator('#entry-hint').textContent(), /最高/)
  assert.ok(await read(() => JSON.parse(localStorage.getItem('jiejian:v1')).win3 > 0))
  // Decode all four embedded assets and run the real MediaPipe worker with
  // a generated empty scene. The test never asks Chrome for an actual device.
  await read(() => (window.allowFake = true))
  await action('camera', '#front')
  await action('confirm')
  await page.waitForFunction(() => qa.game.air && qa.controls.cam.live)
  await page.waitForFunction(() => document.getElementById('cam-state').textContent === '张掌开始')
  assert.equal(await read(() => qa.game.state), 'home')
  assert.equal(await read(() => window.fake.active), true)
  assert.equal(await read(() => window.access.at(-1).audio), false)
  await action('stop-camera')
  assert.deepEqual(await read(() => [qa.game.air, qa.controls.cam.live, window.fake.active]), [
    false,
    false,
    false
  ])
  console.log('✓ Real offline hand model, synthetic video, no false start and camera teardown')
  assert.equal(await read(() => qa.ctx.renderer.getContext().getError()), 0)
  assert.deepEqual(requests, [])
  assert.deepEqual(error, [])
  console.log('✓ All chapters, three endless encounters, scores, no external requests or JS/WebGL errors')
  await page.close()
} finally {
  await browser.close()
}
