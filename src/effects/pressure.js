import * as T from 'three'
import { vec, clamp, rgb, TAU, rng } from '../core/forge.js'

// Separate curling strokes form the rim of a cone. The pressure runs back
// along the incoming blade on a parry and follows its axis on release.
const vertex = `
 uniform float age,side,kind,power;
 attribute vec4 sequence;
 varying vec3 stroke;
 void main(){
   float x=position.x,y=position.y,j=position.z;
   float q=clamp((age-.107*sequence.y)*1.134,0.,1.);
   float spread=q*(2.-q);
   float start=sequence.x;
   float width=.069+.113*sequence.z;
   float a=start+(.874+.857*sequence.w)*x+.48*spread;
   float bend=.413*sin(3.14*x);
   float crest=.92+.11*cos(6.*x+start);
   float reach=(.138+.92*spread)*(.687+.371*sequence.z);
   float advance=(.861*spread-.377+.22*sequence.y)*side;
   float fray=sequence.w+.03*cos(x*11.+q*7.);
   float z=advance*.62+.271*(fray-.49);
   float r=reach*crest;
   float speed=1.;
   vec3 p;
   if(kind<.5){
     // The compression lines at the three heights of the catch curl back
     // toward the hand, near the outside edge of the jade ring.
     a+=.71*q;
     r=reach*.613;
     width*=.57;
     z=.17*fray+.22*spread-.064;
   }else if(kind<1.5){
     // Torn threads left by the turning blade.
     r*=(1.-q)*1.04;
     z=.641*spread+.261*x-.136;
     a+=q*2.11+x*1.16;
   }else{
     z+=side*(bend-.106)*.344;
     a+=.139*fray*x;
   }
   float pen=pow(max(.0,4.*x*(1.-x)),.45);
   r+=width*y*pen*(.36+.59*spread);
   p=vec3(z,r*cos(a),r*sin(a));
   p.x+=.23*p.y+.181*p.z;
   if(kind>2.5){
     // The air under a jumping boot is pulled almost horizontally.
     float flank=(j-3.)*.081;
     p.x=side*(spread*.72-x*1.21);
     p.z=-.37+.92*x+flank;
     p.y=flank*.41+.176*bend-.086+width*y*.646;
   }
   stroke=vec3(x,y,q);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p*power,1.);
 }`
const fragment = `
 uniform sampler2D uRand;
 uniform vec3 hue;
 uniform float age,power,kind;
 varying vec3 stroke;
 float noise(vec2 uv){return texture2D(uRand,(uv+.5)/256.).r;}
 void main(){
   float x=stroke.x,y=stroke.y,q=stroke.z;
   float flow=noise(vec2(x*8.-q*4.21,y*3.48));
   float grain=noise(vec2(x*26.4-q*9.,y*27.));
   float bristle=3.21*(flow-.48)*.038+.044*grain;
   float t=abs(y-.076+bristle);
   float u=abs(y+.361-.186*x+bristle);
   float w=max(.051,fwidth(t));
   float edge=1.-smoothstep(.0,.061+w,t);
   float fine=1.-smoothstep(.0,.041+w,u);
   float wisps=smoothstep(.346,.81,grain*.26+flow*.84+.26-q*.351);
   float blade=(edge+.376*fine)*min(1.,.121/w);
   float opacity=pow(1.-q,1.47)*smoothstep(.0,.11,q);
   float mask=smoothstep(.0,.28,x)*(1.-smoothstep(.62,1.,x));
   float weight=kind<.5?.97:kind<1.5?.73:kind<2.5?1.21:.36;
   float field=pow(max(0.,1.-abs(y)),2.3);
   float grainLine=blade*(.3+.71*wisps)+field*(.13+.51*grain*wisps);
   vec3 c=mix(hue*hue,hue,field)*grainLine;
   gl_FragColor=vec4(c*weight*opacity*power*mask,1.);
 }`
function paths() {
  const random = rng(23473),
    p = [],
    ids = [],
    settings = []
  const n = 38
  for (let j = 0; j < 8; j++) {
    const traits = [((j + random() * 0.409) * TAU) / 8, random(), random(), random()]
    for (let i = 0; i <= n; i++) {
      const k = p.length / 3
      p.push(i / n, -1, j, i / n, 1, j)
      settings.push(...traits, ...traits)
      if (i < n) ids.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('sequence', new T.Float32BufferAttribute(settings, 4))
  g.setIndex(ids)
  return g
}

export function pressure(ctx) {
  const g = paths()
  const list = Array.from({ length: 4 }, () => {
    const u = {
      uRand: ctx.u.uRand,
      hue: { value: vec(0xffffff) },
      age: { value: 0 },
      side: { value: 1 },
      kind: { value: 0 },
      power: { value: 1 }
    }
    const mat = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: u,
      vertexShader: vertex,
      fragmentShader: fragment
    })
    const mesh = new T.Mesh(g, mat)
    mesh.visible = false
    mesh.renderOrder = 5
    mesh.frustumCulled = false
    mesh.layers.enable(2)
    ctx.scene.add(mesh)
    return { u, mesh, life: 0, start: 0 }
  })
  let head = 0
  function add(pos, color, power, axis, action) {
    if (ctx.reduce) return
    const p = list[head++ % list.length]
    const kind =
      action === 'evade' ? 3 : action === 'hit' || action === 'hurt' ? 2 : action === 'counter' ? 1 : 0
    p.mesh.position.copy(pos)
    p.mesh.visible = true
    p.u.hue.value.set(...rgb(color))
    p.u.power.value = power
    p.u.side.value = Math.sign(axis)
    p.u.kind.value = kind
    p.life = kind === 3 ? 0.241 : kind === 2 ? 0.381 : 0.274
    p.start = ctx.u.uTime.value
  }
  function update(t) {
    for (const p of list) {
      if (!p.mesh.visible) continue
      const q = clamp((t - p.start) / p.life)
      p.mesh.visible = q < 1
      p.u.age.value = q
    }
  }
  function clear() {
    for (const p of list) p.mesh.visible = false
  }
  return { add, update, clear }
}
