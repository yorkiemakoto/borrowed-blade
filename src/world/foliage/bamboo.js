import * as T from 'three'
import { addProfile, useProfile } from '../../render/visibility.js'
import { site, around } from '../terrain.js'
import { Form, steps } from '../../core/form.js'
import {
  PI,
  TAU,
  cos,
  sin,
  abs,
  add,
  mul,
  unit,
  lerp,
  sub,
  cross,
  rgb,
  blend,
  polar,
  rng
} from '../../core/forge.js'
import { environment, optics, effectLight } from '../../render/light.js'
import { landCaster, shadowMaterial, riverLight } from '../../render/sunlight.js'

function foliage(ctx) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: ctx.u,
    vertexShader: `
     uniform float uTime;
     attribute vec3 pigment;
     attribute float finish;
     attribute vec2 surface;
     varying vec3 wp,norm,tone;varying vec2 st;varying vec2 details;
     void main(){
       vec3 p=position;
       // World-space gusts keep each leaf rooted to the moving bough.
       float t=uTime;
       float sway=sin(t*2.61+p.x*.42-p.z*.616+p.y*.4);
       float flutter=cos(t*4.832+p.y*2.91+p.x*.57);
       float wind=(sway+.364*flutter)*smoothstep(1.22,3.94,p.y);
       p.x+=.067*wind;p.y+=.025*wind;
       float lift=.0;
       if(finish>2.5){
         float phase=p.x*1.93+p.z*2.3;
         lift=(sin(t*5.94+phase)+.4*cos(t*8.67+phase+p.y*3.14))*uv.y*surface.x;
         p+=vec3(.044,.092,.039)*lift;
       }
       norm=normalize(normal+vec3(-.046*lift,.1*lift,.116*lift));
       tone=pigment;st=uv;wp=p;details=vec2(finish,surface.y);
       gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
     }`,
    fragmentShader:
      environment +
      riverLight +
      effectLight +
      optics +
      `
     varying vec3 wp,norm,tone;varying vec2 st;varying vec2 details;
     void main(){
       float kind=details.x;
       vec3 v=normalize(cameraPosition-wp),n=normalize(norm);
       if(dot(v,n)<0.)n=-n;
       float shadow=landShade(wp,n)*.701;
       float spread=fbm(wp.xy*4.+wp.z*.719);
       vec3 c;
       if(kind<2.5){
         float streak=n2(st*vec2(47.,2.433));
         float fine=n2(st*vec2(122.,21.6));
         float patina=smoothstep(.24,.789,spread+.087*streak);
         vec3 base=tone*(.621+streak*.361+fine*.42);
         base=mix(base,base*vec3(1.64,1.37,1.041),patina*.47);
         c=litSurface(wp,n,v,linearise(base),.016,.42-.083*streak,.85,shadow,.039,.0);
         c+=vec3(.019,.043,.05)*pow(1.-sat(dot(v,n)),3.);
       }else{
         float edge=abs(st.x-.5)*2.;
         float grain=n2(st*vec2(51.,6.21));
         float ridge=1.-smoothstep(.03,.14+fwidth(edge),edge);
         float end=st.y*st.y;
         vec3 base=tone*(.731+.437*grain+.189*spread+.093*ridge+.21*end-.155*edge);
         float backLight=pow(sat(dot(-v,pos)),3.);
         float through=.72*(.682+backLight)*sat(dot(-n,uLight));
         float front=sat(dot(n,uLight));
         vec3 sky=skylight*(.611+.53*sat(n.y))+.093*bounce;
         vec3 light=sky+direct*(.16+front+through)*(1.-shadow*.743);
         c=linearise(base)*light*details.y;
         c+=reflected(linearise(base),n,v,.011,.379,shadow)*(.54+.56*end);
         c+=skylight*backLight*.087*end;
       }
       gl_FragColor=vec4(air(c*(1.+uFlash*vec3(.13,.31,.62)),wp),1.);
     }`
  })
}

// Pointed leaves retain their tips, widest section, and wind weights
// even in a soft reflection. Keep all nodes of the main bamboo culms.
class Fronds extends Form {
  constructor() {
    super()
    this.profile = []
    this.cursor = 0
  }
  preserve() {
    for (let i = this.cursor; i < this.ids.length; ++i) this.profile.push(this.ids[i])
  }
  patch(nx, ny, fn, color, options) {
    this.preserve()
    const start = this.p.length / 3
    super.patch(nx, ny, fn, color, options)
    if (this.kind >= 3 && nx === 2) {
      const end = start + ny * 3 + 1
      const mid = start + Math.round(ny * 0.5) * 3
      this.profile.push(start + 1, mid, mid + 2, mid, end, mid + 2)
    } else {
      const dx = nx >= 9 ? 2 : 1,
        dy = ny > 2 && this.kind === 2 ? 3 : 1
      for (let j = 0; j < ny; j += dy) {
        const a = start + (nx + 1) * j,
          b = start + (nx + 1) * Math.min(ny, j + dy)
        for (let i = 0; i < nx; i += dx) {
          const next = Math.min(nx, i + dx)
          this.profile.push(a + i, b + i, a + next, b + i, b + next, a + next)
        }
      }
    }
    this.cursor = this.ids.length
    return this
  }
  geometry() {
    this.preserve()
    const g = super.geometry()
    addProfile(g, this.profile)
    return g
  }
}
export function bambooForest(ctx, parent) {
  let f = new Fronds()
  const r = rng(57913)
  const leafGreen = 0x467332,
    deep = 0x122e23
  function leaf(p, axis, breadth, droop, hue, density = 1, round = false) {
    const length = Math.hypot(...axis)
    const rotation = r() * 1.7 - 0.83
    const right = unit(cross(axis, [sin(rotation), 1, cos(rotation) * 0.616]))
    const up = unit(cross(right, axis))
    const curve = breadth * (r() - 0.5) * 2.4
    const color = blend(deep, leafGreen, hue)
    const quality = length > 0.205 ? 5 : 3
    f.appearance(round ? 4 : 3, length, density)
    f.patch(
      2,
      quality,
      (u, v) => {
        const dx = u * 2 - 1
        const envelope =
          0.007 + Math.max(0, sin(PI * Math.pow(v, round ? 0.79 : 0.83))) ** (round ? 0.67 : 0.854)
        const width = envelope * breadth
        const offset = width * dx + curve * v * v
        const center = add(add(p, mul(axis, v)), [0, droop * v * (1 - v), 0])
        const tip = add(add(center, mul(right, offset)), mul(up, (1 - abs(dx)) * 0.231 * width))
        return { p: tip, c: rgb(color, 0.573 + 0.466 * v + 0.17 * envelope + 0.064 * dx) }
      },
      color
    )
  }
  function twig(p, q, size, brightness, near) {
    const a = r() * TAU
    const elbow = around(lerp(p, q, 0.617), a, size * 0.145, size * 0.146)
    const shoot = steps(4, (t) => lerp(lerp(p, elbow, t), lerp(elbow, q, t), t))
    f.appearance(2).tube(
      shoot,
      [size * 0.027, size * 0.018, size * 0.012, size * 0.007, size * 0.0024],
      0x4f552f,
      4
    )
    const direction = unit(sub(q, p))
    const count = near ? 8 : 5
    for (let i = 0; i < count; i++) {
      const j = 0.189 + (0.792 * i) / (count - 1)
      const origin = lerp(lerp(p, elbow, j), lerp(elbow, q, j), j)
      const side = i % 2 ? 1 : -1
      const tipAngle = Math.atan2(direction[2], direction[0]) + side * (0.39 + r() * 1.36) * (1.3 - j * 0.73)
      const len = (near ? 0.322 : 0.29) * (0.513 + r() * 0.703)
      const dx = add(mul(direction, 0.473), polar(tipAngle, 0.921, -0.573 + r() * 0.526))
      leaf(
        origin,
        mul(unit(dx), len),
        len * (0.061 + 0.023 * r()),
        len * (0.323 + r() * 0.825),
        0.19 + 0.57 * r(),
        brightness
      )
    }
  }
  function culm(u, d, h, radius, lean, forward, near) {
    const seed = r() * TAU
    const c = blend(0x284632, 0x5b6a33, r())
    const curve = (t) =>
      site(
        u + lean * (0.715 * t + 0.285 * t * t) + 0.039 * sin(seed + t * 3.61),
        d + forward * t * t - 0.051 * sin(seed * 0.6 + t * 5.73),
        -0.178 + h * t
      )
    const radiusAt = (t) => radius * (1 - 0.901 * t ** 1.84)
    const count = Math.round(h / (near ? 0.426 : 0.537))
    const nodes = steps(count, (t) => curve(t)),
      rad = steps(count, (t) => radiusAt(t))
    f.appearance(1)
    f.tube(nodes, rad, c, near ? 10 : 6)
    for (let j = 1; j < count; j++) {
      const t = j / count,
        p = nodes[j],
        w = rad[j]
      const up = unit(sub(nodes[j + 1], nodes[j - 1]))
      f.appearance(1)
      if (near)
        f.tube(
          [
            add(p, mul(up, -0.357 * w)),
            add(p, mul(up, -0.12 * w)),
            p,
            add(p, mul(up, 0.169 * w)),
            add(p, mul(up, 0.286 * w))
          ],
          [w, w * 1.111, w * 1.106, w * 1.021, w * 0.947],
          0x807746,
          9,
          { paint: (u, v) => rgb(c, 0.73 + 0.821 * (1 - v)) }
        )
      else f.rod(add(p, mul(up, -w * 0.36)), p, w * 1.01, w * 1.16, 0x727840, 6)
      if (t < 0.29 || r() < 0.218) continue
      const a = j * 2.451 + seed,
        length = (near ? 0.63 : 0.526) * (0.686 + 0.71 * r())
      const mid = around(p, a, length * 0.58, 0.224 + length * 0.26)
      const tip = around(mid, a + 0.261, length * 0.59, 0.29 * length)
      f.appearance(2).stroke([p, mid, tip], [w * 0.411, w * 0.217, w * 0.028], 0x405432, 5, 2)
      for (let q of [-1, 0, 1]) {
        const start = q === 0 ? tip : lerp(mid, tip, 0.66 * r())
        const forward = around(
          start,
          a + (0.831 + r() * 0.47) * q,
          length * (0.391 + 0.4 * r()),
          length * (0.59 * r() - 0.34)
        )
        twig(start, forward, length * 0.581, 0.733 + 0.521 * t, near)
      }
    }
  }
  // Foreground poles lean toward the crossing. Leave the fighters' hands,
  // heads and the tell corridor clear of the longest tips.
  for (let [u, d, n, dir] of [
    [-5.711, 1.372, 8, 1],
    [6.526, 2.641, 9, -1],
    [-7.21, 4.633, 5, 1],
    [7.562, 5.376, 4, -1]
  ]) {
    for (let i = 0; i < n; i++) {
      const h = 4.2 + 2.693 * r()
      const offset = 0.79 + 0.416 * r()
      culm(
        u + (r() - 0.56) * 1.284,
        d + (r() - 0.45) * 1.884,
        h,
        0.043 + 0.054 * r(),
        dir * (i < 2 ? 2.616 + 0.85 * r() : 0.14 + 1.9 * r()) * offset,
        (r() - 0.44) * 1.334,
        true
      )
    }
  }
  assemble('雨竹')
  f = new Fronds()
  function assemble(name) {
    const geo = f.geometry()
    const mat = foliage(ctx)
    const mesh = new T.Mesh(geo, mat)
    useProfile(mesh, ctx)
    mesh.customDepthMaterial = shadowMaterial(mat)
    mesh.name = name
    mesh.layers.enable(2)
    mesh.layers.enable(landCaster)
    parent.add(mesh)
    return mesh
  }
  function ledge(x, y, z, size, shade) {
    const count = 6 + Math.floor(r() * 9),
      span = 0.172 + 0.423 * size
    const p = [x, y - 0.048, z]
    for (let j = 0; j < count; j++) {
      const bearing = (j * TAU) / count
      const len = span * (0.571 + 0.62 * r())
      leaf(
        p,
        polar(bearing, len * (0.39 + 0.47 * r()), len * (r() - 0.422)),
        len * 0.13,
        len * (0.673 + r() * 0.92),
        0.26 + 0.74 * r(),
        shade,
        true
      )
    }
    if (size < 0.24 || r() < 0.407) return
    const a = 1.952 + (r() - 0.5) * 2.95
    const dist = size * (0.751 + 0.573 * r())
    const end = around(p, a, dist, 0.046)
    const run = dist * (0.877 + 1.892 * r())
    const path = steps(9, (t) =>
      t < 0.29 ? lerp(p, end, t / 0.29) : around(end, a + sin(t * 18), 0.072, -run * (t - 0.29))
    )
    f.appearance(2).tube(path, [0.011, 0.012, 0.009, 0.003, 0.001], 0x455331, 4)
    for (let j = 1; j < 9; j++) {
      const dir = a + (j % 2 ? -1.34 : 1.34)
      for (let k = 0; k < 3; k++) {
        const origin = lerp(path[j], path[j + 1], k / 3)
        const len = 0.041 + 0.087 * r()
        leaf(
          origin,
          polar(dir + (r() - 0.5) * 3, len, -len * r()),
          len * 0.32,
          len * 0.51,
          0.25 + 0.67 * r(),
          shade,
          true
        )
      }
    }
  }
  return {
    ledge,
    finish() {
      assemble('崖上青藤')
    }
  }
}
