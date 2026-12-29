// Check the distributable files over HTTP without requiring a graphics driver.
// tests/pages.mjs exercises the playable site in a WebGL 2 browser.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { serve } from '../tools/serve.mjs'

function resources(html) {
  const pattern =
    /<script type="application\/octet-stream" (?:data-art="([^"]+)"|id="data-([^"]+)")(?: data-src="([^"]+)")?>([^<]*)<\/script>/g
  const result = new Map()
  for (const [, art, tracker, path, data] of html.matchAll(pattern)) {
    const key = art || tracker
    assert(!result.has(key), `Duplicate asset ${key}`)
    result.set(key, { path, data })
  }
  return result
}

const offline = readFileSync('index.html', 'utf8')
const inline = resources(offline)
assert(!offline.includes("connect-src 'self'"))
const { server, url } = await serve({ pages: true })
try {
  const page = await fetch(url)
  assert.equal(page.status, 200)
  const html = await page.text()
  assert(html.includes("connect-src 'self' blob:"))
  const files = resources(html)
  const art = readdirSync('assets/art')
  const hands = ['api', 'loader', 'model', 'wasm']
  const expected = [...art, ...hands].sort()
  assert.deepEqual([...inline.keys()].sort(), expected)
  assert.deepEqual([...files.keys()].sort(), expected)
  const script = (source) => source.slice(source.lastIndexOf('<script>') + 8, source.lastIndexOf('</script>'))
  assert(script(html).trim().length > 0)
  assert(script(html) === script(offline), 'The game bundles differ')
  for (const source of [html, offline]) {
    assert(!/\/\*(ENTRY|STYLES)\*\/|@@(brush|title)@@|<!--DATA-->/.test(source))
    assert(source.includes(readFileSync('LICENSE', 'utf8').trim()))
  }

  for (const [key, { path, data }] of files) {
    const tracker = hands.includes(key)
    assert.equal(data, '')
    assert.equal(inline.get(key).path, undefined)
    const asset = new URL(path, url)
    assert(asset.href.startsWith(url), `Asset outside project path: ${path}`)
    const response = await fetch(asset)
    assert.equal(response.status, 200, path)
    const bytes = Buffer.from(await response.arrayBuffer())
    assert(bytes.length > 0, path)
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
    assert(path.includes(`.${hash}.`), path)
    assert(bytes.equals(Buffer.from(inline.get(key).data, 'base64')), `Builds disagree on ${key}`)
    if (!tracker) {
      assert(bytes.equals(readFileSync('assets/art/' + key)), key)
      continue
    }
    const raw = gunzipSync(bytes)
    assert(raw.length > 0, key)
    if (key === 'wasm') assert(WebAssembly.validate(raw), 'Invalid hand tracking runtime')
    if (key === 'model') assert(raw.equals(readFileSync('assets/hand_landmarker.task')), key)
  }
  console.log(`✓ Same game, ${art.length} art files and ${hands.length} tracker files in both builds`)
  console.log('✓ Checked the project subpath, content hashes, WebAssembly, model and MIT notice')
} finally {
  server.close()
}
