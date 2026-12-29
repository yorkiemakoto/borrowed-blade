import { chromium } from 'playwright-core'

export function launchBrowser() {
  return chromium.launch({
    headless: true,
    channel: 'chrome',
    args: [
      '--disable-background-networking',
      '--use-fake-device-for-media-stream',
      '--enable-unsafe-swiftshader'
    ]
  })
}

// Use synthetic video and deny access until the test explicitly opts in.
export async function monitorPage(page) {
  const error = [],
    requests = []
  page.on('pageerror', (e) => error.push(e.message))
  page.on('console', (m) => {
    // The native TFLite constructor prints this informational line to stderr.
    if (m.text() === 'INFO: Created TensorFlow Lite XNNPACK delegate for CPU.') return
    if (m.type() === 'error') error.push(m.text().slice(0, 300))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  await page.addInitScript(() => {
    window.access = []
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async (opts) => {
        window.access.push(opts)
        if (window.allowFake) {
          const input = document.createElement('canvas')
          input.width = 320
          input.height = 240
          const paint = input.getContext('2d')
          const fake = (window.fake = input.captureStream(20))
          const draw = () => {
            if (!fake.active) return
            paint.fillStyle = '#22333b'
            paint.fillRect(0, 0, 320, 240)
            paint.fillStyle = '#efd192'
            paint.fillRect((performance.now() / 25) % 320, 80, 30, 40)
            requestAnimationFrame(draw)
          }
          draw()
          return fake
        }
        throw new DOMException('Simulated refusal', 'NotAllowedError')
      }
    })
  })

  return { error, requests }
}
