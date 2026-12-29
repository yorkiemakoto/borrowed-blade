import * as T from 'three'

import { readPayload } from '../core/payload.js'

export async function readLibrary() {
  const library = {}
  await Promise.all(
    [...document.querySelectorAll('[data-art]')].map(async (item) => {
      const [key, format] = item.dataset.art.split('.')
      const bytes = await readPayload(item)
      item.remove()
      if (format === 'geom') {
        library[key] = bytes.buffer
        return
      }
      const url = URL.createObjectURL(
        new Blob([bytes], { type: 'image/' + (format === 'jpg' ? 'jpeg' : format) })
      )
      const img = new Image()
      try {
        img.src = url
        await img.decode()
        const t = new T.Texture(img)
        t.name = key
        t.wrapS = T.RepeatWrapping
        const sky = key === 'dusk' || key === 'veil' || key === 'moon'
        t.wrapT = sky ? T.ClampToEdgeWrapping : T.RepeatWrapping
        t.colorSpace = T.NoColorSpace
        t.anisotropy = sky ? 1 : 4
        t.needsUpdate = true
        library[key] = t
      } finally {
        URL.revokeObjectURL(url)
      }
    })
  )
  packFabrics(library)
  return library
}

// Cloth, damask and leather are tinted per vertex. Each needs only the
// diffuse red channel for lightness. Carry it in the unused alpha of the
// normal field so skinned hands still fit WebGL's 16-sampler baseline.
function packFabrics(library) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  for (const name of ['cloth', 'damask', 'hide']) {
    const n = name + 'N',
      a = name + 'A'
    const { width: w, height: h } = library[n].image
    canvas.width = w
    canvas.height = h
    function read(map) {
      ctx.drawImage(map.image, 0, 0, w, h)
      return ctx.getImageData(0, 0, w, h).data
    }
    const normal = read(library[n]),
      dye = read(library[a])
    const data = new Uint8Array(normal.buffer, normal.byteOffset, normal.byteLength)
    for (let i = 0; i < data.length; i += 4) data[i + 3] = dye[i]
    const packed = new T.DataTexture(data, w, h, T.RGBAFormat)
    const src = library[n]
    for (const param of [
      'name',
      'wrapS',
      'wrapT',
      'minFilter',
      'magFilter',
      'anisotropy',
      'flipY',
      'generateMipmaps'
    ]) {
      packed[param] = src[param]
    }
    packed.needsUpdate = true
    library[n] = packed
    delete library[a]
  }
  canvas.width = canvas.height = 1
}
export function rockLibrary(buffer) {
  const result = []
  let k = 0
  while (k < buffer.byteLength) {
    const [nv, ni] = new Uint32Array(buffer, k, 2)
    const data = new T.InterleavedBuffer(new Int16Array(buffer, k + 8, nv * 8), 8)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0, true))
    geo.setAttribute('normal', new T.InterleavedBufferAttribute(data, 3, 3, true))
    geo.setAttribute('uv', new T.InterleavedBufferAttribute(data, 2, 6, true))
    k += nv * 16 + 8
    geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer, k, ni), 1))
    k += 2 * (ni + (ni % 2))
    geo.computeBoundingSphere()
    result.push(geo)
  }
  return result
}
