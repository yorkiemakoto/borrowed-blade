import * as T from 'three'
import { rgb, rng, TAU, cos, sin, mix } from '../core/forge.js'

const motion = `
 uniform float uTime;
 attribute vec4 start,velocity,params,light;
 varying vec3 ember;
 const float gravity=9.48;
 // Air resistance acts mostly in the horizontal plane. Evaluate the last
 // visible portion of each trajectory, including the actual bounce point.
 vec3 trace(float t){
    float a=velocity.y;
    float hit=(a+sqrt(a*a+2.*gravity*max(.0,start.y-.013)))/gravity;
    float drag=params.z;
    float dt=(1.-exp(-drag*t))/drag;
    vec3 p=start.xyz+velocity.xyz*dt;
    p.y=start.y+(a-.5*gravity*t)*t;
    if(t>hit&&length(p.xz)<4.56){
       float excess=t-hit;
       float speed=(gravity*hit-a)*.371;
       p.y=max(.012,.013+(speed-.5*gravity*excess)*excess);
       p.xz-=velocity.xz*.347*(dt-(1.-exp(-drag*hit))/drag);
    }
    return p;
 }
`
const hotVertex =
  motion +
  `
 varying vec2 st;
 varying float shine;
 void main(){
   float age=uTime-start.w;
   if(age<.0||age>=velocity.w){
      gl_Position=vec4(2.,2.,2.,1.);ember=vec3(0.);st=vec2(0.);shine=0.;return;
   }
   float tail=position.x;
   float fade=1.-age/velocity.w;
   float sweep=params.y*(.23+.77*fade);
   float t=max(.0,age+.004-sweep*tail);
   vec3 p=trace(t);
   vec3 previous=trace(max(.0,t-.004));
   vec3 next=trace(t+.004);
   vec3 across=cross(cameraPosition-p,next-previous);
   float width=params.x*(.37+.63*fade)*(1.-.76*tail);
   across*=inversesqrt(max(1.e-14,dot(across,across)));
   p+=across*width*position.y;
   st=position.xy;
   shine=light.w;
   ember=light.rgb*(.71+.49*fade)*smoothstep(.0,.63,fade);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }
`
const hotFragment = `
 varying vec2 st;
 varying vec3 ember;
 varying float shine;
 void main(){
   float x=st.x;
   float y=abs(st.y);
   float core=exp(-y*y*37.);
   float glow=exp(-y*y*5.3);
   float a=1.-smoothstep(.0,1.,x);
   float tip=1.-smoothstep(.0,.49,x);
   float white=.74*core*tip;
   vec3 c=ember*(.36*glow+core*1.63)*(1.+.47*tip)*a;
   c+=white*vec3(1.,.924,.713)*max(max(ember.r,ember.g),ember.b);
   gl_FragColor=vec4(c*shine,1.);
 }
`
const shardVertex =
  motion +
  `
 varying vec3 facet;
 mat3 orient(float a,float b){
   float x=cos(a),y=sin(a),s=cos(b),t=sin(b);
   return mat3(x,-y,0.,y*s,x*s,-t,y*t,x*t,s);
 }
 void main(){
    float age=uTime-start.w;
    if(age<.0||age>=velocity.w){
      gl_Position=vec4(2.,2.,2.,1.);ember=vec3(0.);facet=vec3(0.);return;
    }
    float q=clamp(age/velocity.w,0.,1.);
    mat3 basis=orient(params.w+age*params.y,age*13.8+params.w);
    vec3 p=trace(age);
    float scale=params.x*(1.-smoothstep(.47,1.,q));
    p+=basis*(position*scale);
    facet=basis*normal;
    ember=light.rgb*(.67+.811*(1.-q));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }
`
const shardFragment = `
 varying vec3 ember,facet;
 uniform vec3 uLight;
 void main(){
    vec3 n=normalize(facet);
    float reflection=pow(abs(dot(n,normalize(vec3(-.37,.561,.94)))),12.);
    float rim=pow(1.-abs(n.z),2.);
    float lit=max(0.,dot(uLight,n));
    vec3 c=ember*(.084+rim*.59+lit*.72);
    c+=vec3(1.,.914,.68)*reflection*2.39;
    gl_FragColor=vec4(c,1.);
 }
`

function flake() {
  const geometry = new T.OctahedronGeometry(1)
  geometry.scale(0.411, 1.54, 0.139)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    p.setXY(i, x + 0.29 * y, y + 0.319 * x)
  }
  geometry.computeVertexNormals()
  return geometry
}

function pool(ctx, count, hot) {
  const g = new T.InstancedBufferGeometry()
  const capacity = count
  const base = hot ? new T.PlaneGeometry(1, 2, 6, 1).translate(0.5, 0, 0) : flake()
  g.setIndex(base.index)
  for (let key of ['position', 'normal']) g.setAttribute(key, base.getAttribute(key))
  const attrs = {}
  for (let key of ['start', 'velocity', 'params', 'light']) {
    attrs[key] = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage)
    g.setAttribute(key, attrs[key])
  }
  const mat = new T.ShaderMaterial({
    vertexShader: hot ? hotVertex : shardVertex,
    fragmentShader: hot ? hotFragment : shardFragment,
    uniforms: { uTime: ctx.u.uTime, uLight: ctx.u.uLight },
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: hot,
    depthWrite: !hot,
    blending: hot ? T.AdditiveBlending : T.NormalBlending
  })
  const mesh = new T.Mesh(g, mat)
  mesh.name = hot ? '星火' : '碎玉'
  mesh.frustumCulled = false
  mesh.renderOrder = hot ? 6 : 0
  mesh.layers.enable(2)
  ctx.scene.add(mesh)
  mesh.visible = false
  let last = 0,
    used = 0,
    end = 0,
    dirty = false
  const add = (p, t, v, life, size, duration, drag, seed, color, power) => {
    const i = last++ % capacity
    used = Math.min(capacity, used + 1)
    attrs.start.setXYZW(i, p.x, p.y, p.z, t)
    attrs.velocity.setXYZW(i, ...v, life)
    attrs.params.setXYZW(i, size, duration, drag, seed)
    attrs.light.setXYZW(i, ...color, power)
    end = Math.max(end, t + life)
    dirty = true
  }
  function update(t) {
    mesh.visible = used > 0 && t < end
    if (!mesh.visible) {
      used = 0
      last = 0
      return
    }
    if (!dirty) return
    for (const attr of Object.values(attrs)) attr.needsUpdate = true
    g.instanceCount = used
    dirty = false
  }
  function clear() {
    mesh.visible = false
    last = 0
    used = 0
    end = 0
  }
  return { add, mesh, update, clear }
}

export function sparks(ctx) {
  const trails = pool(ctx, 336, true),
    shards = pool(ctx, 156, false)
  const random = rng(748252)
  function burst(p, hue, n, force = 1, direction = 0, kind = 'invoke') {
    const launch = kind === 'counter',
      dodge = kind === 'evade'
    const lock = kind === 'caught' || kind === 'stack' || kind === 'rebound'
    const strike = kind === 'hurt' || kind === 'hit'
    const t = ctx.u.uTime.value
    for (let i = 0; i < n; i++) {
      const angle = random() * TAU,
        high = sin(angle),
        across = cos(angle)
      const chip = !dodge && i % 5 === 1
      const speed = (0.93 + (chip ? 3.16 : strike ? 7.49 : lock ? 5.36 : 3.71) * random() ** 1.42) * force
      const side = dodge ? 0.921 : launch ? 0.839 : lock ? 0.44 : 0.584
      const back = strike && i % 3 !== 1
      const travel = mix(2 * random() - 1, back ? -direction : direction, side)
      const y = high * (dodge ? 0.29 : 0.88) + (dodge ? 0.21 : lock ? 0.104 : 0.221)
      const vel = [speed * travel, speed * y, speed * (across * 0.829 + (strike ? 0.23 : 0.0))]
      const life = (0.49 + 0.51 * random()) * (chip ? 0.863 : lock ? 0.501 : dodge ? 0.346 : 0.69)
      const color = rgb(random() < 0.26 ? 0xffbf65 : hue, random() * 0.59 + 0.73)
      const now = t + (i % 4 < 3 ? 0 : 0.015 + random() * 0.096)
      if (chip) {
        shards.add(
          p,
          now,
          vel,
          life,
          (0.006 + 0.021 * random()) * force,
          5 + random() * 36,
          1.16,
          angle,
          color,
          1
        )
      } else {
        const sharp = random() < 0.44
        const radius = sharp ? 0.015 + random() * 0.018 : 0.009 + random() * 0.012
        const time = sharp ? 0.016 + 0.037 * random() : 0.029 + random() * 0.07
        const intensity = (sharp ? 1.46 : 0.923) * (dodge ? 0.49 : strike && force > 1.2 ? 0.806 : 1)
        trails.add(
          p,
          now,
          vel,
          life,
          radius * Math.sqrt(force),
          time,
          1.07 + random() * 2.17,
          angle,
          color,
          intensity
        )
      }
    }
  }
  function splinter(tip, axis, size, color, count, duration) {
    const now = ctx.u.uTime.value
    for (let j = 0; j < count; j++) {
      const k = random(),
        d = size * k * 1.17
      const p = { x: tip[0] - d * axis[0], y: tip[1] - d * axis[1], z: tip[2] - d * axis[2] }
      const angle = random() * TAU
      const v = 1.722 * (0.54 + random())
      const velocity = [axis[0] * v - 0.97, cos(angle) * v + 0.84, sin(angle) * v + 0.3]
      const hue = rgb(k > 0.775 ? 0xffd078 : color, 0.41 + random())
      const life = 0.243 + 0.44 * random(),
        at = now + k * 0.817 * duration
      if (j % 3) {
        shards.add(
          p,
          at,
          velocity,
          life,
          0.006 + random() * 0.024,
          6.147 + random() * 24,
          1.391,
          angle,
          hue,
          0.83
        )
      } else {
        trails.add(p, at, velocity, life * 0.87, 0.017 + 0.013 * random(), 0.086, 1.441, angle, hue, 0.73)
      }
    }
  }
  return {
    burst,
    splinter,
    step(t) {
      trails.update(t)
      shards.update(t)
    },
    clear() {
      trails.clear()
      shards.clear()
    },
    trails,
    shards
  }
}
