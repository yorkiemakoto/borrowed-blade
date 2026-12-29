import * as T from 'three'

// The river, rooftops and vessel have very different texel requirements.
// A cached sun view for the banks and a tight one tracking the skiff keep
// the arena's live map available for fingers, blades and cloth silhouettes.
export function newSun() {
  const args = {
    landVP: { value: new T.Matrix4() },
    landDepth: { value: null },
    landTexel: { value: new T.Vector2() },
    hullVP: { value: new T.Matrix4() },
    hullDepth: { value: null },
    hullTexel: { value: new T.Vector2() },
    hullWeight: { value: 0 }
  }
  return args
}
export const landCaster = 5,
  skiffCaster = 6
export function shadowMaterial(m, cutout = false) {
  return new T.ShaderMaterial({
    uniforms: m.uniforms,
    defines: m.defines,
    side: T.DoubleSide,
    colorWrite: false,
    depthTest: true,
    depthWrite: true,
    vertexShader: m.vertexShader,
    fragmentShader: cutout
      ? `
     uniform sampler2D uFrond;
     varying vec2 st;
     void main(){
       if(texture2D(uFrond,st).a<.48)discard;
       gl_FragColor=vec4(0.);
     }`
      : `void main(){gl_FragColor=vec4(0.);}`
  })
}
function cast(ctx, layer, halfX, halfY, distance, name) {
  const { renderer, scene, u } = ctx
  const cam = new T.OrthographicCamera(-halfX, halfX, halfY, -halfY, 0.035, distance * 2)
  cam.layers.set(layer)
  const target = new T.WebGLRenderTarget(1, 1, { minFilter: T.NearestFilter, magFilter: T.NearestFilter })
  const depth = new T.DepthTexture(1, 1)
  depth.minFilter = depth.magFilter = T.LinearFilter
  depth.compareFunction = T.LessEqualCompare
  target.depthTexture = depth
  u[name + 'Depth'].value = depth
  const vp = u[name + 'VP'].value,
    texel = u[name + 'Texel'].value
  const fallback = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false })
  const casters = []
  scene.traverse((o) => {
    if (!o.isMesh || !o.layers.isEnabled(layer)) return
    casters.push({ mesh: o, material: o.customDepthMaterial || fallback })
  })
  let saved = new Array(casters.length)
  function draw(center, w, h) {
    target.setSize(w, h)
    texel.set(1 / w, 1 / h)
    cam.position.copy(u.uLight.value).multiplyScalar(distance).add(center)
    cam.lookAt(center)
    cam.updateMatrixWorld()
    vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const before = renderer.getRenderTarget()
    for (let i = 0; i < casters.length; i++) {
      const c = casters[i]
      saved[i] = c.mesh.material
      c.mesh.material = c.material
    }
    try {
      renderer.setRenderTarget(target)
      renderer.render(scene, cam)
    } finally {
      for (let i = 0; i < casters.length; i++) casters[i].mesh.material = saved[i]
      renderer.setRenderTarget(before)
    }
  }
  return draw
}
export function sunViews(ctx) {
  const { u, renderer } = ctx
  const banks = cast(ctx, landCaster, 23, 15.33, 60, 'land')
  const ferry = cast(ctx, skiffCaster, 0.732, 0.741, 3, 'hull')
  const hullTexture = u.hullDepth.value
  const origin = new T.Vector3(),
    center = new T.Vector3(5.2, 3.2, -10.6)
  const lastLight = new T.Vector3()
  let lastWidth = 0
  return function drawSunViews() {
    const tier = ctx.picture.tier
    const resolution = Math.min(renderer.capabilities.maxTextureSize, [3072, 2304, 1920, 1536, 960][tier])
    if (lastWidth !== resolution || lastLight.distanceToSquared(u.uLight.value) > 1e-7) {
      lastLight.copy(u.uLight.value)
      lastWidth = resolution
      banks(center, resolution, Math.round((resolution * 2) / 3))
    }
    const ship = ctx.ferry
    u.hullWeight.value = tier <= 1 && ship?.visible ? 1 : 0
    u.hullDepth.value = u.hullWeight.value ? hullTexture : u.landDepth.value
    if (u.hullWeight.value) {
      ship.getWorldPosition(origin)
      origin.y += 0.468
      ferry(origin, 512, 512)
    }
  }
}
export const riverLight = `
  uniform mat4 landVP,hullVP;
  uniform highp sampler2DShadow landDepth,hullDepth;
  uniform vec2 landTexel,hullTexel;
  uniform float hullWeight;
  float softTap(highp sampler2DShadow field,vec3 q,vec2 texel,float z){
    vec2 a=texel*vec2(1.19,.44),b=texel*vec2(-.44,1.19);
    float s=texture(field,vec3(q.xy,z))*2.;
    s+=texture(field,vec3(q.xy+a,z));
    s+=texture(field,vec3(q.xy-a,z));
    s+=texture(field,vec3(q.xy+b,z));
    s+=texture(field,vec3(q.xy-b,z));
    return 1.-s/6.;
  }
  float landShade(vec3 p,vec3 n){
    vec3 q=(landVP*vec4(p+n*.014,1.)).xyz*.5+.5;
    vec2 edge=abs(q.xy-.5);
    float limit=max(edge.x,edge.y);
    if(limit>.5||q.z<0.||q.z>=1.)return 0.;
    float slope=1.-abs(dot(n,uLight));
    float bias=(.000074+slope*.000133)*max(1.,2380.*landTexel.x);
    return softTap(landDepth,q,landTexel,q.z-bias)*(1.-smoothstep(.433,.49,limit));
  }
  float boatShade(vec3 p,vec3 n){
    if(hullWeight<=.0)return .0;
    vec3 q=(hullVP*vec4(p+n*.00286,1.)).xyz*.5+.5;
    vec2 edge=abs(q.xy-.5);
    float limit=max(edge.x,edge.y);
    if(limit>.5||q.z<0.||q.z>=1.)return .0;
    float slope=1.-abs(dot(n,uLight));
    return softTap(hullDepth,q,hullTexel,q.z-.00027-slope*.00029)*(1.-smoothstep(.451,.494,limit));
  }
`
