import * as T from 'three'

// A tap reads only a 3×3 neighbourhood of the resolved depth image.
// Encode the logarithm of the view-space distance so it works with an
// ordinary byte render target on phones without float readback support.
const sample = `
 uniform vec2 hitUV;
 void main(){
   vec2 at=clamp(hitUV+px*(gl_FragCoord.xy-1.5),px*.5,1.-.5*px);
   float z=dist(at);
   float value=floor(clamp(log2(z)+5.,0.,15.)*65536.);
   vec3 bytes=mod(floor(value/vec3(65536.,256.,1.)),256.);
   gl_FragColor=vec4(bytes/255.,1.);
 }
`

export function sampleDepth(data) {
  const read = (i) => Math.pow(2, data[i] + data[i + 1] / 256 + data[i + 2] / 65536 - 5)
  const centre = read(16)
  if (centre < 198) return centre
  // A subpixel edge may leave the central sample on the sky. Prefer
  // the closest adjacent point on that edge.
  let best = centre
  for (let i = 0; i < 36; i += 4) best = Math.min(best, read(i))
  return best
}
export function screenPoint(camera, u, v, depth, out = new T.Vector3()) {
  const basis = camera.projectionMatrix.elements
  return out
    .set((depth * (u * 2 - 1 + basis[8])) / basis[0], (depth * (1 - v * 2 + basis[9])) / basis[5], -depth)
    .applyMatrix4(camera.matrixWorld)
}
export function depthPoint(ctx, shared, args, effect, pass) {
  const { renderer, camera } = ctx
  const rt = new T.WebGLRenderTarget(3, 3, { depthBuffer: false })
  const pixels = new Uint8Array(36)
  const hitUV = new T.Vector2()
  args.hitUV = { value: hitUV }
  const program = effect(shared + sample)
  return (u, v, out) => {
    const previous = renderer.getRenderTarget()
    hitUV.set(u, 1 - v)
    try {
      pass(program, rt)
      renderer.readRenderTargetPixels(rt, 0, 0, 3, 3, pixels)
    } finally {
      renderer.setRenderTarget(previous)
    }
    const z = sampleDepth(pixels)
    return screenPoint(camera, u, v, z, out)
  }
}
