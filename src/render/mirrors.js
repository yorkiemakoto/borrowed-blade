import * as T from 'three'
import { clamp } from '../core/forge.js'

export const lakeLevel = -0.265

// A blade can fracture or change hands between draws. Sample materials at
// draw time so a scene swap, a hidden rig or a broken blade always works.
export function reflectionPass(scene) {
  const nodes = [],
    original = []
  function useMirror(o) {
    if (o.material?.reflection) {
      nodes.push(o)
      original.push(o.material)
      o.material = o.material.reflection
    }
  }
  return function draw(renderer, camera) {
    scene.traverseVisible(useMirror)
    try {
      renderer.render(scene, camera)
    } finally {
      for (let i = 0; i < nodes.length; ++i) nodes[i].material = original[i]
      original.length = nodes.length = 0
    }
  }
}
function planar(ctx, height, layer) {
  const { camera, renderer, scene } = ctx
  const renderSurface = reflectionPass(scene)
  const mirror = new T.PerspectiveCamera()
  mirror.layers.set(layer)
  const target = new T.Vector3(),
    up = new T.Vector3(0, 1, 0)
  const plane = new T.Plane(),
    clip = new T.Vector4(),
    corner = new T.Vector4()
  const vp = new T.Matrix4()
  const q = new T.Vector3()
  const image = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
    type: ctx.hdr ? T.HalfFloatType : T.UnsignedByteType
  })
  image.texture.generateMipmaps = true
  function render() {
    camera.getWorldPosition(mirror.position)
    mirror.position.y = 2 * height - mirror.position.y
    camera.getWorldDirection(target).reflect(up).add(mirror.position)
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(up)
    mirror.lookAt(target)
    mirror.updateMatrixWorld()
    // Overscan leaves space for ripples outside the screen. Set the oblique
    // near plane to the reflecting surface so submerged facets never reflect.
    const p = mirror.projectionMatrix.copy(camera.projectionMatrix)
    const e = p.elements
    e[0] *= 0.865
    e[5] *= 0.865
    plane.set(up, -height + 0.006).applyMatrix4(mirror.matrixWorldInverse)
    const n = plane.normal
    clip.set(n.x, n.y, n.z, plane.constant)
    corner.set((Math.sign(n.x) + e[8]) / e[0], (Math.sign(n.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
    const d = clip.dot(corner)
    if (d > 0.0001) {
      clip.multiplyScalar(2 / d)
      e[2] = clip.x
      e[6] = clip.y
      e[10] = clip.z + 1
      e[14] = clip.w
    }
    mirror.projectionMatrixInverse.copy(p).invert()
    vp.multiplyMatrices(p, mirror.matrixWorldInverse)
    // The upper part of the reflected view lies outside the pavement or
    // above the horizon. Keep a guard band for roughness and wave slopes.
    let vMax = -1
    if (layer === 2 && ctx.picture.tier < 2) {
      const row = vp.elements
      for (let k = 0; k < 24; k++) {
        q.set(4.71 * Math.cos((k * Math.PI) / 12), 0, 4.71 * Math.sin((k * Math.PI) / 12))
        if (q.x * row[3] + q.z * row[11] + row[15] < 0.01) {
          vMax = 1
          break
        }
        q.applyMatrix4(vp)
        vMax = Math.max(vMax, q.y)
      }
      vMax = vMax * 0.5 + 0.645
    } else {
      vMax = n.y < -0.01 ? 0.695 + 0.5 * e[5] * (n.z / n.y + Math.abs(n.x / (n.y * e[0]))) : 1
    }
    const h = Math.ceil(image.height * clamp(vMax, 0.08, 1))
    image.scissor.set(0, 0, image.width, h)
    image.scissorTest = h < image.height
    renderer.setRenderTarget(image)
    if (layer === 2 && !ctx.picture.fullMirrors) renderSurface(renderer, mirror)
    else renderer.render(scene, mirror)
  }
  return { render, vp, image }
}

// The stone pavement and the lake are 26.5 cm apart. In particular a skiff
// must meet its reflection at its waterline, not at the top of the platform.
export function mirrors(ctx) {
  const { scene, renderer, u } = ctx
  // The lake only needs the landscape. The paving also reflects fighters and
  // their effects, which are created after the landscape.
  scene.traverse((o) => {
    if (o.layers.isEnabled(2)) o.layers.enable(3)
  })
  const stone = planar(ctx, 0, 2),
    water = planar(ctx, lakeLevel, 3)
  u.uMirror = { value: stone.vp }
  u.uRefl = { value: stone.image.texture }
  const lake = {
    uSurfaceVP: { value: water.vp },
    uLakeImage: { value: water.image.texture },
    uPlaneBias: { value: 0 }
  }
  let separate = true
  let previousRegion = -1,
    previousFlash = 0
  function reflect(force, frame) {
    const saved = renderer.getRenderTarget()
    const always = force || ctx.region !== previousRegion || Math.abs(u.uFlash.value - previousFlash) > 0.031
    if (always || frame % ctx.picture.cadence === 0) stone.render()
    // Retain the previous reflection matrix and image together, so water
    // ripples continue to move in world space between mirror refreshes.
    if (separate && (always || frame % ctx.picture.waterRate === 0)) water.render()
    previousRegion = ctx.region
    previousFlash = u.uFlash.value
    renderer.setRenderTarget(saved)
  }
  function resize(w, h, ratio) {
    separate = ctx.picture.tier <= 1
    function set(pass, amount, min, limit) {
      const s = clamp(amount, Math.min(1, min / Math.max(w, h)), limit / Math.max(w, h))
      pass.image.setSize(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)))
    }
    set(stone, ratio * (separate ? 0.76 : 1), 376, 1416)
    if (separate) set(water, ratio, 416, 1792)
    else water.image.setSize(1, 1)
    const pass = separate ? water : stone
    lake.uSurfaceVP.value = pass.vp
    lake.uLakeImage.value = pass.image.texture
    lake.uPlaneBias.value = separate ? 0 : -2 * lakeLevel
  }
  return { lake, reflect, resize }
}

// A one-time orthographic survey of the actual instanced boulders. Smooth
// LOD bands give both depth and proximity to the banks without per-frame
// scene depth copies, screen-space gaps, or hand-painted shore masks.
export function survey(ctx) {
  const { renderer, scene, blocks } = ctx
  const width = 40,
    cx = 4,
    cz = -10
  blocks.group.traverse((o) => {
    if (o.layers.isEnabled(0)) o.layers.enable(4)
  })
  const camera = new T.OrthographicCamera(-20, 20, 20, -20, 0.1, 44)
  camera.position.set(cx, 30, cz)
  camera.up.set(0, 0, -1)
  camera.lookAt(cx, 0, cz)
  camera.layers.set(4)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
     varying float h;
     void main(){
       vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
       h=p.y;
       gl_Position=projectionMatrix*viewMatrix*p;
     }`,
    fragmentShader: `
     varying float h;
     void main(){
       float depth=max(0.,-.265-h);
       gl_FragColor=vec4(max(0.,1.-depth*.64),1.-smoothstep(.0,.145,depth),smoothstep(-.36,.14,h),1.);
     }`
  })
  const map = new T.WebGLRenderTarget(1024, 1024, { minFilter: T.LinearMipmapLinearFilter })
  map.texture.generateMipmaps = true
  const saved = renderer.getRenderTarget(),
    color = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha()
  scene.overrideMaterial = material
  renderer.setClearColor(0, 0)
  renderer.setRenderTarget(map)
  renderer.render(scene, camera)
  renderer.setRenderTarget(saved)
  renderer.setClearColor(color, alpha)
  scene.overrideMaterial = null
  material.dispose()
  return { uDepthField: { value: map.texture }, uField: { value: new T.Vector3(cx, cz, width) } }
}
