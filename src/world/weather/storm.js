import * as T from 'three'
import { rng, lerp } from '../../core/forge.js'
import { site } from '../terrain.js'

// Build a fixed discharge tree per strike. The points on each shared stem
// remain coincident as the return stroke propagates back up that channel.
function discharge(seed, from, to) {
  const random = rng(seed)
  const centre = [],
    previous = [],
    next = [],
    params = [],
    indices = []
  function branch(start, end, level, strength, base) {
    let list = [start, end]
    for (let k = 0; k < (level === 0 ? 7 : level === 1 ? 5 : 3); k++) {
      const out = [list[0]]
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1],
          b = list[i],
          mid = lerp(a, b, 0.42 + 0.16 * random())
        const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
        mid[0] += length * (random() - 0.5) * 0.693
        mid[1] += length * (random() - 0.5) * 0.114
        mid[2] += length * (random() - 0.5) * 0.534
        out.push(mid, b)
      }
      list = out
    }
    const n = list.length - 1
    for (let j = 0; j <= n; j++) {
      const p = list[j],
        q = j / n
      const edge = level === 0 ? 1 - 0.41 * q : 1 - 0.946 * q
      const intensity = strength * edge * (0.71 + 0.34 * random())
      const index = centre.length / 3
      for (let s of [-1, 1]) {
        centre.push(...p)
        previous.push(...list[Math.max(0, j - 1)])
        next.push(...list[Math.min(j + 1, n)])
        params.push(s, intensity, base + q * (1 - base))
      }
      if (j > 0) indices.push(index - 2, index - 1, index, index, index - 1, index + 1)
    }
    if (level >= 2) return
    for (let j = 0; j < (level === 0 ? 10 : 3); j++) {
      const i = 1 + Math.floor(n * (0.04 + random() * 0.81)),
        p = list[i]
      const spread = (0.6 + random() * 2.3) * (level ? 0.38 : 1)
      const length = spread * (0.526 + 1.33 * random())
      const child = [
        p[0] + (random() > 0.5 ? spread : -spread),
        p[1] - length,
        p[2] + (random() - 0.5) * length
      ]
      branch(p, child, level + 1, strength * (0.31 + 0.29 * random()), base + ((1 - base) * i) / n)
    }
  }
  branch(from, to, 0, 1, 0)
  const g = new T.BufferGeometry()
  for (const [key, values] of Object.entries({ position: centre, previous, next, params })) {
    g.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  }
  g.setIndex(indices)
  return g
}
export function storm(ctx, parent, audio) {
  const time = { value: -2 }
  const mat = new T.ShaderMaterial({
    uniforms: { ...ctx.u, strikeAge: time },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
     attribute vec3 previous,next,params;
     uniform float strikeAge;
     varying vec2 edge;
     void main(){
       vec4 mv=viewMatrix*vec4(position,1.);
       vec3 axis=mat3(viewMatrix)*(next-previous);
       vec2 side=normalize(vec2(-axis.y,axis.x)+.0000001);
       float width=.034+.147*params.y;
       mv.xy+=side*width*params.x;
       gl_Position=projectionMatrix*mv;
       float q=strikeAge+.057*(1.-params.z);
       edge=vec2(params.x,params.y*smoothstep(-.037,.007,q)*exp(-max(q-.01,.0)*12.));
     }
   `,
    fragmentShader: `
     varying vec2 edge;
     void main(){
       float d=abs(edge.x);
       float light=exp(-d*d*133.)*3.3+exp(-d*6.)*.79+.083*(1.-d);
       gl_FragColor=vec4(vec3(.406,.627,1.)*light,edge.y);
     }
   `
  })
  mat.forceSinglePass = true
  const locations = [
    [1.22, 40.72, 1.67, 2.27],
    [0.57, 36.24, -0.53, 1.61],
    [2.79, 35.78, 1.291, 0.618]
  ]
  const beams = locations.map(([u, d, offset, last], i) => {
    const bolt = new T.Mesh(
      discharge(941 + i * 73, site(u + offset, d, 14.786), site(last, d - 3.01, -1.53)),
      mat
    )
    bolt.layers.enable(2)
    bolt.renderOrder = 1
    bolt.visible = false
    bolt.name = '峡中雷'
    parent.add(bolt)
    return bolt
  })
  let previous = -100,
    previousAge = 1,
    prepared = false
  return (t, on) => {
    const active = on && !ctx.reduce
    const cycle = Math.floor(t / 17.46),
      index = cycle % 3
    const age = (t % 17.46) - [5.26, 3.81, 7.062][index]
    const front = age < 0 ? Math.exp(-((age / 0.105) ** 2)) : Math.exp(-age * 4.9)
    const rush = 0.832 * front + 0.141 * Math.exp(-(((age - 0.146) / 0.441) ** 2))
    time.value = age
    const [u, d] = locations[index]
    ctx.u.uStrike.value.set(...site(u, d - 2, 7.63))
    const flash = (ctx.u.uFlash.value = active && rush > 0.001 ? rush : 0)
    const shown = flash > 0 && age > -0.103 && age < 0.51
    for (let i = 0; i < 3; i++) beams[i].visible = shown && i === index
    // Prime the actual colour, blend and MSAA pipeline on the loading frame.
    // At a negative age the strip contributes zero light.
    if (active && !prepared) {
      prepared = true
      if (!shown) {
        time.value = -2
        beams[index].visible = true
      }
    }
    if (active && t - previous < 0.21 && age >= 0.53 && previousAge < 0.53) audio?.event('thunder')
    previous = active ? t : -100
    previousAge = age
  }
}
