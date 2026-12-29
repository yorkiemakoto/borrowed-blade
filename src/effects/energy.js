import * as T from 'three'
import { rgb } from '../core/forge.js'

const additive = {
  side: T.DoubleSide,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  forceSinglePass: true
}
const instance = `
 attribute vec4 rootEdge,travel,lightColor,upVector;
 uniform float uTime;
`
// A projected segment occupies precisely the depth of its corresponding
// edge. The sharp line stays on the steel even as its direction changes.
const radianceVertex =
  instance +
  `
 varying vec3 c;
 varying vec2 xy;
 varying vec3 timing;
 void main(){
   vec3 tip=(viewMatrix*vec4(rootEdge.xyz,1.)).xyz;
   vec3 stepDir=(viewMatrix*vec4(-.821*travel.xyz,0.)).xyz;
   float l=max(.004,length(stepDir.xy));
   vec2 d=stepDir.xy/l;
   if(l<.005)d=vec2(1.,0.);
   vec2 p=vec2(mix(-.237,l+.194,position.x),position.y*.236);
   vec3 vert=tip;
   vert.xy+=mat2(d,vec2(-d.y,d.x))*p*rootEdge.w;
   vert.z+=clamp(p.x/l,0.,1.)*stepDir.z*rootEdge.w;
   timing=vec3(l,lightColor.w,uTime*4.43+upVector.w*.87);
   c=lightColor.rgb*travel.w;
   xy=p;
   gl_Position=projectionMatrix*vec4(vert,1.);
 }
`
const radianceFragment = `
 varying vec3 c;
 varying vec2 xy;
 varying vec3 timing;
 void main(){
   float l=timing.x,w=timing.y,t=timing.z;
   float r=length(xy);
   float tip=exp(-r*39.)+exp(-r*16.)*.159;
   float ray=exp(-abs(xy.y)*268.-abs(xy.x)*17.);
   float spark=exp(-abs(xy.x-.89*xy.y)*288.-r*43.);
   float glint=(.67+.33*cos(t*1.71))*(spark*1.43+ray*.72);
   float end=abs(xy.x-clamp(xy.x,.0,l));
   float edge=length(vec2(end,xy.y));
   float veil=exp(-edge*14.1)*(.117+.059*w);
   float bright=.63+.37*sin(t+xy.x*7.2);
   float arc=exp(-edge*37.)*(.081+.069*bright);
   float mask=1.-smoothstep(.158,.226,max(edge,r*(1.-step(.0,xy.x))));
   float lengthFade=.58+.42*smoothstep(.0,.33,l);
   vec3 haze=c*(veil+arc)*lengthFade*mask;
   vec3 glow=(c+max(c.g,c.r)*vec3(.55,.52,.421))*(tip*.947+glint);
   gl_FragColor=vec4(haze+glow,1.);
 }
`
// Two strands coil around the true axis and spin with the crossguard.
// Sample the tangent in the view to preserve their apparent width.
const silkVertex =
  instance +
  `
 varying vec2 st;
 varying vec3 c;
 varying vec3 speed;
 vec3 section(float k,float time,float j){
   vec3 axis=travel.xyz,up=upVector.xyz;
   float r=.016+.023*k+(.026+.019*lightColor.w)*sin(k*3.141593);
   float a=3.141593*j+time*1.29+6.37*k+.43*sin(time*.37+k*2.);
   r*=smoothstep(.0,.173,k);
   vec3 plane=up*cos(a)+cross(axis,up)*sin(a);
   return rootEdge.xyz+rootEdge.w*(plane*r-.84*k*axis);
 }
 void main(){
   float x=position.x,y=position.y,j=position.z;
   float t=uTime*2.87+upVector.w*2.39;
   vec3 p=section(x,t,j);
   vec3 q=section(x+.0023,t,j);
   vec3 right=cross(cameraPosition-p,q-p);
   vec3 side=right*inversesqrt(max(dot(right,right),1.e-12));
   float r=rootEdge.w*(.0083+.0043*lightColor.w);
   vec3 world=p+side*y*r;
   st=vec2(x,y);speed=vec3(t+j*1.79,lightColor.w,j);
   c=lightColor.rgb*travel.w;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }
`
const silkFragment = `
 varying vec2 st;
 varying vec3 c,speed;
 void main(){
   float a=speed.x+st.x*6.973;
   float d=abs(st.y);
   float k=smoothstep(.021,.14,st.x)*(1.-smoothstep(.813,.996,st.x));
   float glow=pow(.5+.5*sin(a),3.);
   float soft=exp(-5.*d)*(.311+.67*glow);
   float f=max(.083,fwidth(st.y));
   float silk=(1.-smoothstep(.0,.117+f,d))*min(1.,.315/f);
   float gain=glow+.12+.41*speed.y;
   vec3 thread=(c+.17*max(c.r,c.g))*(soft+silk);
   gl_FragColor=vec4(thread*k*gain,1.);
 }
`
function strip(n, count) {
  const geometry = new T.InstancedBufferGeometry(),
    p = [],
    cells = []
  for (let k = 0; k < count; k++) {
    for (let i = 0; i <= n; i++) {
      const j = p.length / 3
      p.push(i / n, -1, k, i / n, 1, k)
      if (i < n) cells.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geometry.setIndex(cells)
  return geometry
}
function layer(ctx, g, mat) {
  const mesh = new T.Mesh(g, mat)
  mesh.frustumCulled = false
  mesh.layers.enable(2)
  mesh.renderOrder = 4
  ctx.scene.add(mesh)
  return mesh
}
export function weavingLight(ctx, count) {
  const values = {},
    up = new T.Vector3()
  for (const attr of ['rootEdge', 'travel', 'lightColor', 'upVector']) {
    values[attr] = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage)
  }
  const create = (g, vertexShader, fragmentShader) => {
    for (let attr in values) g.setAttribute(attr, values[attr])
    const mat = new T.ShaderMaterial({
      ...additive,
      uniforms: { uTime: ctx.u.uTime },
      vertexShader,
      fragmentShader
    })
    return layer(ctx, g, mat)
  }
  const halo = create(strip(16, 1), radianceVertex, radianceFragment)
  const yarn = create(strip(51, 2), silkVertex, silkFragment)
  function set(i, tip, dir, q, hue, size, brightness, wake) {
    up.set(0, 1, 0).applyQuaternion(q)
    values.rootEdge.setXYZW(i, ...tip, size)
    values.travel.setXYZW(i, ...dir, brightness)
    values.lightColor.setXYZW(i, ...rgb(hue), wake)
    values.upVector.setXYZW(i, up.x, up.y, up.z, i)
  }
  function finish(n) {
    halo.geometry.instanceCount = yarn.geometry.instanceCount = n
    halo.visible = n > 0
    yarn.visible = n > 0 && !ctx.reduce
    if (n > 0) for (let attr in values) values[attr].needsUpdate = true
  }
  return { set, finish }
}
