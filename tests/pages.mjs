// Smoke-test the same files that will reach Pages, with no game debug hooks.
// Pass an HTTPS Pages URL to repeat the check against a live deployment.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { serve } from '../tools/serve.mjs'
import { launchBrowser, monitorPage } from './browserSupport.mjs'

const browser = await launchBrowser()
let local
try {
  const remote = process.argv[2]
  if (!remote) local = await serve({ pages: true })
  const url = new URL(remote || local.url)
  const page = await browser.newPage({ viewport: { width: 896, height: 504 } })
  const { error, requests } = await monitorPage(page)
  page.setDefaultTimeout(90000)
  const handFiles = () => requests.filter((path) => path.startsWith(new URL('hands/', url).href))
  const click = (name) => page.locator(`[data-act="${name}"]:visible`).click()
  // Sample on every animation frame. A successful hit lasts less than a second.
  const state = (name) =>
    page.waitForFunction((expected) => document.getElementById('game').dataset.state === expected, name)
  page.on('response', (res) => {
    if (res.status() >= 400) error.push(res.status() + ' ' + res.url())
  })
  page.on('requestfailed', (req) => error.push(req.url() + ' ' + req.failure()?.errorText))
  const response = await page.goto(url.href)
  assert.equal(response.status(), 200)
  await page.locator('#play:visible, #bad:visible').first().waitFor()
  assert.deepEqual(error, [])
  await state('home')
  assert.equal(await page.evaluate(() => window.access.length), 0)
  assert.deepEqual(handFiles(), [])
  const art = requests.filter((path) => path.startsWith(new URL('art/', url).href))
  assert.equal(art.length, readdirSync(new URL('../assets/art/', import.meta.url)).length)
  console.log(`✓ ${url.href} loaded ${art.length} art files without downloading the tracker`)

  await click('camera')
  await click('confirm')
  await page.locator('#message').waitFor()
  assert.equal(await page.evaluate(() => window.access.length), 1)
  assert.deepEqual(handFiles(), [])
  await page.evaluate(() => {
    window.allowFake = true
  })
  await click('camera')
  await click('confirm')
  await page.waitForFunction(() => document.getElementById('cam-state').textContent === '张掌开始')
  assert.deepEqual(
    handFiles()
      .map((path) => path.split('/').pop().split('.')[0])
      .sort(),
    ['api', 'loader', 'model', 'wasm']
  )
  await click('stop-camera')
  assert.equal(await page.evaluate(() => window.fake.active), false)
  console.log('✓ Denied permission, opt-in model loading, synthetic camera and teardown')

  assert.equal(await page.evaluate(() => document.activeElement.closest('#cam-panel') === null), true)
  await page.keyboard.down('Space')
  await state('caught')
  await page.keyboard.press('ArrowRight')
  await state('hit')
  await page.keyboard.up('Space')
  assert.equal(await page.evaluate(() => document.querySelector('#view').getContext('webgl2').getError()), 0)
  assert.deepEqual(
    requests.filter((path) => !path.startsWith(url.href)),
    []
  )
  assert.deepEqual(error, [])
  console.log('✓ Caught and returned a sword with no external requests or WebGL errors')
} finally {
  await browser.close()
  local?.server.close()
}
