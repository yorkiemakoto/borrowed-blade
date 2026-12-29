import * as T from 'three'
import { rng, TAU, cos, sin } from '../../core/forge.js'
import { environment, shadows, effectLight, optics, lampLayout } from '../../render/light.js'

// The wind in the lower layer originates in the fight. The first impulse
// moves the dry leaf radially, then its ribs spring back under gravity.
export function groundCover(ctx) {
  const r = rng(82732)
  const shape = new T.PlaneGeometry(1, 1, 5, 4)
  const roots = [],
    traits = []
  for (let i = 0; i < 81; i++) {
    const a = TAU * r()
    const radius = i < 12 ? r() * 3.22 + 0.76 : 4.44 - 1.98 * r() ** 2
    const size = i < 15 ? 2 : 3 + Math.floor(r() * 10)
    for (let j = 0; j < size; j++) {
      const h = i < 15 ? 0.9 : 0.42
      const x = radius * cos(a) + h * (r() - 0.5),
        z = radius * sin(a) + h * (r() - 0.5)
      if (Math.hypot(x, z) > 4.59) continue
      if (lampLayout.some(([l, q, s]) => Math.hypot(x - l, z - q) < 0.26 * s)) continue
      const y = ctx.floorAt(x, z)
      roots.push(x, y + 0.003 + 0.004 * r(), z, 0.071 + 0.136 * r())
      traits.push(r() * TAU, r(), r(), Math.floor(r() * 4))
    }
  }
  shape.setAttribute('anchor', new T.InstancedBufferAttribute(new Float32Array(roots), 4))
  shape.setAttribute('traits', new T.InstancedBufferAttribute(new Float32Array(traits), 4))
  ctx.u.uWindStep = { value: new T.Vector4(0, 0, -10, 0) }
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    alphaToCoverage: true,
    uniforms: { ...ctx.u, uVein: { value: ctx.leafPrint } },
    vertexShader: `
     attribute vec4 anchor,traits;
     uniform vec4 uWindStep;
     uniform float uTime,uStorm,stars;
     varying vec2 st;
     varying vec3 wp,data;
     void main(){
       if(stars>.51){gl_Position=vec4(2.,2.,2.,1.);return;}
       vec2 diff=anchor.xz-uWindStep.xy;
       float dist=length(diff);
       float t=clamp((uTime-uWindStep.z-dist*.071)*(.81+traits.y*.67),0.,1.);
       float age=sin(3.14159*t);
       age*=age;
       float reach=(1.-smoothstep(.62,3.1,dist))*uWindStep.w;
       float weight=reach*age*(1.-.67*uStorm);
       vec3 p=anchor.xyz;
       float a=traits.x+weight*(traits.y-.5)*11.;
       vec2 x=vec2(cos(a),sin(a));
       vec2 y=vec2(-sin(a),cos(a));
       p.xz+=(x*position.x+y*position.y)*anchor.w;
       float fold=(position.x*position.x*.71+.19*position.y+.13*cos(position.y*7.+traits.y*7.))*anchor.w;
       p.y+=max(0.,fold)*.413;
       p.xz+=weight*(diff/max(dist,.003)*.572+vec2(x.x,y.y)*.41);
       p.y+=weight*(.176+traits.z*.64+position.x*anchor.w);
       vec2 cell=vec2(mod(traits.w,2.),1.-floor(traits.w*.5));
       st=(cell+.015+uv*.97)*.5;
       wp=p;
       data=vec3(traits.y,traits.z,weight);
       gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
     }`,
    fragmentShader:
      environment +
      shadows +
      effectLight +
      optics +
      `
       uniform sampler2D uVein;
       varying vec2 st;
       varying vec3 wp,data;
       void main(){
         vec4 veins=texture2D(uVein,st,-.62);
         float coverage=smoothstep(.21,.63,veins.a);
         if(coverage<.034)discard;
         vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));
         if(N.y<0.)N=-N;
         vec3 v=normalize(cameraPosition-wp);
         float shade=occlusion(wp,vec3(0.,1.,0.));
         vec3 autumn=mix(vec3(.34,.054,.014),vec3(.87,.209,.012),smoothstep(.12,.75,data.x));
         autumn=mix(autumn,vec3(.923,.517,.035),smoothstep(.75,.98,data.x));
         vec3 raw=mix(autumn,vec3(.17,.206,.094)*(.58+data.y),uStorm);
         vec3 base=mix(raw,vec3(.35,.23,.061),veins.b*.81)*(.68+.36*data.y)*(.69+.43*veins.g);
         vec3 col=litSurface(wp,N,v,linearise(base),.0,.56-.31*uStorm,.79+.18*data.z,shade,.03,.89);
         gl_FragColor=vec4(col,coverage);
       }`
  })
  const mesh = new T.InstancedMesh(shape, mat, roots.length / 4)
  mesh.name = '石上秋色'
  mesh.frustumCulled = false
  ctx.scene.add(mesh)
  return function pulse(x, z, t, strength) {
    ctx.u.uWindStep.value.set(x, z, t, ctx.reduce ? 0 : strength)
  }
}
