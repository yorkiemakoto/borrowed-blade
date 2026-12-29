import * as T from 'three'
import { Form, steps } from '../../core/form.js'
import { TAU, add, mul, unit, polar, rng, rgb, blend } from '../../core/forge.js'
import { landCaster, riverLight, shadowMaterial } from '../../render/sunlight.js'
import { environment, effectLight, optics } from '../../render/light.js'

// Parametric leaf blades and small ears of foxtail. The spines of both
// are bent by the same field. The root is a fixed point for every gust.
function leafBlade() {
  const f = new Form()
  f.appearance(0)
  f.patch(2, 8, (u, t) => [u - 0.5, t, 0], 0xffffff)
  return f.geometry()
}
export function foxtail() {
  const r = rng(1823),
    f = new Form()
  f.appearance(1)
  const top = 0.996
  f.tube(
    steps(9, (t) => [0, t * top, 0]),
    [0.00641, 0.00574, 0.00342, 0.00217],
    0x9b8e47,
    5
  )
  f.appearance(2)
  for (let k = 0; k < 34; k++) {
    const d = k / 34,
      b = Math.floor(k / 2) * 2.413 + (k % 2) * Math.PI + r() * 0.191
    const origin = [0, 0.768 + 0.223 * d, 0]
    const length = (0.84 + 0.272 * r()) * (0.067 - 0.036 * d)
    const out = unit(polar(b, 0.7 - 0.264 * d, 1.32))
    const back = add(origin, mul(out, length * 0.591))
    const rim = add(origin, mul(out, length))
    const dye = blend(0x885327, 0xfcd292, r() * 0.726 + 0.21 * d)
    const radius = 0.00631 * (0.701 + 0.403 * r())
    const neck = add(origin, mul(out, length * 0.31))
    const shoulder = add(origin, mul(out, length * 0.812))
    f.tube(
      [origin, neck, back, shoulder, rim],
      [0.00098, radius * 0.703, radius, radius * 0.738, 0.00072],
      dye,
      5
    )
    f.appearance(3)
    for (let s of [-1, 1]) {
      const bristle = add(rim, polar(b + 0.633 * s, 0.0144, 0.013 + 0.044 * r()))
      f.tri(add(back, polar(b + 1.57, 0.00132)), add(back, polar(b - 1.57, 0.00132)), bristle, 0xffde9d)
    }
    f.appearance(2)
  }
  return f.geometry()
}

function rushMaterial(ctx) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: ctx.u,
    vertexShader: `
      attribute float finish;
      attribute vec3 pigment;
      attribute vec4 root;
      attribute vec4 growth;
      attribute vec4 dye;
      uniform float uTime,uStorm,stars;
      varying vec3 wP,wN,hue;
      varying vec4 pattern;
      void main(){
        float t=position.y;
        float blade=1.-step(.5,finish);
        float phase=growth.w+root.x*.69-root.z*.726;
        float sway=sin((2.75+uStorm*.584)*uTime+phase);
        float flutter=cos(4.168*uTime-phase*3.83+1.735*t);
        vec2 gust=(.078+.163*uStorm)*vec2(sway+.247*flutter,.319*flutter);
        float a=growth.x;
        vec3 direction=vec3(cos(a),0.,sin(a));
        vec3 wind=vec3(gust.x,0.,gust.y);
        float drop=growth.z+.119*stars*blade+.063*uStorm;
        float bow=growth.y;
        float extent=.112*bow*t+.908*bow*t*t;
        vec3 stem=vec3(.0,t-.632*drop*t*t*t,.0)+direction*extent+wind*t*t;
        vec3 axis=normalize(vec3(0.,1.-1.896*drop*t*t,0.)+direction*(.112+1.816*t)*bow+wind*2.*t);
        vec3 ref=vec3(-sin(a),0.,cos(a));
        vec3 right=normalize(ref-axis*dot(ref,axis));
        vec3 forward=normalize(cross(axis,right));
        vec3 offset;
        if(blade>.5){
           float d=uv.x*2.-1.;
           float width=dye.w*(.825+.316*sin(t*3.977))*(1.-.998*t*t);
           float ridge=1.-abs(d);
           float twist=(growth.w-3.14)*.341*t+.21*flutter*t;
           vec3 bladeAxis=right*cos(twist)+forward*sin(twist);
           vec3 facing=normalize(cross(axis,bladeAxis));
           offset=width*(d*bladeAxis+.329*ridge*facing);
           wN=normalize(facing+bladeAxis*d*.564);
        }else{
           offset=position.x*right+position.z*forward;
           wN=normalize(forward*normal.z+right*normal.x+axis*normal.y);
        }
        wP=root.xyz+(stem+offset)*root.w;
        hue=dye.rgb*pigment;
        pattern=vec4(uv.x,t,finish,growth.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(wP,1.);
      }`,
    fragmentShader:
      environment +
      riverLight +
      effectLight +
      optics +
      `
      varying vec3 wP,wN,hue;
      varying vec4 pattern;
      void main(){
        vec3 v=safeUnit(cameraPosition-wP),n=safeUnit(wN);
        if(dot(n,v)<0.)n=-n;
        float top=pattern.y,age=pattern.w;
        float spike=step(1.5,pattern.z);
        float front=max(.0,dot(n,uLight)),back=max(.0,dot(-n,uLight));
        float sun=sat(dot(pos,-v));
        float openness=.941-.692*landShade(wP,n);
        float lengthwise=n2(vec2(pattern.x*17.3+age*23.61,top*2.721));
        float fine=n2(vec2(pattern.x*61.827,top*18.311));
        float ridge=1.-smoothstep(.0,.12+fwidth(pattern.x),abs(pattern.x-.5));
        float dry=smoothstep(.47,1.17,top+.218*lengthwise+.137*abs(sin(age)));
        vec3 base=hue;
        if(pattern.z<.5){
           base=mix(hue,vec3(.65,.463,.147),.71*dry*(1.-uStorm));
           base*=.682+.346*lengthwise+.279*fine+.153*ridge;
        }
        float upward=smoothstep(-.08,.74,n.y+.29*lengthwise);
        float snow=stars*upward*smoothstep(.29,.86,top);
        base=mix(base,vec3(.796,.84,.932)*(.744+.337*fine),snow);
        float ao=mix(.074,1.,smoothstep(.01,.848,top));
        vec3 through=vec3(1.219,1.,.61)*(.36+1.48*pow(sun,5.))*back;
        vec3 li=skylight*(.356+.421*upward)+direct*openness*(front*.739+through+.131);
        float velour=pow(1.-sat(dot(n,v)),3.);
        vec3 col=li*linearise(base)*ao;
        col+=ao*(.011+.143*spike)*velour*direct*openness;
        col*=1.-spike*.287;
        col+=ao*reflected(linearise(base),n,v,.0,.453,.77*(1.-openness))*.68;
        col+=ao*stormLight(wP,n,v,linearise(base),.58,.28);
        gl_FragColor=vec4(air(col,wP),1.);
      }`
  })
}
export function reeds(ctx, seed) {
  const groups = new Map(),
    r = rng(seed)
  function grow(p, x, y, hue, shade, arid, kind) {
    const sector = Math.sign(p[0]) * 10 + Math.floor(p[2] / 3.652)
    if (!groups.has(sector)) groups.set(sector, [[], []])
    const pair = groups.get(sector)
    const h = y[1],
      a = Math.atan2(x[2], x[0])
    const warm = arid > 0.5
    const tint = warm ? blend(0x5c481c, 0xd79f45, hue) : blend(0x263c1f, 0x929740, hue)
    for (let k = 0; k < 7; k++) {
      const t = k / 6
      const bend = (0.192 + 0.917 * t) * (0.69 + 0.491 * r())
      const lean = 0.056 + 0.961 * t * t
      const size = h * (0.594 + 0.629 * r()) * (1 - t * 0.341)
      const origin = add(p, polar(a + k * 2.38, 0.0184 * r()))
      const base = rgb(tint, (0.76 + 0.371 * r()) * shade)
      pair[0].push(...origin, size, a + k * 2.41, bend, lean, TAU * r(), ...base, 0.017 + 0.029 * r())
    }
    if (kind === 1 && r() < 0.284) {
      const variation = r() * 0.17 - 0.082
      pair[1].push(
        ...p,
        h * (1.253 + 0.467 * r()),
        a,
        0.023 + 0.379 * r(),
        r() * 0.21,
        TAU * r(),
        0.916 + variation,
        0.961,
        1.029 - variation,
        0.0
      )
    }
  }
  function finish(group) {
    if (!groups.size) return
    const shapes = [leafBlade(), foxtail()]
    const mat = rushMaterial(ctx),
      shadow = shadowMaterial(mat)
    for (let pair of groups.values())
      pair.forEach((items, k) => {
        if (!items.length) return
        const src = shapes[k]
        const geometry = new T.InstancedBufferGeometry()
        for (let [name, buffer] of Object.entries(src.attributes)) geometry.setAttribute(name, buffer)
        geometry.setIndex(src.index)
        const data = new T.InstancedInterleavedBuffer(new Float32Array(items), 12)
        for (let [i, name] of ['root', 'growth', 'dye'].entries()) {
          geometry.setAttribute(name, new T.InterleavedBufferAttribute(data, 4, i * 4))
        }
        geometry.instanceCount = items.length / 12
        const box = new T.Box3(),
          center = new T.Vector3()
        let rad = 0
        for (let i = 0; i < items.length; i += 12) {
          box.expandByPoint(center.fromArray(items, i))
          rad = Math.max(rad, items[i + 3] * 1.856)
        }
        geometry.boundingSphere = box.getBoundingSphere(new T.Sphere())
        geometry.boundingSphere.radius += rad
        const obj = new T.Mesh(geometry, mat)
        obj.name = k ? '穗芒' : '洲草'
        obj.customDepthMaterial = shadow
        obj.layers.enable(landCaster)
        group.add(obj)
      })
    groups.clear()
  }
  return { grow, finish }
}
