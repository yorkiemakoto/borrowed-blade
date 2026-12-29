import { landCaster, riverLight, shadowMaterial } from '../../render/sunlight.js'
import * as T from 'three'
import {
  PI,
  TAU,
  sin,
  cos,
  abs,
  max,
  min,
  rng,
  clamp,
  mix,
  lerp,
  sub,
  mul,
  add,
  cross,
  unit,
  polar
} from '../../core/forge.js'
import { environment, shadows, effectLight, optics } from '../../render/light.js'
import { redMaple, spurs, mapleGrid, autumnLight } from './acer.js'
import { reeds } from './rushes.js'
import { heartwood } from './arbor.js'
import { around, noise } from '../terrain.js'

// Coverage maps for the smallest pieces of foliage. Four silhouettes per
// family, generated once. Green stores the light reaching the tips, red
// stores leaf variation, blue separates stems and veins from laminae.
function atlas(res, draw) {
  const c = document.createElement('canvas')
  c.width = res * 2
  c.height = res * 2
  const g = c.getContext('2d')
  g.lineJoin = 'round'
  g.lineCap = 'round'
  for (let i = 0; i < 4; i++) {
    g.save()
    g.translate(((i % 2) + 0.5) * res, (i > 1 ? 2 : 1) * res)
    g.scale(res / 512, -res / 512)
    draw(g, i, rng(94567 + i * 3567))
    g.restore()
  }
  const t = new T.CanvasTexture(c)
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.anisotropy = 4
  return t
}
function line(g, x, y, X, Y, w, c) {
  g.strokeStyle = c
  g.lineWidth = w
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(X, Y)
  g.stroke()
}
const shade = (r, g, b = 0) =>
  'rgb(' +
  Math.floor(clamp(r) * 255) +
  ',' +
  Math.floor(clamp(g) * 255) +
  ',' +
  Math.floor(clamp(b) * 255) +
  ')'
function alpinePine(g, type, r) {
  const tall = type % 2 === 0,
    H = 464 + r() * 29,
    lean = (r() - 0.5) * (tall ? 39 : 105)
  const dx = (t) => lean * (t - 0.5) + sin(t * 9 + type) * 14 + 15 * sin(t * 3.2)
  const timber = shade(0.4, 0.26, 0.94)
  for (let i = 0; i < 22; i++)
    line(
      g,
      dx(i / 22),
      (H * i) / 22,
      dx((i + 1) / 22),
      (H * (i + 1)) / 22,
      (1 - i / 22) * 16.1 + 0.84,
      timber
    )
  const plume = (x, y, w, h, f) => {
    g.fillStyle = shade(0.4 + r() * 0.49, f, 0.04)
    g.beginPath()
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * TAU,
        v = 0.66 + 0.43 * r()
      const k = x + w * cos(a) * v,
        l = y + h * sin(a) * v
      if (i === 0) g.moveTo(k, l)
      else g.lineTo(k, l)
    }
    g.closePath()
    g.fill()
    for (let j = 0; j < 6; j++) {
      const d = (r() - 0.5) * w * 1.8
      g.fillRect(x + d, y + h * (r() + 0.47) - 2, r() * 6 + 1, 2 + r() * 5)
    }
  }
  const count = tall ? 32 : 21
  for (let j = 0; j < count; j++) {
    let q = 0.092 + (0.882 * j) / count
    if (type === 1) q = 0.28 + (0.7 * j) / count
    const s = j % 2 === 0 ? 1 : -1
    const x = dx(q),
      y = H * q
    let w = (tall ? 153 : 178) * (tall ? 1.12 - q : 1.06 - q * 0.48) * (0.53 + 0.6 * r())
    let py = (r() - 0.53) * 48 + 16,
      qx = x + s * w
    line(g, x, y, qx, y + py, 2.2 + 4.7 * (1 - q), timber)
    const n = 4 + Math.floor(6 * r())
    for (let k = 0; k < n; k++) {
      const t = 0.12 + (0.89 * k) / (n - 1)
      const x0 = mix(x, qx, t),
        y0 = y + py * t,
        sw = (0.53 + r() * 0.55) * min(w * 0.39, 44)
      const X = x0 + s * sw * 0.93,
        Y = y0 + (r() - 0.4) * sw
      line(g, x0, y0, X, Y, 2.5, timber)
      plume(X, Y, sw, sw * (0.28 + r() * 0.32), 0.13 + q * 0.55 + r() * 0.25)
    }
  }
  plume(dx(1), H * 0.975, 31, 18, 0.8)
}
function spruce(g, type, r) {
  const height = 461 + 24 * r(),
    lean = (r() - 0.5) * 42
  const trunk = (q) => lean * q + 4 * sin(16 * q + type) * q
  const wood = shade(0.4, 0.23, 0.92)
  const curve = (p, q, t) => p + (q - p) * t
  for (let i = 0; i < 20; i++)
    line(
      g,
      trunk(i / 20),
      (height * i) / 20,
      trunk((i + 1) / 20),
      (height * (i + 1)) / 20,
      15 - i * 0.68,
      wood
    )
  const spread = [0.29, 0.356, 0.26, 0.406][type]
  const n = type === 2 ? 29 : 42
  for (let j = 0; j < n; j++) {
    const dir = j % 2 === 0 ? -1 : 1
    const q = 0.145 + (0.866 * (j + r() * 0.4)) / n
    const l = spread * (0.44 + 0.53 * r()) * height * (1 - q) ** 0.764
    const a = trunk(q),
      y = q * height
    const drop = l * (0.18 + 0.29 * r()) - 8
    const d = 0.64 + 0.36 * r()
    for (let k = 0; k < 3; k++) {
      const t = k / 3,
        u = (k + 1) / 3
      line(
        g,
        a + dir * l * t,
        y - drop * t - 9 * sin(t * PI),
        a + dir * l * u,
        y - drop * u - 9 * sin(u * PI),
        6 - 4 * t,
        wood
      )
    }
    const tufts = 8 + Math.floor(l * 0.12)
    for (let i = 0; i < tufts; i++) {
      const t = i / tufts,
        x = a + dir * l * t,
        h = y - drop * t - 9 * sin(t * PI)
      const size = (0.41 + 0.76 * r()) * curve(1, 0.43, t) * (33 - 18 * q)
      const angle = r() * 2.36 - 1.64
      const shadow = shade(0.22 + r() * 0.21, 0.04 + 0.21 * r(), 0.02)
      const snow = shade(0.29 + 0.64 * r(), (0.482 + 0.297 * r() + 0.217 * q) * d, 0.02)
      line(g, x, h, x + dir * size * cos(angle), h + size * sin(angle) - size * 0.37, 4 + r() * 7, shadow)
      for (let m = 0; m < 4; m++) {
        const theta = angle + 0.79 * (r() - 0.5)
        const X = x + 6 * r() * (m - 2),
          Y = h + (r() - 0.5) * 9
        const width = 3 + 5 * r()
        const dx = dir * size * cos(theta),
          dy = size * sin(theta) - size * 0.34
        line(g, X, Y, X + dx, Y + dy, width, shadow)
        line(g, X, Y + width * 0.6, X + dx, Y + dy + width * 0.6, width * 0.67, snow)
      }
    }
    if (r() > 0.18)
      line(g, a, y + 4, a + dir * l * 0.814, y - drop * 0.79, 6 + r() * 4, shade(0.73, 0.54 + r() * 0.391))
  }
  for (let j = 0; j < 20; j++) {
    const u = 0.891 + r() * 0.119
    line(
      g,
      trunk(u),
      u * height,
      trunk(u) + (r() - 0.5) * 26,
      u * height + 12,
      2 + r() * 6,
      shade(0.6, 0.7 + r() * 0.29)
    )
  }
}
function needle(g, type, r) {
  const col = shade(0.27, 0.38, 1)
  const count = 15
  for (let i = 0; i < 12; i++) {
    const h = i / 12
    line(
      g,
      14 * sin(h * 5),
      445 * h + 23,
      14 * sin((h + 1 / 12) * 5),
      445 * (h + 1 / 12) + 23,
      2 + (1 - h) * 10,
      col
    )
  }
  for (let j = 0; j < count; j++) {
    const q = 0.1 + (j / count) * 0.86,
      x = 14 * sin(q * 5),
      y = q * 445
    let side = j % 2 === 0 ? 1 : -1
    let w = (0.38 + sin(q * PI) * 0.65) * (112 + 66 * r()),
      h = (1 - q * 0.49) * (57 + 79 * r())
    const X = x + w * side,
      Y = min(y + h, 475)
    line(g, x, y, X, Y, 4.3, col)
    for (let k = 0; k < 22; k++) {
      const t = k / 22
      const x0 = mix(x, X, t),
        y0 = mix(y, Y, t)
      const l = 31 + r() * 63,
        a = (r() - 0.43) * 2.2 + 0.48
      const x1 = x0 + side * cos(a) * l * 0.71,
        y1 = min(478, y0 + sin(a) * l)
      line(g, x0, y0, x1, y1, 2.3, shade(0.33, 0.35, 0.44))
      for (let n = 0; n < 7; n++) {
        const b = a + (r() - 0.5) * 1.95,
          z = 14 + r() * 28
        line(
          g,
          mix(x0, x1, 0.45 + r() * 0.48),
          mix(y0, y1, 0.45 + r() * 0.48),
          x1 + side * cos(b) * z,
          min(496, y1 + sin(b) * z),
          1.2 + r() * 3.3,
          shade(0.21 + r() * 0.72, 0.29 + 0.48 * q + r() * 0.25)
        )
      }
    }
  }
}
function brush(g, type, r) {
  const m = type === 0 ? 73 : 42
  for (let j = 0; j < m; j++) {
    const x = r() * 222 - 111
    const dx = (r() - 0.55) * 162
    const height = (0.32 + r() * 0.66) * (490 - abs(x) * 0.7)
    const width = (1 + r() ** 1.6 * 6.49) * (type === 2 ? 1.64 : 1)
    const y0 = r() * 39
    const c = shade(0.17 + 0.71 * r(), 0.36 + 0.54 * r())
    g.beginPath()
    g.moveTo(x - width, y0)
    g.quadraticCurveTo(x + dx * 0.12 - width, height * 0.76, x + dx, height)
    g.quadraticCurveTo(x + dx * 0.22 + width, height * 0.74, x + width, y0)
    g.closePath()
    g.fillStyle = c
    g.fill()
    if (type === 1 && j % 4 === 0) {
      for (let k = 0; k < 22; k++) {
        const t = k / 22,
          u = (r() - 0.5) * 21
        line(
          g,
          x + dx * (1 - t * 0.46),
          height - t * 80,
          x + dx * (1 - t * 0.46) + u,
          height - t * 80 + 23,
          3,
          shade(0.89, 0.93)
        )
      }
    }
  }
}
function makeFoliage(ctx, style, texture, folded = false) {
  const mat = new T.ShaderMaterial({
    uniforms: { ...ctx.u, uFrond: { value: texture }, uFir: { value: ctx.frostFir } },
    defines: { BOTANY: style, FOLDED: folded ? 1 : 0 },
    side: T.DoubleSide,
    alphaToCoverage: true,
    vertexShader: `
   attribute vec3 root;
   attribute vec3 widthAxis;
   attribute vec3 axis;
   attribute vec4 traits;
   uniform float uTime,uStorm;
   varying vec2 st;
   varying vec3 worldPoint,normalWS;
   varying vec4 life;
   void main(){
    vec2 quadrant=vec2(mod(floor(traits.w),2.),1.-floor(traits.w*.5));
    st=(uv*.984+.008+quadrant)*.5;
    life=vec4(traits.xyz,uv.y);
    vec3 x=widthAxis;
    #if BOTANY == 0
       vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
       x=length(widthAxis)*right;
    #endif
    vec3 p=root+x*(uv.x-.5)+axis*uv.y;
    float phase=dot(root.xz,vec2(5.3,3.2))+.37*root.y;
    vec3 normal=normalize(cross(x,axis));
    #if BOTANY > 0
      float rate=1.04+uStorm*.93;
      float s=sin(uTime*2.37*rate+phase)+.38*cos(uTime*5.38*rate-root.y*3.+phase);
      float wind=(.035+uStorm*.069)*length(axis);
      p.x+=wind*s*uv.y;
      p.y+=wind*cos(uTime*2.12+phase)*uv.y*.28;
    #endif
    #if FOLDED == 1
      float u=uv.x-.5,v=uv.y;
      float turn=.112*sin(phase)+.075*cos(3.731*uTime+phase*3.616);
      float pucker=cos(phase*1.769)*.083+.208;
      float curl=.25*sin(7.61*phase)-.089;
      float hinge=smoothstep(.0,.54,v);
      float grad=turn*u+pucker*u*u;
      float displacement=grad*hinge+curl*v*(v-.41);
      p+=normal*displacement*length(axis);
      vec3 dx=x+normal*length(axis)*hinge*(turn+pucker*u*2.);
      vec3 dy=axis+normal*length(axis)*(curl*(2.*v-.41)+grad*(1.-hinge)*2.6);
      normal=normalize(cross(dx,dy));
    #endif
    normalWS=normal;
    worldPoint=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
    fragmentShader:
      environment +
      shadows +
      riverLight +
      effectLight +
      `
   #if FOLDED == 1
     ${autumnLight}
   #endif
   varying vec2 st;
   varying vec3 worldPoint,normalWS;
   varying vec4 life;
   uniform sampler2D uFrond,uFir;
   void main(){
     vec4 tex=texture2D(uFrond,st,-.39);
     #if BOTANY == 0
       if(stars>.0)tex=mix(tex,texture2D(uFir,st,-.56),stars);
     #endif
     float coverage=smoothstep(.101,.62,tex.a);
     if(coverage<.058)discard;
     float twig=tex.b;
     float hue=life.x;
     float fade=life.y;
     vec3 ray=normalize(cameraPosition-worldPoint);
     vec3 n=normalize(normalWS);
     if(dot(n,ray)<0.)n=-n;
     float tier=tex.g-.50;
     float height=life.w;
     float phase=life.z;
     vec3 green=vec3(.109,.202,.118);
     vec3 col;
     #if BOTANY == 0
       green=mix(vec3(.048,.102,.096),vec3(.171,.244,.135),hue);
       green=mix(green,vec3(.53,.213,.047),smoothstep(.821,.98,hue)*(1.-stars-uStorm));
       green*=mix(.53,1.32,height)*(.67+tex.g);
       vec3 frost=mix(vec3(.092,.143,.203),vec3(.684,.786,.931),smoothstep(.211,.875,tex.g));
       green=mix(green,frost*(.569+.477*tex.r),stars);
       float d=.31+.79*phase+.83*tier;
       col=linearise(green)*(.67*skylight+direct*max(.03,d*.51))*fade;
       col+=linearise(tint)*.15*pow(sat(dot(-ray,pos)),11.)*height*height;
     #elif FOLDED == 1
       col=leafRadiance(tex,st,worldPoint,n,ray,life);
     #else
       float litFace=max(.0,dot(n,uLight));
       float back=max(.0,dot(-n,uLight));
       float transmissive=pow(sat(dot(-ray,pos)),4.);
       float catchSun=transmissive*back*.85;
       #if BOTANY == 1
         green=mix(vec3(.058,.143,.106),vec3(.26,.324,.133),hue);
         green*=.76+tex.g*.48+tex.r*.32;
         green=mix(green,vec3(.824,.862,.931)*(.583+.37*tex.r),stars*smoothstep(.31,.83,tex.g+.162*phase));
         green=mix(green,vec3(.114,.073,.042),twig*.82);
       #elif BOTANY == 2
         float value=clamp(.71*hue+.33*tex.r,.0,1.);
         green=mix(vec3(.215,.036,.023),vec3(.82,.235,.017),smoothstep(.12,.74,value));
         green=mix(green,vec3(.974,.61,.085),smoothstep(.64,.982,value));
         green=mix(green,vec3(.043,.134,.064)+vec3(.24,.281,.072)*value,uStorm);
         green=mix(green,mix(vec3(.36,.084,.135),vec3(.85,.75,.77),value),stars);
         green=mix(green,vec3(.39,.20,.082),twig*.67);
         green*=.76+.5*tex.g;
       #else
         green=mix(vec3(.11,.16,.084),vec3(.45,.54,.15),hue*.84+tex.r*.16);
         green=mix(green,vec3(.825,.62,.29),phase*(1.-uStorm)*.91);
         green=mix(green,vec3(.58,.531,.57),stars*.69);
         green*=.53+.46*height+.19*tex.g;
       #endif
       float shade=landShade(worldPoint,n)*.87;
       if(length(worldPoint.xz)<6.0)shade=max(shade,occlusion(worldPoint,n));
       float shadowTerm=1.-.717*shade;
       vec3 light=skylight*(.360+.37*tex.g)+direct*(.15+litFace*.88+back*.41+catchSun)*shadowTerm;
       col=linearise(green)*light*fade;
       col+=direct*(.047*litFace+.013)*pow(1.-sat(dot(n,ray)),3.)*shadowTerm;
       col+=fireLight(worldPoint,n)*linearise(green)*.54;
     #endif
     gl_FragColor=vec4(air(col*(1.+uFlash*vec3(.17,.31,.58)),worldPoint),coverage);
   }`
  })
  const positions = [],
    ax = [],
    ay = [],
    traits = []
  return {
    plant(p, x, y, hue, shade, z, t) {
      positions.push(...p)
      ax.push(...x)
      ay.push(...y)
      traits.push(hue, shade, z, t)
    },
    finish(group) {
      if (!positions.length) return
      const grid = folded ? mapleGrid() : null
      const g = grid?.geo || new T.InstancedBufferGeometry()
      if (!grid) {
        g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3))
        g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2))
        g.setIndex([0, 1, 2, 1, 3, 2])
      }
      for (let [attr, data, n] of [
        ['root', positions, 3],
        ['widthAxis', ax, 3],
        ['axis', ay, 3],
        ['traits', traits, 4]
      ]) {
        g.setAttribute(attr, new T.InstancedBufferAttribute(new Float32Array(data), n))
      }
      g.instanceCount = positions.length / 3
      const m = new T.Mesh(g, mat)
      if (grid) m.onBeforeRender = grid.draw
      m.name = ['山林', '松枝', '枫叶', '芦苇'][style]
      if (style !== 0) {
        m.layers.enable(landCaster)
        m.customDepthMaterial = shadowMaterial(mat, true)
      }
      // The unit quad alone has no useful bounds. Include all wind and
      // billboard orientations, also when seen in the reflection camera.
      const box = new T.Box3(),
        centre = new T.Vector3()
      let radius = 0
      for (let i = 0; i < positions.length; i += 3) {
        centre.fromArray(positions, i)
        box.expandByPoint(centre)
        const span = Math.hypot(ax[i], ax[i + 1], ax[i + 2])
        radius = Math.max(radius, 0.5 * span + 1.21 * Math.hypot(ay[i], ay[i + 1], ay[i + 2]))
      }
      g.boundingSphere = box.getBoundingSphere(new T.Sphere())
      g.boundingSphere.radius += radius
      m.layers.enable(2)
      group.add(m)
      return m
    }
  }
}
// Each limb is a transported ring along the axis. The grain is anchored
// to the stem, including the roots where they crawl over the rocks.
export function timber(ctx) {
  const vertices = [],
    normals = [],
    uv = [],
    faces = [],
    shading = []
  const r = rng(805199)
  function limb(path, widths, sides = 6, exposure = 1) {
    const seed = r() * TAU,
      ux = r(),
      uy = r()
    const base = widths[0]
    let prev,
      d = 0
    path.forEach((p, j) => {
      const tangent = unit(sub(path[min(j + 1, path.length - 1)], path[max(0, j - 1)]))
      const right = unit(cross(tangent, prev || (abs(tangent[0]) < 0.91 ? [1, 0, 0] : [0, 0, 1])))
      const up = unit(cross(right, tangent))
      prev = up
      if (j) d += Math.hypot(...sub(path[j - 1], p))
      const taper = clamp(
        (widths[max(0, j - 1)] - widths[j]) / max(0.035, j ? Math.hypot(...sub(path[j - 1], p)) : 1),
        -0.33,
        0.4
      )
      for (let k = 0; k <= sides; k++) {
        const t = k / sides,
          a = TAU * t + 0.07 * sin(seed + j * 1.24)
        const n = add(mul(right, cos(a)), mul(up, sin(a)))
        const knot = 1 + 0.082 * sin(a * 4 + seed + j * 0.73) + 0.063 * cos(a * 7 + seed + j * 0.47)
        const f = vertices.length / 3
        vertices.push(...add(p, mul(n, widths[j] * knot)))
        normals.push(...unit(add(n, mul(tangent, taper))))
        uv.push(ux + t * max(0.16, base * TAU * 0.9), uy + d * 0.74)
        shading.push(exposure * (j ? 0.93 + 0.07 * knot : 0.66))
        if (k < sides && j) faces.push(f - sides - 1, f, f + 1, f - sides - 1, f + 1, f - sides)
      }
    })
  }
  function finish(group) {
    if (vertices.length === 0) return
    const g = new T.BufferGeometry()
    for (let [attr, data, size] of [
      ['position', vertices, 3],
      ['normal', normals, 3],
      ['uv', uv, 2],
      ['shade', shading, 1]
    ])
      g.setAttribute(attr, new T.Float32BufferAttribute(data, size))
    g.setIndex(faces)
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: {
          ...ctx.u,
          uBark: { value: ctx.library.barkA },
          uBump: { value: ctx.library.barkN },
          uMoss: { value: ctx.library.mossA }
        },
        vertexShader: `
      attribute float shade;
      varying vec3 p,n;varying vec2 st;varying float light;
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
      varying vec3 p,n;varying vec2 st;varying float light;
      uniform sampler2D uBark,uBump,uMoss;
      void main(){
       vec3 base=normalize(n);
       vec3 v=normalize(cameraPosition-p);
       vec3 perturbed=relief(base,p,st,texture2D(uBump,st).xy,1.29);
       vec3 bark=texture2D(uBark,st).rgb*vec3(.71,.59,.51);
       float canopy=smoothstep(.32,.68,n.y*.41+perturbed.y*.21+.44*fbm(p.xz*5.+p.y));
       bark=mix(bark,texture2D(uMoss,p.xz*.73).rgb*vec3(.42,.56,.39),canopy);
       bark=mix(bark,vec3(.72,.746,.81),stars*smoothstep(.4,.89,canopy));
       float ao=light*mix(.40,1.,smoothstep(-.27,.40,p.y));
       vec3 col=litSurface(p,perturbed,v,linearise(bark),.0,.75-uStorm*.35,ao,max(occlusion(p,base),landShade(p,base)),.1,.63);
       gl_FragColor=vec4(air(col,p),1.);
      }`
      })
    )
    m.name = '虬枝'
    m.layers.enable(2)
    m.layers.enable(landCaster)
    group.add(m)
  }
  return { limb, finish }
}

export function garden(ctx, forest = ctx.scene, canopy = ctx.maples, seed = 975122) {
  const r = rng(seed)
  const bark = timber(ctx),
    mapleBark = timber(ctx),
    nearBark = heartwood(ctx, seed)
  ctx.frostFir ??= atlas(384, spruce)
  const silhouettes = (ctx.silhouettes ??= atlas(384, alpinePine))
  const far = makeFoliage(ctx, 0, silhouettes)
  const tips = makeFoliage(ctx, 1, (ctx.needles ??= atlas(384, needle)))
  const leaves = makeFoliage(ctx, 2, (ctx.leafPrint ??= atlas(576, redMaple)))
  const fans = new Map()
  function blade(p, x, y, ...traits) {
    const key = p.map((a) => Math.floor(a / 2.612)).join('/')
    if (!fans.has(key)) fans.set(key, makeFoliage(ctx, 2, ctx.leafPrint, true))
    fans.get(key).plant(p, x, y, ...traits)
  }
  const grass = makeFoliage(ctx, 3, (ctx.underbrush ??= atlas(256, brush)))
  const waterGrass = reeds(ctx, seed + 7916)
  const { limb } = bark
  function pines(batch = far, rand = r) {
    return function distant(p, h, limbLight = 1) {
      const size = h * (0.82 + 0.41 * rand()),
        variant = Math.floor(rand() * 4)
      const f = noise(p[0] * 0.21 + 13, p[2] * 0.18 + 11)
      const hue = clamp(0.66 * f + 0.48 * rand())
      batch.plant(
        add(p, [0, -0.187 * size, 0]),
        [size * (0.82 + 0.42 * rand()), 0, 0],
        [0.17 * size * (rand() - 0.5), size, 0],
        hue,
        limbLight * (0.65 + 0.65 * rand()),
        rand() * 0.5 + f * 0.44,
        variant
      )
    }
  }
  const distant = pines()
  function outcrop(parent, seed) {
    const batch = makeFoliage(ctx, 0, silhouettes)
    const grow = pines(batch, seed === undefined ? r : rng(seed))
    return { grow, finish: () => batch.finish(parent) }
  }
  function herbs(p, h, spread, count, arid = 0.15, near = false) {
    const plant = near ? waterGrass.grow : grass.plant
    for (let k = 0; k < count; k++) {
      const pt = around(p, r() * TAU, Math.sqrt(r()) * spread, -h * r() * 0.22)
      const a = r() * TAU,
        len = h * (0.47 + 0.59 * r())
      const lean = 0.42 * (r() - 0.6) * len
      plant(
        pt,
        polar(a, len * (0.72 + r() * 0.93)),
        polar(a + PI * 0.5, lean, len),
        r() * 0.86 + 0.14,
        0.58 + r() * 0.46,
        arid * r(),
        Math.floor(r() * 4)
      )
    }
  }
  function roots(p, h, spread, planted = limb, rock) {
    for (let i = 0; i < 7; i++) {
      let a = (TAU * (i + 0.53 * r())) / 7,
        k = spread * (0.58 + 0.63 * r())
      const pts = [
        add(p, [0, 0.075 * h, 0]),
        around(p, a, k * 0.24, 0.008 * h),
        around(p, a - 0.37 * r(), k * 0.58, -0.006 * h),
        around(p, a + 0.24 * r(), k * 0.8, -0.052 * h),
        around(p, a, k, -0.116 * h)
      ]
      if (rock)
        for (let j = 1; j < pts.length; j++) {
          const q = pts[j],
            floor = rock(q[0], q[2])
          if (floor != null) q[1] = floor + [0, 0.0204, 0.0057, -0.0016, -0.0246][j] * h
        }
      planted(
        pts,
        [0.047, 0.026, 0.017, 0.011, 0.0001].map((x) => x * h * (0.78 + 0.48 * r())),
        h > 3 ? 9 : 5,
        0.83
      )
    }
  }
  function pine(p, h, lean = 0.21, heading = r() * TAU, near = false) {
    const offset = r() * TAU
    const levels = near ? 14 : 9
    const path = [],
      radii = []
    for (let i = 0; i <= levels; i++) {
      let q = i / levels
      const drift =
        h * (lean * (q + 0.25 * sin(q * PI)) + 0.02 * sin(q * 9 + offset) + 0.008 * sin(q * 21 + offset))
      const tilt = 0.036 * h * sin(q * 8.31 + offset)
      path.push(add(around(p, heading, drift, h * (q - 0.095)), polar(heading + PI * 0.5, tilt)))
      radii.push(h * (i === 0 ? 0.069 : 0.0012 + 0.037 * (1 - q) ** 1.21))
    }
    limb(path, radii, near ? 11 : 6)
    if (near) roots(path[1], h, 0.27 * h)
    const start = 2 + Math.floor(r() * 2)
    for (let j = start; j <= levels; j++) {
      const a = offset + j * 2.43 + 0.46 * r()
      const height = j / levels
      const width = h * (0.41 - height * 0.269) * (0.64 + 0.59 * r())
      const pivot = path[j]
      const bend = (r() - 0.6) * 0.145 * h
      const mid = around(pivot, a, width * 0.4, bend * 0.4 + 0.023 * h)
      const elbow = around(pivot, a + 0.24 * r(), width * 0.72, bend * 0.85)
      const tip = around(pivot, a + 0.44 * (r() - 0.5), width, bend + 0.041 * h)
      limb(
        [pivot, mid, elbow, tip],
        [0.0156, 0.01, 0.0069, 0.002].map((v) => v * h * (1 - 0.61 * height)),
        near ? 6 : 4
      )
      const lobes = near ? 8 : 4
      const hue = 0.17 + 0.52 * r()
      for (let k = 0; k < lobes; k++) {
        const branch = lerp(mid, tip, k / lobes),
          bearing = a + (k % 2 === 1 ? 1 : -1) * (0.38 + 1.37 * r())
        const size = width * (0.27 + 0.33 * r())
        const shoot = around(branch, bearing, size, h * (0.005 + r() * 0.056))
        const bud = around(lerp(branch, shoot, 0.62), a, size * 0.31, -0.009 * h)
        limb([branch, bud, shoot], [0.0042 * h, 0.0028 * h, 0.0003 * h], 4)
        let n = near ? 16 : 10
        for (let q = 0; q < n; q++) {
          const b = bearing + (TAU * q) / n + 0.72 * r()
          const d = h * (0.069 + 0.102 * r()) * (1.08 - 0.37 * height)
          const base = lerp(bud, shoot, 0.22 + r() * 0.88)
          const x = polar(b + PI * 0.5, d * (0.86 + 0.51 * r()), d * (r() - 0.5) * 1.15)
          const y = polar(b, d, d * (r() * 0.82 - 0.22))
          tips.plant(
            base,
            x,
            y,
            hue + 0.29 * r(),
            0.58 + 0.47 * height + 0.36 * r(),
            r(),
            Math.floor(r() * 4)
          )
        }
      }
    }
  }
  function mapleTree(p, h, dir, lean = 0.35, foreground = true, rock) {
    // Orient the main bough towards open water. The crown is high at the
    // trunk with drooping tips. Twigs and their leaves share their anchors.
    const { limb } = foreground ? nearBark : mapleBark
    const local = (x, y, z) =>
      add(p, [h * (dir * x * 0.902 - z * 0.431), h * y, h * (dir * x * 0.431 + z * 0.902)])
    const radii = (...a) => a.map((v) => v * h)
    const spine = [
      local(0, -0.06, 0),
      local(0.045, 0.048, 0),
      local(0.012, 0.218, 0.05),
      local(0.046, 0.349, 0.02),
      local(0.019, 0.466, -0.031),
      local(0.11, 0.684, 0),
      local(0.215, 0.76, -0.037),
      local(0.262, 0.902, 0.045),
      local(0.28, 1, 0.07)
    ]
    limb(spine, radii(0.094, 0.078, 0.057, 0.049, 0.047, 0.034, 0.023, 0.013, 0.0018), foreground ? 15 : 8)
    if (foreground) roots(p, h, 0.278 * h, limb, rock)
    function cluster(pt, tangent, w, val) {
      const a = r() * TAU,
        count = foreground ? 17 : 11
      const size = (foreground ? 0.032 : 0.047) * h
      const shoots = foreground ? spurs(pt, tangent, w, a, limb) : null
      for (let k = 0; k < count; k++) {
        const alpha = a + (TAU * k) / count
        const bend = polar(alpha, w * (0.16 + 0.84 * r()), w * (r() - 0.55) * 0.81)
        const scale = size * (0.61 + 0.76 * r())
        const x = polar(alpha + 1.57, scale * (0.93 + r() * 0.52), scale * (r() - 0.45))
        const axis = unit(add(mul(tangent, 0.25 + r() * 0.2), polar(alpha, 0.75, (r() - 0.63) * 1.23)))
        const y = mul(axis, scale * 1.24)
        const t = shoots ? shoots[k].p : add(pt, bend)
        const light = clamp(
          0.024 +
            (0.53 * (t[1] - p[1])) / h +
            0.54 * noise(t[0] * 1.82, t[2] * 2 + t[1]) +
            (0.37 * bend[1]) / w -
            0.147,
          0.25,
          1
        )
        const hue = 0.67 * val + 0.33 * r(),
          intensity = light * (0.79 + 0.49 * r()),
          phase = r(),
          type = Math.floor(r() * 4)
        if (shoots) {
          const aim = unit(lerp(shoots[k].axis, axis, 0.279))
          const side = unit(cross(aim, abs(aim[1]) > 0.981 ? [1, 0, 0] : [0, 1, 0]))
          const vertical = cross(side, aim)
          const twist = phase * 1.886 - 0.934
          const wide = add(mul(side, cos(twist)), mul(vertical, sin(twist)))
          blade(t, mul(wide, scale * 1.126), mul(aim, scale * 1.194), hue, intensity, phase, type)
        } else leaves.plant(t, x, y, hue, intensity, phase, type)
      }
    }
    function branch(from, to, radius, order, hue) {
      const vec = unit(sub(to, from)),
        l = Math.hypot(...sub(to, from))
      const kink = polar(r() * TAU, l * (0.074 + 0.125 * r()), l * (r() - 0.63) * 0.43)
      const hook = add(lerp(from, to, 0.406), kink)
      const bend = add(lerp(from, to, 0.81), mul(kink, -0.37))
      const joint = limb(
        [from, hook, bend, to],
        [radius, radius * 0.791, radius * 0.576, radius * (order ? 0.48 : 0.09)],
        order > 1 ? 7 : 4
      )
      if (order === 0) {
        cluster(to, vec, h * 0.038, hue)
        if (r() < 0.81) cluster(bend, vec, h * 0.036, hue)
        if (r() < 0.67) cluster(hook, vec, h * 0.031, hue)
        return
      }
      const count = order === 1 ? 4 : 3
      for (let k = 0; k < count; k++) {
        const base = k === 0 ? to : k === 1 ? hook : joint ? joint(2, r()) : lerp(bend, to, r())
        const a = (TAU * (k + 0.31 * r())) / count + r()
        const axis = unit(add(mul(vec, 0.92), polar(a, 1.48, (r() - 0.58) * 1.41 - (order === 1 ? 0.18 : 0))))
        const length = l * (0.366 + 0.297 * r())
        branch(
          base,
          add(base, mul(axis, length)),
          radius * (0.42 + 0.12 * r()),
          order - 1,
          hue * 0.65 + 0.35 * r()
        )
      }
    }
    for (let i = 0; i < 9; i++) {
      const t = i / 9
      const base = spine[3 + Math.floor(i / 2)]
      const x = lean * (1.17 - t * 0.45) + 0.32 * (r() - 0.47)
      const z = (i % 2 === 1 ? 1 : -1) * (0.13 + r() * 0.27)
      branch(
        base,
        local(x, 0.737 + 0.312 * t + 0.162 * r(), z),
        h * (0.026 - 0.018 * t),
        foreground ? 3 : 2,
        0.11 + 0.86 * r()
      )
    }
  }
  function finish() {
    const root = new T.Group()
    root.name = '山林与水草'
    forest.add(root)
    for (const batch of [far, bark, tips, grass, waterGrass]) batch.finish(root)
    mapleBark.finish(canopy)
    nearBark.finish(canopy)
    leaves.finish(canopy)
    for (let tree of fans.values()) tree.finish(canopy)
  }
  return { distant, pine, herbs, mapleTree, finish, outcrop }
}
