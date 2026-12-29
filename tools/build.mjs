import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, parse } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const fast = process.argv.includes('--fast')
const pages = process.argv.includes('--pages')
if (fast && pages) throw new Error('The Pages build requires gesture support.')

const output = pages ? 'dist/index.html' : fast ? '.cache/preview.html' : 'index.html'
const read = (path) => readFileSync(path, 'utf8')
const media = 'node_modules/@mediapipe/tasks-vision/'
const tracker = {
  api: media + 'vision_bundle.mjs',
  loader: media + 'wasm/vision_wasm_internal.js',
  wasm: media + 'wasm/vision_wasm_internal.wasm',
  model: 'assets/hand_landmarker.task'
}

const {
  outputFiles: [bundle]
} = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  minify: !fast,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  legalComments: 'inline',
  charset: 'utf8'
})

if (pages) {
  rmSync('dist', { recursive: true, force: true })
  for (const dir of ['art', 'hands']) mkdirSync('dist/' + dir, { recursive: true })
}

// Keep one HTML template for both builds. Relative paths also work on
// project sites hosted below /<repository>/ or on a custom domain.
function payload(dir, file, bytes, attribute) {
  const tag = `<script type="application/octet-stream" ${attribute}`
  if (!pages) return `${tag}>${bytes.toString('base64')}</script>`
  const { name, ext } = parse(file)
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
  const path = `${dir}/${name}.${hash}${ext}`
  writeFileSync('dist/' + path, bytes)
  return `${tag} data-src="${path}"></script>`
}

const data = []
for (const name of readdirSync('assets/art').sort()) {
  if (!/^[a-zA-Z0-9_-]+\.(jpg|webp|geom|png)$/.test(name)) continue
  data.push(payload('art', name, readFileSync('assets/art/' + name), `data-art="${name}"`))
}

if (!fast) {
  for (const [name, path] of Object.entries(tracker)) {
    // .bin keeps static hosts from applying transparent gzip decoding.
    const compressed = gzipSync(readFileSync(path), { level: 7 })
    data.push(payload('hands', name + '.bin', compressed, `id="data-${name}"`))
  }
}

const notices = [
  'LICENSE',
  ...readdirSync('licenses')
    .filter((name) => name.endsWith('.txt'))
    .sort()
    .map((name) => 'licenses/' + name)
]
  .map(read)
  .join('\n\n')
  .replaceAll('-->', '-- >')
const css = read('src/game.css').replace(/@@(title|brush)@@/g, (_, font) =>
  readFileSync('assets/' + font + '.woff2').toString('base64')
)
const template = read('src/page.html')
const html = template
  .replace('connect-src blob:', pages ? "connect-src 'self' blob:" : 'connect-src blob:')
  .replace('/*STYLES*/', () => css)
  .replace('/*ENTRY*/', () => bundle.text)
  .replace('<!--DATA-->', () => data.join('\n') + '\n<!--\n' + notices + '\n-->')

mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, html)
console.log(output, (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
