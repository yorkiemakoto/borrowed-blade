import * as T from 'three'
import { rng, abs, min, mix, smooth, cos, sin, TAU } from '../../core/forge.js'
import { site, noise, octave } from '../terrain.js'
import { swell } from './waves.js'
import { lakeLevel } from '../../render/mirrors.js'
import { environment } from '../../render/light.js'
import { riverLight } from '../../render/sunlight.js'

// Clip a plate by a neighbour's perpendicular bisector. Adjacent plates
// consequently meet along exactly the same cut even where the ice breaks.
export function bisect(vertices, a, b) {
  const x = b[0] - a[0],
    y = b[1] - a[1]
  const d = 0.5 * (x * (a[0] + b[0]) + y * (a[1] + b[1]))
  const out = []
  let p = vertices.at(-1)
  if (!p) return out
  let u = p[0] * x + p[1] * y - d
  for (const q of vertices) {
    const v = q[0] * x + q[1] * y - d
    if (u < 0 !== v < 0) {
      const t = u / (u - v)
      out.push([mix(p[0], q[0], t), mix(p[1], q[1], t)])
    }
    if (v <= 0) out.push(q)
    u = v
    p = q
  }
  return out
}
export function openChannel(x, z) {
  const bend = octave(x * 0.176 + 4.6, z * 0.127)
  const stream = 0.141 * (z + 7.4) + 0.47 * sin(z * 0.94) + 0.68 * sin(z * 0.373)
  const main = abs(x - stream) - 1.39 - 0.077 * z
  const creek = abs(x + 8.53 - 0.29 * z) - 0.496
  const border = min(main, creek) + 4.264 * (bend - 0.524)
  return smooth((border + 1.29) * 0.58)
}
// The two grids share a three-cell halo, so an open camera can move
// past the main encounter without exposing a straight edge in the ice.
export function winterMargin(x, z) {
  const rim = Math.hypot(x * 0.927, Math.min(z, 0) * 1.16, Math.max(z - 13, 0) * 0.904)
  const a = octave(x * 0.231 - 3.21, z * 0.224 + 5.73)
  const b = noise(x * 0.932 + 6.76, z * 0.891)
  return smooth((23.4 - rim + (a - 0.5) * 13.7 + 3.11 * (b - 0.5)) * 0.168)
}
export function iceFloes(outer = false) {
  const seed = rng(24751),
    r = rng(outer ? 4895 : 47093)
  const position = [],
    normal = [],
    cell = [],
    edge = [],
    indices = []
  function vertex(p, n, detail, centre, bob) {
    const k = position.length / 3
    position.push(...p)
    normal.push(...n)
    edge.push(...detail)
    cell.push(centre[0], centre[2], bob)
    return k
  }
  function plate(c, vertices, congealed, radius, fragment = false) {
    const hub = site(c[0], c[1])
    const salt = r(),
      float = 1 - congealed
    const close = congealed > 0.82
    const level = lakeLevel + 0.024 + 0.026 * congealed + 0.017 * (r() - 0.5)
    const width = radius * (close ? 0.994 - 0.014 * r() : 0.681 - 0.37 * r() + 0.352 * congealed)
    const top = 0.064 * congealed + 0.034
    const a = TAU * r(),
      pitch = (0.016 + 0.061 * r() * float) * (fragment ? 1.981 : 1)
    const dx = cos(a) * pitch,
      dz = sin(a) * pitch
    const n = new T.Vector3(-dx, 1, -dz).normalize().toArray()
    const faces = [
      [0, 0],
      [0.786, 0.001],
      [0.981, 0.0],
      [1, -0.0091 * radius],
      [0.976, -top]
    ]
    const k = position.length / 3,
      len = vertices.length
    for (let i = 0; i < faces.length; i++) {
      const [q, step] = faces[i]
      for (let j = 0; j < len; j++) {
        const v = vertices[j],
          last = vertices[(j + len - 1) % len],
          next = vertices[(j + 1) % len]
        const x = mix(c[0], v[0], q * width),
          z = mix(c[1], v[1], q * width)
        const p = site(x, z, level + step)
        p[1] += (p[0] - hub[0]) * dx + (p[2] - hub[2]) * dz
        const h = i === 4 ? -0.17 : i === 3 ? 0.237 : 1
        const side = site(next[1] - last[1], last[0] - next[0])
        const bevel = i === 4 ? 1 : i === 3 ? 0.83 : i === 2 ? 0.137 : 0
        const nor =
          bevel > 0 ? new T.Vector3((side[0] + 0.5) * bevel, h, side[2] * bevel).normalize().toArray() : n
        vertex(p, nor, [1 - q, salt, congealed], hub, float)
        if (i > 0) {
          const v0 = k + (i - 1) * len + j,
            v1 = k + (i - 1) * len + ((j + 1) % len)
          if (i !== 1) indices.push(v0, v1, v0 + len)
          indices.push(v1, v1 + len, v0 + len)
        }
      }
    }
  }
  function chips(vertices, s) {
    const rim = []
    for (let i = 0; i < vertices.length; i++) {
      const p = vertices[i],
        q = vertices[(i + 1) % vertices.length]
      const span = Math.hypot(q[0] - p[0], q[1] - p[1])
      const count = 1 + Math.min(8, Math.floor(span * s))
      for (let k = 0; k < count; k++) {
        const x = mix(p[0], q[0], k / count),
          z = mix(p[1], q[1], k / count)
        const dx =
          0.121 * (noise(x * 2.833 + 39.3, z * 2.782) - 0.5) + 0.054 * (noise(x * 7.819, z * 7.398) - 0.5)
        const dz =
          0.129 * (noise(x * 2.79 + 4.3, z * 2.794 - 8) - 0.5) +
          0.054 * (noise(x * 7.11 + 2.3, z * 7.813) - 0.5)
        rim.push([x + dx, z + dz])
      }
    }
    return rim
  }
  const xMin = -17,
    xMax = 18,
    zMin = -9,
    zMax = 30,
    step = 0.977
  const centres = [],
    west = outer ? -33 : xMin,
    east = outer ? 33 : xMax,
    south = outer ? -28 : zMin,
    north = outer ? 46 : zMax
  function inCore(i, j, guard) {
    return i >= xMin - guard && i <= xMax + guard && j >= zMin - guard && j <= zMax + guard
  }
  const outside = rng(438291)
  for (let i = west - 3; i <= east + 3; i++) {
    const chain = (centres[i] = [])
    for (let k = south - 3; k <= north + 3; k++) {
      const f = inCore(i, k, 3) ? seed : outside
      if (f() < 0.221 && i % 2 !== 0) continue
      chain[k] = [(i + f()) * step, (k + f()) * step]
    }
  }
  for (let i = west; i <= east; i++)
    for (let k = south; k <= north; k++) {
      if (inCore(i, k, 0) === outer) continue
      if (!centres[i][k]) continue
      const c = centres[i][k],
        [x, z] = c
      const p = site(x, z)
      if (Math.hypot(...p) < 3.91) continue
      const frozen = openChannel(x, z) * winterMargin(x, z)
      if (frozen < 0.014 || (frozen < 0.672 && r() * 0.913 > frozen)) continue
      let polygon = [
        [x - 2, z - 2],
        [x + 2, z - 2],
        [x + 2, z + 2],
        [x - 2, z + 2]
      ]
      for (let a = i - 3; a <= i + 3; a++)
        for (let b = k - 3; b <= k + 3; b++) {
          if (a === i && b === k) continue
          const q = centres[a][b]
          if (!q || (x - q[0]) ** 2 + (z - q[1]) ** 2 > 6.43) continue
          polygon = bisect(polygon, c, q)
        }
      if (polygon.length < 3) continue
      const detail = abs(x) < 10 && z < 16 && z > -11 ? 6.9 : abs(x) < 14 && z < 24 && z > -14 ? 2.6 : 0
      plate(c, chips(polygon, detail), frozen, 1)
      // Along the lip, small chips shear away from a mother plate.
      if (frozen < 0.83) {
        const amount = detail ? 4 + Math.floor(12 * r()) : Math.floor(2.81 * r())
        for (let j = 0; j < amount; j++) {
          const a = j % polygon.length,
            d = mix(0.672, 1.158, r())
          const u = mix(x, polygon[a][0], d),
            v = mix(z, polygon[a][1], d)
          const m = 3 + Math.floor(r() * 4)
          const pts = Array.from({ length: m }, (_, l) => {
            const angle = (TAU * (l + 0.26 * r())) / m
            return [u + cos(angle) * (0.61 + 0.43 * r()), v + sin(angle) * (0.64 + 0.23 * r())]
          })
          plate([u, v], pts, 0.224, 0.023 + 0.188 * r() ** 2, true)
        }
      }
    }
  const g = new T.BufferGeometry()
  for (let [key, values] of Object.entries({ position, normal, cell, edge }))
    g.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  g.setIndex(indices)
  return g
}
export function packIce(ctx, uniforms) {
  const shader = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
     uniform float uTime;
     attribute vec3 cell,edge;
     varying vec3 N,wp,attributes;
     ${swell}
     void main(){
       vec3 p=position;
       vec3 wave=swell(cell.xy,uTime,.0);
       vec2 tilt=wave.yz*cell.z;
       p.y+=wave.x*.93*cell.z+dot(tilt,p.xz-cell.xy);
       wp=p;
       N=vec3(normal.x-tilt.x,normal.y,normal.z-tilt.y);
       attributes=edge;
       gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
     }
   `,
    fragmentShader:
      environment +
      riverLight +
      `
     varying vec3 N,wp,attributes;
     uniform sampler2D uLakeImage,uDepthField;
     uniform mat4 uSurfaceVP;
     uniform float uPlaneBias;
     uniform vec3 uField;
     float crack(vec2 st){
       vec2 p=floor(st),q=fract(st);
       float minimum=9.,second=9.;
       for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
         vec2 g=vec2(float(i),float(j));
         vec2 jitter=vec2(hash(g+p),hash(g+p+13.81));
         vec2 point=g+.157+.686*jitter-q;
         float d=dot(point,point);
         second=min(second,max(minimum,d));
         minimum=min(minimum,d);
       }
       return sqrt(second)-sqrt(minimum);
     }
     void main(){
       vec3 n=normalize(N),V=normalize(cameraPosition-wp);
       if(dot(n,V)<.0)n=-n;
       float dist=length(cameraPosition-wp);
       float edge=attributes.x;
       float id=attributes.y;
       float floating=1.-attributes.z;
       vec2 p=wp.xz;
       float rng=nz(p*47.1);
       float coarse=fbm(p*1.57);
       float grain=fbm(p*13.+id);
       vec2 sheet=p*vec2(1.349,1.137)+.223*coarse+.041*grain;
       float line=crack(sheet);
       float frost=1.-smoothstep(.0,.018+.063*fwidth(line),line);
       frost*=smoothstep(.0,.293,edge)*smoothstep(.31,.71,coarse)*(1.-smoothstep(11.,31.,dist));
       float light=smoothstep(.042,.112,edge+.031*grain);
       float chipped=1.-smoothstep(.0,.041+.098*coarse,edge+.038*(rng-.5));
       float mist=smoothstep(.593,.9,coarse*.71+grain*.41+.139*floating+.092*chipped+.073*id);
       vec2 field=vec2(1.,-1.)*(p-uField.xy)/uField.z+.5;
       float shoal=textureLod(uDepthField,clamp(field,.0,1.),3.21).g;
       float snow=mist*(.246+.583*grain);
       snow=max(snow,shoal*.61);
       vec2 profile=vec2(nz(p*9.15),nz(p*7.51+2.24))-.51;
       n=normalize(n+vec3(profile.x,.0,profile.y)*(.012+.079*chipped+.08*mist));
       vec3 reflected=reflect(-V,n);
       float specular=pow(sat(dot(reflected,pos)),136.);
       vec2 offset=reflected.xz+V.xz;
       vec4 ndc=uSurfaceVP*vec4(p.x+offset.x*dist*.13,-.265+uPlaneBias,p.y+offset.y*dist*.13,1.);
       vec2 tc=ndc.xy/ndc.w*.5+.5;
       vec3 sky=textureLod(uLakeImage,clamp(tc,.001,.999),.593+mist*1.82+.37*id).rgb;
       float shade=landShade(wp,n);
       vec3 color=mix(vec3(.005,.024,.058),vec3(.026,.071,.131),id);
       color*=.319+.79*coarse+.139*rng;
       float grazing=pow5(1.-sat(dot(n,V)));
       vec3 blue=vec3(.227,.434,.63);
       float bubbles=smoothstep(.872,.978,rng)*coarse;
       color+=blue*(chipped*(.041+.258*grain)*(.46+.56*rng)+frost*.211+.19*bubbles);
       color+=sky*(.076+.612*grazing)*(1.-.46*chipped);
       color+=specular*vec3(.62,.915,1.329)*(.24+.473*coarse)*(1.-shade);
       vec3 powder=vec3(.221,.357,.515)*(.73+.43*rng)*(.62+.361*light);
       color=mix(color,powder,snow);
       color*=1.-.496*shade;
       color*=.55+.45*smoothstep(4.38,5.79,length(p));
       gl_FragColor=vec4(air(color,wp),1.);
     }
   `
  })
  for (const margin of [false, true]) {
    const ice = new T.Mesh(iceFloes(margin), shader)
    ice.name = margin ? '浮冰' : '冰排'
    ctx.regions[2].add(ice)
  }
}
