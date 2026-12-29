import * as T from 'three'
import { Form, steps } from '../core/form.js'
import { cos, sin, PI, TAU, clamp, mix, expo, group, vec } from '../core/forge.js'
import { environment, effectLight, optics } from '../render/light.js'
import { jade, golden, flame } from './magic.js'

// A perforated jade disc. The casting is modelled in the XY plane with the
// stone's grain in the same frame. The three rotating pieces share a shader.
const bronze = 0x834622,
  brass = 0xd8a355,
  gilt = 0xffe198,
  ink = 0x24202a
const metal = 0,
  stone = 1,
  inlay = 2
const at = (a, r, z = 0) => [r * cos(a), r * sin(a), z]
const radial = (a, x, y, z = 0) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a), z]
const loop = (f, r, z, w, c, n = 128) =>
  f.tube(
    steps(n, (t) => at(TAU * t, r, z)),
    w,
    c,
    7,
    { closed: true }
  )
const cove = (f, a, r, z, width, w, c, n = 14) =>
  f.tube(
    steps(n, (t) => at(a + width * (2 * t - 1), r, z)),
    w,
    c,
    6
  )
function shell(f, a, width, profile, c, n = 22) {
  for (let j = 1; j < profile.length; j++) {
    const [r, z, tint = c] = profile[j - 1],
      [R, Z] = profile[j]
    f.patch(n, 1, (u, v) => at(a + (u * 2 - 1) * width, mix(r, R, v), mix(z, Z, v)), tint)
  }
  for (let s of [-1, 1]) {
    const end = a + s * width,
      mid = at(end, (profile[0][0] + profile[profile.length >> 1][0]) * 0.5)
    for (let j = 1; j < profile.length; j++) {
      const [r, z] = profile[j - 1],
        [R, Z] = profile[j]
      f.tri(at(end, r, z), at(end, R, Z), mid, c)
    }
  }
}
function lozenge(f, a, r, z, h, w, b, c) {
  const p = radial(a, r, 0, z + b),
    q = radial(a, r, 0, z - b)
  const corners = [
    [-h, 0],
    [0, w],
    [h, 0],
    [0, -w]
  ].map(([s, t]) => radial(a, r + s, t, z))
  for (let k = 0; k < 4; k++) {
    const x = corners[k],
      y = corners[(k + 1) % 4]
    f.tri(x, y, p, c)
    f.tri(y, x, q, c)
  }
}
function disc() {
  const f = new Form()
  const cut = [
    [0.299, -0.008],
    [0.304, -0.014],
    [0.328, -0.016],
    [0.337, -0.012],
    [0.341, -0.007],
    [0.341, 0.007],
    [0.337, 0.012],
    [0.328, 0.016],
    [0.304, 0.014],
    [0.299, 0.008],
    [0.299, -0.008]
  ]
  for (let j = 0; j < 8; j++) {
    const theta = (j * TAU) / 8
    f.appearance(stone, 0.17, 0.31)
    shell(f, theta, 0.345, cut, 0xedfff4)
    f.appearance(metal, 0.896, 0.068)
    for (let s of [-1, 1]) {
      // Closed gilt necks support the ends of each separate piece.
      const a = theta + 0.332 * s
      shell(
        f,
        a,
        0.019,
        cut.map(([r, z]) => [0.32 + (r - 0.32) * 1.19, 1.184 * z]),
        brass,
        3
      )
      cove(f, theta, 0.332, 0.0155 * s, 0.301, 0.0018, gilt)
      cove(f, theta, 0.306, 0.014 * s, 0.301, 0.00147, gilt)
      const b = theta + PI / 8
      const p = (x, y, h) => radial(b, x, y, h * s)
      f.appearance(metal, 0.853, 0.091)
      lozenge(f, b, 0.321, 0.013 * s, 0.053, 0.029, 0.012, bronze)
      f.tube(
        [
          p(0.376, 0, 0.015),
          p(0.33, 0.033, 0.016),
          p(0.273, 0, 0.017),
          p(0.33, -0.033, 0.016),
          p(0.376, 0, 0.015)
        ],
        0.004,
        brass,
        6
      )
      for (const dir of [-1, 1]) {
        const q = (x, y, h) => p(x, y * dir, h)
        const scroll = [
          q(0.361, 0, 0.017),
          q(0.335, 0.033, 0.014),
          q(0.32, 0.068, 0.018),
          q(0.316, 0.051, 0.018),
          q(0.322, 0.054, 0.019)
        ]
        f.stroke(scroll, [0.0011, 0.0045, 0.0026, 0.0024, 0.001], gilt, 5, 4)
      }
      f.appearance(stone, 0.12, 0.921)
      lozenge(f, b, 0.322, 0.026 * s, 0.029, 0.014, 0.0078, gilt)
    }
    f.appearance(inlay, 0.12, 0.93)
    cove(f, theta, 0.348, 0, 0.317, 0.0026, gilt)
    f.appearance(metal, 0.87, 0.08)
    for (let h = -3; h <= 3; h++) {
      for (let s of [-1, 1]) {
        const a = theta + 0.062 * h
        f.rod(at(a, 0.31, s * 0.015), at(a, 0.329, s * 0.0165), 0.0014, 0.0011, gilt, 4)
      }
    }
  }
  f.appearance(metal, 0.953, 0.102)
  loop(f, 0.293, 0, 0.0044, brass)
  return f.geometry()
}
function register() {
  const f = new Form()
  const order = [7, 3, 5, 1, 0, 4, 2, 6]
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4 + PI * 0.5
    for (let j = 0; j < 3; j++) {
      const r = 0.24 + 0.0138 * j
      const strokes =
        (order[k] >> j) & 1
          ? [[-0.036, 0.036]]
          : [
              [-0.036, -0.007],
              [0.007, 0.036]
            ]
      for (const [x, y] of strokes) {
        f.appearance(metal, 0.68, 0.16)
        f.batten(radial(a, r, x, 0), radial(a, r, y, 0), 0.0047, brass, 0.0045, 0.29, [0, 0, 1])
        f.appearance(inlay, 0.39, 0.83)
        for (const s of [-1, 1])
          f.batten(
            radial(a, r, x, 0.0047 * s),
            radial(a, r, y, 0.0047 * s),
            0.00047,
            gilt,
            0.0024,
            0.35,
            [0, 0, 1]
          )
      }
    }
    const b = a + PI / 8
    f.appearance(metal, 0.807, 0.068)
    lozenge(f, b, 0.252, 0, 0.043, 0.013, 0.009, brass)
    f.appearance(stone, 0.088, 0.51)
    f.ball(at(b, 0.253), 0.0086, ink, 9, 6)
    for (const d of [-1, 1]) {
      const p = (x, y, h) => radial(b, x, y * d, h)
      f.appearance(metal, 0.92, 0.107)
      f.stroke(
        [p(0.214, 0, 0.0), p(0.239, 0.015, 0.003), p(0.257, 0.039, 0), p(0.252, 0.027, -0.002)],
        [0.001, 0.0035, 0.0024, 0.00063],
        gilt,
        5,
        4
      )
    }
    f.appearance(inlay, 0.03, 0.89)
    cove(f, a, 0.281, 0, 0.252, 0.00192, gilt)
  }
  return f.geometry()
}
function crown() {
  const f = new Form()
  for (let j = 0; j < 8; j++) {
    const a = (j * TAU) / 8
    f.appearance(metal, 0.846, 0.121)
    const r = j % 2 ? 0.39 : 0.426
    for (const s of [-1, 1]) {
      const p = (x, y, z) => radial(a, x, y * s, z)
      f.stroke(
        [p(0.355, 0.085, 0.0), p(0.368, 0.032, 0.019), p(r - 0.017, 0.008, 0.014), p(r + 0.019, 0, 0.004)],
        [0.00081, 0.0046, 0.0034, 0.00047],
        gilt,
        6,
        4
      )
    }
    f.appearance(stone, 0.003, 1.1)
    lozenge(f, a, 0.374, 0.007, r - 0.371, 0.0107, 0.008, gilt)
    f.appearance(inlay, 0.02, 1.48)
    for (let k = -2; k <= 2; k++)
      if (k) {
        const b = a + 0.098 * k
        lozenge(f, b, 0.376, 0, k % 2 ? 0.0098 : 0.005, 0.0034, 0.004, gilt)
      }
  }
  return f.geometry()
}
let cached = null
export function sealGeometry() {
  return (cached ??= [disc(), register(), crown()])
}
const carving =
  environment +
  effectLight +
  optics +
  `
 uniform sampler2D etch,patina;
 uniform vec3 pulse;
 uniform float phase,locked;
 varying vec3 wP,wN,local,dye,finishData,innerEye;
 void main(){
   vec3 v=safeUnit(cameraPosition-wP);
   vec3 N=safeUnit(wN);
   if(dot(N,v)<0.)N=-N;
   float kind=finishData.x;
   float metal=finishData.y;
   float lum=finishData.z;
   vec2 st=(local.xy+local.z*vec2(.891,-.326))*6.39;
   vec3 raw=texture2D(patina,st).rgb;
   vec2 height=texture2D(etch,st).rg;
   vec3 embossed=relief(N,wP,st,height,.619);
   N=safeUnit(mix(N,embossed,(1.-step(.5,kind))*.697));
   float r=length(local.xy);
   float angle=atan(local.y,local.x);
   vec3 c;
   float cloud=fbm(local.xy*42.16+local.zx*15.39);
   float band=fbm(local.xy*128.+cloud*4.36);
   float vein=exp2(-abs(band-.449)*15.);
   float inner=sat(.41+1.39*(.32-r));
   float light=.5+.5*cos(4.*angle+phase*2.);
   float flow=pow(light,5.)*(.69+locked);
   float path=smoothstep(.32,.71,cloud*.47+band*.53);
   vec3 glass=mix(pulse*pulse*.19,pulse*.73,path);
   vec3 base=mix(linearise(dye),glass,step(.5,kind));
   float nv=sat(dot(N,v));
   float edge=pow(1.-nv,3.);
   vec3 refl=reflect(-v,N);
   float spec=pow(sat(dot(refl,normalize(vec3(-.45,.79,.46)))),41.);
   float line=exp(-abs(refl.y-.32)*21.);
   float rough=.146+.093*band;
   float dispersion=min(.19,.095*(dot(dFdx(N),dFdx(N))+dot(dFdy(N),dFdy(N))));
   rough=sqrt(rough*rough+dispersion);
   c=litSurface(wP,N,v,base,metal,rough,.98,0.,0.,.12);
   vec3 sheen=mix(vec3(1.,.92,.81),base,metal*.59);
   c+=sheen*(line*.39+spec*1.33)*(.81-.96*dispersion);
   if(kind<.5){
      float patinated=smoothstep(.171,.616,raw.g);
      float streak=exp2(-abs(refl.z-.11)*7.1)+.66*exp2(-abs(refl.x-.7)*12.3);
      c*=mix(vec3(.412,.239,.079),vec3(.946,.842,.601),patinated);
      c+=base*(lum+.081+edge*.158+.67*streak);
      c+=pulse*(.026+.093*flow)*inner;
   }else if(kind<1.5){
      vec3 inside=normalize(innerEye);
      vec2 drift=inside.xy*.66;
      vec2 deep=local.xy*66.-1.3*drift;
      float veins=fbm(deep+vec2(4.99,2.74)*cloud);
      float bloom=fbm(deep*1.644-drift+vec2(1.11,.045)*veins);
      float angleBand=abs(.617*veins+.383*bloom-.481);
      float haze=smoothstep(.103,.37,path*band);
      float fibres=exp2(-angleBand*37.);
      float crust=pow(1.-sat(abs(local.z)*61.),2.);
      float field=1.-smoothstep(.0,.016,abs(r-.319));
      vec3 deepGreen=mix(pulse*pulse*vec3(.164,.107,.195),pulse*(.33+.51*veins),haze);
      vec3 lamp=deepGreen*(.36+flow+.213*locked+crust*.477);
      vec3 transmit=mix(deepGreen,mix(pulse,vec3(1.),.27),fibres*.243+.044);
      c=c*.216+lamp*.46+transmit*(lum+.064*vein)*(.79+field*.41+edge*.79);
      c+=pulse*(.028*locked+.078*flow+crust*.084);
      c+=sheen*(line*.417+spec*1.168+edge*.196);
      c+=.126*pulse*smoothstep(.57,.89,cloud);
   }else{
      c=pulse*lum*(.419+.419*flow+locked*.313)+dye*.073;
   }
   gl_FragColor=vec4(air(c,wP),1.);
 }
`
function gemMaterial(u) {
  return new T.ShaderMaterial({
    uniforms: u,
    side: T.DoubleSide,
    vertexShader: `
     attribute vec3 pigment;
     attribute vec2 surface;
     attribute float finish;
     varying vec3 wP,wN,local,dye,finishData,innerEye;
     void main(){
       local=position;dye=pigment;finishData=vec3(finish,surface);
       vec4 w=modelMatrix*vec4(position,1.);
       wN=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
       wP=w.xyz;
       innerEye=(vec4(cameraPosition-wP,0.)*modelMatrix).xyz;
       gl_Position=projectionMatrix*viewMatrix*w;
     }`,
    fragmentShader: carving
  })
}
// Three interleaved currents trace a closed path on either face of the
// stone. Every line is at a different depth in the water reflection.
function currents(parent, u) {
  const mesh = new T.BufferGeometry(),
    p = [],
    indices = []
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i <= 144; i++) {
      let k = p.length / 3
      p.push(i / 144, -1, j, i / 144, 1, j)
      if (i < 144) indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  mesh.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  mesh.setIndex(indices)
  const material = new T.ShaderMaterial({
    uniforms: u,
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
    vertexShader: `
   uniform float phase,locked;
   varying vec3 ribbon;
   void main(){
     float a=6.2831853*position.x;
     float j=position.z;
     float t=phase*(j<1.?-.91:1.23);
     float h=a+t+2.387*j;
     float width=j<.5?.106:.046;
     float r=j<.5?.322+.013*cos(h*4.):j<1.5?.389+.027*cos(h*3.):.23-.024*sin(h*4.);
     float z=(j<.5?.028:.046)*sin(h*3.)+.011*cos(h*5.);
     r+=position.y*width;
     vec3 p=vec3(vec2(cos(a),sin(a))*r,z);
     ribbon=vec3(h,position.y,j);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
    fragmentShader: `
   varying vec3 ribbon;
   uniform float phase,locked;
   uniform vec3 pulse;
   void main(){
     float a=ribbon.x,j=ribbon.z;
     float rise=.5+.5*cos(3.*a-phase*.91);
     float q=abs(ribbon.y);
     float w=max(fwidth(ribbon.y)*.86,.012);
     float thin=1.-smoothstep(.018,.034+w,q);
     float ray=thin*(.41+1.04*rise)*min(1.,.073/w);
     float fall=pow(1.-min(1.,q),3.81);
     float trail=.54*fall+ray;
     float gain=j<.5?.267+.127*rise:j<1.5?.074+.594*rise*rise:.036+.284*rise;
     vec3 c=pulse*trail*gain*(.73+.63*locked);
     gl_FragColor=vec4(c,1.);
   }`
  })
  const m = new T.Mesh(mesh, material)
  m.frustumCulled = false
  m.renderOrder = 4
  parent.add(m)
}
const front = new T.Vector3(0, 0, 1)
export function seal(ctx, wrist, enemy = false) {
  const root = group(ctx.scene),
    n = new T.Vector3(),
    tone = vec(enemy ? flame : jade)
  const data = {
    ...ctx.u,
    etch: ctx.actor.uniforms.uTarnish,
    patina: ctx.actor.uniforms.uCopper,
    pulse: { value: tone },
    phase: { value: 0 },
    locked: { value: 0 }
  }
  const mat = gemMaterial(data)
  const [ring, symbols, prongs] = sealGeometry().map((geo) => {
    const m = new T.Mesh(geo, mat)
    root.add(m)
    return m
  })
  currents(root, data)
  root.name = enemy ? '回锋印' : '承剑璧'
  root.traverse((node) => node.layers.enable(2))
  root.visible = false
  let open = 0,
    spin = 0,
    engaged = 0,
    flash = 0,
    previous = 0
  const gold = vec(golden),
    green = vec(jade)
  const finish = (position, t, dt, held, locked, perfect, reduced, count = 0) => {
    const drive = locked || held
    open += ((drive ? 1 : 0) - open) * expo(drive ? 22 : 18, dt)
    root.visible = open > 0.059
    if (!root.visible) return
    engaged += ((locked ? 1 : 0) - engaged) * expo(17, dt)
    if (locked && count > previous) flash = 1
    previous = locked ? count : 0
    flash *= Math.exp(-dt * 9.1)
    if (!enemy) tone.copy(green).lerp(gold, perfect && locked ? 1 : 0)
    if (!reduced) spin += dt * (0.287 + engaged * 0.47 + flash * 0.947)
    data.phase.value = spin * 3.61
    data.locked.value = engaged + flash * 0.64
    root.position.copy(position)
    const e = wrist().matrixWorld.elements
    const s = enemy ? 1 : -1
    n.set(s * 0.92 - e[8] * 0.08, clamp(-e[9] * 0.693, -0.38, 0.38), clamp(-e[10], 0.223, 0.439))
    root.quaternion.setFromUnitVectors(front, n.normalize())
    const surge = 0.145 * engaged + 0.084 * flash
    root.scale.setScalar(open * (0.934 + surge) * (enemy ? 0.913 : 1))
    ring.rotation.z = spin - 0.639 * (1 - open)
    symbols.rotation.z = -spin * 1.19 + 0.595 * (1 - open)
    symbols.position.z = 0.037 + 0.024 * engaged
    prongs.rotation.z = spin * 0.219 - 0.127 * (1 - open)
    prongs.scale.setScalar(1 + engaged * 0.04 + flash * 0.077)
    prongs.position.z = -0.045 - 0.021 * engaged
  }
  finish.root = root
  finish.clear = () => {
    root.visible = false
    open = 0
    engaged = 0
    previous = 0
    flash = 0
  }
  return finish
}
