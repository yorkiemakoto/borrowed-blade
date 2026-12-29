import * as T from 'three'

// Each pass can see a different subset of the same shoreline. Never
// cull from the previous pass's compacted array. Keep the source poses,
// colours and conservative spheres, and compact only when the set changes.
// The parent groups of these batches are static in world space.
export function visibleBatch(mesh, select) {
  const count = mesh.count
  const spheres = [],
    chosen = new Int32Array(count)
  const geometry = mesh.geometry
  if (!geometry.boundingSphere) geometry.computeBoundingSphere()
  const matrix = new T.Matrix4()
  const matrices = mesh.instanceMatrix.array.slice()
  const colors = mesh.instanceColor?.array.slice()
  for (let i = 0; i < count; i++) {
    matrix.fromArray(matrices, 16 * i)
    const sphere = geometry.boundingSphere.clone().applyMatrix4(matrix)
    sphere.radius += 0.047
    spheres.push(sphere)
    chosen[i] = i
  }
  // Retain the all-instance bounds even when a reflection sees none.
  mesh.computeBoundingSphere()
  function update(frustum, camera, picture) {
    let live = 0,
      changed = false
    for (let i = 0; i < count; i++) {
      if (frustum && !frustum.intersectsSphere(spheres[i])) continue
      if (select && !select(i, camera, picture)) continue
      if (i !== chosen[live]) {
        mesh.instanceMatrix.array.set(matrices.subarray(16 * i, 16 * i + 16), 16 * live)
        if (colors) mesh.instanceColor.array.set(colors.subarray(3 * i, 3 * i + 3), 3 * live)
        chosen[live] = i
        changed = true
      }
      live++
    }
    mesh.count = live
    if (changed) {
      mesh.instanceMatrix.needsUpdate = true
      if (colors) mesh.instanceColor.needsUpdate = true
    }
    return live
  }
  return { mesh, update }
}

export function isolateInstances(ctx) {
  const frustum = new T.Frustum(),
    clip = new T.Matrix4()
  const list = ctx.rockDraws ?? []
  // Scene.onBeforeRender runs before Three builds its draw list or uploads
  // instance attributes, including for the orthographic shadow cameras.
  ctx.scene.onBeforeRender = function (renderer, scene, camera) {
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip)
    for (const { mesh, update } of list) {
      if (!mesh.layers.test(camera.layers)) continue
      let parent = mesh
      while (parent && parent.visible) parent = parent.parent
      if (parent) continue
      update(frustum, camera, ctx.picture)
    }
  }
}
// Preserve the silhouette rings at a pillar's foot and crown while
// reducing the number of interior samples used by blurred reflections.
// The coarser draw has its own index, but reuses every vertex attribute.
export function coarseIndices(charts, stride = 2) {
  const out = []
  let start = 0
  for (const { nx, ny, wrapped } of charts) {
    const width = wrapped ? nx : nx + 1
    for (let j = 0; j < ny; j += stride) {
      const lo = start + j * width,
        hi = start + Math.min(ny, j + stride) * width
      for (let i = 0; i < nx; i += stride) {
        const m = wrapped && i + stride >= nx ? 0 : Math.min(nx, i + stride)
        out.push(lo + i, hi + i, lo + m, lo + m, hi + i, hi + m)
      }
    }
    start += width * (ny + 1)
  }
  return out
}
export function reflectionSurface(surface, charts, stride = 2) {
  const g = new T.BufferGeometry(),
    base = surface.geometry
  for (let [key, data] of Object.entries(base.attributes)) g.setAttribute(key, data)
  g.setIndex(coarseIndices(charts, stride))
  const proxy = new T.Mesh(g, surface.material)
  proxy.name = surface.name + '倒影'
  proxy.renderOrder = surface.renderOrder
  proxy.layers.set(2)
  surface.parent.add(proxy)
  return proxy
}
// High precision and projected profiles share attributes. Keep the high
// precision range between passes, including ray tests along the shore.
const projected = new WeakMap()
export function addProfile(g, indices) {
  const original = g.index.array
  const all = new original.constructor(original.length + indices.length)
  all.set(original)
  all.set(indices, original.length)
  g.setIndex(new T.BufferAttribute(all, 1))
  g.setDrawRange(0, original.length)
  projected.set(g, { start: original.length, count: indices.length })
}
export function rockProfiles(list, buffer) {
  const data = new Uint16Array(buffer)
  let k = 0
  for (let i = 1; i < list.length; i += 2) {
    const len = data[k++]
    addProfile(list[i], data.subarray(k, k + len))
    k += len
  }
}
export function useProfile(mesh, ctx) {
  const range = projected.get(mesh.geometry)
  if (!range) return
  mesh.onBeforeRender = (renderer, scene, camera, g) => {
    const layer = camera.layers.mask
    if ((layer === 4 || layer === 8) && !ctx.picture.fullMirrors) g.setDrawRange(range.start, range.count)
  }
  mesh.onAfterRender = (renderer, scene, camera, g) => g.setDrawRange(0, range.start)
}
// A zoom lens can bring even a distant island to the front of a shot.
// Use the same transform and selection rule in both draws. Separate
// thresholds keep a slight camera oscillation from switching every frame.
export function nearby(batch) {
  const chosen = new Uint8Array(batch.length)
  const limits = batch.map(([m]) => {
    const p = new T.Vector3().setFromMatrixPosition(m)
    return { p, size: m.getMaxScaleOnAxis() }
  })
  function high(index, camera, picture) {
    if (camera.layers.mask !== 1 || !camera.isPerspectiveCamera) return false
    const { p, size } = limits[index]
    const threshold = picture.fullMirrors ? 0.278 : picture.tier >= 3 ? 1.17 : 0.549
    const band = chosen[index] ? 0.807 : 1
    const size2 = (size * camera.projectionMatrix.elements[5]) / (threshold * band)
    const close = p.distanceToSquared(camera.position) < size2 * size2
    chosen[index] = close ? 1 : 0
    return close
  }
  return { high, low: (i, camera, picture) => !high(i, camera, picture) }
}
