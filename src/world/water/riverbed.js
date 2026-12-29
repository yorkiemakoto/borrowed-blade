import * as T from 'three'
import { rng, sin, cos, TAU, clamp } from '../../core/forge.js'

// The stone bed repeats across 2.88 m. Stamp ellipsoids from small gravel
// up to flat river stones. Their normals are computed from the same height
// field traced by the refracted view ray, including the gaps between them.
export function shingle(size = 512) {
  const rand = rng(137417),
    w = size,
    n = w * w
  const relief = new Float32Array(n),
    albedo = new Float32Array(n)
  const scale = w / 2.88
  const id = (x, y) => ((x + w) % w) + w * ((y + w) % w)
  for (let i = 0; i < n; i++) {
    relief[i] = 0.005 * rand()
    albedo[i] = 0.22 + 0.35 * rand()
  }
  for (const [count, lo, span] of [
    [5300, 0.006, 0.021],
    [1451, 0.018, 0.043],
    [187, 0.049, 0.092]
  ]) {
    for (let k = 0; k < count; k++) {
      const x = w * rand(),
        y = w * rand()
      const ra = lo + span * rand() ** 1.35,
        rb = ra * (0.39 + 0.59 * rand())
      const h = rb * (0.36 + 0.61 * rand()),
        z = h * (rand() * 0.34 - 0.19)
      const theta = TAU * rand(),
        tx = cos(theta),
        ty = sin(theta)
      const a = 1 / (ra * scale),
        b = 1 / (rb * scale)
      const extent = Math.ceil(ra * scale) + 2
      const tint = 0.11 + 0.82 * rand(),
        slant = rand() * 0.34 - 0.17
      const i0 = Math.floor(x - extent),
        j0 = Math.floor(y - extent)
      for (let i = i0; i <= x + extent; i++)
        for (let j = j0; j <= y + extent; j++) {
          const u = (tx * (i - x) + ty * (j - y)) * a,
            v = (tx * (j - y) - ty * (i - x)) * b
          const dot = u * u + v * v
          if (dot >= 1) continue
          const index = id(i, j)
          const top = h * (Math.sqrt(1 - dot) + slant * u) + z + 0.00164 * rand()
          if (top <= relief[index]) continue
          albedo[index] = tint * (0.6 + 0.4 * (1 - dot))
          relief[index] = top
        }
    }
  }
  const values = new Uint8Array(n * 4)
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const i = x + w * y,
        at = 4 * i
      const dx = (relief[id(x - 1, y)] - relief[id(x + 1, y)]) * 0.5 * scale
      const dy = (relief[id(x, y - 1)] - relief[id(x, y + 1)]) * 0.5 * scale
      const inv = 1 / Math.hypot(dx, dy, 1)
      values[at] = Math.round((0.5 + 0.5 * dx * inv) * 255)
      values[at + 1] = Math.round((0.5 + 0.5 * dy * inv) * 255)
      values[at + 2] = Math.round(clamp(relief[i] * 6.12) * 255)
      values[at + 3] = Math.round(clamp(albedo[i] * (0.615 + 0.385 * inv)) * 255)
    }
  return tiled(values, size)
}

function tiled(pixels, size) {
  const tex = new T.DataTexture(pixels, size, size, T.RGBAFormat)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.anisotropy = 4
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

// Integrate the flux of a lattice of parallel rays bent by the short
// gravity waves. Concentrations appear where the rays cross. Two
// different refraction distances are packed for shallows and pools.
export function lightPool(spectrum) {
  const { width: n, data } = spectrum.image
  const count = n * n
  const energy = new Float32Array(count * 4),
    out = new Uint8Array(count * 4)
  function scatter(x, y, band, flux) {
    const i = Math.floor(x),
      j = Math.floor(y),
      dx = x - i,
      dy = y - j
    const k = (i + n) % n,
      l = (j + n) % n,
      a = (k + 1) % n,
      b = (l + 1) % n
    energy[4 * (k + l * n) + band] += (1 - dx) * (1 - dy) * flux
    energy[4 * (k + b * n) + band] += (1 - dx) * dy * flux
    energy[4 * (a + l * n) + band] += dx * (1 - dy) * flux
    energy[4 * (a + b * n) + band] += dx * dy * flux
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 4 * (x + n * y),
        dx = (data[i] - 127.5) / 41,
        dy = (data[i + 1] - 127.5) / 41
      for (let j = 0; j < 3; j++) {
        const strength = ([2.84, 4.77, 6.97][j] * n) / 256
        scatter(x - strength * dx, y - strength * dy, j, 1)
      }
    }
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) out[4 * i + k] = Math.min(255, Math.round(energy[4 * i + k] * 53))
    out[4 * i + 3] = 255
  }
  return tiled(out, n)
}
export const refraction = `
 uniform sampler2D uShingle,uFlux,uBedRock;
 // Energy absorbed on the way to the gravel and back to the viewer.
 vec3 riverBed(vec2 p,vec3 normal,vec3 v,vec3 water,float wash,float shelf,float shade,float screenDistance){
    float radius=length(p);
    float shelfRise=smoothstep(4.73,9.64,radius);
    float depth=.42+(1.27+wash*1.73)*shelfRise+.46*wash;
    depth=mix(depth,.196,sat(shelf*.83));
    vec3 look=refract(-v,normal,.7498);
    float path=1./max(.23,-look.y);
    vec2 ray=look.xz*path;
    vec2 st=p+ray*depth;
    float shoal=sat(1.-smoothstep(12.,28.,screenDistance));
    float bias=1.47*log2(max(1.,screenDistance*.311));
    vec2 layer=st/2.88+vec2(.261,.355);
    float height=textureLod(uShingle,layer,bias).b*.1634;
    float z=depth-height;
    vec2 bed=p+ray*z;
    vec4 stone=textureLod(uShingle,bed/2.88+vec2(.261,.355),bias);
    vec3 sediment=textureLod(uBedRock,bed*.786,bias).rgb;
    vec2 slope=stone.xy*2.-1.;
    vec3 n=normalize(vec3(slope.x,sqrt(max(.001,1.-dot(slope,slope))),slope.y));
    vec3 l=-refract(-uLight,vec3(0.,1.,0.),.7498);
    vec2 beam=l.xz/max(.17,l.y);
    vec2 intercept=bed+beam*z;
    float open=1.-max(shade,1.-smoothstep(4.54,4.94,length(intercept)));
    float key=sat(dot(n,l));
    vec2 a=intercept*.492+vec2(.037,-.064)*uTime;
    vec2 b=mat2(.693,.721,-.721,.693)*intercept*.724-vec2(.046,.064)*uTime;
    float focus=smoothstep(.18,1.82,z);
    vec3 image=textureLod(uFlux,a,bias+.475).rgb;
    float pool=mix(image.r,image.b,focus);
    pool+=textureLod(uFlux,b,bias+.561).g*.761;
    float flux=pow(clamp(pool*2.4,.0,2.67),1.61);
    vec3 gravel=mix(vec3(.121,.163,.171),vec3(.49,.421,.286),smoothstep(.271,.733,stone.a));
    gravel*=(.216+stone.a)*(.72+sediment*1.74)*(.236+.893*smoothstep(.0,.26,stone.b));
    float sunlit=key*(.27+flux*.55);
    vec3 lit=.409*skylight*(.397+.603*n.y)+direct*(.23+.47*open)*open*sunlit;
    float back=z*path+z/l.y;
    vec3 absorption=mix(vec3(.981,.509,.421),vec3(1.87,.84,.674),uStorm);
    vec3 transmittance=exp(-back*absorption)*shoal;
    vec3 bedColor=gravel*lit;
    vec3 waterLight=mix(vec3(.017,.081,.086),vec3(.007,.031,.063),stars);
    waterLight=mix(waterLight,vec3(.014,.041,.054),uStorm);
    waterLight*=.39+.821*open+.472*wash;
    vec3 volume=mix(water,waterLight,.766+.152*wash);
    return mix(volume,bedColor,transmittance);
 }
`
