import * as T from 'three'
import { TAU, cos, sin, rng } from '../../core/forge.js'
import { storm } from './storm.js'
import { brimRain } from '../../actors/costume/pearls.js'

// A rainfall cycle starts at the impact. A drop higher up the same
// trajectory is the next drop, so the splashes, rings and streaks agree
// even during slow motion, a pause, or a skipped frame.
const cycle = `
 attribute vec4 drop;
 attribute vec2 speed;
 uniform float uTime;
 float phase(){return fract(uTime*speed.x+drop.w);}
 float elapsed(){return phase()/speed.x;}
`
function batch(records) {
  const g = new T.InstancedBufferGeometry()
  const quad = new T.PlaneGeometry(1, 1)
  g.index = quad.index
  g.attributes = quad.attributes
  const data = new T.InstancedInterleavedBuffer(new Float32Array(records), 6)
  g.setAttribute('drop', new T.InterleavedBufferAttribute(data, 4, 0))
  g.setAttribute('speed', new T.InterleavedBufferAttribute(data, 2, 4))
  g.instanceCount = records.length / 6
  return g
}
const rainVertex =
  cycle +
  `
 uniform float uFlash;
 varying vec2 st;varying float power;
 void main(){
   float h=(1.-phase())*7.03;
   float strength=speed.y;
   vec3 hit=drop.xyz;
   float gust=sin(uTime*1.386+hit.z*.374+hit.x*.14);
   float drift=.157+.051*gust+.037*strength;
   vec3 axis=vec3(-drift,1.,.05+.033*gust);
   vec3 p=hit+axis*h;
   vec3 v=(viewMatrix*vec4(p,1.)).xyz;
   float distance=max(.01,-v.z);
   float far=1.-smoothstep(12.,38.,distance);
   vec3 viewAxis=mat3(viewMatrix)*axis;
   vec2 left=normalize(vec2(viewAxis.y,-viewAxis.x));
   float lengthRain=.084+.169*strength;
   float width=.00132+.00278*strength;
   v+=viewAxis*(lengthRain*position.y);
   v.xy+=left*position.x*max(width,distance*.00072);
   st=uv;
   float fade=smoothstep(.83,3.62,distance)*(.51+.49*far)*smoothstep(.014,.354,h);
   power=(.053+.204*strength*strength)*fade*(1.+.41*uFlash);
   gl_Position=projectionMatrix*vec4(v,1.);
 }
`
const rainFragment = `
 varying vec2 st; varying float power;
 void main(){
   float width=1.-smoothstep(.06,1.,abs(st.x-.5)*2.);
   float track=smoothstep(.0,.148,st.y)*(1.-smoothstep(.357,1.,st.y));
   gl_FragColor=vec4(vec3(.573,.819,.87),power*width*track);
 }
`
const splashVertex =
  cycle +
  `
 uniform vec3 uHero,uRival,uSoles[4];
 uniform vec4 uLamps[5];
 varying vec2 st;
 varying float power;
 void main(){
   float clock=elapsed();
   vec3 p=drop.xyz;
   float i=mod(float(gl_InstanceID),5.);
   float salt=fract(drop.w*923.21+31.413*i);
   float direction=i*2.398+speed.y*39.21+salt;
   float duration=.064+speed.y*(.047+.076*salt);
   float q=clock/duration;
   if(q>1.){gl_Position=vec4(-5.,0.,0.,1.);return;}
   float mask=min(distance(p.xz,uHero.xz),distance(p.xz,uRival.xz))-.146;
   for(int k=0;k<4;k++){
     vec3 a=uSoles[k]-p;
     mask=min(mask,length(a*vec3(.68,1.,1.))-.095);
   }
   for(int k=0;k<5;k++)mask=min(mask,distance(p.xz,uLamps[k].xz)-.247*uLamps[k].w);
   p.y+=4.905*clock*(duration-clock);
   p.xz+=vec2(.084,.011)*clock+vec2(cos(direction),sin(direction))*(.103+.329*fract(salt*17.86))*clock;
   vec4 mv=viewMatrix*vec4(p,1.);
   float size=(.00218+.00327*speed.y)*(1.31-.45*q);
   float trail=1.+abs(1.-q*2.)*2.131;
   mv.xy+=position.xy*size*vec2(1.,trail);
   gl_Position=projectionMatrix*mv;
   power=(1.-smoothstep(.437,.99,q))*(.251+.51*speed.y)*smoothstep(.0,.052,mask);
   st=uv;
 }
`
const splashFragment = `
 varying vec2 st; varying float power;
 void main(){
   vec2 uv=st*2.-1.;
   float v=1.-smoothstep(.075,1.,dot(uv,uv));
   gl_FragColor=vec4(vec3(.771,1.012,1.066)*(.671+.491*st.y),power*v);
 }
`

// Signed slopes are packed as two additive pairs in an ordinary RGBA
// texture. Overlapping waves thus add before shading, even on a device
// that cannot blend floating point attachments.
const wetVertex =
  cycle +
  `
 varying vec2 st; varying vec3 dynamics;
 void main(){
   vec2 hit=drop.xz;
   float age=elapsed();
   float life=age/(.218+.25*speed.y);
   float amplitude=.37+speed.y*.664;
   float radius=.091+.171*speed.y;
   #ifdef STEP
     life=(uTime-drop.w)*1.752;
     amplitude=speed.y;
     radius=speed.x;
   #endif
   if(life<.0||life>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
   st=2.*uv-1.;
   dynamics=vec3(life,amplitude,radius);
   gl_Position=vec4((hit+st*radius)/4.805,.0,1.);
 }
`
const wetFragment = `
 varying vec2 st; varying vec3 dynamics;
 void main(){
   float d=length(st);
   if(d>1.)discard;
   float life=dynamics.x;
   float wave=.063+.893*pow(life,.834);
   float u=d-wave;
   float x=u*(26.+dynamics.z*15.);
   float height=sin(x)*exp(-abs(x)*(.358+.154*sign(x)));
   float scale=.631*dynamics.y*(1.-life)*(1.-smoothstep(.794,.967,d));
   vec2 v=(st/max(.019,d))*height*scale;
   gl_FragColor=vec4(max(v,vec2(0.)),max(-v,vec2(0.)));
 }
`
export function rainfall(ctx, audio) {
  const { scene, renderer, u } = ctx
  const surface = new T.Scene(),
    front = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: T.LinearMipmapLinearFilter })
  target.texture.generateMipmaps = true
  target.texture.anisotropy = 4
  u.uRainField = { value: target.texture }
  const field = new T.Group()
  scene.add(field)
  field.name = '峡雨'
  const brims = brimRain(ctx, field),
    thunder = storm(ctx, field, audio)
  const r = rng(24119),
    records = []
  const place = (x, y, z) => records.push(x, y, z, r(), 1.638 + 0.511 * r(), 0.211 + 0.787 * r())
  const disc = 1230
  for (let i = 0; i < disc; i++) {
    const a = TAU * r(),
      d = 4.595 * Math.sqrt(r())
    place(cos(a) * d, 0.0038, sin(a) * d)
  }
  for (let i = 0; i < 2680; i++) {
    const x = r() * 25 - 10,
      z = 6 - r() * 31
    if (x * x + z * z > 4.595 ** 2) place(x, -0.249, z)
  }
  function spray(g, vs, fs, name, order) {
    const mat = new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      vertexShader: vs,
      fragmentShader: fs
    })
    const obj = new T.Mesh(g, mat)
    obj.name = name
    obj.frustumCulled = false
    obj.renderOrder = order
    field.add(obj)
  }
  const streaks = batch(records),
    impacts = batch(records.slice(0, 6 * disc))
  const distributed = []
  for (let i = 0; i < disc; i++)
    for (let j = 0; j < 5; j++) distributed.push(...records.slice(6 * i, 6 * i + 6))
  const beads = batch(distributed)
  spray(streaks, rainVertex, rainFragment, '雨丝', 9)
  spray(beads, splashVertex, splashFragment, '激水', 6)
  function tile(g, isFoot = false) {
    const mat = new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendEquation: T.AddEquation,
      vertexShader: wetVertex,
      fragmentShader: wetFragment,
      defines: isFoot ? { STEP: 1 } : {}
    })
    const obj = new T.Mesh(g, mat)
    obj.frustumCulled = false
    surface.add(obj)
  }
  tile(impacts)
  const step = batch(Array.from({ length: 16 }, () => [0, 0, 0, -1, 0, 0]).flat())
  tile(step, true)
  const buf = step.getAttribute('drop').data
  buf.setUsage(T.DynamicDrawUsage)
  let next = 0
  function impulse(pos, size = 0.41, energy = 1.62) {
    if (!field.visible) return
    buf.array.set([pos.x, 0, pos.z, u.uTime.value, size, energy], 6 * (next++ % 16))
    buf.needsUpdate = true
  }
  const count = streaks.instanceCount
  const savedColor = new T.Color()
  let cleared = false,
    ready = false
  function draw() {
    if (!ready) {
      ready = true
      for (const name of ['uSoles', 'uHero', 'uRival']) u[name] = ctx.court[name]
      for (const g of [impacts, streaks, beads]) {
        const pos = g.getAttribute('drop'),
          n = g === beads ? 5 * disc : disc
        for (let j = 0; j < n; j++) pos.setY(j, ctx.floorAt(pos.getX(j), pos.getZ(j)) + 0.0033)
      }
    }
    const active = u.uStorm.value > 0.002 && ctx.picture.tier < 4
    if (cleared && !active) return
    const w = active ? (ctx.picture.tier < 2 ? 768 : 384) : 1
    const saved = renderer.getRenderTarget(),
      alpha = renderer.getClearAlpha()
    renderer.getClearColor(savedColor)
    renderer.setClearColor(0, 0)
    target.setSize(w, w)
    renderer.setRenderTarget(target)
    if (active) renderer.render(surface, front)
    else renderer.clear()
    renderer.setRenderTarget(saved)
    renderer.setClearColor(savedColor, alpha)
    cleared = !active
  }
  function update(t, stage, battle) {
    field.visible = stage === 1
    brims(t, field.visible && battle?.other?.root?.visible, battle)
    const amount = ctx.reduce ? 0.3 : ctx.picture?.tier >= 3 ? 0.64 : 1
    streaks.instanceCount = Math.round(count * amount)
    impacts.instanceCount = Math.round(disc * amount)
    beads.instanceCount = impacts.instanceCount * 5
    thunder(t, field.visible)
  }
  return { update, draw, impulse }
}
