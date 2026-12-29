import { depthPoint } from './depthPoint.js'
import { iris, defocus } from './iris.js'
import { temporal } from './resolve.js'
import * as T from 'three'

const vert = `
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const shared = `
 varying vec2 vUv;
 uniform sampler2D sceneMap,depthMap,glowMap,aoMap,from;
 uniform vec2 px,sunUV,invProject,axis;
 uniform float stars,uStorm,quality,radiance;
 float dist(vec2 p){
   float z=texture2D(depthMap,p).x;
   return 13./(200.-z*199.935);
 }
 vec3 point(vec2 p){
   // Half-resolution AO otherwise reads depth exactly on a four-texel
   // boundary. Reconstruct positions on the same centres as the depth.
   p=clamp((floor(p/px)+.5)*px,.5*px,1.-.5*px);
   return vec3((p*2.-1.)*invProject,-1.)*dist(p);
 }
 float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
`
// View-space occlusion. Pick the nearer derivative across depth breaks so
// silhouettes do not borrow a normal from the landscape behind the fighter.
const aoFrag =
  shared +
  `
 void main(){
   vec2 uv=(floor(vUv/px)+.5)*px;
   vec3 p=point(uv);
   float z=-p.z;
   if(z>24. || z<.17){gl_FragColor=vec4(1.,1.,0.,1.);return;}
   vec3 dx=point(uv+vec2(px.x,0.))-p,dx2=p-point(uv-vec2(px.x,0.));
   vec3 dy=point(uv+vec2(0.,px.y))-p,dy2=p-point(uv-vec2(0.,px.y));
   if(abs(dx.z)>abs(dx2.z))dx=dx2;
   if(abs(dy.z)>abs(dy2.z))dy=dy2;
   vec3 n=normalize(cross(dx,dy));
   float occ=0.;
   float r=noise(gl_FragCoord.xy);
   vec2 v=vec2(cos(r*6.283),sin(r*6.283));
   mat2 spin=mat2(-.73736887,.67549029,-.67549029,-.73736887);
   float radius=mix(.019,.323,smoothstep(.23,5.,z));
   vec2 rad=.5*radius/(invProject*z);
   for(int i=0;i<14;i++){
     v=spin*v;
     float t=(float(i)+r+.25)/14.;
     vec2 offset=rad*(.032+t*t)*v;
     vec3 delta=point(uv+offset)-p;
     float dd=dot(delta,delta);
     float visible=max(0.,(dot(n,delta)-radius*.011)*inversesqrt(dd+1.e-8)-.058);
     occ+=visible*(1.-smoothstep(.051,1.12,dd/(radius*radius)));
   }
   float a=clamp(1.-occ*.18,.32,1.);
   gl_FragColor=vec4(mix(a,1.,smoothstep(17.,24.,z)),z/24.,0.,1.);
 }
`
const filmFrag =
  shared +
  `
 #ifdef APERTURE
 ${defocus}
 #endif
 uniform vec4 pressureScreen;
 uniform float spreadRadius;
 float contact(vec2 uv,float z){
   if(quality<.77||z>24.)return 1.;
   float sum=.001,wt=.001;
   for(int i=-1;i<=1;i++){
    for(int j=-1;j<=1;j++){
     vec2 o=vec2(float(i),float(j));
     vec2 q=texture2D(aoMap,uv+px*o*1.77).rg;
     float w=(1.-.30*dot(o,o))*exp2(-9.4*abs(q.g*24.-z));
     sum+=q.r*w;wt+=w;
    }
   }
   return sum/wt;
 }
 vec3 film(vec3 rgb){
   vec3 c=max(vec3(0.),rgb)*(.913+.028*stars+.079*uStorm);
   // A soft highlight shoulder with a small amount of highlight desaturation.
   c=mix(c,vec3(dot(c,vec3(.24,.65,.11))),.132*smoothstep(1.37,5.,max(max(c.r,c.g),c.b)));
   c=(c*(2.23*c+.081))/(c*(2.20*c+.66)+.177);
   c=pow(clamp(c,0.,1.),vec3(.454545));
   float l=dot(c,vec3(.24,.67,.09));
   c=mix(vec3(l),c,1.039-uStorm*.108);
   vec3 cool=mix(vec3(.001,.037,.048),vec3(.011,.015,.046),stars);
   c+=cool*(1.-smoothstep(.06,.465,l))*.75;
   c+=vec3(.022,.009,-.009)*smoothstep(.36,.94,l)*(1.-.81*stars-uStorm);
   return c;
 }
 void main(){
   vec2 uv=vUv;
   float depth=dist(uv);
   if(pressureScreen.w>0.&&depth>pressureScreen.z-.784){
     // A travelling change in refractive index around a strong hit. Only
     // bend the scene at or beyond the contact plane, never the HUD.
     vec2 toWorld=invProject*(2.*pressureScreen.z);
     vec2 delta=(uv-pressureScreen.xy)*toWorld;
     float r=length(delta);
     float wave=(r-spreadRadius)/(.086+.061*spreadRadius);
     float grad=wave*exp2(-1.347*wave*wave);
     float visible=smoothstep(pressureScreen.z-.77,pressureScreen.z-.12,depth);
     float shift=grad*pressureScreen.w*visible;
     uv=clamp(uv+delta*(shift/max(r,.076))/toWorld,.0001,.9999);
     depth=dist(uv);
   }
   float farObj=smoothstep(12.7,37.,depth);
   vec3 c=texture2D(sceneMap,uv).rgb;
   float outOfFocus=0.;
   #ifdef APERTURE
   c=portrait(uv,c,depth,outOfFocus);
   #else
   if(farObj>.01&&quality>.75){
     vec2 ofs=(.5+farObj)*clamp(.00084/px.y,.63,2.3)*px;
     vec3 blur=texture2D(sceneMap,uv+ofs*vec2(.92,.06)).rgb;
     blur+=texture2D(sceneMap,uv+ofs*vec2(.42,.75)).rgb;
     blur+=texture2D(sceneMap,uv+ofs*vec2(-.47,.71)).rgb;
     blur+=texture2D(sceneMap,uv+ofs*vec2(-.88,-.04)).rgb;
     blur+=texture2D(sceneMap,uv+ofs*vec2(-.42,-.76)).rgb;
     blur+=texture2D(sceneMap,uv+ofs*vec2(.51,-.73)).rgb;
     c=mix(c,blur/6.,farObj*.70);
   }
   #endif
   float ao=mix(contact(uv,depth),1.,outOfFocus);
   c*=mix(ao,1.,smoothstep(.31,.98,max(max(c.r,c.g),c.b))*.78);
   float aspect=px.y/px.x;
   vec2 toSun=(uv-sunUV)*vec2(aspect,1.);
   float d=dot(toSun,toSun);
   vec3 bloom=texture2D(glowMap,uv).rgb;
   if(quality>.75){
     float lamp=0.;
     vec2 stepRay=(sunUV-uv)*.068;
     vec2 samplePos=uv+stepRay*noise(gl_FragCoord.xy);
     for(int i=0;i<10;i++){
       float z=dist(samplePos);
       lamp+=smoothstep(48.,174.,z)*(.102-float(i)*.005);
       samplePos+=stepRay;
     }
     vec3 veil=mix(vec3(1.,.52,.22),vec3(.24,.38,.74),stars);
     c+=veil*lamp*exp(-d*3.86)*(.104-.079*uStorm-.072*stars);
   }
   c+=bloom*(.208+.041*stars)*(1.-.829*outOfFocus);
   vec2 edge=(uv-.5)*vec2(1.51,1.69);
   c*=1.-.20*smoothstep(.32,1.34,dot(edge,edge));
   c=film(c);
   c+=(noise(gl_FragCoord.xy)-.5)*.0097;
   gl_FragColor=vec4(c,1.);
 }
`
const down =
  shared +
  `
 vec3 threshold(vec2 uv){
   vec3 c=min(texture2D(sceneMap,uv).rgb,vec3(6.));
   float m=max(max(c.r,c.g),c.b);
   return c*smoothstep(.47,1.64,m);
 }
 void main(){
   vec2 d=px*1.28;
   vec3 glow=threshold(vUv)*.20;
   glow+=(threshold(vUv+d)+threshold(vUv-d)+threshold(vUv+vec2(d.x,-d.y))+threshold(vUv+vec2(-d.x,d.y)))*.2;
   gl_FragColor=vec4(glow,1.);
 }
`
const spread =
  shared +
  `
 void main(){
   vec3 c=texture2D(from,vUv).rgb*.202;
   c+=.224*(texture2D(from,vUv+axis*1.33).rgb+texture2D(from,vUv-axis*1.33).rgb);
   c+=.121*(texture2D(from,vUv+axis*3.38).rgb+texture2D(from,vUv-axis*3.38).rgb);
   c+=.054*(texture2D(from,vUv+axis*6.23).rgb+texture2D(from,vUv-axis*6.23).rgb);
   gl_FragColor=vec4(c,1.);
 }
`
export function lens(ctx) {
  const { renderer, camera, u } = ctx
  const type = ctx.hdr ? T.HalfFloatType : T.UnsignedByteType
  const output = new T.WebGLRenderTarget(1, 1, { samples: 4, type })
  output.depthTexture = new T.DepthTexture(1, 1)
  const a = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type }),
    b = a.clone()
  const ao = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type, format: T.RGFormat })
  const screen = new T.Scene(),
    fixed = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const dims = new T.Vector2(),
    sunPos = new T.Vector3()
  const args = {
    sceneMap: { value: output.texture },
    glowMap: { value: a.texture },
    depthMap: { value: output.depthTexture },
    aoMap: { value: ao.texture },
    invProject: { value: new T.Vector2() },
    quality: { value: 1 },
    px: { value: new T.Vector2() },
    sunUV: { value: new T.Vector2() },
    uStorm: u.uStorm,
    stars: u.stars,
    pressureScreen: { value: new T.Vector4() },
    spreadRadius: { value: 0 },
    axis: { value: new T.Vector2() },
    from: { value: a.texture }
  }
  const effect = (fs) =>
    new T.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: fs,
      uniforms: args,
      depthTest: false,
      depthWrite: false
    })
  const history = temporal(ctx, args, effect)
  ctx.focus = { plane: 1, amount: 0 }
  const field = iris(ctx, shared, args, effect)
  ctx.depthPoint = depthPoint(ctx, shared, args, effect, pass)
  ctx.clearHistory = history.reset
  const portrait = effect('#define APERTURE\n' + filmFrag)
  let open = false
  const finish = effect(filmFrag),
    shrink = effect(down),
    spreadLight = effect(spread),
    contacts = effect(aoFrag)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), finish)
  quad.frustumCulled = false
  screen.add(quad)
  function resize() {
    const screen = renderer.getDrawingBufferSize(dims)
    const { scale, samples } = ctx.picture
    const x = Math.max(1, Math.round(screen.x * scale)),
      y = Math.max(1, Math.round(screen.y * scale))
    if (samples !== output.samples) {
      output.dispose()
      output.samples = samples
    }
    output.setSize(x, y)
    a.setSize(Math.max(1, x >> 2), Math.max(1, y >> 2))
    b.setSize(a.width, a.height)
    ao.setSize(Math.max(1, x >> 1), Math.max(1, y >> 1))
    args.px.value.set(1 / x, 1 / y)
    if (ctx.picture.quality > 0.76) history.resize(x, y)
    else history.resize(1, 1)
  }
  function pass(material, dest) {
    quad.material = material
    renderer.setRenderTarget(dest)
    renderer.render(screen, fixed)
  }
  function paint(enabled = true) {
    sunPos.copy(u.pos.value).transformDirection(camera.matrixWorldInverse)
    if (sunPos.z < -0.002) {
      sunPos.applyMatrix4(camera.projectionMatrix)
      args.sunUV.value.set(0.5 + 0.5 * sunPos.x, 0.5 + 0.5 * sunPos.y)
    } else args.sunUV.value.set(8, 8)
    args.quality.value = enabled ? u.uDetail.value : 0.5
    const v = camera.projectionMatrix.elements
    args.invProject.value.set(1 / v[0], 1 / v[5])
    const shock = args.pressureScreen.value
    const { x: phase, y: strength } = u.uPressure.value
    shock.w = 0
    if (strength > 0 && phase < 1 && !ctx.reduce) {
      sunPos.copy(u.uSparks.value).applyMatrix4(camera.matrixWorldInverse)
      const depth = -sunPos.z
      if (depth > 0.5) {
        sunPos.applyMatrix4(camera.projectionMatrix)
        const amplitude = 0.038 * strength * (1 - phase)
        shock.set(0.5 + 0.5 * sunPos.x, 0.5 + 0.5 * sunPos.y, depth, amplitude)
        args.spreadRadius.value = 0.152 + 1.256 * phase * strength
      }
    }
    const taa = args.quality.value > 0.76
    const active = enabled && ctx.focus.amount > 0.001 && ctx.focus.plane > 0.065
    if (active !== open) {
      if (!active) field.dispose()
      history.reset()
      open = active
    }
    history.open(taa)
    renderer.setRenderTarget(output)
    renderer.render(ctx.scene, camera)
    if (args.quality.value > 0.76) pass(contacts, ao)
    pass(shrink, a)
    args.axis.value.set(1.08 / a.width, 0)
    args.from.value = a.texture
    pass(spreadLight, b)
    args.axis.value.set(0, 1.08 / a.height)
    args.from.value = b.texture
    pass(spreadLight, a)
    if (open) field.draw(pass, output.width, output.height)
    pass(open ? portrait : finish, taa ? history.color : null)
    if (taa) history.composite(pass)
  }
  async function prime(scene) {
    // Exercise the real framebuffer format as well as compiling the GLSL.
    // Some mobile drivers defer pipeline creation until the first draw.
    const warm = new T.WebGLRenderTarget(12, 12, { samples: output.samples, type })
    const saved = renderer.getRenderTarget()
    try {
      await renderer.compileAsync(scene, camera)
      renderer.setRenderTarget(warm)
      renderer.render(scene, camera)
    } finally {
      renderer.setRenderTarget(saved)
      warm.dispose()
    }
  }
  return { resize, paint, prime, reset: history.reset }
}
