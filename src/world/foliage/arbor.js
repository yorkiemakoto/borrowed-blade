import * as T from 'three'
import {
  TAU,
  sin,
  cos,
  abs,
  max,
  min,
  rng,
  clamp,
  mix,
  ramp,
  lerp,
  sub,
  mul,
  add,
  cross,
  unit
} from '../../core/forge.js'
import { understory } from './understory.js'
import { point, dot } from '../../core/form.js'
import { noise } from '../terrain.js'
import { landCaster, riverLight } from '../../render/sunlight.js'
import { environment, shadows, effectLight, optics } from '../../render/light.js'
import { addProfile, useProfile } from '../../render/visibility.js'

// Interpolate through the original wood joints. The derivative at a fork
// is shared by its neighbours but bounded by the shorter internode.
const length = (a) => Math.hypot(...a)
export function woodCurve(path, steps) {
  const points = []
  const tangents = path.map((p, i) => {
    const a = sub(p, path[max(0, i - 1)]),
      b = sub(path[min(i + 1, path.length - 1)], p)
    if (!i) return b
    if (i === path.length - 1) return a
    const la = length(a),
      lb = length(b)
    const dir = mul(add(unit(a), unit(b)), 0.5)
    return mul(dir, min(0.5 * (la + lb), 1.36 * min(la, lb)))
  })
  for (let j = 0; j < path.length - 1; j++)
    for (let i = 0; i < steps; i++) {
      const t = i / steps,
        u = 1 - t,
        b = t * t * (3 - 2 * t)
      points.push(point(lerp(path[j], path[j + 1], b), tangents[j], u * u * t, tangents[j + 1], -t * t * u))
    }
  points.push(path.at(-1))
  return points
}

// A transported frame keeps twisting bark and deep cambium ridges
// continuous through a change of branch direction.
export function sections(path) {
  let right = null,
    distance = 0
  return path.map((p, j) => {
    const tangent = unit(sub(path[min(path.length - 1, j + 1)], path[max(0, j - 1)]))
    if (!right || abs(dot(tangent, right)) > 0.993) {
      const start = abs(tangent[1]) > 0.91 ? [0, 0, 1] : [0, 1, 0]
      right = unit(cross(tangent, start))
    }
    const out = unit(cross(right, tangent))
    right = unit(cross(tangent, out))
    if (j) distance += length(sub(p, path[j - 1]))
    return { p, tangent, right, out, distance }
  })
}
function ringRadius(angle, f, s, coarse) {
  const a = angle + 0.097 * sin(f * 8.5 + s) + 0.114 * f
  const folds = 0.063 * sin(a * 4 + s) + 0.049 * sin(a * 7 + f * 4.2 + s)
  if (coarse) return 1 + folds
  const vein = 0.039 * sin(a * 12 - s + f * 1.9) - 0.018 * cos(a * 21 + s * 2.63 - f * 9.1)
  const channel = 1 - abs(cos(a * 5 + s * 0.73 + sin(f * 10.4) * 0.66))
  const buttress = ramp(0.34, 0.07, f) * (0.16 - 0.39 * channel ** 3)
  return 1 + folds + vein + buttress
}
export function heartwood(ctx, seed = 7791) {
  const r = rng(seed),
    trees = []
  const pos = [],
    normals = [],
    uv = [],
    shade = [],
    tri = [],
    reflection = []
  function limb(raw, widths, n = 6, exposure = 1) {
    const radius = widths[0]
    const trunk = n >= 13,
      root = n === 9
    const large = radius > 0.042
    const density = trunk ? 8 : root ? 4 : large ? 4 : radius > 0.019 ? 2 : 1
    const count = trunk ? 62 : root ? 19 : large ? 14 : radius > 0.019 ? 8 : n === 3 ? 3 : 5
    const step = trunk ? 4 : root || large ? 3 : radius > 0.019 ? 2 : 1
    const spine = sections(woodCurve(raw, density))
    const phase = r() * TAU,
      start = pos.length / 3,
      width = count + 1
    const ux = r(),
      uy = r()
    const tiles = trunk ? 2 : root || radius > 0.052 ? 1 : max(0.189, radius * TAU * 1.362)
    const bands = spine.length - 1
    const tangent = radius * (trunk ? 0.024 : root ? 0.018 : 0.012)
    for (let j = 0; j <= bands; j++) {
      const { p, right, out, distance } = spine[j]
      const seg = min(Math.floor(j / density), raw.length - 2)
      const f = j / bands,
        v = j / density - seg
      const base = mix(widths[seg], widths[seg + 1], mix(v, v * v * (3 - 2 * v), 0.27))
      const collar = trunk || root ? 1 : 1 + 0.161 * ramp(0.319, 0.041, f)
      const occlude = mix(0.641, 1, ramp(0.0, 0.3, f))
      for (let k = 0; k <= count; k++) {
        const t = k / count,
          a = TAU * t
        const h = ringRadius(a, f, phase, !trunk && !root)
        const displace =
          trunk || root || large ? noise(cos(a) * 10.1 + f * 14.78, sin(a) * 10.1 + f * 41.97) - 0.5 : 0
        const dist = base * h * collar + tangent * displace * (1 - f)
        pos.push(...point(p, right, cos(a) * dist, out, sin(a) * dist))
        uv.push(
          ux + t * tiles + 0.023 * sin(f * 7.29 + phase + 3 * a),
          uy + distance * 1.146 + 0.013 * sin(a * 9 + phase + 0.632 * f)
        )
        shade.push(exposure * occlude * clamp(0.879 + (h - 1) * 1.317 + 0.063 * displace, 0.42, 1.097))
      }
    }
    const delta = (i, j) => {
      const a = i * 3,
        b = j * 3
      return [pos[a] - pos[b], pos[a + 1] - pos[b + 1], pos[a + 2] - pos[b + 2]]
    }
    for (let j = 0; j <= bands; j++)
      for (let k = 0; k <= count; k++) {
        const at = start + width * j + k
        const dx = delta(k === count ? at - count + 1 : at + 1, k ? at - 1 : at + count - 1)
        const dy = delta(j === bands ? at : at + width, j ? at - width : at)
        const surface = unit(cross(dy, dx))
        normals.push(...surface)
        if (j === bands || k === count) continue
        const below = at + width
        tri.push(at, below, at + 1, below, below + 1, at + 1)
      }
    // Close a cut end even when the viewer is under a hanging limb.
    if (radius > 0.006) {
      for (let row of [0, bands]) {
        const first = start + row * width
        for (let k = 1; k < count - 1; k++) {
          if (row) tri.push(first, first + k + 1, first + k)
          else tri.push(first, first + k, first + k + 1)
        }
      }
    }
    const stride = max(1, Math.floor(count / 6))
    if (radius > 0.011)
      for (let j = 0; j < bands; j += step)
        for (let i = 0; i < count; i += stride) {
          const a = start + width * j,
            b = start + width * min(j + step, bands)
          const end = min(i + stride, count)
          reflection.push(a + i, b + i, a + end, b + i, b + end, a + end)
        }
    // Supply exact barycentric positions for things growing on the trunk.
    if (trunk)
      trees.push((h, theta) => {
        const x = (theta / TAU - Math.floor(theta / TAU)) * count
        const y = clamp(h * density, 0, bands - 0.00001)
        const j = Math.floor(y),
          i = Math.floor(x)
        const b = start + j * width + i,
          a = x - i,
          d = y - j
        const sample = (buffer) => {
          const v = (k) => [buffer[3 * k], buffer[3 * k + 1], buffer[3 * k + 2]]
          const q = v(b + 1),
            z = v(b + width)
          if (a + d < 1) return point(mul(v(b), 1 - a - d), q, a, z, d)
          return point(mul(v(b + 1 + width), a + d - 1), q, 1 - d, z, 1 - a)
        }
        return { p: sample(pos), normal: unit(sample(normals)) }
      })
    return (segment, t) => {
      const s = clamp((segment + t) * density, 0, bands)
      const i = min(Math.floor(s), bands - 1)
      return lerp(spine[i].p, spine[i + 1].p, s - i)
    }
  }
  function finish(parent) {
    if (!pos.length) return
    const g = new T.BufferGeometry()
    for (let [name, array, size] of [
      ['position', pos, 3],
      ['normal', normals, 3],
      ['uv', uv, 2],
      ['shade', shade, 1]
    ]) {
      g.setAttribute(name, new T.Float32BufferAttribute(array, size))
    }
    g.setIndex(tri)
    addProfile(g, reflection)
    const mesh = new T.Mesh(g, cambium(ctx))
    mesh.name = '老枫'
    mesh.layers.enable(landCaster)
    mesh.layers.enable(2)
    useProfile(mesh, ctx)
    parent.add(mesh)
    trees.forEach((sample, i) => understory(ctx, parent, sample, i))
  }
  return { limb, finish }
}
// Scanned maple bark with deeper cracks on the shadow side. Lichens
// colonise upward ridges and the relatively damp base of the tree.
function cambium(ctx) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      ...ctx.u,
      uBark: { value: ctx.library.barkA },
      uBump: { value: ctx.library.barkN },
      uMoss: { value: ctx.library.mossA },
      uMossN: { value: ctx.library.mossN }
    },
    vertexShader: `
     attribute float shade;
     varying vec3 p,n;
     varying vec2 st;
     varying float light;
     void main(){
       p=position;n=normal;st=uv;light=shade;
       gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
     }`,
    fragmentShader:
      environment +
      shadows +
      riverLight +
      effectLight +
      optics +
      `
     varying vec3 p,n;
     varying vec2 st;
     varying float light;
     uniform sampler2D uBark,uBump,uMoss,uMossN;
     void main(){
       vec3 v=safeUnit(cameraPosition-p),N=safeUnit(n);
       if(dot(N,v)<0.)N=-N;
       vec3 albedo=texture2D(uBark,st).rgb;
       float shade=landShade(p,N);
       if(cameraPosition.y<.0){
         vec3 c=linearise(albedo*vec3(.69,.57,.48));
         gl_FragColor=vec4(c*(.55*skylight+(1.-shade)*direct*sat(dot(N,uLight))),1.);
         return;
       }
       float coarse=fbm(st*vec2(3.32,1.98));
       vec2 flakes=st*vec2(3.66,2.27)+.025*coarse;
       vec3 fleck=texture2D(uBark,flakes).rgb;
       vec2 bump=texture2D(uBump,st).rg;
       vec2 scar=texture2D(uBump,flakes).rg-.502;
       float weather=smoothstep(.212,.79,coarse+.211*light-.187*N.y);
       vec3 bark=mix(vec3(.46,.369,.297),vec3(.89,.811,.763),weather)*albedo;
       bark*=.713+.52*fleck;
       vec2 patchUV=p.xz+vec2(-.41,.26)*p.y;
       vec3 moss=texture2D(uMoss,patchUV*1.479).rgb;
       vec2 seed=texture2D(uMossN,patchUV*1.479).rg-.502;
       vec3 wn=relief(N,p,st,bump+scar*.372,1.54);
       float groove=sat(.371+.647*lightness(fleck)-.846*length(bump-.501));
       float damp=1.-smoothstep(.16,1.29,p.y+.398*coarse);
       float density=.445*N.y+.284*wn.y+.76*coarse+.384*lightness(moss)+damp*.47;
       float growth=smoothstep(.656,.924,density);
       float flake=fbm(patchUV*14.36);
       float spot=smoothstep(.574,.693,.71*flake+.29*coarse);
       vec3 lichen=mix(moss*vec3(.37,.54,.319),vec3(.427,.402,.331),spot);
       bark=mix(bark,lichen,growth);
       wn=safeUnit(mix(wn,relief(N,p,patchUV,seed+.502,.96),.84*growth));
       float ao=light*mix(.476,1.,groove)*mix(.72,1.,smoothstep(.11,.7,p.y));
       float rough=.732+.125*growth-.258*damp-.19*groove;
       shade=max(shade,occlusion(p,N));
       vec3 c=litSurface(p,wn,v,linearise(bark),.0,rough,ao,shade,.068,.51);
       float edge=pow(1.-sat(dot(N,v)),3.)*sat(.24+dot(wn,uLight));
       c+=direct*.053*edge*(1.-shade)*ao;
       gl_FragColor=vec4(air(c,p),1.);
     }`
  })
}
