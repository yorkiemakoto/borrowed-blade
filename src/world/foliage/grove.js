import { plum } from './plum.js'
import { embankment } from '../banks.js'
import { votives } from '../structures/relics.js'
export function grove(ctx) {
  embankment(ctx)
  plum(ctx, ctx.regions[2])
  ctx.garden.finish()
  // Drop the planting helpers and the unpacked branch arrays. The GPU
  // meshes and foliage attributes now own their compact typed buffers.
  ctx.garden = null
  ctx.blocks.finish()
  return votives(ctx)
}
