import * as T from 'three'

// Build a small light volume around static objects in a shared coordinate
// frame. Project every triangle along its dominant normal, then rasterize
// four sub-pixel locations. A chain of prefiltered volumes allows wider
// visibility queries farther from a surface without a full scene raycast.
export function cellFrame(anchor, size, step) {
  const origin = new T.Vector3(...anchor(0, 0, 0))
  const X = new T.Vector3(...anchor(1, 0, 0)).sub(origin).normalize()
  const Y = new T.Vector3(...anchor(0, 1, 0)).sub(origin).normalize()
  const Z = new T.Vector3(...anchor(0, 0, 1)).sub(origin).normalize()
  const frame = new T.Matrix4().makeBasis(X, Y, Z).setPosition(origin).invert()
  const dims = size.map((v) => Math.ceil(v / step))
  const vf = new T.Matrix4().makeScale(1 / step, 1 / step, 1 / step).multiply(frame)
  const grid = vf
    .clone()
    .setPosition(
      vf.elements[12] + dims[0] * 0.5,
      vf.elements[13] + dims[1] * 0.5,
      vf.elements[14] + dims[2] * 0.5
    )
  return { grid, dims, step }
}

const { min, max, abs, floor } = Math
export function rasterize(geometry, frame, target, transform) {
  const { grid, dims } = frame
  const q = transform ? grid.clone().multiply(transform) : grid
  const e = q.elements
  const dst = new Float32Array(geometry.attributes.position.count * 3)
  const points = geometry.attributes.position.array
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2]
    dst[i] = x * e[0] + y * e[4] + z * e[8] + e[12]
    dst[i + 1] = x * e[1] + y * e[5] + z * e[9] + e[13]
    dst[i + 2] = x * e[2] + y * e[6] + z * e[10] + e[14]
  }
  const pigment = geometry.attributes.pigment?.array
  const traits = geometry.attributes.surface?.array
  const strides = [4, dims[0] * 4, dims[0] * dims[1] * 4]
  const id = geometry.index.array
  for (let i = 0; i < id.length; i += 3) {
    const a = id[i] * 3,
      b = id[i + 1] * 3,
      c = id[i + 2] * 3
    const ax = dst[a],
      ay = dst[a + 1],
      az = dst[a + 2]
    const ex = dst[b] - ax,
      ey = dst[b + 1] - ay,
      ez = dst[b + 2] - az
    const fx = dst[c] - ax,
      fy = dst[c + 1] - ay,
      fz = dst[c + 2] - az
    const nx = abs(ey * fz - ez * fy),
      ny = abs(ez * fx - ex * fz),
      nz = abs(ex * fy - ey * fx)
    if (max(nx, ny, nz) < 0.0001) continue
    const h = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2
    const u = h === 0 ? 1 : 0,
      v = 3 - h - u
    const x = dst[a + u],
      y = dst[a + v],
      z = dst[a + h]
    const x1 = dst[b + u] - x,
      y1 = dst[b + v] - y,
      z1 = dst[b + h] - z
    const x2 = dst[c + u] - x,
      y2 = dst[c + v] - y,
      z2 = dst[c + h] - z
    const lowX = max(0, floor(x + min(0, x1, x2)))
    const highX = min(dims[u] - 1, floor(x + max(0, x1, x2)))
    const lowY = max(0, floor(y + min(0, y1, y2)))
    const highY = min(dims[v] - 1, floor(y + max(0, y1, y2)))
    if (lowX > highX || lowY > highY) continue
    const inverse = 1 / (x1 * y2 - x2 * y1)
    const a1 = y2 * inverse,
      a2 = -x2 * inverse,
      b1 = -y1 * inverse,
      b2 = x1 * inverse
    const strength = traits?.[id[i] * 2 + 1] || 0
    // Premultiplication stores a coverage-weighted estimate of incoming
    // radiance, including the actual colours of a nearby lantern or panel.
    const gamma = min(244, 101 + strength * 94)
    const red = pigment ? min(255, gamma * pigment[a]) : 43
    const green = pigment ? min(255, gamma * pigment[a + 1]) : 43
    const blue = pigment ? min(255, gamma * pigment[a + 2]) : 43
    for (let row = lowY; row <= highY; row++) {
      for (let col = lowX; col <= highX; col++) {
        const du = col - x,
          dv = row - y
        for (let sample = 0; sample < 4; sample++) {
          const dx = du + (sample & 1 ? 0.75 : 0.25)
          const dy = dv + (sample > 1 ? 0.75 : 0.25)
          const s = dx * a1 + dy * a2,
            t = dx * b1 + dy * b2
          if (s < 0 || t < 0 || s + t > 1) continue
          const depth = floor(z + s * z1 + t * z2)
          if (depth < 0 || depth >= dims[h]) continue
          const k = col * strides[u] + row * strides[v] + depth * strides[h]
          const alpha = target[k + 3]
          if (alpha >= 255) continue
          const blend = min(64, 255 - alpha)
          target[k] = min(255, target[k] + (red * blend) / 255 + 0.5)
          target[k + 1] = min(255, target[k + 1] + (green * blend) / 255 + 0.5)
          target[k + 2] = min(255, target[k + 2] + (blue * blend) / 255 + 0.5)
          target[k + 3] = alpha + blend
        }
      }
    }
  }
  return target
}

export function lightCells(geometry, frame) {
  const [x, y, z] = frame.dims
  const data = new Uint8Array(x * y * z * 4)
  for (const g of geometry) rasterize(g, frame, data)
  const volume = new T.Data3DTexture(data, x, y, z)
  volume.format = T.RGBAFormat
  volume.magFilter = T.LinearFilter
  volume.minFilter = T.LinearMipmapLinearFilter
  volume.generateMipmaps = true
  volume.needsUpdate = true
  return volume
}

export function surround(objects, anchor, size, spacing, strength = 1) {
  const frame = cellFrame(anchor, size, spacing)
  const data = lightCells(
    objects.map((o) => o.geometry),
    frame
  )
  const inputs = {
    coverField: { value: data },
    cellGrid: { value: frame.grid },
    cellTexel: { value: new T.Vector3(...frame.dims.map((s) => 1 / s)) },
    bounceStrength: { value: strength }
  }
  for (const mesh of objects) {
    const mat = mesh.material
    Object.assign(mat.uniforms, inputs)
    mat.defines.INDIRECT = 1
    mat.needsUpdate = true
  }
  return inputs
}
export const diffusion = `
 #ifdef INDIRECT
 uniform highp sampler3D coverField;
 uniform highp mat4 cellGrid;
 uniform highp vec3 cellTexel;
 uniform highp float bounceStrength;
 vec4 incidentCone(vec3 origin,vec3 direction){
   vec4 sum=vec4(.0);
   // Each successive sample has twice the aperture. Compensate for
   // dilution of a thin surface in coarser levels, keeping transmission
   // from the previous sample when the cone is partly obstructed.
   float scale=1.;
   for(int j=0;j<5;j++){
      vec3 uv=origin+direction*scale;
      vec4 ink=textureLod(coverField,uv,float(j)+.207);
      float edge=max(max(abs(uv.x-.5),abs(uv.y-.5)),abs(uv.z-.5));
      float strength=(1.-smoothstep(.457,.501,edge))*(1.-.092*float(j));
      float weight=clamp(ink.a*(1.397+.638*scale),.0,1.)*strength*(1.-sum.a);
      sum+=vec4(ink.rgb/max(.006,ink.a),1.)*weight;
      scale*=2.13;
   }
   return sum;
 }
 vec4 diffuseCover(vec3 p,vec3 n){
   vec3 local=(cellGrid*vec4(p,1.)).xyz;
   vec3 front=normalize(mat3(cellGrid)*n);
   vec3 right=normalize(cross(front,abs(front.y)>.76?vec3(1.,0.,0.):vec3(0.,1.,0.)));
   vec3 up=cross(right,front);
   vec3 origin=(local+front*.791)*cellTexel;
   vec3 forward=cellTexel*front*1.119;
   right*=1.517*cellTexel;up*=1.517*cellTexel;
   vec4 energy=incidentCone(origin,forward*1.567)*.213;
   energy+=(incidentCone(origin,forward+right)+incidentCone(origin,forward-right))*.19675;
   energy+=(incidentCone(origin,forward+up)+incidentCone(origin,forward-up))*.19675;
   return energy;
 }
 #endif
`
