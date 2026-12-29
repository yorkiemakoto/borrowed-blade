import * as T from 'three'
import { TAU, PI, cos, sin, abs, unit, cross, add, mul, clamp } from '../../core/forge.js'

// One panel of the leaf atlas. The central petiole meets v=0, so its
// position on the shoot does not move as the blade of the leaf flutters.
export function redMaple(g, type, r) {
  const ink = (x, y, z = 0.0) => 'rgb(' + [x, y, z].map((c) => Math.floor(clamp(c) * 255)).join(',') + ')'
  function stroke(steps, width, color) {
    g.strokeStyle = color
    g.lineWidth = width
    g.beginPath()
    for (let i = 0; i < steps.length; i += 2) g.lineTo(steps[i], steps[i + 1])
    g.stroke()
  }
  const h = [341, 286, 207, 136]
  const angle = [0, 0.654, 1.364, 2.137]
  const base = 135 + (type % 2) * 13
  const lobes = type === 3 ? 2 : 3
  const branches = []
  stroke([0, 1, 3, base * 0.42, 0, base], 6.5, ink(0.576, 0.413, 0.86))
  stroke([-1, 1, 2, base * 0.42, -1, base], 2.05, ink(0.823, 0.77, 0.38))
  g.save()
  g.translate(0, base)
  g.rotate((type - 1.47) * 0.052)
  for (const k of [-3, 3, -2, 2, 1, -1, 0]) {
    if (abs(k) > lobes) continue
    const a = angle[abs(k)] * Math.sign(k) + (r() - 0.5) * 0.11
    const size = h[abs(k)] * (0.927 + 0.093 * r())
    const bend = (r() - 0.5) * 0.141
    const width = (0.246 + 0.078 * r()) * (type === 3 ? 1.155 : 1) * size
    const leaf = (t) => width * sin(PI * t) ** 0.853 * (1.13 - t * 0.964)
    const mid = (t) => t * t * size * bend
    const teeth = 6 + Math.round(size / 41)
    const veins = []
    g.save()
    g.rotate(a)
    const sides = []
    for (const sign of [-1, 1]) {
      const border = [[0, 0]]
      for (let j = 1; j < teeth; j++) {
        const t = (j + 0.22 * r()) / teeth,
          w = leaf(t)
        const x = mid(t) + sign * w * (0.94 + 0.105 * r())
        const y = t * size
        const notch = (0.098 + 0.092 * r()) * (type === 2 ? 1.371 : 1)
        const delta = (size / teeth) * (0.37 + 0.28 * r())
        border.push([x - w * sign * notch, y - delta], [x, y + 0.43 * delta])
        veins.push({ x, y, sign, t, w })
      }
      sides.push(border)
    }
    const grad = g.createLinearGradient(0, 0, 0, size)
    grad.addColorStop(0, ink(0.146 + r() * 0.18, 0.316))
    grad.addColorStop(0.27, ink(0.411, 0.78))
    grad.addColorStop(0.76, ink(0.69, 0.653))
    grad.addColorStop(1, ink(0.94, 0.41))
    g.fillStyle = grad
    g.beginPath()
    for (const [x, y] of [...sides[0], [mid(1), size], ...sides[1].reverse()]) g.lineTo(x, y)
    g.closePath()
    g.fill()
    g.strokeStyle = ink(0.53, 0.36, 0.36)
    g.lineWidth = 1.92
    g.stroke()
    g.save()
    g.clip()
    // Amber and olive islands, pinholes and the dry, rolled margins.
    for (let j = 0; j < 157; j++) {
      const t = 0.086 + 0.934 * r()
      const x = mid(t) + (2 * r() - 1) * width * 0.86
      const y = t * size
      const rad = (0.93 + 6.44 * r() ** 4) * (size / 342) ** 0.64
      g.fillStyle = ink(r(), 0.254 + 0.586 * r(), 0.025 + r() * 0.442)
      g.globalAlpha = 0.198 + 0.45 * r()
      g.beginPath()
      g.ellipse(x, y, rad, rad * (0.613 + r()), r() * PI, 0, TAU)
      g.fill()
    }
    g.restore()
    g.restore()
    branches.push({ a, size, bend, mid, veins })
  }
  for (const { a, size, mid, veins } of branches) {
    g.save()
    g.rotate(a)
    for (const { x, y, t, w, sign } of veins) {
      const h = Math.max(0.003, t - 0.141)
      const u = mid(h),
        v = h * size
      const m = x * 0.647 + u * 0.353 - 0.104 * sign * w
      const n = y * 0.484 + v * 0.516
      const width = 1.21 + 0.97 * abs(0.49 - t)
      stroke([u, v, m, n, x, y], width, ink(0.854, 0.754, 0.235))
      for (let j = 1; j < 6; j++) {
        const b = j / 6,
          d = w * 0.173 * (1 - b)
        const mx = m * b + u * (1 - b),
          my = n * b + v * (1 - b)
        stroke(
          [mx, my, mx + d * sign * 0.36, my + d * 1.41, mx + d * sign, my + d * 2.49],
          0.866,
          ink(0.702, 0.512, 0.132)
        )
      }
    }
    for (let i = 0; i < 13; i++) {
      const t = i / 13,
        D = (i + 1) / 13
      const width = 4.419 - 3.141 * t
      stroke([mid(t), size * t, mid(D), size * D], width + 2, ink(0.253, 0.321, 0.611))
      stroke([mid(t), size * t, mid(D), size * D], width, ink(0.891, 0.831, 0.241))
    }
    g.restore()
  }
  g.restore()
}
// Four lateral spurs are attached to a woody joint. Leaves grow as
// opposite pairs at two different nodes on each spur. Retain these world
// coordinates for both the instanced blades and the visible woody twig.
export function spurs(p, tangent, width, phase, limb) {
  const out = []
  const n = unit(cross(tangent, abs(tangent[1]) > 0.917 ? [1, 0, 0] : [0, 1, 0]))
  const m = unit(cross(tangent, n))
  for (let i = 0; i < 4; i++) {
    const a = phase + i * PI * 0.5
    const across = add(mul(n, cos(a)), mul(m, sin(a)))
    const side = unit(cross(across, tangent))
    const dir = unit(add(mul(across, 0.884), mul(tangent, 0.248 + 0.37 * sin(a * 9.47))))
    const elbow = add(add(p, mul(dir, width * 0.392)), mul(side, width * 0.073))
    const end = add(add(p, mul(dir, width * 0.784)), [0, width * 0.188, 0])
    limb([p, elbow, end], [0.00236, 0.00179, 0.00082], 3, 0.729)
    for (let j = 0; j < 2; j++) {
      const lateral = j ? unit(add(mul(side, 0.176), mul(across, 0.79))) : side
      for (let sign of [-1, 1]) {
        const bend = mul(lateral, sign * (j ? 0.738 : 1.638))
        const axis = unit(add(add(dir, bend), [0, -0.21, 0]))
        out.push({ p: j ? end : elbow, axis })
      }
    }
  }
  out.push({ p, axis: tangent })
  return out
}

// Preserve the fan shape seen at a distance. Within reach of an orbiting
// camera, fold both edges toward the viewer and allow the tip to curl.
export function mapleGrid() {
  const n = 4,
    m = 5,
    w = n + 1
  const points = [],
    uv = [],
    indices = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      points.push(i / n, j / m, 0)
      uv.push(i / n, j / m)
      const a = i + j * w
      if (i < n && j < m) indices.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
    }
  const near = { start: 0, count: indices.length }
  const far = { start: indices.length, count: 6 }
  indices.push(0, n, m * w, n, m * w + n, m * w)
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.setDrawRange(0, near.count)
  function draw(renderer, scene, camera, g) {
    const s = g.boundingSphere
    const close = camera.layers.mask === 1 && s.center.distanceTo(camera.position) - s.radius < 2.76
    const range = close ? near : far
    g.setDrawRange(range.start, range.count)
  }
  return { geo, draw }
}
// Pigment varies with the branch and the drying margin. Use the two
// channels of the venation print as a height signal for the waxy film.
// Keep this signal out of the shadow bias calculation.
export const autumnLight = `
 vec3 leafRadiance(vec4 ink,vec2 atlas,vec3 p,vec3 N,vec3 v,vec4 life){
   vec2 uv=fract(atlas*2.);
   vec2 local=uv*vec2(1.,1.15)+17.715*life.z;
   float cloud=fbm(local*6.9);
   float spots=n2(local*39.+vec2(2.,.9)*cloud);
   float dust=nz(uv*371.+49.81*life.z);
   float fibre=.59*ink.g+.27*ink.r+.17*ink.b+.12*spots;
   vec2 del=vec2(dFdx(fibre),dFdy(fibre));
   vec3 x=dFdx(p),y=dFdy(p);
   vec3 a=cross(y,N),b=cross(N,x);
   float det=dot(x,a);
   vec3 ridge=sign(det)*(a*del.x+b*del.y)/max(1.e-9,abs(det));
   vec3 n=normalize(N-clamp(ridge*.000602,vec3(-.25),vec3(.25)));
   float mottled=cloud*.31+spots*.162+dust*.083-.265;
   float value=sat(.837*life.x+.256*ink.r+mottled+(life.z-.5)*.274);
   vec3 dye=mix(vec3(.249,.046,.028),vec3(.773,.133,.039),smoothstep(.093,.624,value));
   dye=mix(dye,vec3(.97,.477,.049),smoothstep(.476,.836,value));
   dye=mix(dye,vec3(.936,.732,.152),smoothstep(.772,.976,value));
   float dry=smoothstep(.611,.86,cloud*.597+.297*spots+.241*ink.b+.099*life.z);
   dye=mix(dye,vec3(.553,.25,.131),dry*.784);
   float vein=smoothstep(.189,.754,ink.b);
   dye=mix(dye,vec3(.467,.224,.086),vein*.54);
   dye*=.767+.326*ink.g+.192*mottled+.159*(dust-.5);
   float shade=landShade(p,N);
   float open=1.-.826*shade;
   float sunlit=sat(dot(n,uLight));
   float back=sat(-dot(n,uLight));
   float leafEdge=pow(1.-sat(dot(n,v)),3.);
   float alignment=sat(dot(-v,pos));
   float flare=pow(alignment,7.);
   float thin=sat(.476+.416*ink.g+.345*mottled-.609*vein);
   float diffuse=sunlit*.969+.097+.146*max(.0,n.y);
   float trans=back*(.81+.932*flare)*thin;
   vec3 sky=skylight*(.234+.586*sat(.63+.48*n.y)+.24*ink.g);
   vec3 energy=direct*(diffuse+trans*vec3(1.379,1.281,.727))*open;
   float fill=.298+.612*life.y;
   vec3 color=linearise(dye)*(sky+energy)*fill;
   color+=linearise(dye)*vec3(.42,.11,.038)*sat(.34+.81*n.y)*life.y;
   vec3 h=normalize(v+uLight);
   float gloss=pow(sat(dot(n,h)),28.+51.*vein);
   vec3 r=reflect(-v,n);
   float blue=sat(r.y);
   color+=(.026+.047*leafEdge)*skylight*(.176+.824*blue)*life.y;
   color+=direct*(.136*gloss+.023*leafEdge)*open*(.784-.521*dry);
   return color;
 }
`
