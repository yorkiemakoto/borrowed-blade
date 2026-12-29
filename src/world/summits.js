import * as T from 'three'
import { glacierRim } from './backcountry.js'
import { rng, clamp } from '../core/forge.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { site, grid, noise, octave } from './terrain.js'
import { environment } from '../render/light.js'

// An original arrangement of a cropped USGS elevation grid. Unsigned samples
// are elevations in eighths of a metre. The second map preserves slope and
// sky visibility at four times the mesh resolution along each axis.
export function rangeGeometry(buffer) {
  const heights = new Uint16Array(buffer)
  const [nx, ny] = heights
  const vertical = 1.147,
    offset = 2380,
    scale = 0.008
  return grid(nx, ny, (s, t, i, j) => {
    const altitude = heights[2 + i + j * (nx + 1)] / 8
    const north = -8900 + s * 19800,
      east = 6660 - t * 11110
    const h = (altitude - offset) * scale * vertical + 1.696
    const p = site((north - 1040) * scale, (11000 - east) * scale - 7.46, h)
    return { point: p, props: [s, 1 - t, altitude * 0.001] }
  })
}

export function snowRanges(ctx, parent) {
  const geo = rangeGeometry(ctx.library.divide)
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      ...ctx.u,
      granite: { value: ctx.library.strataA },
      grit: { value: ctx.library.basaltA },
      slopeAtlas: { value: ctx.library.glacier }
    },
    vertexShader: `
     attribute vec3 weather;
     varying vec3 wp,nrm,relief;
     void main(){
       wp=position;nrm=-normal;relief=weather;
       gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
     }
   `,
    fragmentShader:
      environment +
      `
     uniform sampler2D granite,grit,slopeAtlas;
     varying vec3 wp,nrm,relief;
     void main(){
       vec3 V=normalize(cameraPosition-wp);
       vec3 sampleA=texture2D(slopeAtlas,relief.xy,-.261).rgb;
       vec2 tilt=sampleA.xy*2.-1.;
       float up=sqrt(max(.003,1.-dot(tilt,tilt)));
       const vec3 right=vec3(.902182,.0,.431354);
       const vec3 inland=vec3(.431354,.0,-.902182);
       #ifdef RIM
       vec3 radial=normalize(vec3(wp.x+.5,0.,wp.z));
       vec3 tangent=vec3(-radial.z,0.,radial.x)*float(RIM);
       vec3 N=normalize(tilt.x*tangent+tilt.y*radial+vec3(0.,up,0.));
       #else
       vec3 N=normalize(tilt.x*right+tilt.y*inland+vec3(0.,up,0.));
       #endif
       N=normalize(mix(N,normalize(nrm),.174));
       vec3 local=vec3(dot(wp,right),wp.y,dot(wp,inland));
       float shelf=sampleA.z;
       vec3 w=pow(abs(N),vec3(3.11));
       w/=max(.00001,w.x+w.y+w.z);
       vec3 schist=texture2D(granite,wp.yz*.102).rgb*w.x+
                   texture2D(granite,wp.xz*.127).rgb*w.y+
                   texture2D(granite,wp.xy*.096).rgb*w.z;
       float crack=texture2D(grit,(local.xy+local.z*.371)*.46).g;
       float cut=clamp((schist.g-.32)*2.32+(crack-.38)*1.27,-.6,.67);
       float height=smoothstep(2.31,3.87,relief.z);
       float grain=nz(local.xz*9.+.58*wp.y);
       float gully=n2(local.xz*vec2(.56,1.02)+wp.y*.19);
       float ice=smoothstep(.43,.88,up+.437*height+.201*cut+.136*(grain-.5)+gully*.131-.19);
       vec3 key=normalize(right*.943+inland*.267+vec3(.0,.42,.0));
       float nl=sat(dot(N,key));
       float direct=smoothstep(.412,.856,shelf);
       #ifdef RIM
       direct=.26+.74*smoothstep(.13,.759,shelf+dot(normalize(nrm),key)*.32);
       #endif
       float occlusion=sat(shelf*1.59+.167);
       float light=nl*direct;
       float wind=pow(sat(dot(N,normalize(inland*.64+right*.41+vec3(0.,.64,0.)))),3.);
       vec3 rock=vec3(.012,.018,.047)*(.58+.73*light+.43*height+cut*.566);
       vec3 drift=vec3(.029,.067,.168)*(.629+.391*up+.261*height);
       drift+=vec3(.39,.574,.831)*light*(.66+.46*height);
       vec3 col=mix(rock,drift,ice)*(.66+.412*occlusion)*(.926+.078*grain+.265*cut);
       float glint=pow(sat(dot(-V,pos)),42.);
       col+=vec3(.131,.271,.462)*glint*(nl*wind+light*.32)*height;
       col+=vec3(.064,.128,.235)*light*height;
       float depth=length(wp-cameraPosition);
       float floorMist=exp(-max(.0,wp.y)*.243);
       float banks=fbm(local.xy*vec2(.062,.183)+vec2(-.028*uTime,local.z*.038));
       float veil=exp(-sq((wp.y-(1.64+banks*3.62))/(.37+4.26*banks)));
       float fog=sat(.076+.197*smoothstep(47.,112.,depth)+floorMist*.36+veil*banks*.81);
       fog=mix(fog,.83,smoothstep(108.,172.,depth));
       vec3 mistColor=mix(vec3(.021,.046,.117),vec3(.084,.162,.293),glint);
       #ifdef RIM
       float veil2=fbm(vec2(.032*local.x+.047*local.z,.149*wp.y)+vec2(0.,.033*uTime));
       float sheet=exp(-sq((wp.y-3.61-2.8*veil2)/(1.08+veil2*2.74)));
       float cloud=smoothstep(.26,.751,veil2)*sheet;
       col*=.61+.279*veil2-.132*cloud;
       fog=mix(fog,.817,.217+.458*cloud);
       mistColor+=vec3(.046,.072,.129)*cloud;
       #endif
       mistColor+=vec3(.116,.162,.271)*veil*smoothstep(.237,.758,banks)*(.26+.74*glint);
       col=mix(col,mistColor,fog);
       gl_FragColor=vec4(col,1.);
     }
   `
  })
  const peaks = new T.Mesh(geo, mat)
  peaks.renderOrder = 9
  peaks.name = '朔岭'
  peaks.layers.enable(2)
  parent.add(peaks)
  glacierRim(ctx, parent, mat)
  foothills(ctx, parent)
}
// The fir belt follows a series of glacial moraines. The exact same surface
// determines the foot of each tree and the transition to bare stone.
function foothills(ctx, parent) {
  const r = rng(242691),
    ridges = []
  let pines = ctx.garden.outcrop(parent, 4738)
  function ridge(u, d, width, depth, height, swing, load = 1) {
    const seed = r() * 284
    function at(s, v) {
      const side = s * 2 - 1,
        face = v * 2 - 1
      const swell = octave(seed + side * 3.14, face * 1.67 + seed)
      const y = octave(seed + side * 8.98, face * 6.4 + swell)
      const tooth = noise(side * 32.11, face * 17.1 + seed)
      const shoulder = 0.14 + 0.192 * swell + 0.426 * Math.pow(swell, 1.81) + 0.181 * y + 0.059 * tooth
      const bank = clamp((1 - side * side) * (1 - face * face))
      const h = -0.98 + height * Math.pow(bank, 0.68) * (0.41 + shoulder + 0.33 * side)
      const x = u + width * (side + 0.071 * (swell - 0.45))
      const z = d + swing * side + depth * (face + 0.28 * (swell - 0.41) + 0.073 * side)
      return { point: site(x, z, h), props: [swell, y, tooth] }
    }
    const back = d < 15
    const geo = grid(Math.max(53, Math.ceil(width * (back ? 5.3 : 10))), back ? 26 : 39, at)
    ridges.push(geo)
    const count = Math.ceil(width * depth * load * (back ? 10.42 : 4.9))
    for (let i = 0; i < count; i++) {
      const q = r(),
        p = at(q, back ? r() : 0.09 + r() * 0.64)
      if (p.point[1] < -0.18) continue
      const zone = noise(q * 8.9, seed + p.point[1])
      if (back) {
        const [x, y, z] = p.point
        const island = octave(x * 0.246 - 2.51, z * 0.338)
        if (0.267 * zone + 0.81 * island < r() * 0.427 + 0.176) continue
        const height = 0.48 + 1.07 * island + 0.323 * r() + 0.568 * r() ** 3
        const scale = clamp(0.712 + 0.142 * y, 0.65, 1.14)
        pines.grow(p.point, height * scale, 0.574 + 0.571 * r())
      } else {
        if (zone < r() * 0.46) continue
        const height = 0.31 + 0.53 * r() + 0.28 * zone + 0.35 * r() ** 3
        pines.grow(p.point, height * (d > 34 ? 0.71 : 0.93), 0.536 + 0.36 * r())
      }
    }
  }
  ridge(-4, 40, 24, 8.27, 4.75, -1.8, 1.87)
  ridge(11, 36, 12.7, 6.38, 3.46, 2.9, 1.78)
  ridge(-9, 32.6, 15.84, 4.77, 2.67, -2.1, 1.59)
  ridge(-12.6, 24.0, 10.61, 5.78, 2.68, -2.43, 1.08)
  ridge(11.3, 26, 8.16, 4.18, 2.53, -0.93, 1.44)
  const mat = new T.ShaderMaterial({
    uniforms: { ...ctx.u, crevices: { value: ctx.library.strataA }, debris: { value: ctx.library.strataN } },
    side: T.DoubleSide,
    vertexShader: `
     varying vec3 land,N,props;
     attribute vec3 weather;
     void main(){
       land=position;N=-normal;props=weather;
       gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
     }
   `,
    fragmentShader:
      environment +
      `
     varying vec3 land,N,props;
     uniform sampler2D crevices,debris;
     void main(){
       vec3 n=normalize(N);
       float tuft=fbm(land.xz*.772+land.y*1.52);
       vec2 bench=vec2(land.x+land.z*.17,land.z-land.y*.712)*.449;
       vec2 cut=texture2D(debris,bench).xy-.5;
       float tint=texture2D(crevices,bench).g;
       vec3 nr=normalize(n+vec3(cut.x,0.,cut.y)*.843);
       float chisel=smoothstep(.29,.731,tuft-.097*props.y+.13*(tint-.31));
       float powder=smoothstep(.39,.948,.72*n.y+.29*tuft+.34*tint+.24*nr.y+.17*props.y-.373);
       float light=sat(dot(mix(n,nr,.828),uLight));
       float sparkle=nz(land.xz*5.+props.y);
       vec3 rock=vec3(.006,.012,.023)*(.53+1.813*tint);
       vec3 drift=vec3(.058,.093,.176)*(.712+.383*tuft+.357*chisel);
       drift+=direct*(.163+chisel*.219)*smoothstep(.19,.826,light);
       vec3 snow=mix(rock,drift,powder);
       snow*=(.51+.342*tuft+.469*light)*(.649+.446*sparkle);
       snow*=.487+.513*smoothstep(-.24,.74,land.y);
       gl_FragColor=vec4(air(snow,land),1.);
     }
   `
  })
  function commit() {
    const land = new T.Mesh(mergeGeometries(ridges), mat)
    land.renderOrder = 8
    land.layers.enable(2)
    land.name = '雪线'
    parent.add(land)
    pines.finish()
    ridges.length = 0
  }
  commit()
  const behind = [
    [
      [20.1, 20, 10, 11.76, 4.81, 1.23, 0.92],
      [29.4, 7.3, 9.8, 15.68, 6.18, 1.82, 1.04],
      [20.7, 6.1, 7.8, 9.9, 2.84, -2.6, 1.31],
      [17.6, 0.92, 5.3, 4.8, 2.15, 3.4, 1.33]
    ],
    [
      [27.1, -12.6, 9.4, 12.6, 5.23, -2.7, 1.06],
      [16.3, -22.45, 13.8, 8.6, 5.67, 1.81, 0.99],
      [11.3, -17.17, 7.46, 6.98, 3.68, 1.1, 1.46],
      [5.4, -21.4, 9.42, 6.626, 2.75, 0.51, 1.52]
    ],
    [
      [-9.2, -32.8, 21.8, 9.11, 5.36, 3.1, 1.44],
      [-13.4, -23.5, 10.7, 8.26, 3.66, -0.28, 1.41],
      [-22.6, -19.4, 12.13, 9.56, 4.8, 0.483, 1.14],
      [-15.7, -9.3, 6.27, 9.19, 2.28, 1.04, 1.58]
    ],
    [
      [-23.8, -1.3, 8.51, 16.7, 5.17, 1.734, 0.99],
      [-21.4, 12.3, 8.721, 13.5, 4.77, 0.94, 0.942],
      [-29.7, 16.17, 9.7, 14.7, 4.922, 3.148, 1.4]
    ]
  ]
  for (const [j, location] of behind.entries()) {
    pines = ctx.garden.outcrop(parent, 687 + j)
    for (const hill of location) ridge(...hill)
    commit()
  }
}
