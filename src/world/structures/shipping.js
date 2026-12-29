import { skiffCaster, riverLight, shadowMaterial } from '../../render/sunlight.js'
import * as T from 'three'
import { ferryman, cargo, pin } from './ferryman.js'
import { hullWave } from '../water/waves.js'
import { Form, steps } from '../../core/form.js'
import { PI, cos, sin, abs, rng, add, mix, rgb, blend } from '../../core/forge.js'
import { site, heading } from '../terrain.js'
import { environment, effectLight, optics } from '../../render/light.js'

const pine = 0x654027,
  cedar = 0x965e35,
  pitch = 0x301f1a,
  rope = 0x514333,
  bronze = 0xb57938
function boatMaterial(ctx) {
  return new T.ShaderMaterial({
    uniforms: ctx.u,
    side: T.DoubleSide,
    vertexShader: `
    attribute float finish,stroke;
    uniform float uTime,uStorm;
    attribute vec2 surface;
    attribute vec3 pigment;
    varying vec3 wp,n,c;varying vec2 st;varying vec3 data;
    void main(){
      vec3 p=position;
      float t=uTime*1.924+modelMatrix[3].z*.357;
      if(stroke>.001){
        vec3 pin=vec3(${pin.join(',')});
        bool oar=stroke>1.5;
        vec3 rest=oar?p-pin:vec3(.37,-1.,.56)*(-.31*stroke);
        vec3 q=rest;
        float a=sin(t)*.38;
        q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz;
        float lift=.069*cos(t);
        q.yz=mat2(cos(lift),-sin(lift),sin(lift),cos(lift))*q.yz;
        p+=q-rest;
      }else if(finish==3.){
        float pulse=sin(uv.y*21.99115)*sin(uv.x*3.14159);
        p.z+=pulse*sin(t*1.4-uv.x*7.+uv.y*3.)*(.015+.016*uStorm);
      }else if(finish==4.){
        p.z+=uv.x*(.036+.037*uStorm)*sin(t*3.21-uv.x*8.);
        p.y+=uv.x*.036*cos(t*2.72-uv.x*7.41);
      }
      wp=(modelMatrix*vec4(p,1.)).xyz;
      n=normalize(mat3(modelMatrix)*normal);
      c=pigment;st=uv;data=vec3(finish,surface);
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
    fragmentShader:
      environment +
      riverLight +
      effectLight +
      optics +
      `
     uniform mat4 modelMatrix;
     uniform sampler2D uTimber,uGrain,uThread;
     varying vec3 wp,n,c;varying vec2 st;varying vec3 data;
     void main(){
       vec3 v=normalize(cameraPosition-wp);
       vec3 N=normalize(n);
       if(dot(v,N)<0.)N=-N;
       float shade=max(landShade(wp,N)*.84,boatShade(wp,N)*.926);
       float canvas=step(1.5,data.x);
       if(data.x>2.5&&data.x<4.5){
         vec3 geometric=normalize(cross(dFdx(wp),dFdy(wp)));
         N=normalize(mix(N,geometric,.42));
       }
       vec3 base=linearise(c);
       float ao=.43+.57*smoothstep(-.29,-.13,wp.y);
       float gn=fbm(st*21.);
       vec3 wood=texture2D(uTimber,st).rgb;
       float woven=texture2D(uThread,st*2.).a;
       float sunward=pow(sat(dot(-v,pos)),5.);
       base*=mix(.43+1.34*wood,vec3(.48+.71*woven),canvas);
       base*=.71+.48*gn;
       vec2 seam=abs(fract(st*vec2(6.,7.)+.5)-.5);
       if(data.x==3.){
         float stitched=(1.-smoothstep(.0,.034,min(seam.x,seam.y)))*.213;
         vec2 age=st*vec2(1.72,2.045);
         float aged=fbm(age*3.2);
         base*=1.152-stitched-.342*smoothstep(.38,.72,aged);
         vec2 disk=(st-vec2(.506,.489))*vec2(1.05,1.434);
         float rr=length(disk);
         float ink=1.-smoothstep(.008,.014,abs(rr-.206));
         ink+=1.-smoothstep(.002,.006,abs(rr-.234));
         float crest=smoothstep(.009,.032,disk.y+.071-.20*abs(disk.x));
         float line=abs(disk.y-.091+.893*abs(disk.x)+.017*sin(21.*disk.x));
         ink+=crest*(1.-smoothstep(.012,.023,line));
         ink+=smoothstep(.004,.056,-disk.y)*(1.-smoothstep(.009,.014,abs(disk.y+.105+.021*sin(disk.x*37.))))*(1.-smoothstep(.102,.139,abs(disk.x)));
         base*=mix(vec3(1.),vec3(.366,.154,.129),sat(ink)*(.5+.268*gn));
       }
       if(data.x<1.5&&data.z<.7)N=relief(N,wp,st,texture2D(uGrain,st).rg,.44);
       vec3 col=litSurface(wp,N,v,base,data.y,.74-.34*data.y,ao,shade,.066,0.);
       col+=base*direct*sunward*canvas*.35*(1.-.75*shade);
       vec3 lampPos=(modelMatrix*vec4(-1.695,.849,0.,1.)).xyz;
       col+=base*vec3(1.0,.42,.119)*(.011+.023*stars)/(.014+sq(distance(lampPos,wp)));
       col+=linearise(c)*data.z*(1.+stars*.52);
       gl_FragColor=vec4(air(col,wp),1.);
     }`
  })
}
function ship(variant) {
  const f = new Form(),
    r = rng(728 + variant * 36)
  const rig = (a, b, d = 0.008, c = rope) => f.rod(a, b, d, d, c, 5)
  const skin = (t, y, s) => {
    const k = 2 * t - 1,
      p = Math.pow(abs(k), 3.38)
    const breadth = (0.445 - 0.324 * p - 0.071 * t) * (0.5 + 0.53 * y)
    const x = 1.72 * k * (0.914 + 0.086 * y) + 0.051 * y
    return [x, -0.186 + y * 0.479 + p * (0.162 + 0.065 * t), breadth * s]
  }
  f.appearance(1)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const c = j === 3 ? 0x782814 : blend(pitch, pine, 0.27 + r() * 0.53)
      f.patch(22, 1, (u, v) => skin(u, (j + v) / 5, s), c, { uvScale: [2.3, 0.14] })
      f.tube(
        steps(22, (t) => skin(t, (j + 1) / 5, s)),
        0.01,
        pitch,
        5
      )
    }
    f.tube(
      steps(24, (t) => skin(t, 1, s)),
      0.032,
      cedar,
      6
    )
    f.tube(
      steps(24, (t) => skin(t, 0.817, s)),
      0.016,
      bronze,
      6
    )
    f.patch(22, 1, (u, v) => skin(u, 0, s * v), pitch)
    f.patch(22, 1, (u, v) => skin(u, 0.906, s * v), pitch)
    for (let j = 0; j <= 13; j++) {
      const t = 0.01 + (0.98 * j) / 13
      f.rod(skin(t, 0.35, s), skin(t, 1, s), 0.014, 0.011, woodTone(j), 5)
      if (j === 0 || j === 13) f.beam(skin(t, 1, s), add(skin(t, 1, s), [0, 0.137, 0]), 0.023, pine)
    }
  }
  function woodTone(i) {
    return i % 3 ? pine : bronze
  }
  for (let q of [0, 1]) {
    f.quad(skin(q, 0, -1), skin(q, 0, 1), skin(q, 1, 1), skin(q, 1, -1), pine)
    f.beam(skin(q, 1, -1), skin(q, 1, 1), 0.033, pitch)
  }
  for (let k = 0; k < 11; k++) {
    const shade = rgb(cedar, 0.728 + 0.272 * r())
    f.patch(
      28,
      3,
      (u, v) => {
        const p = skin(
          0.995 * u + 0.0025,
          0.934 + (v === 0 || v === 1 ? -0.009 : 0),
          (2 * (k + 0.023 + 0.955 * v)) / 11 - 1
        )
        return { p, c: rgb(shade, v === 0 || v === 1 ? 0.7 : 1) }
      },
      cedar,
      { uvScale: [1.643, 0.08], uvOrigin: [r(), r()] }
    )
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 14; i++) {
      const p = skin(0.022 + i * 0.073, 1, s)
      f.appearance(1, 0.54).ball(add(p, [0, 0.023, 0]), [0.011, 0.013, 0.011], bronze, 7, 4)
    }
  const bow = [1.53, 0.575, -0.124],
    stern = [-1.481, 0.521, -0.105]
  for (let peg of [bow, stern]) {
    const [x, y, z] = peg
    f.appearance(1)
    f.batten([x, 0.341, z], [x, y + 0.063, z], 0.032, pine, 0.032, 0.37)
    f.turn(
      peg,
      [
        [-0.026, 0.043],
        [-0.016, 0.057],
        [0.016, 0.057],
        [0.021, 0.039],
        [0.037, 0.041],
        [0.051, 0.061]
      ],
      bronze,
      10
    )
    for (let k = 0; k < 3; k++)
      f.turn(
        [x, y - 0.02 + 0.015 * k, z],
        [
          [0, 0.056],
          [0.006, 0.06],
          [0.012, 0.056]
        ],
        0x533c2a,
        10
      )
  }
  // Bamboo ribs and a weathered awning aft.
  const hood = (u, v) => {
    const a = (v - 0.5) * PI * 0.936
    return [-1.23 + u * 1.03, 0.289 + 0.413 * cos(a) + 0.016 * sin(PI * u * 5), 0.329 * sin(a)]
  }
  f.appearance(2).patch(29, 26, hood, variant ? 0x564a3d : 0x875129)
  f.appearance(1)
  for (let t of [0.0, 0.257, 0.519, 0.758, 1])
    f.tube(
      steps(14, (v) => hood(t, v)),
      0.024,
      pitch,
      5
    )
  for (let k = 0; k < 7; k++) {
    const a = (k / 6 - 0.5) * PI * 0.936
    f.tube(
      steps(26, (u) => add(hood(u, k / 6), [0, 0.01 * cos(a), 0.01 * sin(a)])),
      0.008,
      pitch,
      6
    )
  }
  cargo(f, variant)
  f.appearance(1)
  const cloth = variant === 1 ? 0xae6942 : variant === 2 ? 0x9e8266 : 0xd3b47e
  const mast = (v, x = 0.191, z = 0) => [x - 0.101 * v, 0.29 + v * 2.726, z]
  f.rod(mast(0), mast(1), 0.049, 0.021, pitch, 8)
  f.rod(mast(0.927), mast(0.987), 0.03, 0.028, bronze, 8)
  const panels = 7
  function sail(t, h) {
    const k = h * panels
    const lower = mix(-0.986, 0.775, t)
    const upper = mix(-0.77, 0.32, t)
    const x = mix(lower, upper, h) - 0.164 * sin(h * PI) * (1.22 - t)
    const y = mix(0.808 + 0.176 * t, 2.951 - 0.57 * t, h) + 0.054 * sin(h * PI) * t
    const z = 0.069 + 0.186 * sin(t * PI) * sin((0.08 + h * 0.82) * PI) + 0.068 * sin((k % 1) * PI)
    return [x, y, z]
  }
  for (let j = 0; j < panels; j++) {
    f.appearance(3)
    const col = rgb(cloth, 0.89 + 0.145 * r())
    f.patch(
      24,
      7,
      (t, v) => {
        const h = (j + v) / panels
        const p = sail(t, h)
        p[2] += 0.009 * sin(t * 61 + h * 8) * sin(PI * v)
        const shade = sin(PI * v) * 0.16 + 0.81 - 0.13 * (t === 0 || t === 1 ? 1 : 0)
        return { p, c: rgb(col, shade), uv: [t, h] }
      },
      col
    )
  }
  f.appearance(1)
  for (let j = 0; j <= panels; j++) {
    const h = j / panels,
      rad = j % panels ? 0.013 : 0.024
    f.tube(
      steps(14, (t) => sail(t, h)),
      rad,
      woodTone(j),
      5
    )
    if (j % 2 === 1 || j === 0) {
      rig(sail(0, h), stern, 0.006)
      if (j > 0) rig(sail(1, h), bow, 0.005)
    }
  }
  for (let a of [0, 1])
    f.tube(
      steps(35, (t) => sail(a, t)),
      0.011,
      pitch,
      5
    )
  rig(mast(1), bow, 0.009)
  rig(mast(0.96), stern, 0.008)
  f.appearance(4).patch(
    22,
    3,
    (u, v) => [
      0.098 - 0.526 * u,
      2.995 - 0.117 * v - 0.089 * u + 0.026 * sin(u * 10),
      u * 0.072 * sin(u * 6)
    ],
    0x972512
  )
  const weights = ferryman(f, variant)
  const geo = f.geometry()
  const attr = new Float32Array(geo.attributes.position.count)
  for (const key in weights) attr[key] = weights[key]
  geo.setAttribute('stroke', new T.BufferAttribute(attr, 1))
  return geo
}
export function shipping(ctx, parent = ctx.scene) {
  const mat = boatMaterial(ctx)
  const fleet = Array.from({ length: 3 }, (_, i) => new T.Mesh(ship(i), mat))
  ctx.ferry = fleet[0]
  ctx.ferry.layers.enable(skiffCaster)
  ctx.ferry.customDepthMaterial = shadowMaterial(mat)
  const tracks = fleet.map(() => new T.Vector4())
  const kinematics = fleet.map(() => new T.Vector4())
  ctx.u.uFleet = { value: tracks }
  ctx.u.uHeading = { value: kinematics }
  const layout = [
    [0.07, 12.48, 0.371, -0.311, 1.23],
    [2.898, 21.75, 0.312, 0.57, -1.885],
    [-0.52, 29.47, 0.316, 0.21, 1.31]
  ]
  for (const ship of fleet) {
    ship.name = '江帆'
    parent.add(ship)
    ship.layers.enable(2)
  }
  function update(t) {
    fleet.forEach((m, i) => {
      m.visible = parent.visible
      if (!m.visible) {
        tracks[i].z = 0
        return
      }
      const [x, d, size, b, a] = layout[i]
      const phase = i * 2.493 + t
      const u = x + a * sin(t * 0.055 + i * 0.825)
      const p = site(u, d + 0.365 * sin(t * 0.16 + 3 * i), -0.283)
      const [height, dx, dz] = hullWave(p[0], p[2], t, ctx.u.uStorm.value)
      p[1] += height
      m.scale.setScalar(size)
      m.position.set(...p)
      const az = -heading + b + 0.058 * sin(phase * 0.27) + (a < 0 ? PI : 0)
      m.rotation.set(
        0.011 * sin(phase * 1.38) - dx * sin(az) - dz * cos(az),
        az,
        0.008 * cos(phase * 1.74) + dx * cos(az) - dz * sin(az),
        'YXZ'
      )
      tracks[i].set(p[0], p[2], size, Math.sign(a))
      kinematics[i].set(cos(az), -sin(az), sin(az), cos(az))
    })
  }
  update(0)
  return update
}
