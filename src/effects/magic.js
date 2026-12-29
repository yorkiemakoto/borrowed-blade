import * as T from 'three'
import { rgb, clamp, vec } from '../core/forge.js'

export const jade = 0x44fce0,
  flame = 0xff5a25,
  golden = 0xffce58,
  frost = 0xafbbff
const rect = new T.PlaneGeometry(1, 1)
const flat = T.DoubleSide

// Additive light lives in world space. The camera-facing quads carry no images.
export function aura(parent, tint, diameter = 1, intensity = 0.7, style = 0) {
  const mat = new T.ShaderMaterial({
    uniforms: {
      color: { value: vec(tint) },
      strength: { value: intensity },
      shape: { value: style },
      stretch: { value: new T.Vector2(1, 1) },
      tilt: { value: 0 }
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: flat,
    forceSinglePass: true,
    vertexShader: `
     varying vec2 vUV;
     uniform vec2 stretch;
     uniform float tilt;
     void main(){
       vUV=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
       vec2 xy=position.xy*stretch*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
       p.xy+=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*xy;
       gl_Position=projectionMatrix*p;
     }`,
    fragmentShader: `
    uniform vec3 color;uniform float strength,shape;
    varying vec2 vUV;
    void main(){
      vec2 p=(vUV-.5)*2.;
      float r=length(p);
      float core=pow(max(0.,1.-r),2.5);
      float falloff=(.76*core+.24*exp(-r*r*7.))*smoothstep(0.,.28,1.-r);
      vec3 c=color;
      if(shape>.5){
        float ray=pow(max(0.,1.-abs(p.y)*11.),4.)*pow(max(0.,1.-abs(p.x)),2.);
        falloff+=ray*.8+pow(core,5.);c+=pow(core,4.)*.7;
      }
      gl_FragColor=vec4(c*strength*falloff,1.);
    }`
  })
  const q = new T.Mesh(rect, mat)
  q.scale.setScalar(diameter)
  q.frustumCulled = false
  q.renderOrder = 6
  parent.add(q)
  return q
}
export function shine(a, c, intensity, size) {
  a.visible = intensity > 0.003
  a.material.uniforms.strength.value = intensity
  if (c !== null) a.material.uniforms.color.value.set(...rgb(c))
  if (size) a.scale.setScalar(size)
}

import { ribbon } from './wake.js'

import { sparks as forgeSparks } from './embers.js'
import { pressure } from './pressure.js'

export function impacts(ctx) {
  const scene = ctx.scene,
    sparks = forgeSparks(ctx)
  const arc = ribbon(ctx, flame, 49, 0.174),
    gust = pressure(ctx)
  const flash = aura(scene, jade, 1, 0, 1),
    vertical = aura(scene, jade, 1, 0, 1)
  let flashAge = 10,
    shade = jade,
    size = 1,
    impact = false
  const point = new T.Vector3()
  function hit(pos, color, n, force = 1, side = 0, kind = 'hit') {
    sparks.burst(pos, color, n, force, side, kind)
    gust.add(pos, color, force, side, kind)
    if (kind === 'evade') return
    shade = color
    size = force
    flashAge = 0
    impact = kind === 'hit' || kind === 'hurt'
    if (!impact) size *= kind === 'counter' ? 0.43 : 0.693
    flash.position.copy(pos)
    vertical.position.copy(pos)
    point.copy(pos)
    flash.material.uniforms.tilt.value = side * (impact ? 0.27 : -0.193)
    vertical.material.uniforms.tilt.value = side * 1.78 + 0.846
    flash.material.uniforms.stretch.value.set(impact ? 2.46 : 1.32, 0.328)
    vertical.material.uniforms.stretch.value.set(impact ? 1.72 : 0.917, 0.177)
  }
  function update(dt, t, reduce) {
    sparks.step(t)
    gust.update(t)
    arc.render(t)
    flashAge += dt
    const q = clamp(flashAge / (impact ? 0.218 : 0.176))
    const k = (1 - q) ** 2 * size * (reduce ? 0.24 : 1)
    shine(flash, shade, k * 1.26, 1.13)
    shine(vertical, shade, k * 0.694, 1.23)
    ctx.u.uSparks.value.copy(point)
    ctx.u.uSparksColor.value.set(...rgb(shade, k * 1.19))
    const phase = clamp(flashAge / 0.298)
    ctx.u.uPressure.value.set(phase, impact && !reduce ? size : 0)
  }
  function cut(t, base, tip, power) {
    arc.add(t, base, tip, power)
    arc.render(t)
  }
  function reset() {
    arc.clear()
    flashAge = 10
    gust.clear()
    sparks.clear()
  }
  return { hit, update, cut, sparks, reset }
}
