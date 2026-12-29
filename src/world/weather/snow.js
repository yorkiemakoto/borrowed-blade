import * as T from 'three'
import { rng, sin, cos, TAU, polar, rgb, ramp } from '../../core/forge.js'
import { Form } from '../../core/form.js'
import { noise, octave } from '../terrain.js'
import { icicles } from './hoarfrost.js'
import { lampLayout, environment, shadows, effectLight, optics } from '../../render/light.js'

// All impressions are stored in world units. A sole's projected forward
// axis is sampled from the boot itself, independent of which way its owner
// is facing, or of the photographic camera.
export const plateSize = 9.36
export const stampCount = 96
export function soleState() {
  return { x: 0, z: 0, fx: 0, fz: 1, down: false, last: -100 }
}
export function bootContact(state, m, t) {
  const scale = Math.hypot(m[8], m[10]) || 1
  const fx = m[8] / scale,
    fz = m[10] / scale
  const x = m[12] - 0.093 * m[4] + 0.064 * m[8],
    z = m[14] - 0.093 * m[6] + 0.064 * m[10]
  const clearance = m[13] - 0.093 * m[5] + 0.064 * m[9] - 0.108 * Math.abs(m[9])
  const touch = clearance < (state.down ? 0.03 : 0.015)
  if (!touch) {
    state.down = false
    return 0
  }
  const move = Math.hypot(x - state.x, z - state.z)
  if (state.down && move < 0.038 && fx * state.fx + fz * state.fz > 0.972 && t - state.last < 1.94) return 0
  const landing = !state.down && t - state.last < 3.3
  Object.assign(state, { x, z, fx, fz, down: true, last: t })
  return landing ? 2 : 1
}
const printVertex = `
 attribute vec4 pose;
 attribute vec2 timing;
 uniform float uTime;
 varying vec2 st;
 varying vec3 contact;
 void main(){
   float age=uTime-timing.x;
   float force=1.-smoothstep(1.91,19.3,age);
   if(force<=.0){gl_Position=vec4(2.,2.,2.,1.);return;}
   st=uv*2.-1.;
   float splash=step(.0,timing.y);
   vec2 extent=mix(vec2(.128,.211),vec2(timing.y),splash);
   vec2 dir=pose.zw;
   vec2 p=pose.xy+mat2(dir.y,-dir.x,dir.x,dir.y)*(st*extent);
   gl_Position=vec4(p/${plateSize * 0.5},0.,1.);
   contact=vec3(force,splash,age);
 }`
const printFragment = `
 varying vec2 st;
 varying vec3 contact;
 void main(){
   float x=st.x,z=st.y;
   float heel=exp(-22.*(z+.23)*(z+.23));
   vec2 q=vec2(x/(.607+.044*z-.139*heel),z/.679);
   float h=length(q);
   float edge=smoothstep(.83,1.02,h)*(1.-smoothstep(1.06,1.23,h));
   float ribs=sin(z*57.+abs(q.x)*2.7)*sin(q.x*5.4);
   float hollow=(1.-smoothstep(.85,1.08,h))*(.854+.117*ribs);
   if(contact.y>.5){
     float r=length(st);
     float radius=.23+.78*smoothstep(0.,.358,contact.z);
     edge=smoothstep(.611,1.,r)*(1.-smoothstep(.75,.98,r))*.84;
     hollow=(1.-smoothstep(.22,.91,r))*smoothstep(r-.2,r+.21,radius)*.74;
   }
   gl_FragColor=vec4(hollow,edge,0.,0.)*contact.x;
 }`
function quad(n) {
  const p = new T.PlaneGeometry(1, 1)
  const g = new T.InstancedBufferGeometry()
  g.index = p.index
  g.attributes = p.attributes
  g.instanceCount = n
  return g
}
function impressions(ctx) {
  const { u, renderer } = ctx
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: T.LinearMipmapLinearFilter })
  target.texture.generateMipmaps = true
  target.texture.anisotropy = 4
  u.uPowder = { value: target.texture }
  const lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    scene = new T.Scene()
  const g = quad(stampCount)
  const b = new T.InstancedInterleavedBuffer(new Float32Array(6 * stampCount).fill(-99), 6)
  b.setUsage(T.DynamicDrawUsage)
  g.setAttribute('pose', new T.InterleavedBufferAttribute(b, 4, 0))
  g.setAttribute('timing', new T.InterleavedBufferAttribute(b, 2, 4))
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendEquation: T.MaxEquation,
      vertexShader: printVertex,
      fragmentShader: printFragment
    })
  )
  mesh.frustumCulled = false
  scene.add(mesh)
  const clearColor = new T.Color()
  let next = 0,
    cleared = false,
    updated = false,
    lastPaint = -1
  function stamp(x, z, fx, fz, t, size = -1) {
    b.array.set([x, z, fx, fz, t, size], 6 * (next++ % stampCount))
    updated = true
  }
  function reset() {
    next = 0
    b.array.fill(-99)
    updated = true
  }
  function draw() {
    const active = u.stars.value > 0.001
    if (cleared && !active) return
    const width = active ? (ctx.picture.tier < 2 ? 1024 : 512) : 1
    if (
      active &&
      !cleared &&
      !updated &&
      width === target.width &&
      Math.abs(u.uTime.value - lastPaint) < 0.072
    )
      return
    if (updated) b.needsUpdate = true
    const saved = renderer.getRenderTarget(),
      alpha = renderer.getClearAlpha()
    renderer.getClearColor(clearColor)
    renderer.setClearColor(0, 0)
    target.setSize(width, width)
    renderer.setRenderTarget(target)
    if (active) renderer.render(scene, lens)
    else renderer.clear()
    renderer.setRenderTarget(saved)
    renderer.setClearColor(clearColor, alpha)
    lastPaint = u.uTime.value
    cleared = !active
    updated = false
  }
  return { stamp, reset, draw }
}
const crystalVertex = `
 attribute vec4 rnd;
 uniform float uTime,still;
 varying vec2 st;
 varying vec4 crystal;
 void main(){
   float t=uTime*still;
   float j=rnd.x*217.4+rnd.y*5.3;
   float size=rnd.w*rnd.w;
   vec3 p;
   float alpha=1.;
   #ifdef POWDER
     float time=(uTime-origin.w);
     float speed=force.x*(.66+rnd.z*1.12);
     float f=time-.095*rnd.z;
     float spin=6.28319*rnd.x;
     float lift=(.45+1.27*rnd.y)*speed;
     float y=f*(lift-4.1*f);
     float d=force.y*(.05+.39*rnd.z)+.677*speed*(1.-exp(-2.813*f));
     if(f<0.||y<-.04||f>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
     p=origin.xyz+vec3(cos(spin)*d,y+.023,sin(spin)*d+f*.141);
     alpha*=smoothstep(-.026,.03,p.y);
     size*=1.43;
   #else
     float phase=fract(rnd.y+(1.47+.68*size)*t*.042);
     float drift=.36+.37*size;
     p=vec3(mod(rnd.x*32.+t*drift,32.)-14.,8.6-9.*phase,7.36-rnd.z*36.8);
     float wind=.92*sin(t*.834+p.z*.617+p.x*.48);
     p.x+=.319*sin(t*2.27+j)+.39*wind;
     p.y+=.088*sin(t*2.14+j)+.211*wind;
     p.z+=.257*cos(t*1.801+j)-.262*wind;
     alpha*=smoothstep(-.2,.221,p.y)*smoothstep(.0,.07,phase);
   #endif
   vec4 mv=viewMatrix*vec4(p,1.);
   float z=-mv.z;
   float blur=1.-smoothstep(.63,3.16,z);
   alpha*=smoothstep(.38,1.78,z)*(1.-smoothstep(19.,39.,z))*(1.-.804*blur);
   float diameter=(.0068+.0158*size+.000454*max(z,0.))*(1.+blur*2.14);
   float a=t*(3.4+2.91*rnd.y)+j;
   float fold=.56+.44*abs(cos(j+t*3.163));
   vec2 offset=position.xy*diameter*vec2(fold,1.);
   mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*offset;
   gl_Position=projectionMatrix*mv;
   st=2.*uv-1.;
   crystal=vec4((.34+.47*fold)*alpha,.67+.45*rnd.w,blur,rnd.x);
 }`
const crystalFragment = `
 varying vec2 st;
 varying vec4 crystal;
 void main(){
   vec2 p=st;
   float d=dot(p,p);
   float rim=1.-smoothstep(.019,1.,d);
   float sharpen=1.-smoothstep(.084,.471,length(fwidth(st)));
   if(sharpen>.05){
     float sector=abs(fract(atan(p.y,p.x+.00001)*.95493+.5)-.5);
     float arms=(1.-smoothstep(.1,.27,sector))*(1.-smoothstep(.47,.96,d));
     float rind=.72*(1.-smoothstep(.08,.22,d));
     rim=mix(rim,max(arms,rind),sharpen*(1.-crystal.z)*.73);
   }
   vec3 tone=mix(vec3(.497,.758,1.),vec3(.982,1.24,1.45),crystal.w)*crystal.y;
   gl_FragColor=vec4(tone,rim*crystal.x);
 }`
function snowfield(ctx, field) {
  const r = rng(24783),
    n = 5100,
    s = 12,
    count = 79
  const still = { value: 1 }
  function mesh(g, extra, attributes = '') {
    const data = new Float32Array(g.instanceCount * 4)
    for (let i = 0; i < data.length; i++) data[i] = r()
    g.setAttribute('rnd', new T.InstancedBufferAttribute(data, 4))
    const material = new T.ShaderMaterial({
      uniforms: { ...ctx.u, still },
      transparent: true,
      depthWrite: false,
      defines: extra,
      vertexShader: attributes + crystalVertex,
      fragmentShader: crystalFragment
    })
    const snow = new T.Mesh(g, material)
    snow.frustumCulled = false
    snow.renderOrder = 7
    field.add(snow)
  }
  const flakes = quad(n),
    puffs = quad(s * count)
  mesh(flakes, {})
  const events = new T.InstancedInterleavedBuffer(new Float32Array(6 * s).fill(-99), 6, count)
  events.setUsage(T.DynamicDrawUsage)
  puffs.setAttribute('origin', new T.InterleavedBufferAttribute(events, 4, 0))
  puffs.setAttribute('force', new T.InterleavedBufferAttribute(events, 2, 4))
  mesh(puffs, { POWDER: 1 }, 'attribute vec4 origin;attribute vec2 force;')
  let index = 0
  return {
    update() {
      flakes.instanceCount = Math.round(n * (ctx.reduce ? 0.26 : ctx.picture.tier > 2 ? 0.52 : 1))
      still.value = ctx.reduce ? 0.29 : 1
    },
    kick(x, z, t, energy, reach) {
      if (ctx.reduce) return
      events.array.set([x, 0, z, t, energy, reach], 6 * (index++ % s))
      events.needsUpdate = true
    }
  }
}
export function snowfall(ctx) {
  const field = new T.Group()
  field.name = '寒英'
  field.visible = false
  ctx.scene.add(field)
  rimDrift(ctx, field)
  const ice = impressions(ctx)
  const snow = snowfield(ctx, field)
  const boots = Array.from({ length: 4 }, soleState)
  function update(t, stage, battle) {
    if (field.visible !== (stage === 2)) {
      field.visible = stage === 2
      if (field.visible) {
        ice.reset()
        for (let b of boots) Object.assign(b, soleState())
      }
    }
    if (!field.visible) return
    snow.update()
    for (let k = 0; k < 4; k++) {
      const actor = k > 1 ? battle.other : battle.hero
      if (!actor.root.visible) continue
      const b = boots[k],
        m = actor.feet[k % 2].matrixWorld.elements
      const stamp = bootContact(b, m, t)
      if (stamp) ice.stamp(b.x, b.z, b.fx, b.fz, t)
      if (stamp === 2) snow.kick(b.x, b.z, t, 0.67, 0.31)
    }
  }
  function impulse(p, size, energy) {
    if (!field.visible) return
    const t = ctx.u.uTime.value
    ice.stamp(p.x, p.z, 0, 1, t, size * 1.57)
    snow.kick(p.x, p.z, t, 0.978 * energy, size)
  }
  return { update, impulse, draw: ice.draw }
}
function rimDrift(ctx, parent) {
  const f = new Form()
  function warmth(x, z) {
    let clearance = 5
    for (const [l, q, s] of lampLayout) clearance = Math.min(clearance, Math.hypot(l - x, q - z) / s)
    return ramp(0.21, 0.72, clearance)
  }
  f.appearance(6)
  f.patch(
    512,
    25,
    (u, v) => {
      const a = TAU * u,
        d = 3.58 + 1.085 * v
      const x = d * cos(a),
        z = d * sin(a)
      const coarse = octave(x * 1.34, z * 1.44)
      const mist = octave(x * 5.28, z * 7.4)
      const gain = 0.134 * coarse + 0.053 * mist + 0.011 * noise(x * 18, z * 21)
      const shape = ramp(3.84, 4.76, d - 0.48 + coarse + 0.17 * mist)
      const h =
        (gain + 0.013) * shape * warmth(x, z) -
        0.014 -
        0.067 * ramp(4.568, 4.663, d) -
        0.085 * ramp(4.629, 4.664, d)
      const edge = d + 0.038 * ramp(4.56, 4.67, d) * (mist - 0.51)
      return { p: polar(a, edge, h), c: rgb(0xe4ecf8, 0.729 + 0.138 * mist + 0.137 * ramp(-0.021, 0.043, h)) }
    },
    0xe6e8ff,
    { wrap: true }
  )
  const r = rng(1426)
  for (let i = 0; i < 51; i++) {
    const a = ((i + r() * 0.312) * TAU) / 51
    const pa = polar(a, 4.652, -0.042)
    if (warmth(pa[0], pa[2]) > 0.68 && r() > 0.37) {
      const pb = polar(a + 0.017 + 0.074 * r(), 4.651, -0.048)
      icicles(f, pa, pb, 7, 0.0163, 136 + i)
    }
  }
  const mat = new T.ShaderMaterial({
    uniforms: ctx.u,
    side: T.DoubleSide,
    vertexShader: `
   attribute float finish;
   attribute vec3 pigment;
   varying vec3 n,p,color;
   varying float glass;
   void main(){
     n=normal;p=position;color=pigment;
     glass=finish-6.;
     gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
    fragmentShader:
      environment +
      shadows +
      effectLight +
      optics +
      `
   varying vec3 n,p,color;
   varying float glass;
   void main(){
     vec3 v=safeUnit(cameraPosition-p),N=safeUnit(n);
     if(dot(N,v)<0.)N=-N;
     float ao=.769+.228*smoothstep(-.013,.045,p.y);
     float a=nz(p.xz*181.+p.y*8.);
     float drift=fbm(p.xz*12.+p.y*13.);
     N=normalize(N+vec3(a-.5,.0,drift-.5)*.191);
     float s=occlusion(p,N);
     vec3 base=linearise(color)*(.753+.46*drift);
     if(glass>.5){
       float ridge=fbm(p.xz*194.+p.y*7.9);
       float column=pow(max(.0,1.-abs(dot(v,N))),2.6);
       base*=vec3(.36,.47,.55);
       base+=specEnv(reflect(-v,N),.246)*(.74+column)*1.293;
       base+=vec3(.079,.171,.292)*(.29+.81*ridge);
     }else{
       float gleam=smoothstep(.838,.98,a);
       base+=gleam*gleam*vec3(.21,.28,.38)*sat(dot(N,uLight));
     }
     vec3 c=litSurface(p,N,v,base,.0,.762-.638*glass,ao,s,.176,.929);
     c+=glass*base*.518;
     gl_FragColor=vec4(c,1.);
   }`
  })
  const drift = f.make(parent, mat)
  drift.name = '积雪冰檐'
  drift.layers.enable(3)
}
