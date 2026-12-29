import * as T from 'three'
import { PI, TAU, sin, cos, add, mul, unit, rng, cross, rgb, blend } from '../../core/forge.js'
import { point } from '../../core/form.js'
import { Model, detailByDistance } from '../../core/detail.js'
import { environment, shadows, effectLight, optics } from '../../render/light.js'
import { landCaster, riverLight } from '../../render/sunlight.js'

const up = [0, 1, 0]
function shelf(f, spot, radius, turn, age, r) {
  const outward = unit([spot.normal[0], 0, spot.normal[2]])
  const x = unit(cross(outward, up))
  const origin = point(spot.p, outward, -radius * 0.143)
  const seed = r() * TAU,
    dx = 0.971 + 0.296 * r(),
    dz = 0.68 + 0.311 * r()
  const tilt = (r() - 0.5) * 0.307
  function section(u, t, h) {
    const a = (u - 0.5) * 3.39 + turn
    const wave =
      0.053 * cos(a * 5 + seed) +
      0.031 * cos(a * 9 + seed * 0.938) +
      0.018 * cos(a * 23 + seed) +
      0.011 * sin(43 * a)
    const scallop = 1 + wave * t
    const l = t * scallop
    const w = sin(a) * l * dx,
      d = cos(a) * l * dz
    const rise = 0.116 * sin(t * 4.72) + 0.113 * l + 0.061 * cos(a * 4.3 + seed) * l
    const rim = h + tilt * w + rise + wave * 0.421 * l + 0.023 * sin(a * 14 + seed) * t * t
    return point(origin, x, radius * w, up, radius * rim, outward, radius * d)
  }
  function face(top) {
    f.appearance(top ? 1 : 2, age)
    f.patch(
      32,
      10,
      (u, v) => {
        const t = 0.011 + 0.989 * v
        const h = top ? 0.127 * (1 - v) ** 0.79 + 0.016 : -0.119 * (1 - v) - 0.024
        const q = 0.032 * cos((v - 0.82) * 32.31 + u * 1.18) * v
        const p = section(u, t, h + q * 0.38)
        return { p, uv: [u, t], c: rgb(top ? 0x9d6243 : 0xe4c69c, 0.73 + 0.26 * v) }
      },
      0xffffff,
      { reverse: !top }
    )
  }
  face(true)
  face(false)
  f.appearance(3, age)
  f.patch(
    32,
    3,
    (u, v) => {
      const a = 0.016 - 0.04 * v
      return { p: section(u, 1 + 0.013 * sin(PI * v), a), c: rgb(0xf5d4a0, 0.917 + 0.083 * sin(PI * v)) }
    },
    0xe7d0a6
  )
}
function sporangia(f, sample, h, a, r) {
  const loc = sample(h, a)
  const center = loc.p,
    n = loc.normal
  const right = unit(cross(up, n))
  const leaf = unit(add(mul(n, 0.931), [0, 0.6, 0]))
  f.appearance(4)
  for (let j = 0; j < 22; j++) {
    const dx = r() * 2 - 1,
      dy = r() - 0.42
    const root = point(center, right, 0.014 * dx, up, 0.017 * dy, n, -0.0036)
    const tilt = unit(point(leaf, right, dx * 0.794, up, dy * 0.541))
    const long = 0.007 + 0.014 * r()
    const head = point(root, tilt, long)
    const mid = point(root, tilt, long * 0.59, n, 0.00146)
    const side = unit(add(mul(right, 0.71), mul(up, 0.3 * dx)))
    const tint = blend(0x263720, 0xaeae57, r())
    f.tri(root, point(mid, side, 0.00274), head, tint)
    f.tri(root, head, point(mid, side, -0.00206), rgb(tint, 0.842))
  }
  if (r() > 0.42) return
  f.appearance(5)
  const head = point(center, n, 0.019, up, 0.027 + 0.019 * r())
  const neck = point(center, n, 0.014, up, 0.022)
  f.stroke([point(center, n, -0.004), neck, head], [0.00064, 0.00039, 0.00032], 0xb48648, 4, 2)
  f.ball(head, [0.00149, 0.00329, 0.00146], 0xe2bc64, 6, 5)
}

export function terraces(sample, index = 0) {
  const f = new Model(),
    r = rng(3127 + index * 79)
  const first = index ? 0.943 : 1.218
  const turn = index ? 2.982 : 0.883
  const sites = [
    [first + 0.296, turn - 0.236, 0.141, 0.043],
    [first + 0.202, turn + 0.143, 0.103, -0.146],
    [first + 0.124, turn + 0.456, 0.083, 0.087],
    [first + 0.109, turn + 0.081, 0.128, -0.136],
    [first + 0.031, turn - 0.286, 0.068, 0.216],
    [first + 0.064, turn + 0.773, 0.057, -0.238],
    [first + 0.681, turn + 0.294, 0.061, 0.013],
    [first + 0.594, turn + 0.436, 0.069, 0.158],
    [first + 0.468, turn + 1.017, 0.088, 0.01],
    [first + 0.406, turn + 1.253, 0.063, -0.141]
  ]
  for (let [h, a, size, lean] of sites) shelf(f, sample(h, a), size, lean, r(), r)
  for (let j = 0; j < 32; j++) {
    const [h, a] = sites[j % sites.length]
    const phase = r() * TAU
    const dx = 0.054 + 0.068 * r()
    sporangia(f, sample, h + 0.47 * dx * sin(phase), a + dx * cos(phase), r)
  }
  for (let k = 0; k < 15; k++) {
    const h = 0.926 + 0.827 * r(),
      a = turn - 1.164 + 2.112 * r()
    for (let j = 0; j < 6; j++) {
      sporangia(f, sample, h + (r() - 0.5) * 0.114, a + (r() - 0.5) * 0.513, r)
    }
  }
  return f.geometry()
}
export function understory(ctx, parent, sample, index) {
  const mat = new T.ShaderMaterial({
    uniforms: ctx.u,
    side: T.DoubleSide,
    vertexShader: `
     attribute float finish;
     attribute vec3 pigment;
     attribute vec2 surface;
     varying vec3 wP,wN,dye;
     varying vec2 st,data;
     void main(){
       wP=position;wN=normal;dye=pigment;st=uv;data=vec2(finish,surface.x);
       gl_Position=projectionMatrix*viewMatrix*vec4(wP,1.);
     }`,
    fragmentShader:
      environment +
      shadows +
      effectLight +
      optics +
      riverLight +
      `
     varying vec3 wP,wN,dye;
     varying vec2 st,data;
     void main(){
       vec3 v=safeUnit(cameraPosition-wP),n=safeUnit(wN);
       if(dot(n,v)<0.)n=-n;
       vec2 coord=wP.xz+vec2(.539,-.41)*wP.y;
       float shade=max(landShade(wP,n),occlusion(wP,n));
       float rough=.719,age=data.y,ao=.87;
       float grain=nz(coord*1226.);
       vec3 base=dye;
       if(data.x<1.5){
         float strip=n2(st*vec2(62.,6.24));
         float organic=fbm(st*vec2(19.,5.26));
         float t=st.y*31.4+.417*organic+.284*strip+age*1.391;
         float band=.431+.218*sin(t)+.251*sin(t*2.159+organic*1.81)+.083*cos(4.7*t);
         vec3 brick=mix(vec3(.246,.114,.071),vec3(.546,.293,.165),age);
         vec3 fog=mix(vec3(.331,.381,.378),vec3(.914,.694,.41),age);
         base=mix(brick,fog,sat(.147+band));
         base*=.61+.621*organic+.217*grain;
         float edge=smoothstep(.909,.981,st.y+.032*strip);
         base=mix(base,vec3(.91,.739,.511),edge);
         ao=.381+.576*smoothstep(.0,.694,st.y);
         rough=.531+.267*strip;
       }else if(data.x<2.5){
         float pore=smoothstep(.397,.86,n2(coord*947.));
         base*=.786+.217*pore+.117*grain;
         ao=.34+.69*st.y;
       }
       vec3 c=litSurface(wP,n,v,linearise(base),.012,rough,ao,shade,.116,.36);
       c+=base*(.018+.023*data.y)+vec3(.041,.027,.019)*(1.-age)*pow(1.-sat(dot(n,v)),3.);
       gl_FragColor=vec4(air(c,wP),1.);
     }`
  })
  const obj = new T.Mesh(terraces(sample, index), mat)
  obj.name = '木芝'
  obj.layers.enable(landCaster)
  detailByDistance(obj)
  parent.add(obj)
}
