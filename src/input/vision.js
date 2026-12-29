import { Gesture, observe } from './gesture.js'
import { readPayload } from '../core/payload.js'

async function unpack(name, signal, type) {
  const raw = await readPayload(document.getElementById('data-' + name), signal)
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))
  const data = await new Response(stream).arrayBuffer()
  return type ? new Blob([data], { type }) : new Uint8Array(data)
}

async function makeTracker(f) {
  const { HandLandmarker } = await import(f.api)
  return HandLandmarker.createFromOptions(
    { wasmLoaderPath: f.loader, wasmBinaryPath: f.wasm },
    {
      baseOptions: { modelAssetBuffer: f.model, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.46,
      minTrackingConfidence: 0.45
    }
  )
}
function thread() {
  let tracker = null
  self.onmessage = async ({ data }) => {
    try {
      if (data.files) {
        const files = data.files
        for (const k of ['api', 'wasm', 'loader']) files[k] = URL.createObjectURL(files[k])
        tracker = await makeTracker(files)
        postMessage({ ready: true })
      } else {
        const result = tracker.detectForVideo(data.bitmap, data.t)
        postMessage({ points: result.landmarks[0] || null, t: data.t })
      }
    } catch (err) {
      postMessage({ failure: String(err) })
    } finally {
      if (data.bitmap) data.bitmap.close()
    }
  }
}
function workerStart(job, files) {
  return new Promise((resolve, reject) => {
    const src = new Blob([makeTracker.toString(), ';(', thread.toString(), ')()'], {
      type: 'text/javascript'
    })
    const task = new Worker(job.url(src))
    job.worker = task
    const timer = setTimeout(() => reject(Error('timeout')), 9500)
    const fail = () => {
      clearTimeout(timer)
      reject(Error('worker'))
    }
    job.cancelBoot = fail
    task.onerror = fail
    task.onmessage = ({ data }) => {
      if (data.ready) {
        clearTimeout(timer)
        job.cancelBoot = null
        resolve()
      } else if (data.failure) fail()
    }
    task.postMessage({ files })
  })
}

const chains = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [17, 0]
]
export function vision(d, ui, control) {
  const preview = document.getElementById('preview'),
    vid = preview.querySelector('video')
  const overlay = preview.querySelector('canvas'),
    bones = overlay.getContext('2d')
  const status = document.getElementById('cam-state')
  let generation = 0,
    live = null,
    readyAt = 0,
    holdSince = 0,
    mustClose = false,
    lastState = '',
    lastSeen = 0
  const hand = new Gesture()
  const label = (txt, ok = false) => {
    if (status.textContent !== txt) status.textContent = txt
    status.classList.toggle('tracked', ok)
  }
  function track(points, time) {
    const aspect = vid.videoWidth / Math.max(1, vid.videoHeight)
    const o = observe(points, aspect)
    bones.clearRect(0, 0, 360, 270)
    if (points) {
      lastSeen = time
      bones.lineWidth = 3.1
      bones.lineJoin = 'round'
      bones.strokeStyle = o.open ? '#6affdc' : '#ffe0a0'
      for (const chain of chains) {
        bones.beginPath()
        chain.forEach((i, j) => {
          const p = points[i]
          bones[j ? 'lineTo' : 'moveTo'](p.x * 360, p.y * 270)
        })
        bones.stroke()
      }
      bones.fillStyle = '#fff5ce'
      for (const p of points) {
        bones.beginPath()
        bones.arc(p.x * 360, p.y * 270, 3, 0, Math.PI * 2)
        bones.fill()
      }
    }
    if (time < readyAt) return
    if (d.paused || ui.mode) {
      hand.clear()
      holdSince = 0
      label(o ? '手已入镜' : '请将手放入画面')
      return
    }
    const out = hand.sample(o, time, d.sliding)
    if (d.state !== lastState) {
      if (d.terminal && d.state !== 'home') {
        mustClose = true
        holdSince = 0
      }
      if (d.state === 'home') mustClose = false
      lastState = d.state
    }
    if (d.terminal) {
      if (!out.held) {
        holdSince = 0
        mustClose = false
      }
      if (out.held && !mustClose) {
        if (!holdSince) holdSince = time
        const duration = d.state === 'home' ? 360 : 910
        if (time - holdSince >= duration) {
          control.airStart()
          control.hand(true, 0)
          holdSince = 0
        } else {
          label('张掌 ' + Math.round(((time - holdSince) * 100) / duration) + '%', true)
          return
        }
      }
      if (d.terminal) {
        label(
          mustClose
            ? '先收手，再张掌'
            : d.state === 'home'
              ? '张掌开始'
              : d.state === 'lost'
                ? '张掌重试'
                : '张掌继续'
        )
        return
      }
    }
    control.hand(out.held, out.lag, o ? { x: o.x, y: o.y * aspect } : null)
    if (d.sliding && o) {
      // Paint the tracked stroke on the mirrored preview. Only points from
      // the short swipe window are kept, never camera frames.
      const trail = hand.path
      bones.save()
      bones.lineCap = 'round'
      for (let j = 1; j < trail.length; j++) {
        const p = trail[j - 1],
          q = trail[j]
        bones.globalAlpha = (j / trail.length) * 0.88
        bones.strokeStyle = '#ffe08c'
        bones.lineWidth = 4 + (9 * j) / trail.length
        bones.beginPath()
        bones.moveTo((1 - p.x) * 360, p.y * aspect * 270)
        bones.lineTo((1 - q.x) * 360, q.y * aspect * 270)
        bones.stroke()
      }
      bones.restore()
    }
    if (out.right) control.swipe()
    let msg = out.held ? '已张掌' : o ? '已收掌' : '请将手放入画面'
    if (d.state === 'caught')
      msg = d.allowedExtra && d.held && d.swords < d.total ? '保持张掌接连剑' : '向右挥手 →'
    if (!o && time - lastSeen < 160) msg = '追踪中'
    label(msg, out.held)
  }
  function stopCamera(msg = '') {
    generation++
    const job = live
    live = null
    d.air = false
    hand.clear()
    holdSince = 0
    lastState = ''
    mustClose = false
    control.hand(false, 0)
    if (job) {
      clearTimeout(job.timeout)
      job.downloads.abort()
      if (job.frame) cancelAnimationFrame(job.frame)
      job.cancelBoot?.()
      job.stream?.getTracks().forEach((t) => t.stop())
      job.worker?.terminate()
      try {
        job.local?.close()
      } catch {}
      for (const url of job.urls) URL.revokeObjectURL(url)
    }
    vid.pause()
    vid.srcObject = null
    bones.clearRect(0, 0, 360, 270)
    // Chrome can keep the hidden close button focused for one more frame.
    // Release it now so the next Space starts a guard immediately.
    if (preview.contains(document.activeElement)) document.activeElement.blur()
    ui.cameraStatus('off')
    if (msg) ui.message(msg)
  }
  function failTracking(job) {
    if (job === live) stopCamera('此浏览器无法运行手势识别。可以用新版 Chrome 打开，或按住画面玩。')
  }
  async function startCamera() {
    const id = ++generation
    const job = (live = {
      downloads: new AbortController(),
      urls: [],
      url(blob) {
        let u = URL.createObjectURL(blob)
        this.urls.push(u)
        return u
      }
    })
    ui.cameraStatus('opening')
    label('等待摄像头授权')
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      stopCamera('这里不能访问摄像头。请用 Chrome 直接打开文件，或按住画面玩。')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 30 }
        }
      })
      if (id !== generation) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      job.stream = stream
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (job === live) stopCamera('摄像头已断开，仍可用鼠标或触屏玩')
      })
      vid.srcObject = stream
      preview.hidden = false
      vid.muted = true
      await vid.play()
      if (job !== live) return
      label('加载本机模型…')
      const { signal } = job.downloads
      const [api, loader, wasm, model] = await Promise.all([
        unpack('api', signal, 'text/javascript'),
        unpack('loader', signal, 'text/javascript'),
        unpack('wasm', signal, 'application/wasm'),
        unpack('model', signal)
      ])
      if (job !== live) return
      const files = { api, loader, wasm, model }
      try {
        if (!self.Worker || !self.OffscreenCanvas || !self.createImageBitmap) throw Error('main')
        await workerStart(job, files)
      } catch {
        if (job !== live) return
        job.worker?.terminate()
        job.worker = null
        job.cancelBoot = null
        job.local = await makeTracker({
          api: job.url(api),
          loader: job.url(loader),
          wasm: job.url(wasm),
          model
        })
        if (job !== live) {
          job.local.close()
          return
        }
      }
      let when = -100,
        lastVideo = -1,
        working = false
      if (job.worker) {
        job.worker.onmessage = ({ data }) => {
          if (job !== live) return
          working = false
          clearTimeout(job.timeout)
          if (data.failure) {
            failTracking(job)
            return
          }
          track(data.points, data.t)
        }
        job.worker.onerror = () => failTracking(job)
      }
      readyAt = performance.now() + 275
      d.air = true
      ui.cameraStatus('ready')
      label('请张开手掌')
      async function infer(now) {
        if (job !== live) return
        job.frame = requestAnimationFrame(infer)
        if (
          working ||
          vid.readyState < 2 ||
          lastVideo === vid.currentTime ||
          now - when < (job.worker ? 33 : 51)
        )
          return
        working = true
        lastVideo = vid.currentTime
        when = now
        try {
          if (job.worker) {
            const bitmap = await createImageBitmap(vid)
            if (job !== live) {
              bitmap.close()
              return
            }
            job.timeout = setTimeout(() => failTracking(job), 4000)
            job.worker.postMessage({ bitmap, t: now }, [bitmap])
          } else {
            let out = job.local.detectForVideo(vid, now)
            track(out.landmarks[0] || null, now)
            working = false
          }
        } catch {
          failTracking(job)
        }
      }
      job.frame = requestAnimationFrame(infer)
    } catch (err) {
      if (job !== live) return
      if (job.stream) failTracking(job)
      else
        stopCamera(
          err.name === 'NotAllowedError'
            ? '没有取得摄像头权限。仍可按住画面接剑。'
            : err.name === 'NotFoundError'
              ? '没有检测到摄像头。仍可按住画面接剑。'
              : '暂时无法使用摄像头。可检查其他应用是否正在占用。'
        )
    }
  }

  return {
    start: startCamera,
    stop: stopCamera,
    get live() {
      return !!live
    },
    get worker() {
      return !!live?.worker
    }
  }
}
