import * as T from 'three'
import { Form, steps, point } from '../../core/form.js'
import {
  PI,
  TAU,
  cos,
  sin,
  abs,
  add,
  sub,
  cross,
  unit,
  mix,
  lerp,
  polar,
  rgb,
  blend,
  rng
} from '../../core/forge.js'
import { heading, site } from '../terrain.js'
import { environment, effectLight, optics } from '../../render/light.js'
import { landCaster, riverLight } from '../../render/sunlight.js'

const copper = 0x8d4d2a,
  bronze = 0x705033,
  antique = 0x3b3731,
  brass = 0xe0a654,
  highlight = 0xffda8e
const jade = 0x428884,
  hair = 0x304541,
  obsidian = 0x17252b,
  night = 0x142a40,
  ember = 0xff8832
const raw = 0,
  tarnish = 1,
  glaze = 2,
  lantern = 3,
  inlay = 4

// The rings catch light from both the moving sun stone and the open sky.
function metalwork(ctx, centre) {
  const source = ctx.library
  return new T.ShaderMaterial({
    uniforms: {
      ...ctx.u,
      uCopper: { value: source.bronzeA },
      uTarnish: { value: source.bronzeN },
      pivot: { value: centre }
    },
    side: T.DoubleSide,
    vertexShader: `
   attribute vec3 pigment;
   attribute float finish;
   attribute vec2 surface;
   varying vec3 p,n,local,tone,prop;
   varying vec2 st;
   void main(){
     p=(modelMatrix*vec4(position,1.)).xyz;
     n=mat3(modelMatrix)*normal;
     local=position;tone=pigment;prop=vec3(finish,surface);st=uv;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }
 `,
    fragmentShader:
      environment +
      riverLight +
      effectLight +
      optics +
      `
   uniform sampler2D uCopper,uTarnish;
   uniform vec3 pivot;
   varying vec3 p,n,local,tone,prop;
   varying vec2 st;
   void main(){
     vec3 V=safeUnit(cameraPosition-p),N=safeUnit(n);
     if(dot(V,N)<.0)N=-N;
     float metal=prop.y,emit=prop.z,style=prop.x;
     vec2 sampleAt=vec2(local.x+.37*local.z,local.y-.417*local.z);
     vec2 tc=sampleAt*1.28;
     float scratch=texture2D(uCopper,tc).r;
     vec3 grain=texture2D(uTarnish,tc).rgb;
     float wash=fbm(tc*5.8);
     float stone=step(1.5,style)*(1.-step(2.5,style));
     float patina=smoothstep(.401,.673,.466*wash+.29*scratch+.341*grain.r);
     float wear=style<1.5?patina*mix(.34,.94,style):.027;
     float scar=texture2D(uCopper,tc*4.72).r;
     float pits=fbm(sampleAt*39.041+grain.r);
     vec3 base=linearise(mix(tone*(.353+.385*scratch+.487*wash+.271*scar+.189*pits),vec3(.108,.343,.314)*(.7+.58*pits),wear));
     float rough=clamp(.372-.159*metal+.29*wear+.14*grain.b-.184*stone,.108,.91);
     metal*=1.-.81*wear;
     float shade=landShade(p,N);
     N=relief(N,p,sampleAt,grain.xy,.584-.517*stone);
     vec3 dx=dFdx(N),dy=dFdy(N);
     rough=sqrt(min(1.,rough*rough+clamp(.14*(dot(dx,dx)+dot(dy,dy)),.0,.221)));
     float nv=sat(dot(N,V));
     vec3 r=reflect(-V,N);
     vec3 col=litSurface(p,N,V,base,metal,rough,.91,shade,.01,.0);
     vec3 toCentre=pivot-p;
     float reach=dot(toCentre,toCentre);
     vec3 L=safeUnit(toCentre);
     float candle=sat(dot(L,N));
     float shine=pow(sat(dot(r,L)),mix(79.,14.,rough));
     float sunPower=1.136+.113*sin(uTime*1.96);
     vec3 rad=vec3(1.,.357,.063)*sunPower/(.262+.71*reach);
     col+=rad*((.48*candle+.103)*base+.083*pow5(1.-nv)+.362*shine);
     float band=pow(max(.0,1.-abs(r.y-.116)),21.);
     float streak=pow(sat(dot(r,normalize(vec3(-.42,.47,.78)))),23.);
     col+=mix(vec3(.062),base,metal)*vec3(.84,.891,1.)*(band*.683+streak*1.617);
     float gild=sat(metal*.96+.43*emit);
     float broad=pow(sat(dot(r,normalize(vec3(-.098,.631,.971)))),11.);
     col+=gild*base*(.18+.801*broad*vec3(.706,.918,1.27));
     col+=gild*vec3(.076,.108,.117)*pow5(1.-nv)*(.45+.68*pits);
     if(abs(local.x)>1.366&&local.z>.0){
       vec3 pearl=vec3(sign(local.x)*1.709,-.443,.501);
       vec3 d=pearl-local;
       float show=max(.0,dot(safeUnit(d),safeUnit(cross(dFdx(local),dFdy(local)))));
       col+=vec3(.972,.227,.039)*(.23*show+.041)*(.031+base)/(.032+dot(d,d)*5.47);
     }
     if(stone>.01){
       col+=base*(.26+.738*wash)*(.43+pow5(1.-nv));
       col+=vec3(.159,.219,.278)*pow(broad,3.);
     }
     if(style>2.5&&style<3.5){
        float core=pow(nv,2.57);
        col=mix(linearise(tone),vec3(1.,.864,.491),core)*(.49+emit*(.78+.254*wash));
     }else{
        col=col/(1.+.28*max(.0,lightness(col)-.42));
        col+=emit*linearise(tone);
     }
     vec3 fogged=air(col,p);
     gl_FragColor=vec4(mix(fogged,col,.216*clamp(emit,.0,1.)),1.);
   }
 `
  })
}
const zero = [0, 0, 0]
const X = [1, 0, 0]
const Y = [0, 1, 0]
const Z = [0, 0, 1]
const circle = (x = X, y = Y, origin = zero) => {
  const z = unit(cross(x, y))
  return (a, r, d = 0) => point(origin, x, cos(a) * r, y, sin(a) * r, z, d)
}

// Each face has a separate UV seam so the raised indices remain sharply
// defined against the blackened shoulders of the bronze ring.
function annulus(f, at, r, halfWidth, halfDepth, tone = brass, count = 112) {
  const w = halfWidth,
    h = halfDepth,
    k = Math.min(w, h) * 0.26
  const section = [
    [-w + k, h],
    [w - k, h],
    [w, h - k],
    [w, -h + k],
    [w - k, -h],
    [-w + k, -h],
    [-w, -h + k],
    [-w, h - k]
  ]
  for (let i = 0; i < 8; i++) {
    const a = section[i],
      b = section[(i + 1) % 8]
    const bevel = i % 2
    f.appearance(bevel ? raw : tarnish, bevel ? 0.912 : 0.834, bevel ? 0.114 : 0.007)
    f.patch(
      count,
      1,
      (u, v) => {
        return { p: at(TAU * u, r + mix(a[0], b[0], v), mix(a[1], b[1], v)), uv: [u * TAU * r, 0.05 * v] }
      },
      bevel ? highlight : i % 4 === 0 ? tone : copper,
      { wrap: true }
    )
  }
}
function lineRing(f, at, r, d, size, color, light = 0.06, n = 108) {
  f.appearance(raw, 0.82, light).tube(
    steps(n, (t) => at(TAU * t, r, d)),
    size,
    color,
    6,
    { closed: true }
  )
}
function ticks(f, at, r, d, width, n, major, accent) {
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n,
      mark = i % major === 0
    const l = mark ? width : width * (i % 3 ? 0.28 : 0.54)
    f.appearance(inlay, 0.782, mark ? 0.461 : 0.129)
    const a0 = a - (mark ? 0.006 : 0.0029) / r,
      a1 = a + (mark ? 0.006 : 0.0029) / r
    f.quad(at(a0, r, d), at(a0, r - l, d), at(a1, r - l, d), at(a1, r, d), mark ? accent : brass)
    if (mark) {
      f.appearance(glaze, 0.241, 0.39)
      f.ball(at(a, r - l - 0.012, d), 0.0103, accent, 7, 4)
    }
  }
}
function trigram(f, at, r, a, d, k) {
  for (let j = 0; j < 3; j++) {
    const dist = r + (j - 1) * 0.0152
    const spans =
      (k >> j) & 1
        ? [[-0.029, 0.029]]
        : [
            [-0.029, -0.006],
            [0.006, 0.029]
          ]
    for (const [x, y] of spans) {
      f.appearance(inlay, 0.71, 0.362)
      f.beam(at(a + x, dist, d), at(a + y, dist, d), 0.0042, highlight, 0.0042)
    }
  }
}
function fixedMeridian(f) {
  const at = circle()
  annulus(f, at, 1.428, 0.081, 0.047, obsidian, 160)
  for (let s of [-1, 1]) {
    lineRing(f, at, 1.487, 0.046 * s, 0.009, brass, 0.189, 160)
    lineRing(f, at, 1.362, 0.046 * s, 0.0062, highlight, 0.221, 160)
    ticks(f, at, 1.475, 0.048 * s, 0.031, 216, 9, highlight)
    for (let k = 0; k < 24; k++) {
      const a = (TAU * k) / 24 + TAU / 48
      trigram(f, at, 1.404, a, 0.051 * s, k % 8)
    }
  }
  const floor = circle(X, Z)
  annulus(f, floor, 1.59, 0.051, 0.044, bronze, 144)
  lineRing(f, floor, 1.638, -0.033, 0.011, brass, 0.103, 144)
  lineRing(f, floor, 1.638, 0.028, 0.0071, highlight, 0.11, 144)
  for (let j = 0; j < 36; j++) {
    const a = (TAU * j) / 36
    f.appearance(raw, 0.812, 0.018).ball(floor(a, 1.636, 0), 0.0141, brass, 8, 5)
    if (j % 3 === 0) {
      const p = floor(a, 1.594, -0.059)
      f.turn(
        p,
        [
          [-0.029, 0.038],
          [0.001, 0.043],
          [0.025, 0.031],
          [0.027, 0]
        ],
        brass,
        12
      )
      f.appearance(glaze, 0.16, 0.366).ball(add(p, [0, 0.027, 0]), [0.025, 0.041, 0.025], jade, 10, 7)
    }
  }
  ticks(f, floor, 1.632, -0.045, 0.033, 168, 6, brass)
  for (let s of [-1, 1]) {
    f.appearance(tarnish, 0.78)
    f.rod([1.312 * s, 0, 0], [1.59 * s, 0, 0], 0.078, 0.069, copper, 19, true)
    for (let d of [1.34, 1.496, 1.519]) {
      f.appearance(raw, 0.862, 0.055).rod(
        [d * s, 0, 0],
        [(d + 0.024) * s, 0, 0],
        0.098,
        0.095,
        brass,
        17,
        true
      )
    }
    const p = [1.418 * s, 0, 0]
    f.appearance(raw, 0.83, 0.128).ball(p, [0.127, 0.127, 0.093], brass, 20, 11)
    f.appearance(glaze, 0.22, 0.47).ball(add(p, [0, 0, 0.052]), 0.071, jade, 17, 10)
  }
  const h = 1.439
  f.appearance(tarnish, 0.69)
  f.turn(
    [0, h, 0],
    [
      [-0.095, 0.081],
      [-0.066, 0.117],
      [-0.041, 0.094],
      [0.038, 0.091],
      [0.084, 0.133],
      [0.11, 0.121],
      [0.113, 0.064],
      [0.14, 0.036]
    ],
    brass,
    24
  )
  f.appearance(lantern, 0.042, 0.795)
  f.ball([0, h + 0.176, 0], 0.071, ember, 16, 9)
  for (let i = 0; i < 8; i++) {
    f.appearance(raw, 0.897, 0.13)
    const a = (TAU * i) / 8
    f.tube(
      [polar(a, 0.042, h + 0.11), polar(a, 0.086, h + 0.176), polar(a, 0.069, h + 0.249), [0, h + 0.319, 0]],
      [0.013, 0.009, 0.006, 0.001],
      brass,
      6
    )
  }
}
function equator(f) {
  const upright = circle(),
    crosswise = circle(X, Z)
  annulus(f, upright, 1.225, 0.039, 0.032, brass)
  annulus(f, crosswise, 1.13, 0.038, 0.047, hair)
  for (let s of [-1, 1]) {
    f.appearance(tarnish, 0.86)
    f.rod([0, s * 1.193, 0], [0, s * 1.401, 0], 0.069, 0.062, antique, 14)
    for (let y of [1.281, 1.239, 1.351])
      f.turn(
        [0, s * y, 0],
        [
          [-0.018, 0.083],
          [-0.008, 0.099],
          [0.012, 0.099],
          [0.023, 0.081]
        ],
        brass,
        20
      )
    f.turn(
      [0, 1.222 * s, 0],
      [
        [-0.054, 0.043],
        [-0.041, 0.055],
        [0.04, 0.057],
        [0.054, 0.033]
      ],
      copper,
      18
    )
    f.rod([1.105 * s, 0, 0], [1.225 * s, 0, 0], 0.047, 0.061, brass, 14)
    lineRing(f, upright, 1.225, 0.033 * s, 0.0071, highlight, 0.274)
    lineRing(f, crosswise, 1.165, 0.033 * s, 0.0064, brass, 0.18)
    ticks(f, upright, 1.256, 0.0328 * s, 0.027, 96, 8, highlight)
  }
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24
    const p = crosswise(a, 1.168, 0)
    f.appearance(raw, 0.866, 0.084).ball(p, 0.035, brass, 9, 6)
    const q = crosswise(a, 1.187, 0)
    f.appearance(glaze, 0.211, i % 6 === 0 ? 0.437 : 0.198)
    f.ball(q, 0.0264, i % 6 === 0 ? ember : jade, 10, 6)
  }
}
function ecliptic(f) {
  const arc = circle(X, [0, sin(0.464), cos(0.464)])
  annulus(f, arc, 1.006, 0.029, 0.042, copper, 96)
  lineRing(f, arc, 1.039, -0.026, 0.0088, highlight, 0.248)
  lineRing(f, arc, 0.978, 0.028, 0.0067, highlight, 0.207)
  ticks(f, arc, 1.029, 0.043, 0.023, 108, 9, highlight)
  const colure = circle(Y, Z)
  annulus(f, colure, 0.952, 0.027, 0.017, brass, 96)
  for (let s of [-1, 1]) {
    f.appearance(tarnish, 0.748)
    f.rod([0, 0.83 * s, 0], [0, s * 1.231, 0], 0.032, 0.04, brass, 15, true)
    for (let y of [0.894, 0.991, 1.067, 1.148]) {
      f.turn(
        [0, s * y, 0],
        [
          [-0.02, 0.045],
          [-0.012, 0.066],
          [0.009, 0.067],
          [0.018, 0.048]
        ],
        brass,
        16
      )
    }
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * TAU) / 12
    const d = j % 3 === 0 ? 0.047 : 0.029
    const p = arc(a, 1.012, 0)
    f.appearance(tarnish, 0.846).ball(p, d + 0.008, brass, 11, 7)
    f.appearance(j % 3 === 0 ? lantern : glaze, 0.12, j % 3 === 0 ? 1.42 : 0.37)
    f.ball(arc(a, 1.011, -0.038), d, j % 2 ? 0x4aa7a1 : 0xf99736, 11, 7)
  }
}
function sight(f) {
  const telescope = circle(Y, Z)
  const arc = circle(X, Y)
  lineRing(f, arc, 0.785, 0, 0.0181, copper, 0.158)
  for (let s of [-1, 1]) {
    f.appearance(raw, 0.837)
    f.rod([0, 0.792 * s, 0], [0, 0.916 * s, 0], 0.041, 0.042, copper, 12, true)
    f.rod([s * 0.261, 0, 0], [s * 0.747, 0, 0], 0.035, 0.051, night, 12)
    f.rod([s * 0.65, 0, 0], [s * 0.829, 0, 0], 0.074, 0.056, copper, 12, true)
    f.appearance(glaze, 0.22, 0.63)
    f.ball([s * 0.828, 0, 0], [0.013, 0.053, 0.053], jade, 12, 9)
    for (let i = 0; i < 6; i++) {
      const x = s * [0.307, 0.375, 0.539, 0.616, 0.692, 0.812][i]
      const r = [0.051, 0.047, 0.056, 0.059, 0.082, 0.068][i]
      f.appearance(raw, 0.9, 0.13).rod([x - 0.011, 0, 0], [x + 0.012, 0, 0], r, r, brass, 14, true)
    }
    f.appearance(tarnish, 0.63)
    f.ball([0, 0.731 * s, 0], 0.063, brass, 12, 7)
    f.rod([0, 0.205 * s, 0], [0, 0.763 * s, 0], 0.016, 0.011, brass, 8)
    f.turn(
      [0, s * 0.251, 0],
      [
        [-0.034, 0.024],
        [-0.021, 0.053],
        [0.018, 0.054],
        [0.034, 0.023]
      ],
      brass,
      12
    )
  }
  for (let v of [-1, 1]) {
    lineRing(f, telescope, 0.219, 0.182 * v, 0.021, brass)
    f.appearance(raw, 0.93)
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8
      const x = telescope(a, 0.215, v * 0.181),
        b = telescope(a, 0.029, v * 0.298)
      f.tube(
        steps(9, (t) => telescope(a, 0.219 - 0.195 * t, v * (0.184 + 0.113 * t + 0.031 * sin(t * PI)))),
        [0.013, 0.021, 0.017],
        copper,
        6
      )
      f.ball(x, 0.02, brass, 8, 5)
      f.ball(b, 0.013, brass, 8, 5)
    }
  }
}
function cosmos(f) {
  f.appearance(lantern, 0.012, 4.83)
  f.ball(zero, 0.217, 0xff8222, 32, 20)
  f.appearance(tarnish, 0.864)
  for (let j = 0; j < 7; j++) {
    const a = (PI * j) / 7
    const meridian = circle(polar(a, 1), Y)
    lineRing(f, meridian, 0.237, 0, 0.0093, copper, 0, 36)
  }
  lineRing(f, circle(X, Z), 0.255, 0, 0.0174, brass, 0.02, 48)
  lineRing(f, circle(X, Z), 0.218, 0.121, 0.0111, brass, 0, 48)
  lineRing(f, circle(X, Z), 0.218, -0.121, 0.0111, brass, 0, 48)
}
export const dialSite = [-5.25, 12.314, 3.676]
export function armillary(ctx, parent) {
  const root = new T.Group()
  root.position.fromArray(site(...dialSite))
  root.name = '司辰仪'
  root.rotation.y = -heading + 0.037
  parent.add(root)
  const mat = metalwork(ctx, root.position)
  const cast = (root, name, make, shadow = false) => {
    const f = new Form()
    make(f)
    const m = f.make(root, mat)
    m.layers.enable(2)
    if (shadow) m.layers.enable(landCaster)
    m.name = name
    return m
  }
  cast(root, '子午与地平', fixedMeridian, true)
  cast(root, '蟠螭座', dragonStand, true)
  const bearing = new T.Group()
  bearing.rotation.z = -0.587
  root.add(bearing)
  const axis = cast(bearing, '赤道', equator)
  const inner = cast(axis, '黄道', ecliptic)
  const tube = cast(inner, '窥衡', sight)
  const sun = cast(tube, '阳珠', cosmos)
  function update(t) {
    const d = ctx.reduce ? 0.176 * t : t
    axis.rotation.y = 0.671 + d * 0.069
    inner.rotation.y = -0.25 + d * 0.224
    tube.rotation.y = 0.174 - d * 0.118
    sun.rotation.y = d * 0.21
  }
  ctx.instrument = { root, axis, inner, tube, sun, update }
  return update
}

// The column and dragon share a centreline at the mortise. The dragon
// rises in an open helix and its cheek rests on the outside of the post.
function dragon(f, side) {
  const s = side
  const shaft = 1.59
  const joint = (x, y, z = 0) => [x * s, y, z]
  const coils = (t) => {
    const a = TAU * (t * 1.592 + 0.617)
    const w = 0.13 + 0.072 * sin(t * PI) + 0.157 * t ** 4
    return joint(shaft + w * cos(a) + 0.173 * t ** 6, -1.997 + 1.641 * t, w * sin(a) + 0.061 * t)
  }
  const rings = 57,
    sections = 16
  const frames = []
  let last = Z
  for (let j = 0; j <= rings; j++) {
    const t = j / rings,
      p = coils(t)
    const tangent = unit(sub(coils(t + 0.002), coils(t - 0.002)))
    const r = unit(cross(last, tangent)),
      b = unit(cross(tangent, r))
    const spine = unit([p[0] - shaft * s, 0, p[2]])
    const radius = 0.024 + 0.07 * Math.pow(t, 0.485) + 0.036 * t ** 7
    frames.push({ p, tangent, r, b, radius, spine })
    last = b
  }
  const skin = (j, a, amount) => {
    const { p, r, b, radius } = frames[j]
    const h = radius * amount
    return point(p, r, h * cos(a), b, h * sin(a))
  }
  f.appearance(tarnish, 0.744)
  f.patch(
    sections,
    rings,
    (u, t, i, j) => {
      const k = cos(TAU * u * 8 + t * PI * 7)
      return { p: skin(j, u * TAU, 1 + 0.023 * k), c: blend(antique, hair, 0.63 + 0.32 * k) }
    },
    copper,
    { wrap: true }
  )
  const dye = rng(63676)
  // Individual overlapping lozenge scales, staggered by half a row.
  for (let j = 3; j < rings - 2; j += 2) {
    for (let i = 0; i < 10; i++) {
      const angle = ((i + (j % 4 > 1 ? 0.5 : 0)) * TAU) / 10
      const tint = blend(copper, brass, 0.17 + 0.59 * dye())
      f.appearance(tarnish, 0.68)
      f.patch(
        3,
        3,
        (u, v) => {
          const a = angle + (u - 0.5) * 0.603 * (0.25 + 0.75 * sin(v * PI) ** 0.68)
          const h = 1.003 + 0.133 * v + 0.048 * sin(u * PI) * sin(v * PI)
          const row = j - 1 + v * 1.876 - 0.45 * abs(2 * u - 1)
          const k = Math.floor(row)
          const p = lerp(skin(k, a, h), skin(k + 1, a, h), row - k)
          return { p, c: blend(tint, brass, 0.74 * v ** 6) }
        },
        tint
      )
    }
  }
  f.appearance(raw, 0.856, 0.063)
  for (let j = 8; j < rings - 1; j += 3) {
    const { p, spine, tangent, radius } = frames[j]
    f.tube(
      [
        point(p, spine, radius * 0.62),
        point(p, spine, radius * 1.32, tangent, -0.011),
        point(p, spine, radius * 1.86, tangent, -radius * 0.93)
      ],
      [radius * 0.46, radius * 0.278, 0.0006],
      brass,
      6
    )
  }
  const anchor = joint(1.897, -0.301, 0.326)
  const lastPoint = coils(1)
  f.appearance(tarnish, 0.81)
  f.stroke(
    [coils(0.964), lastPoint, lerp(lastPoint, anchor, 0.62), anchor],
    [0.118, 0.123, 0.135, 0.135],
    copper,
    12,
    3
  )
  const ca = 0.68,
    sa = Math.sqrt(1 - ca * ca)
  // X is across the skull. Z points along its muzzle.
  const at = (x, y, z) => add(anchor, [s * (ca * x - sa * z), y, sa * x + ca * z])
  const ball = (x, y, z, size, tone, n = 14, m = 8) => f.ball(at(x, y, z), size, tone, n, m)
  const path = (pts, radius, tone, n = 8, steps = 3) =>
    f.stroke(
      pts.map((p) => at(...p)),
      radius,
      tone,
      n,
      steps
    )
  f.appearance(tarnish, 0.72).ball(anchor, [0.173, 0.176, 0.161], bronze, 21, 13)
  const nose = [
    [-0.068, 0.106, 0.106, 0.0],
    [0.003, 0.168, 0.145, -0.016],
    [0.089, 0.16, 0.137, -0.012],
    [0.184, 0.101, 0.069, -0.012],
    [0.266, 0.119, 0.082, -0.019],
    [0.311, 0.104, 0.066, -0.031],
    [0.335, 0.061, 0.031, -0.037],
    [0.344, 0, 0, -0.039]
  ]
  f.patch(
    28,
    nose.length - 1,
    (u, v, i, j) => {
      const [z, w, h, y] = nose[j],
        a = u * TAU
      return {
        p: at(w * cos(a), y + h * sin(a), z),
        c: blend(antique, brass, 0.43 + 0.132 * sin(6 * a) + 0.216 * v)
      }
    },
    bronze,
    { wrap: true }
  )
  f.appearance(raw, 0.761)
  path(
    [
      [0, 0.072, 0.154],
      [0, 0.056, 0.226],
      [0, 0.082, 0.287],
      [0, 0.028, 0.342]
    ],
    [0.055, 0.053, 0.045, 0.031],
    copper,
    12
  )
  // Upper lip, jaw, open mouth and the pearl held between the teeth.
  f.appearance(tarnish, 0.53)
  ball(0, -0.104, 0.175, [0.108, 0.067, 0.087], obsidian)
  path(
    [
      [0, -0.053, 0.049],
      [0, -0.184, 0.093],
      [0, -0.201, 0.204],
      [0, -0.163, 0.291]
    ],
    [0.132, 0.075, 0.041, 0.042],
    bronze,
    11
  )
  f.appearance(lantern, 0.082, 1.216)
  ball(0, -0.142, 0.257, 0.058, 0xfe7034, 16, 10)
  for (let a of [-1, 1]) {
    const line = (points, radius, color, n = 8) =>
      path(
        points.map(([x, y, z]) => [x * a, y, z]),
        radius,
        color,
        n
      )
    f.appearance(raw, 0.81)
    line(
      [
        [0.104, -0.068, 0.079],
        [0.126, -0.059, 0.17],
        [0.106, -0.073, 0.28],
        [0.065, -0.061, 0.338],
        [0, -0.072, 0.346]
      ],
      [0.034, 0.025, 0.017, 0.01],
      brass,
      7
    )
    line(
      [
        [0.101, -0.093, 0.064],
        [0.117, -0.166, 0.139],
        [0.078, -0.187, 0.229],
        [0.053, -0.166, 0.305],
        [0, -0.164, 0.312]
      ],
      [0.026, 0.016, 0.017, 0.011],
      brass,
      7
    )
    for (let j = 0; j < 4; j++) {
      const h = j === 3 ? 0.091 : 0.031
      const x = (0.114 - j * 0.006) * a,
        z = 0.166 + j * 0.033
      f.rod(at(x, -0.081, z), at(x * 0.86, -0.081 - h, z + 0.019), 0.014, 0.001, highlight, 7)
    }
    // Canthus, gemstone eye, nostril and raised cheek ridges.
    f.appearance(raw, 0.78)
    ball(0.087 * a, 0.035, 0.279, 0.036, brass)
    f.appearance(tarnish, 0.26)
    ball(0.084 * a, 0.052, 0.302, 0.017, obsidian)
    f.appearance(raw, 0.93)
    ball(0.12 * a, 0.058, 0.114, 0.062, brass, 18, 12)
    f.appearance(tarnish, 0.7)
    ball(0.137 * a, 0.064, 0.137, 0.048, antique, 18, 12)
    f.appearance(glaze, 0.144, 0.323)
    ball(0.14 * a, 0.067, 0.151, 0.038, 0x399991, 20, 12)
    f.appearance(raw, 0.32)
    ball(0.148 * a, 0.068, 0.181, [0.011, 0.0204, 0.011], obsidian, 13, 8)
    f.appearance(inlay, 0.86, 0.384)
    ball(0.151 * a, 0.082, 0.191, 0.0041, 0xedffe7, 8, 6)
    line(
      [
        [0.084, 0.077, 0.15],
        [0.132, 0.097, 0.161],
        [0.166, 0.093, 0.155],
        [0.181, 0.077, 0.111]
      ],
      [0.006, 0.014, 0.013, 0.004],
      brass,
      6
    )
    line(
      [
        [0.113, 0.049, 0.16],
        [0.156, 0.034, 0.161],
        [0.17, 0.043, 0.142],
        [0.184, 0.068, 0.121]
      ],
      [0.005, 0.008, 0.011, 0.005],
      copper,
      6
    )
    f.appearance(raw, 0.855, 0.057)
    line(
      [
        [0.045, 0.068, 0.167],
        [0.093, 0.108, 0.131],
        [0.175, 0.118, 0.064],
        [0.192, 0.174, -0.041]
      ],
      [0.019, 0.032, 0.028, 0.0005],
      highlight,
      8
    )
    line(
      [
        [0.063, 0.014, 0.197],
        [0.159, 0.006, 0.114],
        [0.169, 0.035, 0.033],
        [0.206, 0.039, -0.121]
      ],
      [0.018, 0.025, 0.033, 0.0009],
      brass
    )
    line(
      [
        [0.105, -0.038, 0.221],
        [0.128, -0.011, 0.291],
        [0.172, 0.07, 0.344],
        [0.204, 0.101, 0.424],
        [0.228, 0.144, 0.474],
        [0.26, 0.196, 0.442],
        [0.22, 0.208, 0.399]
      ],
      [0.013, 0.018, 0.011, 0.006, 0.001],
      brass,
      6
    )
    // Cast antlers sweep backward. Segmented flame-like mane.
    f.appearance(tarnish, 0.747)
    line(
      [
        [0.066, 0.091, -0.014],
        [0.086, 0.161, -0.064],
        [0.12, 0.188, -0.161],
        [0.137, 0.248, -0.258],
        [0.172, 0.316, -0.339]
      ],
      [0.051, 0.043, 0.028, 0.023, 0.0009],
      bronze,
      10
    )
    f.appearance(raw, 0.81, 0.034)
    line(
      [
        [0.112, 0.183, -0.163],
        [0.151, 0.238, -0.142],
        [0.216, 0.254, -0.195]
      ],
      [0.029, 0.021, 0.001],
      brass
    )
    line(
      [
        [0.143, 0.232, -0.239],
        [0.12, 0.246, -0.298],
        [0.111, 0.285, -0.443]
      ],
      [0.023, 0.017, 0.001],
      brass
    )
    for (let j = 0; j < 8; j++) {
      const t = j / 7
      const rise = 0.114 - 0.218 * t
      const c = lerp(rgb(bronze), rgb(brass), t)
      const curl = (j % 3) * 0.031 + 0.036 * sin(j * 8.1)
      f.appearance(tarnish, 0.755)
      line(
        [
          [0.109, rise, 0.026],
          [0.177 + 0.033 * t, rise + 0.015, -0.083],
          [0.197 + curl, rise + 0.035 * sin(j * 3.9), -0.21],
          [0.23 + curl, rise + 0.17 - 0.247 * t, -0.364 + 0.055 * sin(j * 6.941)]
        ],
        [0.039, 0.051, 0.025, 0.001],
        c,
        7
      )
      if (j % 2 === 1) {
        f.appearance(raw, 0.829, 0.141)
        line(
          [
            [0.13, rise + 0.023, 0.016],
            [0.217 + 0.016 * t, rise + 0.023, -0.077],
            [0.221 + curl, rise + 0.015 + 0.035 * sin(j * 3.9), -0.191],
            [0.23 + curl, rise + 0.17 - 0.247 * t, -0.364 + 0.055 * sin(j * 6.941)]
          ],
          [0.006, 0.01, 0.005, 0.001],
          brass,
          5
        )
      }
    }
  }
  for (let j = 0; j < 6; j++) {
    const a = (j * TAU) / 6
    f.appearance(raw, 0.68)
    path(
      [
        [0, 0.131, 0.048],
        [0.038 * cos(a), 0.171, 0.0],
        [0.072 * cos(a), 0.206 + 0.025 * sin(a), -0.106],
        [0.063 * cos(a), 0.253 + 0.041 * sin(a), -0.186]
      ],
      [0.021, 0.034, 0.019, 0.0008],
      j % 2 ? brass : copper,
      7
    )
  }
}
function dragonStand(f) {
  f.appearance(tarnish, 0.68)
  f.turn(
    [0, -2.057, 0],
    [
      [0, 0.67],
      [0.048, 0.69],
      [0.087, 0.68],
      [0.126, 0.522],
      [0.162, 0.375],
      [0.286, 0.263],
      [0.353, 0.341],
      [0.386, 0.389],
      [0.435, 0.407],
      [0.466, 0.328],
      [0.482, 0.211],
      [0.583, 0.169],
      [0.633, 0]
    ],
    bronze,
    40
  )
  for (const [i, r] of [
    [0.057, 0.689],
    [0.097, 0.652],
    [0.171, 0.373],
    [0.304, 0.301],
    [0.408, 0.417],
    [0.472, 0.268]
  ]) {
    lineRing(f, circle(X, Z), r, 2.057 - i, 0.016, brass, 0.071, 48)
  }
  for (let k = 0; k < 16; k++) {
    const a = (TAU * k) / 16
    f.appearance(raw, 0.72, 0.018)
    f.tube(
      [polar(a, 0.534, -1.946), polar(a, 0.356, -1.863), polar(a, 0.248, -1.749), polar(a, 0.366, -1.674)],
      [0.029, 0.081, 0.053, 0.028],
      k % 2 ? copper : brass,
      8
    )
  }
  for (let side of [-1, 1]) {
    const p = [side * 1.59, -2.072, 0]
    f.appearance(tarnish, 0.744)
    f.turn(
      p,
      [
        [0, 0.263],
        [0.087, 0.253],
        [0.134, 0.179],
        [0.216, 0.158],
        [0.306, 0.103],
        [1.76, 0.092],
        [1.846, 0.143],
        [1.894, 0.101],
        [1.967, 0.19],
        [2.04, 0.147]
      ],
      antique,
      24
    )
    for (const [y, r] of [
      [0.08, 0.257],
      [0.191, 0.17],
      [0.311, 0.128],
      [1.751, 0.117],
      [1.816, 0.14],
      [1.916, 0.14],
      [1.97, 0.188]
    ]) {
      f.appearance(raw, 0.843, 0.062).turn(
        p,
        [
          [y - 0.027, r * 0.93],
          [y - 0.015, r * 1.073],
          [y + 0.013, r * 1.057],
          [y + 0.022, r * 0.93]
        ],
        brass,
        18
      )
    }
    dragon(f, side)
    const q = (x, y, z = 0) => [side * x, y, z]
    f.appearance(tarnish, 0.663)
    for (let z of [-0.077, 0.077]) {
      const strut = [
        q(1.59, -1.927, z),
        q(1.171, -1.842, z),
        q(0.957, -1.624, z),
        q(0.899, -1.33, z),
        q(0.737, -1.223, z * 0.41)
      ]
      f.stroke(strut, [0.057, 0.064, 0.079, 0.069, 0.068], copper, 11, 4)
      f.appearance(raw, 0.812, 0.083)
      f.stroke(
        strut.map((p) => add(p, [0, 0, z * 0.879])),
        [0.016, 0.019, 0.027, 0.019, 0.016],
        brass,
        6,
        4
      )
    }
    f.appearance(glaze, 0.191, 0.402)
    f.ball(q(0.916, -1.527, 0.0), [0.107, 0.113, 0.098], jade, 14, 8)
    for (let k = 0; k < 3; k++) {
      const z = 0.052 * (k - 1)
      f.appearance(raw, 0.833, 0.116)
      f.stroke(
        [
          q(0.913, -1.453, z),
          q(0.799, -1.279, z),
          q(0.75 + 0.061 * (k - 1), -1.21, z + 0.06),
          q(0.676 + 0.076 * (k - 1), -1.189, 0.078)
        ],
        [0.029, 0.035, 0.021, 0.0012],
        brass,
        7,
        4
      )
    }
  }
}
