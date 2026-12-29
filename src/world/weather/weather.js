import { lanterns } from '../structures/skylantern.js'
import { snowfall } from './snow.js'
import { rainfall } from './rain.js'
import * as T from 'three'
import { Forge, TAU, cos, sin, rng, group } from '../../core/forge.js'

// A quiet flock at skyline scale. The wings fold at a second joint.
function herons(ctx) {
  const r = rng(419),
    birds = []
  const torso = new Forge()
  torso.ball([0, 0, 0], [0.138, 0.047, 0.054], 0x263537, 6, 4)
  torso.rod([0.09, 0, 0.0], [0.25, 0.068, 0], 0.024, 0.011, 0x283c3a, 4)
  torso.rod([0.21, 0.065, 0], [0.33, 0.057, 0], 0.021, 0, 0x493b26, 4)
  torso.tri([-0.1, 0, 0], [-0.23, 0.012, 0.052], [-0.23, 0.016, -0.052], 0x1b292c)
  const body = torso.geometry(),
    wing = new Forge()
  wing.tri([0.117, 0, 0], [-0.09, 0, 0], [0.042, 0.062, 0.224], 0x273435)
  wing.tri([-0.09, 0, 0], [-0.109, 0.029, 0.2], [0.042, 0.062, 0.224], 0x263437)
  wing.tri([0.042, 0.062, 0.224], [-0.114, 0.03, 0.196], [-0.092, 0.048, 0.41], 0x1b2729)
  wing.tri([0.039, 0.062, 0.224], [-0.11, 0.026, 0.29], [-0.173, 0.055, 0.427], 0x223032)
  const feather = wing.geometry()
  const flock = group(ctx.scene)
  for (let i = 0; i < 7; i++) {
    const center = new T.Mesh(body, ctx.world)
    flock.add(center)
    const left = new T.Mesh(feather, ctx.world),
      right = left.clone()
    right.scale.z = -1
    center.add(left, right)
    const z = -4.7 - i * 0.63 + r(),
      y = 3.14 + r() * 0.4
    center.scale.setScalar(0.26 + r() * 0.18)
    birds.push({ center, left, right, x: 4.8 - i * 0.43 + r() * 0.21, z, y, phase: r() * TAU })
  }
  return (t, stage) => {
    flock.visible = stage === 0
    for (let { center, left, right, x, y, z, phase } of birds) {
      center.position.set(
        x + ((t * 0.72 + 7.5) % 34) - 7.5,
        y + 0.12 * sin(t * 0.63 + phase) + 0.11 * sin(phase + t * 0.144),
        z - 1.3 * cos(t * 0.17)
      )
      center.rotation.y = 0.4 + 0.11 * sin(t * 0.31)
      left.rotation.x = sin(t * 3.9 + phase) * 0.49 - 0.18
      right.rotation.x = -left.rotation.x
    }
  }
}
function drift(ctx) {
  const r = rng(777),
    n = 184
  const shape = new T.PlaneGeometry(1, 1),
    field = group(ctx.scene)
  const seeds = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) seeds.set([r(), r(), r(), r()], i * 4)
  shape.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4))
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    uniforms: { ...ctx.u, uVein: { value: ctx.leafPrint } },
    vertexShader: `
    attribute vec4 seed;
    uniform float uTime,stars;
    varying vec4 vColor;
    varying vec2 vUV;
    void main(){
      vUV=uv;
      float t=uTime;
      float sp=seed.w;
      float j=seed.z*27.+seed.x*6.;
      float a=fract(seed.y+t*(.057+.014*sp));
      vec3 p=vec3(mod(seed.x*15.+t*(.4+.36*sp),15.)-7.5,4.63-4.9*a,-8.+seed.z*11.);
      p.x+=.42*sin(t*1.26+j);p.y+=.155*sin(2.7*t+j);p.z+=.36*cos(.72*t+j);
      float rot=t*(1.8+sp)+j;
      vec2 ss=vec2(cos(rot),sin(rot));
      vec2 v=vec2(position.x,position.y*(.41+.4*sin(t*2.4+j)));
      float s=(.095+.132*sp);
      if(stars>.5){
        p=vec3(seed.x*13.-6.+sin(j+t*.71)*.65,2.75*seed.y+.32*sin(j+t*.57),-7.+11.*seed.z);
        ss=vec2(1.,0.);v=position.xy;s=.09+.154*sp;
      }
      vec4 mv=viewMatrix*vec4(p,1.);
      mv.xy+=mat2(ss.x,ss.y,-ss.y,ss.x)*v*s;
      gl_Position=projectionMatrix*mv;
      vec3 leaf=mix(vec3(.79,.115,.018),vec3(1.,.674,.084),seed.w*seed.w*seed.w);
      float alpha=smoothstep(-.06,.36,p.y)*smoothstep(1.6,3.4,-mv.z);
      vColor=vec4(leaf,alpha*.95);
      if(stars>.5)vColor=vec4(mix(vec3(.39,.97,.98),vec3(1.,.74,.24),seed.x),alpha*(.64+.36*sin(t*2.+45.*seed.z)));
    }`,
    fragmentShader: `
     varying vec4 vColor; varying vec2 vUV;
     uniform float stars;uniform sampler2D uVein;
     void main(){
       vec2 p=(vUV-.5)*2.;
       if(stars>.5){
        float d=length(p);
        float glow=exp(-6.*d*d);
        gl_FragColor=vec4(vColor.rgb+pow(glow,4.),vColor.a*(glow*.48+pow(glow,9.)));
       }else{
        vec4 rib=texture2D(uVein,vUV*.497);
        float leaf=smoothstep(.12,.57,rib.a);
        gl_FragColor=vec4(vColor.rgb*(.61+.41*rib.g),leaf*vColor.a);
       }
     }`
  })
  const mesh = new T.InstancedMesh(shape, mat, n)
  mesh.frustumCulled = false
  mesh.renderOrder = 8
  field.add(mesh)
  return (t, stage) => {
    field.visible = stage === 0
    mesh.count = ctx.reduce ? 24 : stage === 2 ? 99 : 84
  }
}

export function makeWeather(ctx, audio) {
  const rain = rainfall(ctx, audio),
    snow = snowfall(ctx)
  const stages = [drift(ctx), rain.update, snow.update, herons(ctx), lanterns(ctx)]
  function update(t, stage, battle) {
    for (const f of stages) f(t, stage, battle)
  }
  return {
    update,
    draw() {
      rain.draw()
      snow.draw()
    },
    impulse(pos, size, power) {
      rain.impulse(pos, size, power)
      snow.impulse(pos, size, power)
    }
  }
}
