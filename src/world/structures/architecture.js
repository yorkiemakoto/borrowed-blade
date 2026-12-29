import { washPainting } from './scroll.js'
import { diffusion, surround } from '../../render/indirect.js'
import { landCaster, riverLight } from '../../render/sunlight.js'
import * as T from 'three'
import { Form, steps } from '../../core/form.js'
import { TAU, PI, add, sub, lerp, mix, abs, cos, sin, max, blend, rgb, rng } from '../../core/forge.js'
import { site } from '../terrain.js'
import { environment, effectLight, optics } from '../../render/light.js'

const ash = 0x252421,
  lacquer = 0x662d20,
  red = 0x943823,
  wood = 0x563127,
  tile = 0x263139,
  fascia = 0x203339,
  patina = 0x52817a,
  brass = 0xc58639,
  bronze = 0x915522,
  rock = 0x6a675d,
  parchment = 0xfabc65,
  shadow = 0x241918

// The roof courses, eaves, corner beams and bells have distinct profiles.
// Fine barrel tiles and mortised window grids use their own surface axes.
export function buildings(ctx, lights = []) {
  return new T.ShaderMaterial({
    defines: lights.length ? { HOUSE_LAMPS: Math.min(8, lights.length) } : {},
    side: T.DoubleSide,
    uniforms: { ...ctx.u, lamps: { value: lights.slice(0, 8) }, uSlate: { value: ctx.library.schistA } },
    vertexShader: `
     attribute float finish;
     attribute vec2 surface;
     attribute vec3 pigment;
     varying vec3 p,n,c,data;
     varying vec2 st;
     void main(){
       p=position;n=normal;c=pigment;st=uv;
       data=vec3(finish,surface);
       gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
     }`,
    fragmentShader:
      environment +
      riverLight +
      effectLight +
      optics +
      diffusion +
      washPainting +
      `
     varying vec3 p,n,c,data;
     varying vec2 st;
     #ifdef HOUSE_LAMPS
     uniform vec4 lamps[HOUSE_LAMPS];
     #endif
     uniform sampler2D uTimber,uGrain,uSlate;
     float strip(float x,float w){
       float a=clamp(fwidth(x),.01,.5);
       return 1.-smoothstep(w-a*.45,w+a*.45,abs(fract(x+.5)-.5));
     }
     void main(){
       vec3 v=normalize(cameraPosition-p),N=safeUnit(n);
       if(dot(v,N)<0.)N=-N;
       float shade=landShade(p,N);
       float metal=data.y,rough=.69-.38*metal;
       float kind=data.x;
       float emit=data.z;
       vec3 base=linearise(c);
       float detail=fbm(p.xz*5.71+p.y*.74);
       float tips=sat(N.y-.14);
       float ice=tips*stars;
       float water=.61*uStorm;
       if(kind<.5){
         base*=.68+.51*detail;
       }else if(kind<1.5){
         vec3 wood=texture2D(uTimber,st*1.042).rgb;
         base*=.24+wood*1.88;
         N=relief(N,p,st*1.042,texture2D(uGrain,st*1.042).rg,.516);
         rough=.513;
       }else if(kind<2.5){
         vec2 w=st;
         float strength=1.-smoothstep(.32,1.53,fwidth(st.x));
         float groove=cos(w.x*6.2832)*.5+.5;
         float edge=strip(w.y+.06,.044);
         vec3 slate=texture2D(uSlate,p.xz).rgb;
         vec2 bump=vec2(.5+.467*sin(w.x*6.283),.5-.21*edge);
         N=mix(N,relief(N,p,w,bump,1.45),strength*.90);
         base*=mix(.43,1.64,groove)*(.58+slate*1.12)*(1.-edge*.47*strength);
         rough=.37;
         ice=sat(N.y*.97+.07+detail*.21-groove*.49)*stars;
       }else if(kind<3.5){
         vec2 grid=st*vec2(4.,6.);
         float lines=max(strip(grid.x,.056),strip(grid.y,.066));
         vec2 square=abs(fract(grid*.5+.5)-.5);
         float ring=strip((square.x+square.y)*1.49-.48,.06);
         float motif=ring*(1.-smoothstep(.18,.78,fwidth(grid.x)));
         lines=max(lines,motif);
         float rail=max(strip(st.x,.046),strip(st.y,.092));
         float pattern=max(lines,rail);
         float paper=.41+.67*smoothstep(.0,.57,st.y)-.28*smoothstep(.75,1.,st.y);
         float glow=.50+.68*stars+.33*uStorm;
         glow*=.97+.024*sin(uTime*3.43+floor(p.x)*8.);
         base=mix(base*paper,vec3(.039,.013,.007),pattern);
         emit=emit*glow*(1.-pattern);
       }else if(kind>12.5){
         base=paintedSilk(st);
         rough=.71;
       }else if(kind>11.5){
         // Underglaze lotus petals, a gilt foot and lip. Filter the band
         // widths over a pixel instead of letting the petals flicker.
         float u=st.x*13.,t=st.y;
         float x=abs(fract(u)-.5)*2.;
         float w=clamp(fwidth(t)+fwidth(u)*.176,.004,.114);
         float cap=.803-.522*smoothstep(0.,1.329,x);
         float lower=.136+.124*x*x;
         float petal=1.-smoothstep(cap-w,cap+w,t);
         petal*=smoothstep(lower-w,lower+w,t);
         float contour=min(abs(t-cap),abs(t-lower));
         float line=(1.-smoothstep(.011-w,.011+w,contour))*petal;
         float gilded=min(abs(t-.915),abs(t-.149));
         float lead=1.-smoothstep(.016-w,.016+w,gilded);
         float vein=1.-smoothstep(.012-w,.023+w,x+.136*abs(t-.381));
         float mark=(.387*petal+.34*vein*petal+.517*line)*(1.-smoothstep(.21,1.12,fwidth(u)));
         base*=.531+.63*fbm(p.xz*69.+t*1.3);
         base=mix(base,vec3(.012,.056,.072),mark);
         base=mix(base,vec3(.715,.42,.135),lead);
         metal=.084+.47*lead;
         rough=.15+.047*mark;
         N=relief(N,p,st,vec2(.501+.132*sin(u*6.283),.51-.35*line),.164);
       }else if(kind>10.5){
         vec2 axis=st*vec2(79.,47.);
         vec2 fibre=cos(6.283*axis);
         float nap=1.-smoothstep(.39,1.27,length(fwidth(axis)));
         N=relief(N,p,st,(fibre+.96)*.5,.145*nap);
         base*=.871+.138*detail+.092*nap*(fibre.x+fibre.y);
         rough=.819;
       }else if(kind>9.5){
         vec2 twist=vec2(st.x*114.-st.y*4.,st.y*7.);
         vec2 line=sin(6.283*twist);
         float fine=1.-smoothstep(.21,1.21,length(fwidth(twist)));
         N=relief(N,p,st,(line+1.)*.5,.583*fine);
         base*=.816+.275*detail+.118*(line.x+line.y)*fine;
         rough=.728;
       }else if(kind>8.5){
         vec2 knot=st*vec2(44.,19.);
         vec2 weave=sin(knot*3.14159);
         float high=weave.x*weave.y;
         float grain=1.-smoothstep(.175,1.441,length(fwidth(knot)));
         vec2 bend=cos(3.14159*knot);
         N=relief(N,p,st,.5+.5*weave.yx*bend,.842*grain);
         base*=.883+.216*detail+.68*high*grain;
         rough=.691;
       }else if(kind>7.5){
         float stain=fbm(p.xz*17.61+p.y*23.);
         vec2 ripple=vec2(nz(st*vec2(57.,123.)),sin(st.y*151.)*.42+.5);
         float fine=1.-smoothstep(.004,.056,length(fwidth(st)));
         N=relief(N,p,st,ripple,.106*fine);
         float coat=.80+.53*stain;
         base*=coat;
         rough=.135+.091*stain;
         base+=specEnv(reflect(-v,N),.201)*.068;
       }else if(kind>6.5){
         vec3 reflection=specEnv(reflect(-v,N),.163);
         float angle=pow(1.-sat(dot(N,v)),2.7);
         float streak=fbm(st*vec2(14.,1.378)+p.y*.53);
         float ray=pow(sat(dot(v,normalize(vec3(-.58,.07,.81)))),3.);
         float cloud=smoothstep(.33,.73,streak+detail*.19);
         base=mix(vec3(.068,.134,.241),vec3(.482,.657,.782),.74*cloud);
         base+=reflection*.71*angle+vec3(.25,.36,.49)*ray*(.16+streak*streak);
         rough=.146;ice=0.;
       }else if(kind>5.5){
         float seed=nz(p.xz*157.);
         float trace=fbm(p.xz*12.+p.y*4.6);
         float glint=smoothstep(.81,.982,seed);
         base*=.718+.529*trace;
         base+=vec3(.16,.31,.53)*glint*glint*sat(dot(uLight,N));
         base+=vec3(.054,.111,.188)*pow(1.-sat(dot(N,v)),2.3);
         N=normalize(N+vec3(seed-.5,.0,trace-.5)*.15);
         rough=.804;ice=0.;
       }else if(kind>4.5){
         float bars=strip(st.x*12.,.036);
         float hoops=strip(st.y*11.,.038);
         float strength=1.-smoothstep(.042,.486,abs(st.y-.473));
         float weave=.36+.91*strength;
         base=mix(base,vec3(1.,.316,.081),strength)*weave*(1.-.48*bars-.187*hoops);
         emit*=.843+.092*sin(uTime*6.+p.x+p.z)+.113*detail;
       }else{
         vec3 slate=texture2D(uSlate,st).rgb;
         float spots=fbm(st*31.7);
         base*=.26+2.04*slate;
         base+=vec3(.021,.025,.031)*smoothstep(.613,.766,spots);
         N=normalize(N+vec3(dFdx(spots),.0,dFdy(spots))*.26);
         rough=.83;
       }
       base=mix(base,vec3(.41,.48,.57),ice*.93);
       base*=1.-water*.36;
       float ao=mix(.49,1.,smoothstep(-.25,.33,p.y))*(.56+.52*sat(N.y+.59));
       vec3 col=litSurface(p,N,v,base,metal,max(.17,rough-.22*water),ao,shade*.899,.016,0.);
       #ifdef INDIRECT
         if(cameraPosition.y>=0.&&uDetail>.76&&length(cameraPosition-p)<32.){
           vec4 reach=diffuseCover(p,N);
           float coverage=reach.a;
           float strength=(1.-smoothstep(22.,32.,length(cameraPosition-p)))*bounceStrength;
           float access=1.-.751*coverage;
           float amount=mix(.758,1.,max(shade,1.-sat(dot(N,uLight))));
           col*=mix(1.,access,strength*amount);
           col+=strength*reach.rgb*(base*.675+vec3(.016))*(.33+.67*shade);
         }
       #endif
       col+=emit*base*1.8;
       #ifdef HOUSE_LAMPS
         vec3 lampsLight=vec3(.0);
         if(kind<4.5||kind>5.5)for(int i=0;i<HOUSE_LAMPS;i++){
            vec3 q=lamps[i].xyz-p;
            float dist2=dot(q,q);
            vec3 L=safeUnit(q);
            float nLight=sat(dot(N,L));
            float shine=pow(sat(dot(reflect(-v,N),L)),mix(126.,8.,rough));
            vec3 bounce=(.77*base+.012)*(.27+.73*nLight)+vec3(.092+.458*metal)*shine;
            if((kind>7.5&&kind<8.5)||kind>11.5){
              float angularRadius=sq(lamps[i].w)/(.03+dist2);
              float footprint=1.-sat(dot(reflect(-v,N),L));
              bounce+=vec3(.822,.564,.436)*exp(-1.84*footprint/(angularRadius+.0017));
            }
            float attenuation=sq(lamps[i].w)*16.74/(.038+dist2);
            lampsLight+=vec3(1.,.361,.103)*bounce*attenuation;
         }
         col+=lampsLight;
       #endif
       gl_FragColor=vec4(air(col,p),1.);
     }`
  })
}
export function tower(f, p, floors, scale, yaw, sides = 8, hero = false) {
  const r = rng(1249 + Math.round(p[0] * 217))
  const delta = TAU / sides,
    span = Math.tan(delta * 0.5)
  const at = (h) => add(p, [0, h * scale, 0])
  const base = (a, b, r, R, c, n = sides) =>
    f.turn(
      p,
      [
        [a * scale, r * scale],
        [b * scale, R * scale]
      ],
      c,
      n,
      yaw - delta / 2,
      true
    )
  const s = scale
  f.appearance(4)
  base(-1.17, -0.14, 1.31, 1.14, rock)
  base(-0.14, -0.075, 1.17, 1.23, 0x776d62)
  base(-0.075, 0.0, 1.22, 1.18, 0x494a46)
  base(0, 0, 1.18, 0.0, 0x86817a)
  let h = 0.01,
    w = s,
    top
  for (let level = 0; level < floors; level++) {
    const last = level === floors - 1
    const factor = 1 - 0.078 * level
    w = s * factor
    const height = level === 0 ? 0.744 : 0.642
    const spire = last ? 0.794 : 0.53
    const center = at(h)
    for (let face = 0; face < sides; face++) {
      const a = yaw + face * delta
      const pt = (x, y, z) => [
        center[0] + w * (cos(a) * z - sin(a) * x),
        center[1] + y * w,
        center[2] + w * (sin(a) * z + cos(a) * x)
      ]
      const edge = (t, y, d) => pt(t * d * span, y, d)
      const band = (d, D, l, H, c) => f.quad(edge(-1, l, d), edge(1, l, d), edge(1, H, D), edge(-1, H, D), c)
      const line = (q, e, b, c, dep = b) => f.beam(q, e, b * w, c, dep * w)
      f.appearance(1)
      band(0.795, 0.852, -0.108, -0.053, shadow)
      band(0.852, 0.863, -0.053, -0.015, lacquer)
      band(0.866, 0.866, -0.018, 0.011, brass)
      band(0.875, 0.593, 0.012, 0.012, wood)
      band(0.578, 0.578, 0.011, height, ash)
      f.appearance(3, 0, 0.39 + r() * 0.73)
      for (let bay = -1; bay <= 1; bay++) {
        const u = bay * 0.613
        const lo = 0.101,
          hi = height - 0.143
        const light = r() * 0.75 + 0.3
        const col = rgb(parchment, light)
        f.patch(1, 1, (x, y) => edge(u + (x - 0.5) * 0.53, mix(lo, hi, y), 0.586), col)
      }
      f.appearance(1)
      for (let x of [-0.883, -0.312, 0.312, 0.883]) {
        line(edge(x, 0.025, 0.593), edge(x, height, 0.593), 0.018, wood)
      }
      for (let y of [0.108, height - 0.146]) {
        line(edge(-1, y, 0.594), edge(1, y, 0.594), 0.019, red)
      }
      // Columns, stone footings and interlocking cantilevers under each eave.
      const post = (y, d = 0.695) => edge(-1, y, d)
      f.rod(post(0), post(height), w * 0.035, w * 0.031, rgb(lacquer, 0.82 + r() * 0.41), 8)
      f.appearance(4).rod(post(0.006), post(0.083), w * 0.057, w * 0.046, rock, 8)
      f.appearance(0, 0.53).rod(post(0.081), post(0.097), w * 0.047, w * 0.038, brass, 8)
      f.appearance(1)
      for (let k = 0; k < 3; k++) {
        const y = height - 0.145 + k * 0.049,
          range = 0.11 + 0.075 * k
        line(
          pt(-0.695 * span - range, y, 0.695),
          pt(-0.695 * span + range, y, 0.695),
          0.023,
          k === 1 ? patina : red,
          0.043
        )
        line(post(y + 0.011, 0.66), post(y + 0.018, 0.801 + k * 0.079), 0.029, k === 1 ? red : fascia, 0.035)
      }
      line(edge(-1, height - 0.045, 0.691), edge(1, height - 0.045, 0.691), 0.049, fascia)
      line(edge(-1, height - 0.096, 0.694), edge(1, height - 0.096, 0.694), 0.011, brass, 0.049)
      line(edge(-1, height - 0.119, 0.692), edge(1, height - 0.119, 0.692), 0.015, red, 0.039)
      // Walkable gallery. Small balusters are silhouette geometry.
      const rails = hero ? 6 : 4
      for (let k = 0; k < rails; k++) {
        const t = -1 + (2 * k) / rails
        line(edge(t, 0, 0.838), edge(t, k ? 0.164 : 0.211, 0.838), k ? 0.009 : 0.021, k ? lacquer : red)
      }
      for (let y of [0.055, 0.158]) line(edge(-1, y, 0.838), edge(1, y, 0.838), y > 0.1 ? 0.017 : 0.012, red)
      const tilePt = (x, t, lift = 0) => {
        const corner = abs(x) ** 3.6
        const flare = 0.191 * corner * Math.pow(t, 2.52)
        const d = 0.019 + (1.075 + 0.053 * corner) * t
        const y = height + 0.072 + spire * max(0, 1 - t) ** 2.17 + flare + 0.019 * t + lift
        return edge(x, y, d)
      }
      const nx = hero ? 18 : 12,
        ny = hero ? 9 : 7
      f.appearance(2, 0.09)
      f.patch(
        nx,
        ny,
        (u, v) => {
          const x = 2 * u - 1,
            dye = 0.77 + 0.161 * v + 0.06 * cos(15 * x)
          return { p: tilePt(x, v), c: rgb(tile, dye), uv: [u * (hero ? 22 : 16), v * 13] }
        },
        tile
      )
      f.appearance(0, 0.013)
      f.patch(nx, 1, (u, v) => tilePt(2 * u - 1, 1, (v - 1) * 0.059), fascia)
      f.patch(nx, 3, (u, v) => tilePt(2 * u - 1, 0.605 + 0.395 * v, -0.058), shadow)
      f.appearance(0, 0.25)
      f.tube(
        steps(nx, (u) => tilePt(2 * u - 1, 1, -0.017)),
        w * 0.011,
        brass,
        5
      )
      // Ridge ribs sweep upward into the pointed finial. The hanging bronze
      // clapper is a separate silhouette against the sun.
      const crest = steps(ny, (t) => tilePt(-1, t, 0.032))
      crest.push(tilePt(-1, 1.065, 0.071), tilePt(-1, 1.082, 0.154))
      f.tube(crest, [0.015 * w, 0.038 * w, 0.035 * w, 0.038 * w, 0.032 * w, 0.005 * w], 0x3f473f, 6)
      f.tube(
        crest.map((q) => add(q, [0, 0.024 * w, 0])),
        0.007 * w,
        bronze,
        4
      )
      f.appearance(1)
      line(post(height, 0.736), tilePt(-1, 1, -0.052), 0.034, red)
      if (hero) {
        for (let k = 1; k < 14; k++) {
          const x = k / 7 - 1
          line(tilePt(x, 0.817, -0.074), tilePt(x, 0.998, -0.07), 0.011, wood)
        }
        const bell = tilePt(-1, 0.995, -0.137)
        f.appearance(0, 0.55)
        f.rod(tilePt(-1, 1, -0.044), bell, 0.004 * w, 0.004 * w, bronze, 4)
        f.rod(bell, add(bell, [0, -w * 0.049, 0]), 0.012 * w, 0.027 * w, brass, 6)
        f.rod(add(bell, [0, -w * 0.049, 0]), add(bell, [0, -w * 0.117, 0]), 0.004 * w, 0.011 * w, brass, 4)
        if (level === 0 || level === 2) {
          const lamp = post(0.424, 0.778)
          f.appearance(0, 0.04, 1.78).ball(lamp, [w * 0.046, w * 0.079, w * 0.046], 0xff6622, 8, 5)
          f.appearance(0, 0.36).rod(
            add(lamp, [0, 0.069 * w, 0]),
            post(height - 0.025, 0.778),
            w * 0.004,
            w * 0.004,
            ash,
            4
          )
        }
      }
    }
    top = h + (height + spire + 0.08) * factor
    h += (height + 0.31) * factor
  }
  const cap = at(top)
  f.appearance(0, 0.42)
  f.turn(
    cap,
    [
      [-0.091, 0.152],
      [-0.018, 0.189],
      [0.062, 0.053],
      [0.105, 0.067],
      [0.156, 0.044],
      [0.69, 0.009],
      [0.843, 0]
    ].map(([h, r]) => [h * s, r * s]),
    brass,
    10
  )
  for (let i = 0; i < 6; i++) {
    const a = 0.134 + 0.071 * i,
      q = (0.105 - 0.011 * i) * s
    f.turn(
      cap,
      [
        [a * s, q * 0.42],
        [(a + 0.018) * s, q],
        [(a + 0.052) * s, q * 0.396]
      ],
      i % 2 ? bronze : brass,
      10
    )
  }
  f.ball(at(top + 0.63), s * 0.046, brass, 8, 6)
  f.appearance()
}
export function buildMonastery(ctx, parent = ctx.scene) {
  const f = new Form()
  tower(f, site(-5.59, 20.27, 0.69), 4, 1.27, 1.86, 8, true)
  tower(f, site(-9.81, 15.4, 0.921), 1, 1.47, 1.28, 6)
  tower(f, site(9.29, 14.68, 0.59), 2, 1.16, 2.8, 6)
  tower(f, site(7.77, 22.53, 0.625), 1, 1.59, 1.58, 8)
  tower(f, site(-11.43, 22.61, 1.08), 3, 0.92, 0.8, 6)
  bridge(f, site(-8.61, 11.39, 0.267), site(-3.25, 19.62, 0.346), 0.846, 0.456, 16, true)
  bridge(f, site(5.81, 21.62, 0.057), site(9.93, 13.12, 0.28), 0.617, 0.401, 14, true)
  const m = f.make(parent, buildings(ctx))
  m.name = '观澜阁'
  m.layers.enable(2)
  m.layers.enable(landCaster)
  surround([m], (x, y, z) => site(x, 17 - z, 4 + y), [29, 11, 19], 0.148, 0.81)
}
export function bridge(f, from, to, height, halfWidth, n, royal) {
  const span = sub(to, from),
    w = halfWidth,
    len = Math.hypot(...span)
  const r = rng(1471 + n)
  const at = (t, s, y = 0) =>
    add(lerp(from, to, t), [(s * span[2]) / len, y + sin(t * PI) * height, (-s * span[0]) / len])
  const post = (t, s, y = 0) => at(t, s * w, y)
  const arch = (t) => -0.17 - 1.28 * (1 - Math.pow(max(0, sin(t * PI)), 0.58))
  const band = (t, s, y) => post(t, s, arch(t) + y)
  const beam = (t, T, s, y, size, c, d = size) => f.beam(post(t, s, y), post(T, s, y), size, c, d)
  f.appearance(1)
  for (let i = 0; i < n; i++) {
    const t = i / n,
      T = (i + 1) / n
    // Planked walkway follows the camber, with a projecting stringer.
    const steps = 4
    for (let j = 0; j < steps; j++) {
      const a = (i + j / steps) / n,
        b = a + 0.972 / (n * steps),
        c = blend(0x705038, 0x996946, r())
      f.beam(post(a, 0, -0.039), post(b, 0, -0.039), 0.035, c, w * 1.064)
    }
    f.beam(post(t, -1.13, -0.132), post(t, 1.13, -0.132), 0.055, wood)
    for (let s of [-1, 1]) {
      f.appearance(1)
      beam(t, T, s * 0.915, -0.149, 0.091, lacquer, 0.082)
      beam(t, T, s * 0.966, -0.093, 0.014, brass, 0.062)
      beam(t, T, s * 0.958, 0.339, 0.028, red)
      beam(t, T, s * 0.958, 0.281, 0.018, lacquer)
      beam(t, T, s * 0.958, 0.07, 0.021, red)
      beam(t, T, s * 0.958, 0.142, 0.014, lacquer)
      const q = s * 0.958
      for (let j = 1; j < 4; j++) {
        const x = mix(t, T, j / 4)
        f.beam(post(x, q, 0.063), post(x, q, 0.323), 0.01, lacquer)
      }
      f.beam(post(t, q, -0.04), post(t, q, 0.385), 0.038, lacquer)
      f.beam(post(t, q, 0.364), post(t, q, 0.396), 0.048, brass)
      f.appearance(0, 0.4)
      f.ball(post(t, q, 0.42), [0.035, 0.047, 0.035], bronze, 6, 4)
      f.appearance(1)
      f.beam(band(t, s * 0.825, 0), band(T, s * 0.825, 0), 0.067, royal ? lacquer : wood, 0.1)
      f.beam(band(t, s * 0.899, 0.021), band(T, s * 0.899, 0.021), 0.016, 0xc8884b, 0.095)
      if (abs(t - 0.5) > 0.134) {
        f.beam(band(t, s * 0.83, 0), post(t, s * 0.83, -0.18), 0.051, wood)
        f.beam(band(t, s * 0.83, 0), post(T, s * 0.83, -0.148), 0.028, lacquer)
      }
      if (i === 3 || i === n - 3) {
        f.appearance(4)
        const a = post(t, s * 0.84)
        f.turn(
          [a[0], 0, a[2]],
          [
            [-0.56, 0.146],
            [-0.22, 0.138],
            [a[1] - 0.302, 0.095],
            [a[1] - 0.284, 0.163],
            [a[1] - 0.191, 0.161]
          ],
          rock,
          6,
          0,
          true
        )
        f.appearance(1)
        f.beam(post(t, s * 0.84, -0.57), post(t + 1.52 / n, s * 0.84, -0.178), 0.053, wood)
        f.beam(post(t, s * 0.84, -0.57), post(t - 1.52 / n, s * 0.84, -0.178), 0.053, wood)
      }
      if (royal && (i === 4 || i === n - 4 || i === n / 2)) {
        f.appearance(1)
        f.beam(post(t, q, 0.29), post(t, q, 0.976), 0.026, lacquer)
        f.beam(post(t, s * 0.89, 0.924), post(t, s * 1.56, 0.99), 0.019, wood)
        f.beam(post(t, s * 0.952, 0.751), post(t, s * 1.29, 0.938), 0.014, wood)
        f.rod(post(t, s * 1.44, 0.975), post(t, s * 1.44, 0.8), 0.006, 0.006, ash, 4)
        const lamp = post(t, s * 1.44, 0.697)
        f.appearance(0, 0.15, 1.28)
        f.ball(lamp, [0.097, 0.133, 0.097], 0xff6c26, 10, 7)
        f.appearance(0, 0.43)
        f.rod(post(t, s * 1.44, 0.808), post(t, s * 1.44, 0.829), 0.063, 0.048, brass, 8)
        f.rod(post(t, s * 1.44, 0.567), post(t, s * 1.44, 0.589), 0.044, 0.064, brass, 8)
        f.rod(post(t, s * 1.44, 0.567), post(t, s * 1.44, 0.401), 0.008, 0.017, red, 6)
      }
    }
  }
}
