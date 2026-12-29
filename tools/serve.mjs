import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const cwd = fileURLToPath(root)

function buildOffline() {
  execFileSync(process.execPath, ['tools/build.mjs'], { cwd, stdio: 'inherit' })
  return readFileSync(new URL('index.html', root))
}

// Serve only generated files. A project subdirectory exposes accidental
// root-relative URLs during local development and in the Pages smoke test.
export async function serve({ pages = false, port = 0 } = {}) {
  const prefix = pages ? '/borrowed-blade/' : '/'
  const routes = new Map()
  if (pages) {
    const dist = new URL('dist/', root)
    routes.set(prefix + 'index.html', () => readFileSync(new URL('index.html', dist)))
    for (const folder of ['art', 'hands']) {
      for (const name of readdirSync(new URL(folder + '/', dist))) {
        const path = folder + '/' + name
        routes.set(prefix + path, () => readFileSync(new URL(path, dist)))
      }
    }
  } else {
    routes.set('/index.html', buildOffline)
  }
  routes.set(prefix, routes.get(prefix + 'index.html'))

  const server = createServer((req, res) => {
    const path = req.url.split('?')[0]
    const read = routes.get(path)
    if (!read) {
      res.writeHead(404).end()
      return
    }
    try {
      const data = read()
      const type =
        path === prefix || path.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream'
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(data)
    } catch (err) {
      console.error(err)
      res.writeHead(500).end('Could not serve the game. Check terminal output.')
    }
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  return { server, url: `http://127.0.0.1:${server.address().port}${prefix}` }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve({
    pages: process.argv.includes('--pages'),
    port: Number(process.env.PORT || 4173)
  })
  console.log(url)
}
