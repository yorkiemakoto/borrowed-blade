import * as T from 'three'
import { captureLayer } from '../render/probes.js'
import { edgeLights } from '../render/edgeLight.js'
import { Forge, PI, TAU, rng, sin, cos } from '../core/forge.js'
import { environment, shadows, effectLight, optics } from '../render/light.js'

function engrave() {
  const tex = document.createElement('canvas'),
    size = 2048
  tex.width = tex.height = size
  const p = tex.getContext('2d')
  p.translate(size * 0.5, size * 0.5)
  p.scale(size / 9.24, size / 9.24)
  p.strokeStyle = '#fff'
  p.fillStyle = '#fff'
  p.lineWidth = 0.013
  p.lineJoin = 'round'
  function line(...v) {
    p.beginPath()
    p.moveTo(v[0], v[1])
    for (let i = 2; i < v.length; i += 2) p.lineTo(v[i], v[i + 1])
    p.stroke()
  }
  function ring(r, t = 1, a = 0, b = TAU) {
    p.lineWidth = 0.012 * t
    p.beginPath()
    p.arc(0, 0, r, a, b)
    p.stroke()
    p.lineWidth = 0.013
  }
  function diamond(x, y, w, l, fill = true) {
    p.beginPath()
    p.moveTo(x - w, y)
    p.lineTo(x, y - l)
    p.lineTo(x + w, y)
    p.lineTo(x, y + l)
    p.closePath()
    fill ? p.fill() : p.stroke()
  }
  p.globalAlpha = 0.86
  for (let r of [4.5, 4.385, 4.12, 4.064, 1.65, 1.335, 0.987, 0.93, 0.28, 0.16]) ring(r)
  ring(4.44, 2.2)
  ring(1.388, 2.1)
  ring(3.72, 0.75)
  for (let j = 0; j < 8; j++) {
    p.save()
    p.rotate((TAU * j) / 8)
    for (let k = 0; k < 3; k++) {
      let l = 1.46 + 0.058 * k
      p.lineWidth = 0.031
      if (j & (1 << k)) {
        line(-0.2, l, -0.026, l)
        line(0.026, l, 0.2, l)
      } else line(-0.2, l, 0.2, l)
    }
    p.lineWidth = 0.012
    p.save()
    p.rotate(PI / 8)
    diamond(0, 1.51, 0.062, 0.121, false)
    diamond(0, 1.51, 0.028, 0.057)
    p.restore()
    p.beginPath()
    p.moveTo(0, 0.27)
    p.bezierCurveTo(0.08, 0.42, 0.31, 0.54, 0, 0.89)
    p.bezierCurveTo(-0.28, 0.68, -0.12, 0.39, 0, 0.27)
    p.stroke()
    diamond(0, 0.58, 0.055, 0.23)
    p.save()
    p.rotate(PI / 8)
    p.beginPath()
    p.moveTo(0, 0.37)
    p.lineTo(0.084, 0.58)
    p.quadraticCurveTo(0.045, 0.76, 0, 0.795)
    p.quadraticCurveTo(-0.08, 0.7, -0.086, 0.58)
    p.fill()
    p.restore()
    for (let n of [-1, 1]) {
      p.save()
      p.scale(n, 1)
      p.beginPath()
      p.moveTo(0, 1.046)
      p.quadraticCurveTo(0.14, 1.29, 0.4, 1.17)
      p.bezierCurveTo(0.55, 1.045, 0.31, 0.99, 0.27, 1.088)
      p.quadraticCurveTo(0.24, 1.19, 0.359, 1.116)
      p.stroke()
      line(0.16, 4.21, 0.3, 4.21, 0.33, 4.27, 0.3, 4.31, 0.24, 4.31, 0.24, 4.26)
      p.restore()
    }
    diamond(0, 4.221, 0.134, 0.15, false)
    diamond(0, 4.221, 0.07, 0.094)
    p.globalAlpha = 0.42
    line(0, 1.69, 0, 2.84)
    line(0, 3.15, 0, 3.69)
    diamond(0, 2.985, 0.065, 0.165, false)
    diamond(0, 2.985, 0.03, 0.107)
    line(-0.04, 1.72, -0.04, 2.08)
    line(0.04, 1.72, 0.04, 2.08)
    p.globalAlpha = 0.79
    for (let k = -3; k <= 3; k++) {
      p.save()
      p.rotate(k * 0.096)
      if (k !== 0) diamond(0, 3.726, 0.013, 0.054)
      p.restore()
    }
    p.restore()
  }
  for (let i = 0; i < 96; i++) {
    p.save()
    p.rotate((i * TAU) / 96)
    const w = 0.135
    if (i % 12 > 1 && i % 12 < 11) {
      line(-w, 4.18, -w, 4.33, 0.064, 4.33, 0.064, 4.25, -0.019, 4.25, -0.019, 4.276)
      line(-0.085, 4.28, -0.085, 4.187, w, 4.187, w, 4.26)
    }
    p.restore()
  }
  const t = new T.CanvasTexture(tex)
  t.anisotropy = 4
  return t
}

// Every paver is a shallow solid. Three progressively inset perimeter loops
// give the chipped edges a real bevel, with irregular joints between stones.
function paving() {
  const p = [],
    uv = [],
    traits = [],
    ids = [],
    rand = rng(63246),
    heights = []
  const s = (a, b) => a + (b - a) * rand()
  function piece(r0, r1, a, b, ring) {
    const start = p.length / 3,
      diff = b - a
    const set = [],
      circle = !r0,
      steps = circle ? 144 : 11
    const dz = s(-0.005, 0.004),
      height = dz + (circle ? 0.004 : 0)
    heights.push({ r0, r1, a, b, height })
    const hue = s(0.77, 1.18),
      gap = s(0.002, 0.005),
      texRot = s(-0.2, 1.5)
    const sx = rand() * 10,
      sz = rand() * 10,
      sa = sin(texRot),
      ca = cos(texRot)
    function edge(turn, t, k = 0) {
      let u = turn,
        v = t
      const chip = s(0.0, 0.001) + 0.018 * rand() ** 8
      set.push({ u, v, chip, k, delta: s(-0.002, 0.002) })
    }
    if (circle) {
      for (let i = 0; i < steps; i++) edge(i / steps, 1)
    } else {
      for (let i = 0; i < steps; i++) edge(i / steps, 1)
      for (let j = 0; j < 9; j++) edge(1, 1 - j / 9)
      for (let i = 0; i < steps; i++) edge(1 - i / steps, 0)
      for (let j = 0; j < 9; j++) edge(0, j / 9)
    }
    const N = set.length
    const vertex = (x, y, z, visibility, edge, rough) => {
      p.push(x, y, z)
      uv.push(sx + (x * ca - z * sa) * 0.605, sz + (x * sa + z * ca) * 0.605)
      traits.push(hue * visibility, edge, rough)
    }
    const faces = (i, j, x, y) => ids.push(i, x, j, j, x, y)
    for (let k = 0; k < 5; k++) {
      const inset = [0.0008, 0.001, 0.008, 0.017, 0.058][k]
      for (let j = 0; j < N; j++) {
        const { u, v, chip, delta } = set[j]
        const r = r0 + (r1 - r0) * v
        const gap1 = gap + inset + chip * [0.06, 0.36, 0.91, 0.31, 0.04][k]
        let ang = a + diff * u + (circle ? 0 : (gap1 * (1 - 2 * u)) / r)
        let radius = r + gap1 * (1 - 2 * v)
        if (circle) radius = r1 - gap1
        const y =
          height +
          [-0.069, -0.01, -0.0014, 0, 0][k] +
          delta * (k < 3 ? 0.61 : 0.21) -
          chip * [0, 0.77, 0.41, 0.07, 0][k]
        vertex(
          cos(ang) * radius,
          y,
          sin(ang) * radius,
          [0.13, 0.66, 0.983, 1, 1][k],
          [1, 0.86, 0.43, 0.058, 0][k],
          (rand() - 0.5) * 0.16
        )
        if (k) {
          const prev = start + (k - 1) * N
          const f = prev + j,
            g = prev + ((j + 1) % N)
          faces(f, g, f + N, g + N)
        }
      }
    }
    const tip = p.length / 3,
      mid = (a + b) / 2,
      rad = circle ? 0 : (r1 + r0) * 0.5
    vertex(cos(mid) * rad, height, sin(mid) * rad, 1, 0, 0)
    for (let j = 0; j < N; j++) ids.push(tip, tip - N + ((j + 1) % N), tip - N + j)
  }
  piece(0, 0.995, 0, TAU, -1)
  let r = 0.995
  for (const [k, [R, count, offset]] of [
    [1.392, 10, 0],
    [1.675, 12, 0.32],
    [2.325, 15, 0.44],
    [2.915, 19, 0.15],
    [3.682, 23, 0.11],
    [4.092, 31, 0.45],
    [4.615, 34, 0.32]
  ].entries()) {
    let last = offset
    for (let i = 0; i < count; i++) {
      const next = (i + 1 === count ? TAU : (TAU * (i + 1 + s(-0.08, 0.08))) / count) + offset
      piece(r, R, last, next, k)
      last = next
    }
    r = R
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('edge', new T.Float32BufferAttribute(traits, 3))
  g.setIndex(ids)
  g.computeVertexNormals()
  g.userData.floor = (x, z) => {
    const r = Math.hypot(x, z),
      angle = Math.atan2(z, x)
    return heights.find((s) => r >= s.r0 && r < s.r1 && (angle + TAU - s.a) % TAU < s.b - s.a)?.height ?? 0
  }
  return g
}

export function makeCourt(ctx) {
  const { scene, u, world, library: pack } = ctx
  const base = new Forge(),
    n = 136
  base.rod([0, -0.71, 0], [0, -0.098, 0], 4.57, 4.61, 0x262b32, n)
  base.style(0.77).rod([0, -0.181, 0], [0, -0.126, 0], 4.615, 4.621, 0x926e3d, n)
  base.style().rod([0, -0.116, 0], [0, -0.048, 0], 4.635, 4.608, 0x1c211e, n, true)
  base.make(scene, world)
  const floorU = {
    ...u,
    uMark: { value: engrave() },
    uHero: { value: new T.Vector3(-2.43, 0, 0) },
    uRival: { value: new T.Vector3(2.43, 0, 0) },
    uSoles: { value: Array.from({ length: 4 }, () => new T.Vector3()) },
    uSlate: { value: pack.schistA },
    uCrackMap: { value: pack.schistN },
    uGravel: { value: pack.grainA },
    uGravelSlope: { value: pack.grainN },
    uMoss: { value: pack.mossA }
  }
  const mat = new T.ShaderMaterial({
    uniforms: floorU,
    side: T.DoubleSide,
    vertexShader: `
   attribute vec3 edge;
   uniform mat4 uMirror;
   varying vec4 vReflection;
   varying vec3 vWP,vNormal,vEdge;
   varying vec2 st;
   void main(){
     vec4 wp=modelMatrix*vec4(position,1.);
     vWP=wp.xyz;vNormal=normal;st=uv;vEdge=edge;
     vReflection=uMirror*wp;
     gl_Position=projectionMatrix*viewMatrix*wp;
   }`,
    fragmentShader:
      environment +
      shadows +
      effectLight +
      optics +
      edgeLights +
      `
   varying vec3 vWP,vNormal,vEdge;
   varying vec2 st;
   varying vec4 vReflection;
   uniform sampler2D uMark,uSlate,uCrackMap,uGravel,uGravelSlope,uRefl,uMoss,uRainField,uPowder;
   uniform vec3 uHero,uRival,uSoles[4];
   float actorAO(vec3 c){
     vec2 a=vWP.xz-c.xz;
     float h=exp(-max(c.y,0.)*2.7);
     return exp(-2.7*dot(a,a))*h;
   }
   float contactShade(vec3 p){
     vec2 d=(vWP.xz-p.xz)*vec2(.63,1.);
     return exp(-dot(d,d)*66.)*exp(-max(p.y-.092,0.)*16.);
   }
   float etch(vec2 p){return texture2D(uMark,p).a;}
   void main(){
     vec3 V=normalize(cameraPosition-vWP);
     vec2 p=vWP.xz;
     float r=length(p);
     vec3 N=normalize(vNormal);
     if(N.y<0.)N=-N;
     float edge=sat(vEdge.y);
     float shade=occlusion(vWP,vec3(0.,1.,0.));
     float ao=(1.-.54*max(actorAO(uHero),actorAO(uRival)));
     float foot=0.,warmth=0.;
     for(int i=0;i<4;i++)foot+=contactShade(uSoles[i]);
     ao*=1.-.81*sat(foot);
     for(int j=0;j<5;j++){
        vec4 l=uLamps[j];
        float d=distance(p,l.xz)/l.w;
        ao*=.35+.65*smoothstep(.205,.429,d);
        warmth=max(warmth,1.-smoothstep(.21,.783,d));
     }
     vec2 xy=st*.76;
     vec3 rock=texture2D(uSlate,xy).rgb;
     vec3 crack=texture2D(uCrackMap,xy).rgb;
     vec3 fine=texture2D(uGravel,st*2.06).rgb;
     vec3 gritty=texture2D(uGravelSlope,st*2.06).rgb;
     float fleck=fine.g;
     float value=lightness(rock)*.65+lightness(fine)*.40;
     float wear=smoothstep(.14,.38,value);
     float cloud=fbm(p*.83+rock.r*.26);
     vec3 stone=mix(vec3(.171,.204,.212),vec3(.457,.494,.495),cloud);
     stone*=clamp(value*2.74,.36,1.56)*vEdge.x;
     stone+=vec3(.058,.021,-.011)*smoothstep(.37,.76,fbm(st*2.1));
     float lichen=smoothstep(.43,.74,cloud+edge*.19)*smoothstep(3.175,4.627,r);
     stone=mix(stone,texture2D(uMoss,p*1.191).rgb*vec3(.69,.79,.47),lichen*.64);
     vec2 mark=p*vec2(1.,-1.)/9.24+.5;
     float raw=etch(mark);
     vec2 diff=vec2(.00055,0.);
     vec2 emb=vec2(etch(mark+diff)-etch(mark-diff),etch(mark-diff.yx)-etch(mark+diff.yx));
     float inlay=raw*wear*(1.-edge)*(.75+.25*wear);
     vec3 metal=mix(vec3(.83,.615,.33),vec3(.71,.77,.76),stars*.88+.22*uStorm)*(.74+.76*value);
     float wetness=.29+.617*uStorm+.24*stars;
     float pool=smoothstep(.51-.15*wetness,.68-.14*wetness,cloud+(value-.32)*.47-.18*edge);
     float wet=clamp(wetness*.37+pool*.79+.08*uStorm,.0,1.);
     float standing=wet*wet*uStorm*(1.-edge);
     vec2 ripples=vec2(0.);
     if(uStorm>.001){
       vec4 slope=texture2D(uRainField,p/9.61+.5,-.512);
       ripples=(slope.rg-slope.ba)*standing;
     }
     vec3 albedo=mix(linearise(stone)*mix(1.,.46,wet),linearise(metal),inlay);
     vec2 slope=(crack.xy-.502)*.48+(gritty.xy-.502)*.347;
     vec3 bump=relief(N,vWP,st,.502+slope,mix(1.,.19,wet));
     bump=normalize(bump+vec3(emb.x,0.,emb.y)*.147);
     bump=normalize(bump+vec3(ripples.x,0.,ripples.y)*.398);
     float rough=clamp(mix(.62,.193,wet)+.27*(crack.z-.52)+.15*edge+vEdge.z-inlay*.14-.123*standing,.104,.93);
     float snow=0.;
     if(stars>.001){
       vec2 field=p/9.36+.5;
       vec2 tracks=texture2D(uPowder,field,-.4).rg;
       vec2 wind=mat2(.844,.536,-.536,.844)*p;
       float veil=fbm(wind*vec2(2.073,8.764)+.57*cloud);
       float cover=fbm(wind*vec2(1.37,3.52)+veil*.76+cloud*.412);
       cover=.62*cover+.38*veil;
       float granules=nz(p*124.);
       float f=cover+.107*(granules-.49)+.263*(value-.311)+.165*(cloud-.5);
       float ramp=smoothstep(.99,3.95,r);
       f+=.072*edge+.17*tracks.g-.346*tracks.r-.225*warmth;
       f+=.158*ramp+.136*smoothstep(3.1,4.51,r);
       float mask=smoothstep(.425,.828,f)*smoothstep(1.034,1.922,r);
       snow=stars*pow(mask,1.49)*smoothstep(.16,.72,N.y+.32*edge);
       vec3 powder=mix(vec3(.306,.388,.492),vec3(.737,.856,.983),sat(cover+granules*.38));
       vec3 surface=normalize(vec3((gritty.x-.5)*.19,1.,(gritty.y-.5)*.19));
       vec3 trackTangent=vec3(dFdx(vWP.x),0.,dFdx(vWP.z));
       vec3 trackSide=vec3(dFdy(vWP.x),0.,dFdy(vWP.z));
       float height=.016*mask+.009*tracks.g-.014*tracks.r;
       float det=trackTangent.x*trackSide.z-trackTangent.z*trackSide.x;
       vec2 tilt=sign(det)*(vec2(trackSide.z,-trackSide.x)*dFdx(height)+
                       vec2(-trackTangent.z,trackTangent.x)*dFdy(height))/max(.000001,abs(det));
       surface.xz-=clamp(tilt,vec2(-.59),vec2(.59))*.278;
       bump=normalize(mix(bump,surface,snow));
       albedo=mix(albedo*vec3(1.-.224*tracks.r),powder*(1.-.302*tracks.r),snow);
       rough=mix(rough,.78,snow);
       wet*=1.-snow;
       inlay*=1.-snow;
       ao*=1.-.192*tracks.r;
     }
     vec3 color=litSurface(vWP,bump,V,albedo,inlay*.78,rough,ao,shade,.043+snow*.163,1.);
     color+=edgeLight(vWP,bump,V,albedo,inlay*.78,rough)*ao;
     vec2 offset=bump.xz*(.102-.057*wet)+ripples*.055;
     vec2 uv=vReflection.xy/vReflection.w*.5+.5;
     vec2 mirrorUV=clamp(uv+offset,.002,.998);
     vec3 re=textureLod(uRefl,mirrorUV,rough*4.6+.45).rgb;
     float fresnel=.042+.63*pow5(1.-sat(V.y));
     float gloss=(.084+.60*wet*wet+.37*standing)*(1.-edge)*(1.-.48*inlay);
     color*=1.-.234*standing;
     float lip=dot(ripples,V.xz);
     float ridge=length(ripples);
     color+=min(re,vec3(2.1))*gloss*fresnel*ao*(1.-.38*shade)*(1.-snow);
     color*=1.-min(.61,max(.0,-lip)*1.63);
     color+=(.43*ridge+max(.0,lip)*1.45)*vec3(.266,.429,.517);
     color+=linearise(metal)*inlay*.041*ao;
     gl_FragColor=vec4(color,1.);
   }`
  })
  const g = paving()
  ctx.floorAt = g.userData.floor
  const disk = new T.Mesh(g, mat)
  disk.name = '承剑台'
  disk.layers.enable(captureLayer)
  scene.add(disk)
  return floorU
}
