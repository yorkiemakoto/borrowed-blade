import * as T from 'three'
import { harbour } from './structures/wharf.js'
import { backcountry } from './backcountry.js'
import { mountains, stonefield } from './terrain.js'
import { banks } from './banks.js'
import { garden } from './foliage/flora.js'
import { buildMonastery } from './structures/architecture.js'
import { shipping } from './structures/shipping.js'
import { observatory } from './structures/observatory.js'
import { armillary } from './structures/armillary.js'
import { snowRanges } from './summits.js'
import { rainPass } from './gorge.js'

export function makeLandscape(ctx) {
  const members = ['落霞渡', '听雨峡', '寒月台', '枫林'].map((name) => {
    const root = new T.Group()
    root.name = name
    ctx.scene.add(root)
    return root
  })
  const [pier, canyon, summit, maples] = members
  ctx.maples = maples
  ctx.regions = members.slice(0, 3)
  const { treeSites, slope, rock } = mountains(ctx)
  ctx.blocks = stonefield(ctx)
  ctx.garden = garden(ctx)
  banks(ctx, treeSites, slope)
  backcountry(ctx, slope, rock)
  snowRanges(ctx, summit)
  const clock = armillary(ctx, summit)
  observatory(ctx, summit)
  buildMonastery(ctx, pier)
  harbour(ctx, pier)
  const sail = shipping(ctx, pier)
  const wind = rainPass(ctx, canyon)
  return (t, d) => {
    const chapter = d.state === 'arrival' && d.progress < 0.5 ? d.previousStage : d.stage
    ctx.region = chapter
    pier.visible = chapter === 0
    canyon.visible = chapter === 1
    summit.visible = chapter === 2
    maples.visible = chapter === 0
    slope.visible = chapter !== 2
    sail(t)
    if (canyon.visible) wind(t)
    if (summit.visible) clock(t)
  }
}
