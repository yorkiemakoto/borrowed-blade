import * as T from 'three'
import { site, noise } from '../terrain.js'
import { environment } from '../../render/light.js'
import { PI, clamp, rng, mix } from '../../core/forge.js'

// Each course lists the brink, impact point, breadth and volume of a spill.
// Time of flight gives a common parameter for the surface and its foam.
const spills = [
  [-6.39, 12.54, 7.13, -6.14, 10.481, 4.12, 1.68, 1],
  [-6.03, 10.61, 4.714, -5.64, 9.56, -0.32, 1.69, 0.94],
  [-6.91, 10.45, 4.708, -7.02, 9.089, 2.397, 0.89, 0.77],
  [-6.938, 9.523, 2.755, -7.05, 8.389, -0.36, 1.483, 0.8],
  [-4.841, 13.514, 7.307, -4.83, 11.085, 3.43, 0.55, 0.53],
  [-4.82, 11.194, 3.777, -4.65, 10.117, -0.334, 0.736, 0.613],
  [-3.37, 17.311, 6.02, -3.08, 15.917, 3.55, 0.58, 0.396],
  [-3.114, 15.661, 3.51, -2.87, 13.16, -0.324, 0.736, 0.49],
  [3.877, 22.73, 5.22, 3.448, 20.982, -0.36, 1.063, 0.629],
  [4.2, 22.711, 5.216, 4.412, 20.7, -0.344, 0.433, 0.417],
  [2.914, 23.51, 5.245, 2.854, 21.59, -0.35, 0.217, 0.312]
]
export function watercourses(ctx, parent) {
  const r = rng(82016),
    verts = [],
    facets = [],
    uv = [],
    params = [],
    seeds = []
  const mists = [],
    sprays = []
  const addFog = (out, p, radius, power) => out.push(...p, radius, r(), r(), r(), power)
  for (let i = 0; i < spills.length; i++) {
    const [x, z, h, ex, ez, eh, width, strength] = spills[i]
    const drop = h - eh,
      duration = Math.sqrt((2 * drop) / 9.81)
    // Split the sheet into broad plumes and thinner filaments that leave
    // the lip at slightly different headings.
    const strips = 1 + Math.ceil(width * 7)
    for (let j = 0; j <= strips; j++) {
      const centre = j === 0 ? 0.5 : clamp((j - 1 + r()) / strips)
      const w = j === 0 ? 1 : j % 3 ? 0.043 + r() * 0.142 : 0.017 + r() * 0.025
      const power = strength * (j === 0 ? 0.946 : j % 3 ? 0.693 : 0.569)
      const push = j === 0 ? 0 : 0.059 + r() * 0.248
      const dx = j === 0 ? 0 : 0.117 * (r() - 0.41)
      const n = j === 0 ? 38 : j % 3 ? 8 : 4,
        m = Math.ceil(duration * 31)
      const seed = r() * 50
      const base = verts.length / 3
      for (let k = 0; k <= m; k++)
        for (let l = 0; l <= n; l++) {
          const v = k / m,
            a = l / n,
            s = centre + (a - 0.5) * w
          const spread = width * (s - 0.5) * (1 + 0.34 * v * v - 0.307 * Math.sin(v * PI))
          const broken = noise(i * 8.031 + s * 4.784, v * 0.736) - 0.5
          const veil = noise(i * 4.839 + s * 13.664, 0.376 + v * 2) - 0.5
          const xz = mix(x, ex, v) + spread + v * dx + v * v * broken * 0.294 + 0.113 * veil * v
          const depth = mix(z, ez, v) - v * push + broken * 0.241 + veil * 0.166
          const y = h - drop * v * v + 0.079 * broken + 0.031 * veil
          verts.push(...site(xz, depth, y))
          uv.push(a, v)
          params.push(width * w, duration, power, seed)
          seeds.push(r())
          if (l < n && k < m) {
            const idx = base + k * (n + 1) + l,
              b = idx + n + 1
            facets.push(idx, b, idx + 1, b, b + 1, idx + 1)
          }
        }
    }
    for (let j = 0; j < Math.round(width * 18 + 5); j++) {
      const p = site(ex + width * (r() - 0.5) * 1.28, ez + 0.57 * (r() - 0.957), eh + (eh < 0 ? 0.032 : 0.47))
      addFog(mists, p, (0.42 + r() * 0.76) * (width * 0.28 + 0.914), strength)
    }
    for (let j = 0; j < Math.round(width * 141 + 42); j++) {
      const p = site(ex + width * (r() - 0.5) * 1.23, ez + 0.394 * (r() - 0.87), eh + (eh < 0 ? 0.092 : 0.48))
      addFog(sprays, p, 0.009 + 0.024 * r(), strength)
    }
  }
  const geometry = new T.BufferGeometry()
  for (let [key, array, size] of [
    ['position', verts, 3],
    ['uv', uv, 2],
    ['stream', params, 4],
    ['jitter', seeds, 1]
  ]) {
    geometry.setAttribute(key, new T.Float32BufferAttribute(array, size))
  }
  geometry.setIndex(facets)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    uniforms: ctx.u,
    vertexShader: `
    attribute vec4 stream;attribute float jitter;
    varying vec2 st;varying vec4 data;varying vec3 wp;
    uniform float uTime;
    void main(){
      data=stream;st=uv;
      wp=position;
      float t=uTime*10.-14.*uv.y*stream.y;
      float phase=st.x*5.*stream.x+stream.w;
      float r=sin(phase+t)+.421*cos(t*1.66-phase*5.13);
      wp.x+=st.y*st.y*r*.042;
      wp.z+=st.y*(r*.061+.106*(jitter-.5));
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
    fragmentShader:
      environment +
      `
    varying vec2 st;varying vec4 data;varying vec3 wp;
    void main(){
      float w=data.x,f=st.y;
      float time=uTime*1.091;
      float s=data.w;
      vec2 p=vec2(st.x*w*9.421+s,(st.y*data.y-time)*7.38);
      // Curl across the flow makes it break up into uneven, aerated
      // strands instead of a solid curtain with a rectangular hem.
      float crossWind=fbm(p*vec2(.431,.59)+vec2(time*.29,.0)+s);
      p.x+=.46*crossWind+.281*st.y*sin(4.261*p.x+2.711*crossWind);
      p.y+=1.206*(n2(vec2(p.x*.48,s*561.))-.5)+crossWind;
      float veil=n2(p*vec2(.63,.491)+.477*s);
      float wave=n2(p*vec2(2.67,.991)+.971*veil);
      float lace=n2(p*vec2(6.838,1.526)+.49*wave+.447*veil);
      float fine=n2(p*vec2(21.,4.08)+wave);
      float lift=smoothstep(.437,1.,f);
      float splash=n2(vec2(p.x*1.62,wp.y*3.32-time*2.213)+vec2(fine,wave));
      float wind=f*(.34*wave+.48*veil+.35*splash);
      float v=clamp(.34*veil+.328*wave+.206*lace+.129*fine+wind*.162,.0,1.);
      float edge=abs(st.x-.5)*2.;
      float plume=smoothstep(.11,.87,edge*edge+.412*lift+.16*veil);
      float mask=(1.-smoothstep(.348+.451*veil,1.,edge))*(1.-.34*lift);
      float dissolved=smoothstep(.941-.157*crossWind-.05*splash,1.003,f);
      mask*=1.-dissolved*.823;
      mask*=1.-.23*smoothstep(.31,.739,splash);
      float contact=smoothstep(.771,1.,f)*(.42+.58*splash);
      float streamAlpha=sat(.172+(.339+.98*v)*data.z-.367*plume+contact);
      float alpha=mask*streamAlpha*smoothstep(.062,.412,v+.15*fine);
      alpha*=.54+.49*crossWind;
      // Slender streaks become detached beads before impact.
      if(w<.115)alpha*=smoothstep(.28,.712,wave*.596+fine*.404);
      if(alpha<.008)discard;
      float facing=max(.0,dot(normalize(cameraPosition-wp),-pos));
      float coax=pow(facing,7.);
      float foam=smoothstep(.367,.94,v+.097*lift+.134*contact+crossWind*.071);
      vec3 foamWhite=vec3(.54,.72,.733)*(.439+.197*coax+.46*splash);
      vec3 thin=vec3(.041,.136,.15)+vec3(.073,.119,.132)*lace;
      vec3 col=mix(thin,foamWhite,foam);
      col*=.662+.28*data.z+.16*fine;
      col*=.749+.524*crossWind;
      col=mix(col,vec3(.342,.546,.601),smoothstep(.77,1.,f)*.52);
      col+=vec3(.29,.343,.361)*pow(sat(.773*lace+.272*fine),7.);
      gl_FragColor=vec4(air(col+uFlash*vec3(.096,.234,.391),wp),alpha);
    }`
  })
  const surface = new T.Mesh(geometry, material)
  surface.name = '飞泉'
  surface.layers.enable(2)
  surface.renderOrder = 1
  parent.add(surface)
  const mist = splashSprites(ctx, parent, mists, true),
    foam = splashSprites(ctx, parent, sprays, false)
  const ends = [1, 3, 5, 8].map((k) => {
    const a = spills[k],
      p = site(a[3], a[4])
    return new T.Vector4(p[0], p[2], a[6], a[7])
  })
  ctx.u.uChurn = { value: ends }
  return () => {
    mist.visible = !ctx.reduce || ctx.picture?.tier < 3
    foam.visible = !ctx.reduce && ctx.picture?.tier < 3
  }
}

function splashSprites(ctx, parent, values, mist) {
  const g = new T.PlaneGeometry(1, 1),
    count = values.length / 8
  const data = new T.InstancedInterleavedBuffer(new Float32Array(values), 8)
  g.setAttribute('origin', new T.InterleavedBufferAttribute(data, 4, 0))
  g.setAttribute('seed', new T.InterleavedBufferAttribute(data, 4, 4))
  const mat = new T.ShaderMaterial({
    uniforms: ctx.u,
    defines: mist ? { MIST: 1 } : {},
    transparent: true,
    depthWrite: false,
    vertexShader: `
     attribute vec4 seed,origin;
     varying vec2 st;varying vec4 density;
     uniform float uTime;
     void main(){
       vec3 p=origin.xyz;
       float r=origin.w;
       vec2 velocity=vec2(cos(seed.x*6.2832),sin(seed.x*6.2832));
       float t=uTime+seed.z*19.89;
       vec2 size;float fade;
       #ifdef MIST
         float q=fract(t*(.61+.28*seed.x));
         fade=smoothstep(.0,.174,q)*(1.-smoothstep(.176,1.,q))*.421;
         float h=.29+seed.y*.81;
         p.xz+=velocity*q*(.262+seed.y*.462)+vec2(.271,.083)*q;
         p.y+=q*q*.41+q*h*.46;
         size=r*(.413+1.631*q)*vec2(1.57,1.);
       #else
         float period=.167+.548*seed.x;
         float q=fract(t/period);
         float time=q*period;
         p.xz+=time*velocity*(.312+seed.y*2.39);
         p.y+=4.905*time*(period-time);
         fade=.73*smoothstep(.01,.092,q)*(1.-smoothstep(.62,1.,q));
         size=r*vec2(.65,.91+abs(q-.5)*3.2);
       #endif
       density=vec4(seed.x,seed.z,fade*seed.w,seed.y);
       st=uv;
       vec4 mv=viewMatrix*vec4(p,1.);
       mv.xy+=position.xy*size;
       gl_Position=projectionMatrix*mv;
     }`,
    fragmentShader:
      environment +
      `
      varying vec2 st;varying vec4 density;
      void main(){
        vec2 p=2.*st-1.;
        float d=dot(p,p);
        float opacity=1.-smoothstep(.018,1.,d);
        vec3 c=vec3(.493,.759,.828);
        #ifdef MIST
          vec2 at=p*2.14+34.*density.xy+uTime*vec2(-.43,.583);
          float curl=fbm(at);
          opacity*=smoothstep(.281,.761,fbm(at*1.67+curl*1.31));
          c*=.639+.54*curl;
        #endif
        gl_FragColor=vec4(c+uFlash*vec3(.138,.271,.448),opacity*density.z);
      }`
  })
  const mesh = new T.InstancedMesh(g, mat, count)
  mesh.name = mist ? '水雾' : '飞沫'
  mesh.frustumCulled = false
  mesh.renderOrder = mist ? 5 : 4
  parent.add(mesh)
  if (mist) mesh.layers.enable(2)
  return mesh
}
