import * as T from 'three'
import { Form, steps } from '../../core/form.js'
import { rng, PI, TAU, sin, cos, polar, clamp, lerp, layer } from '../../core/forge.js'
import { site } from '../terrain.js'

// A thin paper skin, an open bamboo mouth, two wires and a floating wick.
// The flame and the paper share the same low-frequency flutter.
function paper() {
  const f = new Form(),
    ink = 0x743327,
    red = 0xf48e50
  const shape = (u, v) => {
    const a = TAU * u
    const k = (0.952 + 0.048 * cos(4 * a)) * (1 - 0.027 * Math.pow(Math.abs(cos(a * 4)), 8))
    const h = 0.482 * v
    const width = 0.107 + 0.064 * sin(PI * 0.752 * v) + 0.017 * v - 0.044 * v ** 18
    return polar(a, width * k + 0.00112 * sin(14.2 * a + v * 4), h)
  }
  f.appearance(1)
  f.patch(32, 12, shape, red, { wrap: true })
  f.patch(32, 2, (u, v) => lerp(shape(u, 1), [0, 0.502, 0], v), 0xb5221b, { wrap: true })
  f.appearance(2)
  for (let i = 0; i < 2; i++) {
    const a = i * PI * 0.5
    f.tube([polar(a, 0.104, 0.001), [0, 0.024, 0], polar(a + PI, 0.104, 0.001)], 0.00196, ink, 5)
  }
  for (let h of [0, 0.012])
    f.tube(
      steps(24, (u) => polar(TAU * u, 0.107, h)),
      0.004,
      ink,
      6,
      { closed: true }
    )
  f.rod([0, 0.002, 0], [0, 0.026, 0], 0.024, 0.033, ink, 9, true)
  f.appearance(3)
  f.turn(
    [0, 0.026, 0],
    [
      [0, 0.015],
      [0.024, 0.027],
      [0.048, 0.016],
      [0.102, 0.0]
    ],
    0xffeb96,
    8
  )
  return f.geometry()
}
const bodyVertex = `
 attribute float finish;
 varying vec3 loc,wp,tone;
 varying vec2 st;
 varying float kind;
 void main(){
   loc=position;st=uv;kind=finish;
   tone=instanceColor;
   vec4 p=instanceMatrix*vec4(position,1.);
   wp=p.xyz;
   gl_Position=projectionMatrix*viewMatrix*p;
 }`
const bodyFragment = `
 varying vec3 loc,wp,tone;
 varying vec2 st;
 varying float kind;
 uniform float uTime;
 uniform sampler2D uThread;
 float seam(float x,float thickness){
   float fw=min(.5,fwidth(x));
   return (1.-smoothstep(thickness-.5*fw,thickness+.5*fw+.001,abs(fract(x+.5)-.5)))*(1.-fw);
 }
 void main(){
   float y=loc.y*2.;
   float r=length(loc.xz);
   vec3 c;
   if(kind<1.5){
     float side=seam(st.x*8.,.035);
     float rib=seam(y*7.,.023);
     float band=1.-smoothstep(.038,.045,min(.94-y,y));
     float fibre=texture2D(uThread,st*vec2(2.,1.)).a;
     float sun=exp(-5.*abs(y-.216));
     float wick=exp(-8.*abs(y-.12));
     float spread=.71+.31*sin(12.56*st.x+.64);
     vec3 orange=mix(vec3(2.14,.295,.047),vec3(.743,.066,.029),y);
     vec3 light=vec3(2.39,1.21,.211)*sun+vec3(1.12,.78,.471)*wick;
     c=(orange+light)*(.741+.61*fibre)*(.76+.32*spread)*(.96-.54*side-.336*rib-.32*band);
     c*=.908+.085*sin(9.*uTime+wp.x*13.);
     c*=tone;
   }else if(kind<2.5)c=vec3(.427,.114,.023);
   else c=vec3(4.2,2.28,.684);
   float haze=smoothstep(12.,48.,distance(wp,cameraPosition));
   gl_FragColor=vec4(mix(c,vec3(.166,.178,.243),haze*.59),1.);
 }`
const haloVertex = `
 varying vec2 st;
 varying float heat;
 void main(){
   vec4 p=instanceMatrix*vec4(0.,.126,0.,1.);
   float r=length(instanceMatrix[0].xyz);
   vec4 mv=viewMatrix*p;
   mv.xy+=position.xy*r*1.646;
   st=uv;
   heat=1.-smoothstep(21.,51.,-mv.z)*.847;
   gl_Position=projectionMatrix*mv;
 }`
const haloFragment = `
 varying vec2 st;
 varying float heat;
 void main(){
   vec2 v=st*2.-1.;
   float g=exp(-dot(v,v)*4.);
   gl_FragColor=vec4(vec3(1.,.296,.048)*g*heat*(.142+.246*g),1.);
 }`
export function lanterns(ctx) {
  const r = rng(272139),
    parts = [],
    field = new T.Group()
  const clusters = [
    [1.62, 14.82, 0.704, 0.093],
    [-0.514, 17.77, 0.621, 0.327],
    [1.12, 22.44, 0.756, 0.48],
    [2.65, 26.14, 0.655, 0.732],
    [1.315, 34.48, 0.56, 0.164],
    [-1.71, 29.68, 0.675, 0.61],
    [3.42, 31.13, 0.698, 0.414],
    [3.831, 35.825, 0.497, 0.283],
    [-2.16, 27.12, 0.467, 0.369],
    [0.84, 19.61, 0.461, 0.236],
    [-0.163, 33.014, 0.572, 0.507],
    [1.123, 35.34, 0.464, 0.673],
    [-0.996, 36.82, 0.587, 0.863],
    [2.148, 26.25, 0.412, 0.862],
    [2.274, 23.814, 0.559, 0.094]
  ]
  field.name = '放灯'
  ctx.scene.add(field)
  const n = clusters.length
  const lamps = new T.InstancedMesh(
    paper(),
    new T.ShaderMaterial({
      uniforms: ctx.u,
      side: T.DoubleSide,
      vertexShader: bodyVertex,
      fragmentShader: bodyFragment
    }),
    n
  )
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: haloVertex,
      fragmentShader: haloFragment
    }),
    n
  )
  lamps.name = '星灯'
  glow.name = '灯晕'
  glow.renderOrder = 6
  lamps.frustumCulled = glow.frustumCulled = false
  glow.instanceMatrix = lamps.instanceMatrix
  lamps.instanceMatrix.setUsage(T.DynamicDrawUsage)
  field.add(lamps, glow)
  layer(field, 2)
  for (let i = 0; i < n; i++) {
    const [x, d, s, phase] = clusters[i]
    const height = 3.33 + 0.083 * d + 3.61 * r()
    const speed = 0.116 + 0.141 * r()
    lamps.setColorAt(i, new T.Color(0.79 + 0.31 * r(), 0.46 + 0.661 * r(), 0.33 + 0.722 * r()))
    parts.push({ x, d, s, phase, height, speed })
  }
  const ref = new T.Object3D()
  ctx.skyLamps = lamps
  return (t, stage) => {
    field.visible = stage === 2
    if (!field.visible) return
    const time = ctx.reduce ? 0.189 * t : t
    for (let i = 0; i < n; i++) {
      const { x, d, s, phase, height, speed } = parts[i],
        a = (phase + (time * speed) / height) % 1
      const wind = a * 0.084 * d + 0.46 * sin(0.36 * time + i) + 0.375 * sin(d * 0.47 + time * 0.14)
      const u = x + wind * 0.41
      const y = -0.287 + height * a + (0.39 * Math.max(0, d - 22)) / 8
      ref.position.fromArray(site(u, d + 1.04 * a + 0.446 * cos(0.37 * time + i), y))
      ref.scale.setScalar(s * 0.887 * clamp((1 - a) * 7.165) * clamp(a * 18))
      ref.rotation.set(0.091 * cos(time * 0.872 + i), 0.193 * time + 2.64 * i, 0.138 * sin(time * 0.69 + i))
      ref.updateMatrix()
      lamps.setMatrixAt(i, ref.matrix)
    }
    lamps.instanceMatrix.needsUpdate = true
  }
}
