import * as T from 'three'
import { clamp, group, vec } from '../core/forge.js'
import { detailByDistance, prepareDetail } from '../core/detail.js'
import { bladeMesh } from './sword.js'
import { reflectedCostume } from '../actors/costume/wardrobe.js'
import { lightEdge } from '../render/edgeLight.js'
import { weavingLight } from '../effects/energy.js'
import { disperse } from '../effects/disperse.js'
import { airTrace } from '../effects/trace.js'
import { jade, flame, golden, frost } from '../effects/magic.js'

export function swordPool(ctx) {
  const colors = [jade, flame, golden, frost],
    geos = colors.map((c, i) => bladeMesh(i))
  // Each light state shares the loaded environment, but changing hue does
  // not replace the geometry of a captured sword or re-upload its vertices.
  const finishes = colors.map((c) =>
    reflectedCostume(
      new T.ShaderMaterial({
        side: T.DoubleSide,
        vertexShader: ctx.actor.vertexShader,
        fragmentShader: ctx.actor.fragmentShader,
        uniforms: { ...ctx.actor.uniforms, uBladeTint: { value: vec(c) } }
      })
    )
  )
  geos.forEach(prepareDetail)
  const limit = 9,
    light = weavingLight(ctx, limit),
    traces = airTrace(ctx, limit)
  const objects = Array.from({ length: limit }, () => {
    const root = group(ctx.scene),
      mesh = new T.Mesh(geos[0], ctx.actor)
    root.add(mesh)
    mesh.layers.enable(1)
    detailByDistance(mesh)
    root.traverse((node) => node.layers.enable(2))
    return { root, mesh }
  })
  const crack = colors.map((c) => disperse(ctx, c))
  let style = 1,
    used = 0,
    broken = 0,
    began = 0,
    duration = 0.113
  function sword({
    tip,
    dir,
    color = jade,
    roll = 0,
    brightness = 1,
    size = 1,
    wake = 0,
    held = false,
    type = style
  }) {
    if (size < 0.002 || used >= objects.length) return
    const i = used++
    const obj = objects[i],
      node = obj.root
    broken = 0
    obj.mesh.layers.enable(1)
    obj.index = Math.max(0, colors.indexOf(color))
    obj.color = color
    obj.axis = dir
    node.visible = true
    node.position.set(...tip)
    node.scale.setScalar(size)
    node.rotation.set(roll, -Math.atan2(dir[2], dir[0]), Math.asin(clamp(dir[1], -1, 1)), 'YZX')
    obj.mesh.geometry = geos[type]
    obj.mesh.material = finishes[obj.index]
    light.set(i, tip, dir, node.quaternion, color, size, brightness, wake)
    lightEdge(ctx.u, tip, dir, size, color, brightness)
    if (!held) traces.trails[i].store(ctx.u.uTime.value, tip, dir, color, size, brightness, wake)
  }
  function fracture(sparks, poses, heavy) {
    if (!used || ctx.reduce) return
    broken = used
    began = ctx.u.uTime.value
    duration = heavy ? 0.153 : 0.122
    for (let i = 0; i < broken; i++) {
      const obj = objects[i],
        node = obj.root
      if (poses) {
        const { tip, dir, roll } = poses(i)
        node.position.set(...tip)
        node.rotation.set(roll, -Math.atan2(dir[2], dir[0]), Math.asin(clamp(dir[1], -1, 1)), 'YZX')
        obj.axis = dir
      }
      obj.mesh.material = crack[obj.index].material
      obj.mesh.layers.disable(1)
      sparks.splinter(
        node.position.toArray(),
        obj.axis,
        node.scale.x,
        obj.color,
        broken > 3 ? 13 : 23,
        duration
      )
    }
  }
  function end() {
    light.finish(used)
    traces.update(ctx.u.uTime.value)
    if (broken) {
      const q = clamp((ctx.u.uTime.value - began) / duration)
      for (const shade of crack) shade.phase.value = q
      if (q >= 1) broken = 0
    }
    for (let i = Math.max(used, broken); i < limit; i++) objects[i].root.visible = false
  }
  return {
    geos,
    finishes,
    begin(type = 1) {
      style = type
      used = 0
      ctx.u.bladeCount.value = 0
    },
    sword,
    end,
    fracture,
    objects,
    fragment: crack[0].material,
    clear() {
      broken = 0
      traces.clear()
    }
  }
}
