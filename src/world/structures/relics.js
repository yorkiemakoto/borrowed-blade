import * as T from 'three'
import { Form, steps } from '../../core/form.js'
import { TAU, PI, add, lerp, abs, sin, cos, rgb, polar } from '../../core/forge.js'
import { environment, shadows, effectLight, optics, lampLayout } from '../../render/light.js'
import { aura, shine } from '../../effects/magic.js'

const gold = 0xbc823f,
  gilt = 0xe7ad58,
  trim = 0x715035,
  patina = 0x314a46,
  iron = 0x352f28,
  roof = 0x2b3837,
  basalt = 0x53514b,
  granite = 0x787570,
  silk = 0x8f1f0e
const stone = 1,
  bronze = 2,
  flame = 3,
  tassel = 4
function material(ctx) {
  const a = ctx.library
  return new T.ShaderMaterial({
    uniforms: {
      ...ctx.u,
      uStone: { value: a.wornA },
      uStoneN: { value: a.wornN },
      uCopper: { value: a.bronzeA },
      uCopperN: { value: a.bronzeN }
    },
    side: T.DoubleSide,
    vertexShader: `
    attribute float finish;attribute vec3 pigment;attribute vec2 surface;
    varying vec3 wp,cl,n,c,data;
    varying vec2 st;
    void main(){
       vec4 p=vec4(position,1.);
       cl=position;
       n=normal;
       #ifdef USE_INSTANCING
         p=instanceMatrix*p;
         n=normalize(mat3(instanceMatrix)*n);
       #endif
       wp=(modelMatrix*p).xyz;
       n=normalize(mat3(modelMatrix)*n);
       c=pigment;data=vec3(finish,surface);st=uv;
       gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
    fragmentShader:
      environment +
      shadows +
      effectLight +
      optics +
      `
    varying vec3 wp,cl,n,c,data;
    varying vec2 st;
    uniform sampler2D uStone,uStoneN,uCopper,uCopperN,uTimber,uGrain,uThread;
    void main(){
      vec3 v=normalize(cameraPosition-wp),N=safeUnit(n);
      if(dot(N,v)<0.)N=-N;
      float material=data.x,metal=data.y;
      vec2 w=(cl.xy+vec2(.419,-.796)*cl.z)*2.146;
      vec3 base=c;
      float q=fbm(w*4.);
      vec3 moss=vec3(.107,.182,.122);
      float rough=.49;
      float age=fbm(w*vec2(23.,6.7)+.48*q);
      vec3 shadowN=N;
      if(material<.5){
        base*=texture2D(uTimber,w*.65).rgb*1.64+.43;
        N=relief(N,wp,w,texture2D(uGrain,w*.65).rg,.86);
      }else if(material<1.5){
        vec3 stone=texture2D(uStone,w*.57).rgb;
        float stain=smoothstep(.54,.81,q*.60+age*.34+.28*N.y);
        base*=.32+stone*1.26;
        base=mix(base,moss*(.62+age*.86),stain*.63);
        N=relief(N,wp,w,texture2D(uStoneN,w*.57).rg,1.13);
        rough=.68;
      }else if(material<2.5){
        vec3 grain=texture2D(uCopper,w*.82).rgb;
        vec3 nm=texture2D(uCopperN,w*.82).rgb;
        float dye=smoothstep(.49,.81,.49*q+.32*age+.34*grain.r);
        base*=.671+grain*.981;
        base=mix(base,vec3(.131,.283,.238),dye*.59);
        metal*=.97-.61*dye;
        rough=.198+.245*nm.b+.16*dye+.083*(age-.37);
        N=relief(N,wp,w,nm.rg,.61);
      }else if(material<3.5){
        float flick=.054*sin(uTime*8.18+cl.z)+.042*sin(15.*uTime+wp.x);
        vec2 q=st*2.-1.;
        float paper=texture2D(uThread,st*vec2(.52,1.33)).r;
        float band=.89+.091*cos(q.y*39.);
        float center=exp(-dot(q*vec2(.57,1.71),q*vec2(.57,1.71)));
        vec3 c=mix(vec3(1.,.146,.022),vec3(1.,.598,.165),center*.93);
        c*=(.73+3.6*center+flick)*(.834+paper*.37)*band;
        gl_FragColor=vec4(air(c*(1.+stars*.32+uStorm*.17),wp),1.);return;
      }else{
        rough=.74;base*=.67+.58*age;
      }
      float frost=smoothstep(.55,.97,N.y*.62+age*.28+q*.21)*stars;
      base=mix(base,vec3(.69,.74,.76),frost);
      base*=.804+q*.34-uStorm*.079;
      float ao=.53+.44*smoothstep(-.02,.096,wp.y);
      vec3 color=linearise(base);
      vec3 col=litSurface(wp,N,v,color,metal,max(.128,rough-.179*uStorm),ao,
           occlusion(wp,shadowN),.109,.291);
      col+=color*data.z;
      gl_FragColor=vec4(air(col,wp),1.);
    }`
  })
}
// An oil lamp in a pierced six-sided bronze housing. The cutouts are actual
// gaps; the curved paper lining is set back from the mullions.
function brazier() {
  const f = new Form(),
    origin = [0, 0, 0]
  const sides = 6,
    theta = TAU / sides
  const rim = (q, c = gold, n = 18, flat = false) => f.turn(origin, q, c, n, 0.21, flat)
  const pot = (r, y, col, thick = 0.006, n = 24) => {
    f.tube(
      steps(n, (t) => polar(TAU * t, r, y)),
      thick,
      col,
      5,
      { closed: true }
    )
  }
  f.appearance(stone)
  rim(
    [
      [-0.015, 0.279],
      [0.034, 0.281],
      [0.048, 0.266],
      [0.058, 0.266],
      [0.077, 0.217],
      [0.086, 0.21],
      [0.094, 0.176]
    ],
    basalt,
    12,
    true
  )
  rim(
    [
      [0.091, 0.176],
      [0.11, 0.168],
      [0.144, 0.127],
      [0.184, 0.119],
      [0.208, 0.128],
      [0.237, 0.194],
      [0.246, 0.197]
    ],
    granite,
    12,
    true
  )
  f.appearance(bronze, 0.72)
  rim(
    [
      [0.058, 0.242],
      [0.069, 0.245],
      [0.073, 0.227],
      [0.073, 0.203]
    ],
    trim,
    12,
    true
  )
  rim(
    [
      [0.095, 0.172],
      [0.111, 0.179],
      [0.118, 0.157]
    ],
    gold,
    12,
    true
  )
  rim(
    [
      [0.222, 0.145],
      [0.234, 0.193],
      [0.249, 0.218],
      [0.257, 0.216],
      [0.271, 0.198]
    ],
    trim,
    12,
    true
  )
  rim(
    [
      [0.271, 0.198],
      [0.282, 0.182],
      [0.283, 0.128],
      [0.303, 0.124]
    ],
    patina
  )
  pot(0.174, 0.278, gilt, 0.006)
  rim(
    [
      [0.289, 0.117],
      [0.318, 0.172],
      [0.331, 0.181],
      [0.352, 0.159],
      [0.353, 0.008]
    ],
    iron,
    12,
    true
  )
  pot(0.173, 0.34, gold, 0.004)
  // Raised lotus petals curling away from the lower bowl.
  for (let i = 0; i < 12; i++) {
    let a = 0.21 + (i * TAU) / 12
    f.patch(
      6,
      5,
      (u, v) => {
        const k = 2 * u - 1
        const t = a + k * 0.27 * (0.163 + 0.837 * sin(PI * v) ** 0.59)
        const shell = 0.121 + v * 0.062 + 0.016 * sin(PI * v) + 0.012 * (1 - abs(k))
        return { p: polar(t, shell, 0.273 + 0.071 * v), c: rgb(i % 2 === 1 ? gold : trim, 1 - 0.58 * abs(k)) }
      },
      gold
    )
    f.ball(polar(a, 0.1215, 0.181), [0.013, 0.025, 0.013], gold, 7, 5)
  }
  for (let j = 0; j < sides; j++) {
    const a = j * theta + 0.21
    const point = (x, y, d = 0.16) => lerp(polar(a, d, y), polar(a + theta, d, y), x)
    const strut = (a, b, r = 0.003, c = gold, n = 5) => f.rod(a, b, r, r, c, n)
    f.appearance(flame)
    f.patch(6, 3, (u, v) => point(u, 0.359 + 0.287 * v, 0.147 + 0.006 * sin(u * PI)), 0xffb353)
    f.appearance(bronze, 0.74)
    f.rod(point(0, 0.35), point(0, 0.646), 0.016, 0.014, iron, 8)
    for (let h of [0.365, 0.409, 0.589, 0.622])
      f.rod(point(0, h), point(0, h + 0.008), 0.0155, 0.0155, gold, 7)
    for (let h of [0.359, 0.643]) {
      f.beam(point(0, h), point(1, h), 0.012, trim, 0.017)
    }
    for (let x of [0.167, 0.836]) strut(point(x, 0.366), point(x, 0.64), 0.004, gold)
    // Bent geometric fretwork, around a circular window.
    for (let s of [-1, 1]) {
      const curve = (x, y) => point(x, 0.5 + y * s, 0.163)
      for (let x of [0, 1]) {
        const left = x === 0 ? 0.347 : 0.653
        const points = [
          curve(x, 0.095),
          curve(left, 0.095),
          curve(left, 0.128),
          curve(0.5, 0.128),
          curve(0.5, 0.074)
        ]
        f.tube(points, 0.004, trim, 5)
      }
      const bow = steps(11, (t) => curve(0.5 + 0.379 * cos(PI * t), 0.072 * sin(PI * t)))
      f.tube(bow, 0.0038, gold, 5)
    }
    const shape = (u, v, h = 0) => {
      const k = abs(u * 2 - 1)
      const rise = 0.079 * k ** 3.72 * v ** 2.4
      return point(
        u,
        0.818 - 0.147 * (1 - (1 - v) ** 2.4) + rise + h,
        0.036 + 0.249 * v + 0.031 * k ** 3.13 * v
      )
    }
    f.appearance(bronze, 0.52)
    f.patch(
      18,
      8,
      (u, v) => ({ p: shape(u, v, (0.0021 + 0.002 * cos(u * 18 * PI)) * v), c: rgb(roof, 0.63 + 0.49 * v) }),
      roof
    )
    f.patch(13, 2, (u, v) => shape(u, 1, -v * 0.026), patina)
    f.patch(12, 4, (u, v) => shape(u, 0.34 + 0.66 * v, -0.024), iron)
    f.tube(
      steps(15, (u) => shape(u, 1, -0.019)),
      0.0047,
      gold,
      6
    )
    f.tube(
      [...steps(11, (v) => shape(0, v, 0.011)), point(0, 0.793, 0.332), point(0, 0.812, 0.326)],
      [0.009, 0.012, 0.015, 0.005],
      trim,
      7
    )
    for (let j = 1; j < 7; j++) {
      f.tube(
        steps(6, (v) => shape(j / 7, v, 0.004)),
        0.0038,
        patina,
        4
      )
    }
    const end = shape(0, 0.84, -0.018)
    const hook = (h) => add(end, [0, h, 0])
    strut(end, hook(-0.066), 0.0028, trim)
    f.turn(
      end,
      [
        [-0.061, 0.006],
        [-0.077, 0.016],
        [-0.091, 0.019],
        [-0.104, 0.026],
        [-0.109, 0.026],
        [-0.108, 0.009]
      ],
      gold,
      8
    )
    f.ball(hook(-0.113), 0.007, gilt, 6, 4)
    f.appearance(tassel)
    f.rod(hook(-0.117), hook(-0.189), 0.004, 0.012, silk, 7)
  }
  f.appearance(bronze, 0.74)
  rim(
    [
      [0.756, 0.083],
      [0.801, 0.074],
      [0.821, 0.061],
      [0.825, 0.066],
      [0.836, 0.047],
      [0.853, 0.027],
      [0.864, 0.047],
      [0.883, 0.044],
      [0.899, 0.019],
      [0.921, 0.0015]
    ],
    trim,
    16
  )
  pot(0.061, 0.826, gold, 0.006, 16)
  f.ball([0, 0.871, 0], [0.043, 0.036, 0.043], gold, 12, 7)
  return f.geometry()
}
export function votives(ctx) {
  const obj = new T.Object3D()
  const lamps = new T.InstancedMesh(brazier(), material(ctx), lampLayout.length)
  lamps.layers.enable(1)
  lamps.layers.enable(2)
  lamps.name = '莲灯'
  ctx.scene.add(lamps)
  const lights = lampLayout.map(([x, z, s], i) => {
    obj.position.set(x, 0.005, z)
    obj.rotation.y = 0.42 * i + 0.288
    obj.scale.setScalar(s)
    obj.updateMatrix()
    lamps.setMatrixAt(i, obj.matrix)
    const q = aura(ctx.scene, 0xff8024, 0.865 * s, 0.69)
    q.position.set(x - 0.081 * s, 0.512 * s, z + 0.146 * s)
    q.layers.enable(2)
    return q
  })
  return (t) => {
    const lum = 0.33 + 0.33 * ctx.u.stars.value + 0.23 * ctx.u.uStorm.value
    lights.forEach((q, j) => shine(q, null, lum * (0.98 + 0.081 * sin(t * 5 + j) + 0.051 * cos(t * 12 + j))))
  }
}
