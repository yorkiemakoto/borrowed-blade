import * as T from 'three'
import { ramp } from '../core/forge.js'

// The two capture points are on the players' marks. Only static scenery,
// the sky and the platform are captured. Dynamic flashes, sparks and the
// nine blade lights are evaluated analytically when the scene is drawn.
const size = 128
export const captureLayer = 7
export function probeInputs() {
  return { uWest: { value: null }, uEast: { value: null }, uProbeStrength: { value: 0 } }
}
export const localReflection = `
 #define ENVMAP_TYPE_CUBE_UV
 #define CUBEUV_TEXEL_WIDTH (1./${size * 3}.)
 #define CUBEUV_TEXEL_HEIGHT (1./${size * 4}.)
 #define CUBEUV_MAX_MIP ${Math.log2(size)}.
 #include <cube_uv_reflection_fragment>
 #define LOCAL_REFLECTION
 uniform float uProbeStrength;
 uniform sampler2D uWest,uEast;
 varying vec3 wP;
 vec3 hall(vec3 incident,vec3 v,float rough){
    if(uProbeStrength<.01||rough>.719)return incident;
    float amount=smoothstep(-1.92,1.92,wP.x);
    float level=clamp(rough*.899,.074,.73);
    vec3 field;
    if(amount<.002)field=textureCubeUV(uWest,v,level).rgb;
    else if(amount>.998)field=textureCubeUV(uEast,v,level).rgb;
    else field=mix(textureCubeUV(uWest,v,level).rgb,textureCubeUV(uEast,v,level).rgb,amount);
    // De-emphasise a recorded solar disc. GGX already receives direct
    // light at every pixel, whereas the texture provides the surround.
    vec3 surround=field/(1.+.137*max(vec3(.0),field-1.9));
    float weight=uProbeStrength*(1.-smoothstep(.398,.72,rough));
    return mix(incident,surround*1.148+.113*incident,weight);
 }
`

export function captureSurround(ctx) {
  const { scene, renderer, actor } = ctx
  const { uProbeStrength, uWest, uEast } = actor.uniforms
  const cache = new Map()
  if (!ctx.hdr) return () => {}
  const stage = new T.WebGLCubeRenderTarget(size, {
    type: T.HalfFloatType,
    generateMipmaps: false,
    minFilter: T.LinearFilter
  })
  const camera = new T.CubeCamera(0.08, 210, stage)
  camera.layers.set(3)
  camera.layers.enable(captureLayer)
  const pmrem = new T.PMREMGenerator(renderer)
  function record(x) {
    camera.position.set(x, 1.286, 0)
    camera.update(renderer, scene)
    return pmrem.fromCubemap(stage.texture)
  }
  function capture(region) {
    const flash = ctx.u.uFlash.value
    const saved = renderer.getRenderTarget()
    const shade = ctx.u.uShadows.value
    const edge = ctx.u.bladeCount.value
    ctx.u.uFlash.value = 0
    ctx.u.bladeCount.value = 0
    ctx.u.uShadows.value = 0
    try {
      const pair = { west: record(-2.383), east: record(2.383) }
      cache.set(region, pair)
      if (cache.size === 3) {
        pmrem.dispose()
        stage.dispose()
      }
      return pair
    } finally {
      ctx.u.uFlash.value = flash
      ctx.u.uShadows.value = shade
      ctx.u.bladeCount.value = edge
      renderer.setRenderTarget(saved)
    }
  }
  let active = -1
  const update = (d) => {
    if (ctx.picture.tier >= 3) {
      uProbeStrength.value = 0
      return
    }
    const region = ctx.region,
      old = cache.get(region)
    if (!old && d.state === 'arrival') {
      uProbeStrength.value = 0
      return
    }
    if (region !== active) {
      const { west, east } = old || capture(region)
      active = region
      uWest.value = west.texture
      uEast.value = east.texture
    }
    const fade = d.state === 'arrival' ? ramp(0.0, 0.349, Math.abs(d.progress - 0.5)) : 1
    uProbeStrength.value = 0.879 * fade
  }
  update.cache = cache
  return update
}
