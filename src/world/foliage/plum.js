import * as T from 'three'
import { timber } from './flora.js'
import { Form, curve, point } from '../../core/form.js'
import {
  TAU,
  PI,
  add,
  sub,
  mul,
  cross,
  unit,
  cos,
  sin,
  rng,
  mix,
  lerp,
  blend,
  rgb
} from '../../core/forge.js'
import { site, noise } from '../terrain.js'
import { environment, shadows, effectLight, optics } from '../../render/light.js'
import { buildings } from '../structures/architecture.js'
import { landCaster } from '../../render/sunlight.js'

// Prunus mume flowers on bare wood. Older, twisted branches have vertical
// water shoots, small side spurs, and interrupted ridges of heavy snow.
function winterRose(bud, seed, far = false) {
  const f = new Form(),
    r = rng(seed)
  f.appearance(0)
  if (!far)
    f.turn(
      [0, 0, 0],
      [
        [0, 0.046],
        [0.151, 0.117],
        [0.226, 0.256],
        [0.337, 0.296]
      ],
      0x69222b,
      9
    )
  if (bud) {
    f.appearance(1)
    f.ball([0, 0.449, 0], [0.341, 0.434, 0.334], 0xc82241, far ? 5 : 12, far ? 4 : 8)
    if (far) return f.geometry()
    for (let j = 0; j < 4; j++)
      f.patch(
        4,
        7,
        (u, v) => {
          const a = (j + u * 0.904 + v * 0.341) * 1.571
          const reach = 0.267 + 0.102 * sin(3.9 * v) - 0.079 * v
          return {
            p: [reach * cos(a), 0.211 + 0.472 * v + 0.179 * sin(PI * u) * v, reach * sin(a)],
            c: blend(0x6e0b1d, 0xf44c61, v)
          }
        },
        0xd9374e
      )
    return f.geometry()
  }
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5,
      reach = 0.976 + r() * 0.074
    const rise = 0.38 + r() * 0.311
    const top = blend(0xff6b77, 0xffb4b4, 0.742 * r())
    f.appearance(1)
    f.patch(
      far ? 2 : 7,
      far ? 3 : 7,
      (u, v) => {
        const q = u * 2 - 1
        const d = (0.052 + v * reach) * (1 - 0.288 * q * q * v - 0.068 * v ** 4 * Math.exp(-q * q * 46))
        const w = q * (0.048 + 0.533 * Math.pow(sin(PI * (v * 0.682 + 0.04)), 1.18)) * (1 - 0.18 * v ** 3)
        const y =
          0.198 +
          rise * v +
          0.196 * q * q * v -
          0.126 * v * v +
          0.031 * sin(a + v * 14 + q * 6) * v -
          0.061 * q
        const edge = blend(0x8e0b25, 0xec163b, Math.min(1, v * 1.36))
        return {
          p: [cos(a) * d + sin(a) * w, y, sin(a) * d - cos(a) * w],
          c: blend(edge, top, v ** 2.3 * (0.46 + 0.536 * u))
        }
      },
      0xfb4d63
    )
  }
  f.appearance(2)
  if (far) f.ball([0, 0.61, 0], [0.193, 0.106, 0.21], 0xffbd55, 5, 3)
  else
    for (let j = 0; j < 13; j++) {
      const a = (TAU * j) / 13
      const d = 0.188 + 0.172 * r(),
        p = [d * cos(a), 0.56 + 0.247 * r(), d * sin(a)]
      f.rod([0.067 * cos(a), 0.21, 0.067 * sin(a)], p, 0.012, 0.009, 0xffdfa5, 3)
      f.ball(p, 0.04, 0xffcf61, 5, 3)
    }
  return f.geometry()
}
function plumBlossoms(ctx, parent, sites) {
  const mat = new T.ShaderMaterial({
    uniforms: ctx.u,
    side: T.DoubleSide,
    vertexShader: `
     attribute float finish;
     attribute vec3 pigment;
     varying vec3 wp,n,c;
     varying float kind;
     varying vec2 tex;
     uniform float uTime;
     void main(){
       vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
       vec3 base=instanceMatrix[3].xyz;
       float w=sin(uTime*1.406+base.y*1.23+base.x*.93)+.31*sin(uTime*3.4+base.z*18.48);
       p.x+=.0031*w*position.y;
       p.z-=.0018*w*position.y;
       wp=p.xyz;n=normalize(mat3(instanceMatrix)*normal);
       c=pigment*instanceColor;kind=finish;tex=uv;
       gl_Position=projectionMatrix*viewMatrix*p;
     }`,
    fragmentShader:
      environment +
      shadows +
      effectLight +
      optics +
      `
     varying vec3 wp,n,c;
     varying float kind;
     varying vec2 tex;
     void main(){
       vec3 v=normalize(cameraPosition-wp),N=safeUnit(n);
       if(dot(v,N)<0.)N=-N;
       vec3 pigment=c;
       float glow=0.;
       if(kind>.5&&kind<1.5){
         float fibres=cos(tex.x*71.+tex.y*3.+.5*sin(9.*tex.y));
         float coverage=1.-smoothstep(.019,.135,fwidth(tex.x));
         float frost=smoothstep(.596,.82,fbm(wp.xz*74.+wp.y*41.))*smoothstep(.41,.93,N.y);
         pigment*=1.+.027*coverage*fibres;
         pigment=mix(pigment,vec3(.84,.89,.97),frost);
         glow=.147+.238*abs(dot(N,uLight))+.069*tex.y;
       }else if(kind>1.5)glow=.652;
       vec3 base=linearise(pigment*vec3(.968,1.07,1.118));
       vec3 col=litSurface(wp,N,v,base,.0,.48,.906,.0,.082,.15);
       col+=base*vec3(1.07,.92,.814)*glow;
       gl_FragColor=vec4(air(col,wp),1.);
     }`
  })
  const r = rng(44175)
  const origin = new T.Vector3(...site(4, 2.71, 2.95))
  for (let k = 0; k < 2; k++) {
    const picks = sites.filter((b) => b.bud === !!k)
    const obj = new T.InstancedMesh(winterRose(k, 52331 + k), mat, picks.length)
    const tmp = new T.Object3D(),
      up = new T.Vector3(0, 1, 0)
    for (const [i, { p, n, s }] of picks.entries()) {
      tmp.position.fromArray(p).sub(origin)
      tmp.quaternion.setFromUnitVectors(up, new T.Vector3(...n))
      tmp.rotateY(r() * TAU)
      tmp.scale.setScalar(s)
      tmp.updateMatrix()
      obj.setMatrixAt(i, tmp.matrix)
      obj.setColorAt(i, new T.Color(0.847 + 0.19 * r(), 0.594 + 0.71 * r(), 0.843 + 0.21 * r()))
    }
    obj.name = k ? '未放' : '寒梅'
    obj.layers.enable(2)
    const remaining = new T.InstancedMesh(winterRose(k, 52331 + k, true), mat, picks.length)
    remaining.instanceMatrix = obj.instanceMatrix
    remaining.instanceColor = obj.instanceColor
    remaining.layers.enable(2)
    remaining.name = obj.name
    const lod = new T.LOD()
    lod.position.copy(origin)
    lod.addLevel(obj, 0)
    lod.addLevel(remaining, 5.87, 0.046)
    lod.layers.enable(2)
    parent.add(lod)
  }
}
export function plum(ctx, parent) {
  const r = rng(1989),
    bark = timber(ctx),
    sites = [],
    limbs = [],
    load = new Form()
  const up = [0, 1, 0],
    foot = ctx.plumFoot
  function clad(path, radii) {
    // A continuous canopy on the upper side of a curved bough. Each
    // cross-section dies out where the branch becomes too steep.
    const n = path.length - 1
    load.appearance(6)
    const seed = r() * TAU
    const side = []
    for (let i = 0; i <= n; i++) {
      const d = unit(sub(path[Math.min(i + 1, n)], path[Math.max(0, i - 1)]))
      const along = unit(cross(up, d))
      const top = unit(cross(d, along))
      side.push([along, top])
    }
    load.patch(
      9,
      n,
      (u, v, i, j) => {
        const a = u * 3.27 - 0.061
        const [axis, lift] = side[j]
        const b = noise(seed + u * 2, j * 0.327)
        const l = noise(117 + seed + u * 2.42, j * 0.96)
        const jam = 0.72 + 0.42 * b + 0.268 * l
        const weight = Math.pow(Math.max(0.0, sin(PI * v)), 0.28) * Math.min(1, lift[1] * 1.361)
        const w = radii[j]
        const p = point(
          path[j],
          axis,
          cos(a) * w * 1.047 * jam * weight,
          lift,
          w * (0.482 + sin(a) * jam * weight * 1.12)
        )
        return { p, c: rgb(0xe8edfa, 0.746 + 0.271 * b + 0.093 * l) }
      },
      0xe8edfa
    )
  }
  function wood(points, widths, level, snow = false) {
    const path = curve(points, level > 0 ? 3 : 5)
    const radii = path.map((_, k) => {
      const v = (k * (widths.length - 1)) / (path.length - 1)
      return mix(widths[Math.floor(v)], widths[Math.ceil(v)], v % 1)
    })
    bark.limb(path, radii, [16, 9, 6, 5][level], 0.94)
    for (let i = 1; i < path.length; i++) limbs.push([path[i - 1], path[i], 0.5 * (radii[i - 1] + radii[i])])
    if (snow) clad(path, radii)
    return path
  }
  function spur(p, d, s) {
    const n = unit(add(d, [r() - 0.74, r() - 0.452, r() - 0.11]))
    const tip = add(p, mul(n, s))
    const mid = add(lerp(p, tip, 0.4), [0.039 * (r() - 0.5), 0.047 * (r() - 0.5), 0.033 * (r() - 0.5)])
    const shoot = wood([p, mid, tip], [0.0068, 0.00419, 0.0016], 3)
    const count = 2 + Math.floor(4 * r())
    for (let j = 0; j < count; j++) {
      const a = TAU * (j * 0.413 + r() * 0.199)
      const side = [cos(a) - 0.41, r() * 0.81 - 0.306, sin(a) + 0.626]
      const k = 1 + Math.floor((5 * (j + r())) / count)
      const root = shoot[k]
      const axis = unit(sub(shoot[k + 1], shoot[k - 1]))
      const offset = axis[0] * side[0] + axis[1] * side[1] + axis[2] * side[2]
      const bud = r() < 0.32 || (j === count - 1 && r() > 0.36)
      const radius = 0.0225 + 0.023 * r()
      sites.push({ p: root, n: unit(sub(side, mul(axis, 0.894 * offset))), s: radius, bud })
    }
  }
  function spray(p, delta, scale = 1) {
    const q = add(p, delta)
    const w = lerp(p, q, 0.49)
    const side = mul([r() - 0.572, r() - 0.5, r() - 0.5], 0.134 * scale)
    const path = wood(
      [p, add(lerp(p, w, 0.67), side), w, add(lerp(w, q, 0.41), mul(side, -0.43)), q],
      [0.018 * scale, 0.0138 * scale, 0.011 * scale, 0.0069 * scale, 0.0031],
      2,
      scale > 1
    )
    const count = 4 + Math.floor(5 * r())
    for (let j = 0; j < count; j++) {
      const x = path[Math.floor(2 + ((j + r()) / count) * 10.99)]
      const dir = unit(add(mul(delta, 0.467), [r() - 0.442, r() - 0.44, r() - 0.5]))
      spur(x, dir, 0.084 + 0.171 * r())
    }
  }
  function branch(line, radii, count, order = 1) {
    const path = wood(
      line.map((row) => site(...row)),
      radii,
      order,
      true
    )
    const n = path.length - 1
    for (let i = 0; i < count; i++) {
      const j = Math.floor(n * (0.18 + (0.82 * (i + 0.941 * r())) / count))
      const a = (i + r() * 0.511) * 2.237
      const h = (0.39 + 0.551 * r()) * (1 - (0.26 * i) / count)
      const y = (0.152 + 0.613 * r()) * (r() > 0.364 ? 1 : -0.718)
      const forward = unit(sub(path[j + 1], path[j]))
      const dir = add(mul(forward, 0.412), [cos(a) * 0.67, y, sin(a) * 0.672])
      spray(path[j], mul(dir, h), 0.61 + 0.753 * r())
    }
    return path
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.41
    const tip = add(foot, [0.854 * cos(a), -0.219, 0.931 * sin(a)])
    const mid = add(lerp(foot, tip, 0.42), [0.048, 0.193, 0.046])
    wood([add(foot, [0, 0.391, 0]), mid, tip], [0.117, 0.098, 0.012], 1)
  }
  wood(
    [
      add(foot, [0, -0.21, 0]),
      site(6.73, 2.21, 0.923),
      site(6.298, 2.03, 1.234),
      site(6.12, 2.39, 1.728),
      site(5.696, 2.26, 1.962),
      site(5.438, 2.247, 2.604),
      site(4.79, 2.38, 2.963),
      site(4.568, 2.37, 3.27)
    ],
    [0.349, 0.268, 0.238, 0.177, 0.175, 0.154, 0.087, 0.043],
    0,
    true
  )
  branch(
    [
      [5.438, 2.247, 2.604],
      [4.96, 2.312, 2.634],
      [4.65, 2.531, 2.54],
      [4.31, 2.683, 2.592],
      [4.084, 2.87, 2.459],
      [3.988, 3.151, 2.383],
      [3.538, 3.146, 2.36],
      [3.31, 3.182, 2.249]
    ],
    [0.101, 0.084, 0.068, 0.052, 0.042, 0.036, 0.022, 0.005],
    9
  )
  branch(
    [
      [4.31, 2.683, 2.592],
      [4.14, 2.782, 2.827],
      [3.875, 2.818, 2.867],
      [3.49, 2.89, 2.817],
      [3.212, 3.041, 2.967]
    ],
    [0.046, 0.034, 0.029, 0.015, 0.003],
    7
  )
  branch(
    [
      [4.79, 2.38, 2.963],
      [4.416, 2.311, 3.062],
      [4.24, 2.39, 3.212],
      [3.861, 2.35, 3.29],
      [3.366, 2.177, 3.245],
      [3.044, 2.14, 3.397]
    ],
    [0.084, 0.072, 0.06, 0.041, 0.036, 0.009],
    10,
    0
  )
  branch(
    [
      [4.24, 2.39, 3.212],
      [4.031, 2.168, 3.452],
      [3.48, 2.034, 3.636],
      [3.119, 2.12, 4.131]
    ],
    [0.038, 0.031, 0.021, 0.004],
    7
  )
  branch(
    [
      [3.366, 2.177, 3.245],
      [3.184, 2.174, 3.199],
      [3.012, 2.194, 3.09],
      [2.899, 2.168, 2.96],
      [2.811, 2.24, 2.974]
    ],
    [0.031, 0.026, 0.019, 0.008, 0.002],
    5
  )
  branch(
    [
      [5.696, 2.26, 1.962],
      [5.574, 2.918, 2.109],
      [5.471, 3.46, 2.339],
      [5.112, 4.234, 2.251],
      [4.931, 4.443, 2.526]
    ],
    [0.113, 0.091, 0.063, 0.042, 0.009],
    8
  )
  branch(
    [
      [6.12, 2.39, 1.728],
      [6.22, 2.57, 2.176],
      [6.044, 2.86, 2.712],
      [6.113, 2.58, 3.401],
      [5.82, 2.14, 4.08]
    ],
    [0.148, 0.112, 0.083, 0.066, 0.027],
    7,
    0
  )
  bark.finish(parent)
  const bough = load.make(parent, buildings(ctx))
  bough.name = '压枝雪'
  bough.layers.enable(2)
  bough.layers.enable(landCaster)
  plumBlossoms(ctx, parent, prune(sites, limbs))
}
// Reject centres that are inside a neighbouring branch, or so close to
// the previous bloom that the petals would intersect its stamens.
export function prune(sites, limbs) {
  const accepted = [],
    centres = []
  outer: for (const flower of sites) {
    const { p, n, s, bud } = flower
    const [x, y, z] = add(p, mul(n, s * (bud ? 0.51 : 0.651)))
    const radius = s * (bud ? 0.344 : 0.612)
    for (const [a, b, c, d] of centres) {
      const diff = radius + d
      if ((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < diff * diff) continue outer
    }
    for (let k = 0; k < limbs.length; k++) {
      const [a, b, w] = limbs[k]
      if (a === p || b === p) continue
      const d = radius * 0.636 + w
      if (
        x > Math.max(a[0], b[0]) + d ||
        x < Math.min(a[0], b[0]) - d ||
        y > Math.max(a[1], b[1]) + d ||
        y < Math.min(a[1], b[1]) - d ||
        z > Math.max(a[2], b[2]) + d ||
        z < Math.min(a[2], b[2]) - d
      )
        continue
      const i = b[0] - a[0],
        j = b[1] - a[1],
        l = b[2] - a[2]
      const u = x - a[0],
        v = y - a[1],
        t = z - a[2]
      const f = Math.min(1, Math.max(0, (i * u + j * v + l * t) / (i * i + j * j + l * l || 1)))
      if ((u - f * i) ** 2 + (v - f * j) ** 2 + (t - f * l) ** 2 < d * d) continue outer
    }
    accepted.push(flower)
    centres.push([x, y, z, radius])
  }
  return accepted
}
