import * as T from 'three'
import { TAU, rng, sin, clamp, ramp } from '../../core/forge.js'
import { reedSurface } from './headgear.js'
import { ironSurface } from './visors.js'

// Capillary beads follow the same parameterisation as the two hats. Each
// bead slides to the lip, hangs there and detaches with the lip's velocity.
// After that point it lives in world space, including during a sidestep.
export function brimRain(ctx, parent) {
  const v = () => new T.Vector3()
  const random = rng(35619)
  const sources = [reedSurface, ironSurface].map((surface, j) => {
    const n = j ? 77 : 95
    const drops = []
    for (let i = 0; i < n; i++) {
      const direction = ((i + random() * 0.52) * TAU) / n
      const lip = v().fromArray(surface(direction, 1, -0.0096))
      const interval = 2.07 + random() * 3.6
      drops.push({
        direction,
        lip,
        interval,
        salt: random() * interval,
        size: 0.00166 + random() ** 1.5 * 0.0021,
        drift: 0.033 + random() * 0.169,
        flight: 0.242 + random() * 0.189,
        hang: 0.17 + random() * 0.52,
        start: 0.24 + 0.57 * random(),
        previous: v(),
        speed: v(),
        origin: v(),
        free: false
      })
    }
    return { drops, surface }
  })
  const quad = new T.PlaneGeometry(2, 2)
  const geo = new T.InstancedBufferGeometry()
  geo.index = quad.index
  geo.attributes = quad.attributes
  const buffer = new T.InstancedInterleavedBuffer(new Float32Array(6 * (95 + 77)), 6).setUsage(
    T.DynamicDrawUsage
  )
  geo.setAttribute('bead', new T.InterleavedBufferAttribute(buffer, 4, 0))
  geo.setAttribute('shape', new T.InterleavedBufferAttribute(buffer, 2, 4))
  const skin = new T.ShaderMaterial({
    uniforms: ctx.u,
    transparent: true,
    depthWrite: false,
    vertexShader: `
    attribute vec4 bead;
    attribute vec2 shape;
    varying vec2 coord;
    varying float opacity;
    void main(){
      vec4 mv=viewMatrix*vec4(bead.xyz,1.);
      float scale=max(bead.w,-mv.z*.000246);
      mv.xy+=position.xy*scale*vec2(1.,shape.x);
      mv.z+=bead.w*.46;
      coord=position.xy;
      opacity=shape.y*min(1.,bead.w/max(.000001,scale));
      gl_Position=projectionMatrix*mv;
    }
   `,
    fragmentShader: `
     uniform vec3 uLight;
     uniform float uFlash;
     varying vec2 coord;
     varying float opacity;
     void main(){
       float d=dot(coord,coord);
       float alpha=1.-smoothstep(.59,1.,d);
       vec3 n=vec3(coord,sqrt(max(0.,1.-d)));
       vec3 refl=reflect(vec3(0.,0.,-1.),n);
       vec3 light=mat3(viewMatrix)*uLight;
       float sky=smoothstep(-.09,.22,refl.y);
       float rim=pow(max(0.,d),2.3);
       float image=exp(-11.*abs(refl.y-.14));
       float specular=pow(max(0.,dot(refl,light)),17.);
       vec3 tint=mix(vec3(.011,.019,.023),vec3(.28,.46,.57),sky);
       tint+=vec3(.71,.92,1.)*(specular*1.58+image*.48+rim*.42+uFlash*.62);
       gl_FragColor=vec4(tint,alpha*opacity*(.47+.31*sky+.21*rim));
     }
   `
  })
  const beads = new T.Mesh(geo, skin)
  beads.name = '笠檐滴露'
  beads.frustumCulled = false
  beads.renderOrder = 7
  parent.add(beads)
  let last = -100
  const p = v(),
    head = v(),
    local = v()
  return function trace(t, on, battle) {
    beads.visible = on && !ctx.reduce && ctx.picture?.tier < 4
    if (!beads.visible) return
    let count = 0
    const dt = t - last,
      reset = dt > 0.11 || dt < 0
    last = t
    for (let i = 0; i < 2; i++) {
      const { surface, drops } = sources[i]
      const actor = i ? battle.other : battle.hero
      actor.skull.updateWorldMatrix(true, false)
      const mat = actor.skull.matrixWorld
      head.setFromMatrixPosition(mat)
      for (const drop of drops) {
        const { lip, size, direction: angle, drift, interval, hang, flight } = drop
        const age = ((t + drop.salt) % interval) - hang - flight
        if (age > 0.583) {
          drop.free = false
          continue
        }
        let radius = size,
          stretch = 1,
          alpha = 1
        p.copy(lip).applyMatrix4(mat)
        if (age < 0) {
          drop.free = false
          drop.previous.copy(p)
          if (age < -hang) {
            const r = clamp((age + hang) / flight + 1)
            const u = drop.start + (1 - drop.start) * r * r
            const lift = (i ? 0.002 : 0.005) + 0.004 * ramp(0.91, 0.975, u)
            local.fromArray(surface(angle + 0.005 * sin(14 * r) * (1 - r), u, lift))
            local.applyMatrix4(mat)
            p.lerp(local, 1 - ramp(0.965, 1, u))
            radius *= ramp(0, 0.26, r) * (0.48 + 0.23 * r)
            stretch = 0.8
          } else {
            const u = 1 + age / hang
            radius *= 0.66 + 0.34 * u
            stretch = 1 + 0.72 * u ** 4
            p.y -= radius * (0.2 + u ** 3)
          }
        } else {
          if (!drop.free || reset) {
            drop.free = true
            const time = dt > 0.00001 && age <= dt * 1.01 && !reset ? dt : 0
            if (time)
              drop.speed
                .copy(p)
                .sub(drop.previous)
                .multiplyScalar(0.89 / time)
                .clampLength(0, 3)
            else drop.speed.set(0, 0, 0)
            drop.origin.copy(p).addScaledVector(drop.speed, -Math.min(age, time))
            drop.origin.y -= 1.42 * size
            drop.speed.addScaledVector(local.subVectors(p, head), drift / 0.36)
            drop.speed.y -= 0.13
          }
          p.copy(drop.origin).addScaledVector(drop.speed, age)
          p.x += age * age * 0.53
          p.y -= 4.905 * age * age
          radius *= 0.91
          stretch = 1.2 + 0.38 * Math.abs(9.81 * age - drop.speed.y)
          alpha = (1 - ramp(0.332, 0.583, age)) * ramp(0.04, 0.27, p.y)
        }
        if (radius < 0.0001 || alpha < 0.015) continue
        const k = 6 * count++,
          raw = buffer.array
        raw[k] = p.x
        raw[k + 1] = p.y
        raw[k + 2] = p.z
        raw[k + 3] = radius
        raw[k + 4] = stretch
        raw[k + 5] = alpha
      }
    }
    geo.instanceCount = count
    buffer.needsUpdate = true
  }
}
