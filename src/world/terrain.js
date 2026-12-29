import { rockShelter, shorelineMaterial } from './erratic.js'
import { landCaster, riverLight, shadowMaterial } from '../render/sunlight.js'
import * as T from 'three'
import { TAU, mix, smooth, cos, sin, abs, rng } from '../core/forge.js'
import { environment, effectLight, optics } from '../render/light.js'
import { rockLibrary } from '../render/library.js'
import { visibleBatch, reflectionSurface, rockProfiles, useProfile, nearby } from '../render/visibility.js'

// The shoreline, ancient buildings and the ridgeline share this survey.
// u runs along the bank, d is distance up the gorge, y is relative to paving.
export const heading = 0.446
const cs = cos(heading),
  sn = sin(heading)
export const site = (u, d, y = 0) => [cs * u + sn * d - 0.5, y, sn * u - cs * d]
export const roll = (a, d, y = 0) => [sin(a) * d, y, -cos(a) * d]
export const around = (p, a, r, y = 0) => [p[0] + cos(a) * r, p[1] + y, p[2] + sin(a) * r]

function hash(x, y) {
  let q = Math.imul(x, 1451591171) + Math.imul(y, 82339997)
  q = Math.imul(q ^ (q >>> 17), 0x7feb352d)
  q = Math.imul(q ^ (q >>> 15), 0x846ca68b)
  return ((q ^ (q >>> 16)) >>> 0) / 4294967296
}
export function noise(u, v) {
  const i = Math.floor(u),
    j = Math.floor(v),
    x = smooth(u - i),
    y = smooth(v - j)
  return mix(mix(hash(i, j), hash(i + 1, j), x), mix(hash(i, j + 1), hash(i + 1, j + 1), x), y)
}
export function octave(u, v) {
  return (
    0.55 * noise(u, v) +
    0.267 * noise(u * 2.13 - 6, v * 2.06 + 3) +
    0.13 * noise(u * 4.37 + 4, v * 4.28 + 6) +
    0.053 * noise(u * 8.73, v * 8.07)
  )
}
export function grid(nx, ny, fn, wrapped = false) {
  const w = nx + (wrapped ? 0 : 1)
  const g = new T.BufferGeometry(),
    p = new Float32Array(w * (ny + 1) * 3),
    h = new Float32Array(p.length),
    tri = []
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i
      const a = fn(i / nx, j / ny, i, j)
      p.set(a.point, k * 3)
      h.set(a.props, k * 3)
      if (i < nx && j < ny) {
        const l = j * w + ((i + 1) % w)
        if ((i + j) % 2) tri.push(k, k + w, l, l, k + w, l + w)
        else tri.push(k, k + w, l + w, k, l + w, l)
      }
    }
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  g.setAttribute('weather', new T.BufferAttribute(h, 3))
  g.setIndex(tri)
  g.computeVertexNormals()
  return g
}
export function cragMaterial(ctx, wetRock = false) {
  const a = ctx.library
  return new T.ShaderMaterial({
    defines: wetRock ? { WET_CLIFF: 1 } : {},
    uniforms: {
      ...ctx.u,
      uRift: { value: a.strataA },
      uRiftN: { value: a.strataN },
      uCoal: { value: a.basaltA },
      uCoalN: { value: a.basaltN },
      uMoss: { value: a.mossA },
      uMossN: { value: a.mossN }
    },
    side: T.DoubleSide,
    vertexShader: `
   attribute vec3 weather;
   varying vec3 loc,norm,subsoil;
   void main(){
     vec4 wp=modelMatrix*vec4(position,1.);
     loc=wp.xyz;norm=normal;subsoil=weather;
     gl_Position=projectionMatrix*viewMatrix*wp;
   }
  `,
    fragmentShader:
      environment +
      riverLight +
      effectLight +
      optics +
      `
   varying vec3 loc,norm,subsoil;
   uniform sampler2D uRift,uRiftN,uCoal,uCoalN,uMoss,uMossN;
   vec3 triplanar(sampler2D image,vec3 p,vec3 w){
     return texture2D(image,p.yz).rgb*w.x+texture2D(image,p.xz).rgb*w.y+texture2D(image,p.xy).rgb*w.z;
   }
   vec3 bevel(sampler2D image,vec3 p,vec3 w,vec3 n){
     vec2 x=texture2D(image,p.yz).rg-.502;
     vec2 y=texture2D(image,p.xz).rg-.502;
     vec2 z=texture2D(image,p.xy).rg-.502;
     return vec3(0.,x)*w.x+vec3(y.x,0.,y.y)*w.y+vec3(z,0.)*w.z;
   }
   void main(){
     vec3 view=normalize(cameraPosition-loc),n=normalize(norm);
     if(dot(view,n)<0.)n=-n;
     vec3 w=pow(abs(n),vec3(5.));
     w/=max(.001,w.x+w.y+w.z);
     float detail=subsoil.z,basin=subsoil.x;
     // The floor and river filter the reflected landscape. Sample its
     // larger colour features once without the sub-pixel mineral layers.
     if(cameraPosition.y<0.){
       vec3 base=triplanar(uRift,loc*.193,w);
       float k=lightness(base)*(.524+basin*.846);
       vec3 rock=mix(vec3(.347,.397,.406),vec3(.201,.279,.293),uStorm);
       rock=mix(rock,vec3(.71,.81,.89),stars*smoothstep(.24,.819,n.y+.57*k));
       vec3 c=linearise(rock)*(.4+1.14*k)*(skylight*.73+direct*.884*sat(dot(n,uLight)));
       gl_FragColor=vec4(air(c,loc),1.);
       return;
     }
     vec3 st=loc*vec3(.141,.115,.148);
     float crinkle=fbm(loc.xz*.43+loc.y*.179);
     st+=vec3(.1*st.y,.036*crinkle+st.z*.18,st.x*.04);
     vec3 stone=triplanar(uRift,st*.80,w);
     vec3 chalk=triplanar(uCoal,st*1.85,w);
     vec3 ridge=bevel(uRiftN,st*.80,w,n)*1.45;
     ridge+=bevel(uCoalN,st*1.85,w,n)*.94;
     float frost=stars*smoothstep(.29,.87,n.y+crinkle*.63-.078);
     float vegetation=smoothstep(.07,.405,n.y*.765+.53*crinkle+.41*subsoil.y-.524);
     vec3 organic=texture2D(uMoss,loc.xz*.35+loc.y*.13).rgb;
     float seeds=nz(loc.xz*8.94+loc.y*3.);
     float luma=(.29+.93*lightness(stone))*(.57+lightness(chalk)*1.74);
     vec3 rock=mix(vec3(.31,.368,.421),vec3(.68,.634,.57),crinkle)*luma;
     rock=mix(rock,vec3(.092,.166,.097)*(.45+lightness(organic)+.41*seeds),vegetation*.98);
     #ifdef WET_CLIFF
     {
       float fracture=detail-2.;
       vec3 mineral=mix(vec3(.117,.176,.193),vec3(.407,.465,.416),sat(luma*.717+.35*crinkle));
       float moss=smoothstep(.48,.75,crinkle*.65+subsoil.y*.18+n.y*.61);
       rock=mix(mineral,organic*vec3(.438,.672,.382),moss)*(.586+.799*basin-.34*fracture);
       rock*=.89+.29*n2(vec2(loc.x*.761+loc.z*.912,loc.y*.34));
     }
     #endif
     rock=mix(rock,vec3(.67,.72,.78)*(.91+.12*seeds),frost*.91);
     vec3 wn=normalize(n+ridge*(1.-.57*vegetation));
     float litFace=sat(dot(wn,uLight));
     float crest=sat(subsoil.x*.65+.32*crinkle);
     float damp=smoothstep(-.26,.24,loc.y);
     float catchSun=pow(sat(dot(wn,normalize(vec3(.95,.4,-.14)))),1.5);
     vec3 col=linearise(rock)*(skylight*(.36+.54*sat(n.y+.47))+.44*direct*catchSun+direct*litFace*1.39);
     col*=mix(.3,1.62,crest)*mix(.28,1.,damp);
     float shade=landShade(loc,n);
     col*=(.90+seeds*.2)*(1.-.61*shade);
     #ifdef WET_CLIFF
       vec3 axis=loc*vec3(.631,.535,.603);
       axis.y+=loc.z*.076+.27*crinkle;
       vec3 scales=triplanar(uRift,axis,w);
       vec3 granules=bevel(uRiftN,axis,w,n);
       float calcium=lightness(scales);
       float crease=clamp(.169+2.377*calcium*lightness(stone)+.89*lightness(chalk),.13,1.79);
       float joint=clamp(.29+.89*subsoil.x,.23,1.);
       vec3 alt=normalize(wn+granules*1.42);
       float slope=smoothstep(.063,.824,n.y*.76+alt.y*.57+crinkle*.633);
       vec3 lichen=texture2D(uMoss,vec2(loc.x+loc.z,loc.y)*.734).rgb;
       float dampness=clamp(.346+subsoil.y*.434+crinkle*.79-.48*slope,.14,1.);
       vec3 mineral=rock*mix(vec3(.96,1.05,1.13),vec3(.41,.514,.53),dampness)*crease;
       mineral=mix(mineral,lichen*vec3(.32,.61,.235),slope*slope*.84);
       vec3 env=specEnv(reflect(-view,alt),.34);
       float varnish=pow(1.-sat(dot(view,alt)),3.);
       float wet=pow(sat(crease*.85),3.)*dampness;
       float side=sat(dot(normalize(vec3(.68,.674,.21)),alt));
       float rim=sat(dot(alt,uLight));
       vec3 key=skylight*(.395+.61*slope+side*.26)+direct*(.118+rim*1.692)*(1.-shade*.89);
       col=linearise(mineral)*key*(.70+.88*joint);
       col+=reflected(linearise(mineral),alt,view,.076,.54-.275*wet,shade);
       col+=env*wet*(.126+.31*varnish)*(.164+.612*side+rim*rim)*(.472+.642*joint);
       col*=mix(.324,1.,damp)*(.672+.557*joint);
     #endif
     col+=specEnv(reflect(-view,wn),.63)*.019*litFace;
     float mistFactor=smoothstep(12.,76.,length(loc-cameraPosition));
     col=mix(col,linearise(near)*.56,.021+.163*mistFactor);
     col+=stormLight(loc,wn,view,linearise(rock),.453,shade);
     gl_FragColor=vec4(air(col,loc),1.);
   }
  `
  })
}
// Each instance uses the local contours and UV charts of a scanned boulder.
// Two mesh resolutions share the same colour, slope and roughness maps.
export function stonefield(ctx, parent = ctx.scene) {
  if (!ctx.stones) {
    ctx.stones = rockLibrary(ctx.library.boulders)
    for (const mesh of ctx.stones) rockShelter(mesh)
    if (ctx.library.mirrorRock) rockProfiles(ctx.stones, ctx.library.mirrorRock)
  }
  const list = ctx.stones
  const bins = list.map(() => [])
  const pebble = rng(31821)
  const obj = new T.Object3D()
  const group = new T.Group()
  parent.add(group)
  function place(id, p, rx, ry, rz, angle = 0, tilt = 0, bend = 0, detail = true) {
    const key = id * 2 + (detail ? 0 : 1)
    obj.position.set(...p)
    obj.rotation.set(tilt, angle, bend, 'YXZ')
    obj.scale.set(rx, ry, rz)
    obj.updateMatrix()
    const transform = obj.matrix.clone()
    bins[key].push([transform, [0.77 + 0.43 * pebble(), 0.67 * pebble() + 0.12, 0.47 * pebble() + 0.56]])
    // Place plants on the actual facets, including the pitched shoreline.
    let picker
    return (x = p[0], z = p[2]) => {
      if (!picker) {
        picker = new T.Mesh(list[key], pickMaterial)
        picker.matrixWorld.copy(transform)
      }
      ray.ray.origin.set(x, p[1] + 4 + rx + ry + rz, z)
      const hit = ray.intersectObject(picker, false)
      return hit.length ? hit[0].point.y : null
    }
  }
  const pickMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
  function finish() {
    const materials = (ctx.stoneSurfaces ??= ['beside', 'scarp'].map((name, i) =>
      shorelineMaterial(ctx, name, i)
    ))
    bins.forEach((batch, i) => {
      if (!batch.length) return
      function build(id, filter) {
        const instance = new T.InstancedMesh(list[id], materials[id >= 12 ? 1 : 0], batch.length)
        for (let j = 0; j < batch.length; j++) {
          instance.setMatrixAt(j, batch[j][0])
          instance.setColorAt(j, new T.Color(...batch[j][1]))
        }
        instance.name = '岸石'
        useProfile(instance, ctx)
        group.add(instance)
        ;(ctx.rockDraws ??= []).push(visibleBatch(instance, filter))
        return instance
      }
      const choice = i % 2 ? nearby(batch) : null
      const m = build(i, choice?.low)
      m.layers.enable(landCaster)
      m.customDepthMaterial = shadowMaterial(m.material)
      if (i % 2 === 0) build(i + 1).layers.set(2)
      else {
        m.layers.enable(2)
        build(i - 1, choice.high).layers.set(0)
      }
      if (i % 2 === 0 && parent === ctx.scene) m.layers.enable(1)
    })
  }
  return { place, finish, group }
}
export function mountains(ctx) {
  const slope = new T.Group()
  ctx.scene.add(slope)
  const mat = cragMaterial(ctx)
  const treeSites = []
  function addCliff(geo, nx, ny, wrapped = false) {
    const m = new T.Mesh(geo, mat)
    m.name = '峰林'
    m.renderOrder = 8
    slope.add(m)
    reflectionSurface(m, [{ nx, ny, wrapped }])
  }
  // Long, irregularly eroded spurs disappear into the mist. The open saddle
  // admits the sun; behind it are three independent, fully modelled ridges.
  for (let layer = 0; layer < 3; layer++) {
    const length = [121, 82, 53][layer],
      seed = layer * 38.2 + 816,
      rand = rng(713 + layer * 23)
    const nx = layer === 0 ? 438 : 376
    const mesh = grid(nx, 24, (u, v, i, j) => {
      const a = -1.2 + 3.54 * u
      const m = a * 5.6 + seed
      const r = octave(m * 1.44, 0.94 * v + seed)
      const q = octave(m * 3.72 + r * 1.5, seed + v * 1.1)
      const ledge = octave(m * 2.21 + q * 1.14, seed + v * 5.3)
      const distanceToPass = abs(a - 0.638 + 0.032 * layer)
      const widening = smooth(Math.min(1, distanceToPass * (3.71 - layer * 0.31)))
      const factor = 0.137 + 0.53 * widening
      const mass = (0.063 + Math.pow(r, 1.4) * 0.314 + 0.088 * q + 0.064 * ledge) * factor
      const high = length * (mass * (1 - layer * 0.207) + 0.014 + 0.024 * noise(seed + 1, m * 7.3))
      const d = length * (0.77 + q * 0.184 + v * 0.152 + 0.086 * ledge - 0.16 * r)
      const h = -1.78 + v * high + (rand() - 0.5) * v * 0.34
      const position = roll(a + (r - 0.5) * 0.091 * (v - 0.22), d, h)
      if (layer > 0 && j > 14 && rand() < 0.22)
        treeSites.push({ p: position, h: (0.25 + rand() * 0.54) * length * 0.026 })
      return { point: position, props: [0.22 + 0.66 * ledge, 1.07 - v, 0.2] }
    })
    addCliff(mesh, nx, 24)
  }
  // Limestone towers are shaped by vertical jointing with smaller ledges
  // running across the grain. Their silhouettes remain detailed at all angles.
  const rand = rng(7832)
  function tower(x, d, h, w, b, lean, forest = 1) {
    const [xx, , zz] = site(x, d)
    const seed = rand() * 97.7
    const nx = 72,
      ny = 43
    const profile = noise(seed * 41.71, seed * 73.45)
    const dropoff = 4.7 + 8.29 * profile
    const swell = 0.26 + 0.33 * noise(seed * 4, seed * 7)
    const bulge = seed * 0.73
    const mesh = grid(
      nx,
      ny,
      (u, v, i, j) => {
        const theta = u * TAU
        const ax = cos(theta),
          az = sin(theta)
        const a = octave(ax * 2.81 + 0.58 * v + seed, az * 2.871 - v * 0.69 + seed)
        const wash = octave(ax * 7 + 0.72 * v + seed * 4, az * 7 + 1.44 * v)
        const edge = octave(seed + v * 3.2 + ax * 2.9, az * 4.1 + ax * 1.44 - v)
        const seam = v + wash * 0.071 + ax * 0.08 + az * 0.19
        const split = Math.pow(abs(wash - 0.48) * 2, 1.13)
        const stratum =
          0.025 * (noise(seam * 19 + a * 0.41, ax * 21 + seed) - 0.42) +
          0.081 * (noise(seam * 6, seed + az * 4) - 0.5)
        const edgeBreak = 0.05 * noise(ax * 17 + seed + v * 7, az * 21 + seed + v * 6)
        const column = 0.15 * smooth((0.408 - wash) * 6.52) - 0.11 * smooth((wash - 0.64) * 6.57)
        const slope = 1.091 - swell * Math.pow(v, 0.415) + 0.088 * noise(ax * 2.14 + bulge, az * 4 + v * 2.7)
        const r =
          (0.631 + 0.61 * a - 0.13 * split + 0.09 * edge + column + stratum + edgeBreak) *
          slope *
          (1 - 0.995 * v ** dropoff)
        const top = octave(seed + ax * 1.6, az * 3.4 + seed)
        const lt = v + 0.24 * (top - 0.411) * v ** 1.24 + 0.039 * (wash - 0.4) + 0.046 * stratum
        const reach = w * (ax * r + lean * v + 0.04 * sin(v * 10 + seed))
        const forward = b * (az * r + 0.09 * lt + 0.04 * cos(v * 11 + seed))
        const p = [xx + reach, Math.max(-1.6, -1.41 + (h + 1.36) * lt), zz + forward]
        if (j === ny) {
          p[0] = xx + w * (lean + 0.04 * sin(10 + seed))
          p[2] = zz + b * (0.09 + 0.04 * cos(11 + seed))
          p[1] = h + 0.04 * h
        }
        if (
          j < ny &&
          j > 5 &&
          ((v > 0.724 && rand() < 0.075) || (v > 0.2 && edge > 0.497 && rand() < 0.04)) &&
          rand() < forest
        )
          treeSites.push({ p, h: 0.37 + rand() ** 1.44 * 1.21 })
        return { point: p, props: [-0.032 + wash * 0.867 + stratum + edge * 0.311, edge, 0.7] }
      },
      true
    )
    addCliff(mesh, nx, ny, true)
  }
  for (const a of [
    [-17, 40, 12.5, 7, 6, -0.22],
    [-11, 36, 7.3, 4.7, 4.5, -0.22],
    [-7.7, 38, 8.2, 3.3, 4.4, 0.32],
    [-6.0, 36, 5.8, 3.7, 3.1, 0.45],
    [-2.53, 32, 4.84, 4.51, 4.69, -0.37],
    [1.3, 38, 2.88, 3.36, 3.1, -0.14],
    [15, 40, 8.45, 6.9, 5.89, 0.42],
    [17, 28, 7.6, 7.3, 5.7, -0.12],
    [19, 24, 10.3, 5.2, 4.2, 0.19],
    [-16, 23, 10, 6.81, 6.47, -0.25],
    [-14, 20, 7.86, 5.3, 4.7, 0.27],
    [-12, 20, 5.5, 5.1, 4.59, 0.1],
    [10, 28, 4.15, 5.2, 5.33, 0.27],
    [12.13, 25, 5.4, 3.15, 4.31, 0.2],
    [13.41, 17.83, 8.26, 5.39, 5.21, -0.36],
    [15.7, 13.2, 7.2, 7.38, 6.2, -0.08],
    [16, 5, 5.7, 5.67, 7.63, 0.04],
    [14, -4, 6.3, 3.57, 6.1, -0.29],
    [16, -9, 5.1, 5.97, 5.18, 0.4],
    [-18, 6, 9.85, 5.93, 6.49, 0.26]
  ])
    tower(...a)
  return { slope, treeSites, rock: mat }
}
