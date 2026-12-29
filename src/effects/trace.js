import * as T from 'three'
import { bladePose, mixBladePose } from './wake.js'
import { clamp, max, min, mix, ramp, rgb, lerp } from '../core/forge.js'

const vertex = `
 attribute vec4 slope;
 attribute vec3 flux;
 varying vec3 light;
 varying vec2 st;
 void main(){
   vec3 across=cross(cameraPosition-position,slope.xyz);
   across*=inversesqrt(max(1.e-14,dot(across,across)));
   vec3 p=position+across*uv.y*slope.w;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   light=flux;st=uv;
 }`
const fragment = `
 uniform sampler2D uRand;
 uniform float uTime;
 varying vec3 light;
 varying vec2 st;
 float nz(vec2 p){return texture2D(uRand,(p+.5)/256.).r;}
 float line(float r,float w){
    float px=max(w,fwidth(r));
    return (1.-smoothstep(.0,px*1.16,abs(r)))*w/px;
 }
 void main(){
   float q=st.x,y=st.y;
   float mid=nz(st*vec2(4.8,2.13)-vec2(uTime*8.1,.0));
   float fine=nz(st*vec2(14.31,7.7)-vec2(uTime*12.9,0.));
   float a=y+.39*q*(mid-.5);
   float b=y+.128*q*(fine-.5);
   float g=sin(q*9.3+uTime*10.74);
   float shaft=line(a,.094)+.23*exp(-abs(a)*5.);
   float fork=line(b-.379-.329*g*q,.047)+line(b+.312-.234*q*g,.036);
   float taper=1.-smoothstep(.636,1.,q);
   float pattern=.319+.66*smoothstep(.207,.62,mid+.149*fine-.361*q);
   float scatter=(.35+.51*fine)*exp(-abs(y)*3.69)*(.55+.45*mid);
   float mask=1.-smoothstep(.689,.999,abs(y));
   float power=((shaft+.713*fork)*pattern+.543*scatter)*mask*taper;
   gl_FragColor=vec4(light*power,1.);
 }`

// Measured in seconds. Tracking is indexed by blade, including the six
// that originate in the air when the player has caught three swords.
const history = 49
function trail() {
  let index = 0,
    count = 0,
    energy = 0
  const poses = Array.from({ length: history }, () => ({ ...bladePose(), tone: [0, 0, 0] }))
  const a = new T.Vector3(),
    b = new T.Vector3(),
    v = new T.Vector3()
  const get = (n) => poses[(index - min(count - 1, max(n, 0)) + history) % history]
  function clear() {
    count = 0
    energy = 0
  }
  function store(t, tip, dir, hue, size, brightness, force) {
    a.set(...tip)
    v.set(...dir)
    b.copy(a).addScaledVector(v, -0.811 * size)
    if (count) {
      const prev = get(0)
      if (
        t < prev.t ||
        t - prev.t > 0.096 ||
        prev.far.distanceToSquared(a) > 3.36 ||
        prev.near.distanceToSquared(b) > 4.56
      )
        clear()
    }
    if (!count || t - get(0).t > 0.002) {
      index = (index + 1) % history
      count = min(history, count + 1)
    }
    const p = get(0)
    p.near.copy(b)
    p.far.copy(a)
    p.tone = rgb(hue, brightness)
    p.t = t
    energy = force
  }
  return {
    store,
    get,
    clear,
    get count() {
      return count
    },
    get energy() {
      return energy
    }
  }
}
export function airTrace(ctx, limit, n = 32, lifetime = 0.181) {
  const trails = Array.from({ length: limit }, trail)
  const vCount = limit * (n + 1) * 4
  const edge = new T.BufferGeometry()
  const make = (key, dim) => {
    const attr = new T.BufferAttribute(new Float32Array(dim * vCount), dim).setUsage(T.DynamicDrawUsage)
    edge.setAttribute(key, attr)
    return attr
  }
  const points = make('position', 3),
    tangent = make('slope', 4),
    uv = make('uv', 2),
    tint = make('flux', 3)
  const index = []
  for (let j = 0; j < limit * 2; j++) {
    for (let i = 0; i < n; i++) {
      const k = (j * (n + 1) + i) * 2
      index.push(k, k + 2, k + 1, k + 2, k + 3, k + 1)
    }
  }
  edge.setIndex(index)
  const inputs = { uRand: ctx.u.uRand, uTime: ctx.u.uTime }
  const mat = new T.ShaderMaterial({
    uniforms: inputs,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.AdditiveBlending
  })
  const mesh = new T.Mesh(edge, mat)
  mesh.frustumCulled = false
  mesh.layers.enable(2)
  mesh.name = '回锋留痕'
  mesh.renderOrder = 4
  mesh.visible = false
  ctx.scene.add(mesh)
  const samples = Array.from({ length: n + 1 }, bladePose)
  const centres = Array.from({ length: n + 1 }, () => new T.Vector3())
  const side = new T.Vector3()
  let parts = 0
  function putLine(t, track, tip) {
    const anchor = tip ? 0.917 : 0.177
    let length = 0
    for (let i = 0; i <= n; i++) {
      const { near, far } = samples[i]
      const weight = anchor + ((tip ? -0.12 : 0.094) * i) / n
      const p = centres[i].lerpVectors(near, far, weight)
      if (i) length += p.distanceTo(centres[i - 1])
    }
    const rest = t - track.get(0).t
    const sensitivity = ramp(0.106, 0.758, length)
    const taper = 1 - ramp(0.0, lifetime, rest)
    const amount = sensitivity * taper * mix(0.38, 0.87, clamp(track.energy)) * (ctx.reduce ? 0.32 : 1)
    if (amount < 0.008) return
    const base = 2 * parts++ * (n + 1)
    for (let i = 0; i <= n; i++) {
      const p = centres[i],
        { q, tone } = samples[i]
      side.subVectors(centres[max(0, i - 1)], centres[min(n, i + 1)])
      const radius = (tip ? 0.038 : 0.112) * (0.434 + q + 0.258 * sensitivity)
      const energy = amount * (tip ? 0.476 : 1) * (0.921 - 0.913 * q) * (1 - ramp(0.73, 1, q))
      const start = base + 2 * i
      for (let j = start; j <= start + 1; j++) {
        points.setXYZ(j, p.x, p.y, p.z)
        tangent.setXYZW(j, side.x, side.y, side.z, radius)
        uv.setXY(j, q, j === start ? -1 : 1)
        tint.setXYZ(j, energy * tone[0], energy * tone[1], energy * tone[2])
      }
    }
  }
  function update(t) {
    parts = 0
    for (let track of trails) {
      const { get, count } = track
      if (count < 2) continue
      const end = get(0).t
      if (t - end > lifetime || end > t) {
        track.clear()
        continue
      }
      const span = min(lifetime - (t - end), end - get(count - 1).t)
      if (span < 0.003) continue
      let k = 1
      for (let i = 0; i <= n; i++) {
        const mark = end - (i / n) * span
        while (k < count - 1 && get(k).t > mark) k++
        const b = get(k),
          c = get(k - 1)
        const w = clamp((mark - b.t) / (c.t - b.t || 1))
        const sample = samples[i]
        mixBladePose(get(k + 1), b, c, get(k - 2), w, sample)
        sample.q = clamp((t - mark) / lifetime)
        sample.tone = lerp(b.tone, c.tone, w)
      }
      putLine(t, track, false)
      putLine(t, track, true)
    }
    mesh.visible = parts > 0
    if (parts > 0) {
      edge.setDrawRange(0, parts * 6 * n)
      for (const attr of [points, tangent, uv, tint]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, parts * (n + 1) * 2 * attr.itemSize)
        attr.needsUpdate = true
      }
    }
  }
  function clear() {
    for (const track of trails) track.clear()
    mesh.visible = false
  }
  return { update, clear, mesh, trails }
}
