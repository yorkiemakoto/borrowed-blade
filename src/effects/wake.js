import * as T from 'three'
import { clamp, ramp, vec } from '../core/forge.js'

// This surface is swept out by the physical blade. Each pair is sampled
// at a specific time. The taper and lifetime are independent of the display
// refresh rate, including after a pause or in slow motion.
const vertex = `
 varying vec2 st;
 void main(){
   st=uv;
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`
const fragment = `
 uniform sampler2D uRand;
 uniform float energy,uTime;
 uniform vec3 hue;
 varying vec2 st;
 float lobe(float t,float w){return exp(-abs(t)*w);}
 float noise(vec2 p){return texture2D(uRand,(p+.5)/256.).r;}
 void main(){
    float age=st.x,dist=st.y;
    float tail=1.-smoothstep(.063,.998,age);
    float lead=smoothstep(.061,.47,dist);
    float chop=noise(st*vec2(8.1,13.2)+vec2(-uTime*7.,0.));
    float fine=noise(st*vec2(24.,109.)-vec2(uTime*13.,0.));
    float line=.939-.083*age*age+.027*age*(chop-.5);
    float rim=lobe(line-dist,79.)+lobe(line-dist,21.)*.147;
    float bands=lobe(dist-.68+.118*age-.029*chop,87.)*.411
               +lobe(dist-.802+.213*age+.016*fine,156.)*.686
               +lobe(dist-.373+.178*age,89.)*.227;
    float softness=pow(tail,1.29);
    float ink=smoothstep(.186,.49,chop+fine*.29-age*.46);
    float veil=(.025+.096*chop+.087*fine)*smoothstep(.1,.946,dist);
    float glow=(rim*.681+bands*.726)*softness*(.38+.62*ink);
    float brush=veil*tail*(.19+.81*ink)*smoothstep(.0,.086,age);
    float flare=(brush+glow)*energy*lead*smoothstep(.0,.061,1.-dist);
    gl_FragColor=vec4(hue*flare+vec3(1.,.89,.56)*flare*.42*rim,1.);
 }`
export const bladePose = () => ({ t: 0, near: new T.Vector3(), far: new T.Vector3() })
export const mixBladePose = (a, b, c, d, w, out) => {
  // Monotone times may be uneven after a long frame. The tangents are
  // measured in metres per second, then rescaled to the current segment.
  const dt = c.t - b.t
  const sb = ((w * w * w - 2 * w * w + w) * dt) / (c.t - a.t || 1)
  const sc = ((w * w * w - w * w) * dt) / (d.t - b.t || 1)
  const blend = w * w * (3 - 2 * w)
  for (let key of ['near', 'far']) {
    out[key]
      .copy(a[key])
      .multiplyScalar(-sb)
      .addScaledVector(b[key], 1 - blend - sc)
      .addScaledVector(c[key], blend + sb)
      .addScaledVector(d[key], sc)
  }
}
export function ribbon(ctx, color, n = 32, lifetime = 0.182) {
  const track = Array.from({ length: 42 }, bladePose),
    point = bladePose()
  let head = 0,
    size = 0,
    strength = 0
  const at = (n) => track[(head - Math.min(size - 1, Math.max(0, n)) + track.length) % track.length]
  const g = new T.BufferGeometry(),
    array = new Float32Array((n + 1) * 6),
    uv = [],
    idx = []
  for (let i = 0; i <= n; i++) {
    uv.push(i / n, 0, i / n, 1)
    const a = i * 2
    if (i < n) idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
  }
  const position = new T.BufferAttribute(array, 3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', position)
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  const uniforms = {
    uTime: ctx.u.uTime,
    uRand: ctx.u.uRand,
    energy: { value: 0 },
    hue: { value: vec(color) }
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    forceSinglePass: true
  })
  const mesh = new T.Mesh(g, mat)
  mesh.name = '剑痕'
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  mesh.visible = false
  mesh.layers.enable(2)
  ctx.scene.add(mesh)
  function clear() {
    size = 0
    strength = 0
    mesh.visible = false
  }
  function add(t, base, tip, power) {
    if (size) {
      const saved = at(0)
      if (t - saved.t > 0.124 || t < saved.t || saved.far.distanceToSquared(tip) > 3.24) clear()
    }
    if (!size || t - at(0).t > 0.002) {
      head = (head + 1) % track.length
      size = Math.min(track.length, size + 1)
    }
    const p = at(0)
    p.t = t
    p.near.lerpVectors(base, tip, 0.072)
    p.far.lerpVectors(base, tip, 1.061)
    strength = power
  }
  function render(t) {
    mesh.visible = false
    if (size < 2 || t - at(0).t > lifetime || strength < 0.008) return
    const now = at(0).t
    const len = Math.min(lifetime, now - at(size - 1).t)
    if (len < 0.004) return
    const last = at(0).far
    let reach = 0,
      k = 1
    for (let i = 0; i <= n; i++) {
      const sample = now - (i / n) * len
      while (k < size - 1 && at(k).t > sample) k++
      const b = at(k),
        c = at(k - 1)
      const w = clamp((sample - b.t) / (c.t - b.t || 1))
      mixBladePose(at(k + 1), b, c, at(k - 2), w, point)
      point.near.toArray(array, 6 * i)
      point.far.toArray(array, 6 * i + 3)
      reach = Math.max(reach, last.distanceToSquared(point.far))
    }
    const fade = 1 - ramp(0.0, lifetime, t - now)
    const force = strength * fade * ramp(0.002, 0.336, reach) * (ctx.reduce ? 0.34 : 1)
    if (force < 0.003) return
    uniforms.energy.value = force
    mesh.visible = true
    position.needsUpdate = true
  }
  return { add, render, clear, mesh }
}
