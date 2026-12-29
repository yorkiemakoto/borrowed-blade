import * as T from 'three'

// Sub-pixel resolve in display space. Reproject by the previous camera,
// reject changed depth and clip history to the local colour distribution.
// Moving fighters and blade trails never depend on a stale silhouette.
export const resolveFrag = `
 varying vec2 vUv;
 uniform sampler2D present,history,depthMap;
 uniform vec2 px;
 uniform mat4 toPrevious;
 uniform float frameWeight,depthTolerance;
 vec3 transform(vec3 c){return vec3(.25*c.r+.5*c.g+.25*c.b,c.r-c.b,c.g-.5*(c.r+c.b));}
 vec3 inverseColor(vec3 c){return vec3(c.x+.5*c.y-.5*c.z,c.x+.5*c.z,c.x-.5*c.y-.5*c.z);}
 // Five-tap reconstruction avoids filtering the previous frame twice.
 vec4 samplePrevious(vec2 q){
    vec2 position=q/px;
    vec2 base=floor(position-.5)+.5;
    vec2 f=clamp(position-base,0.,1.);
    vec2 w0=f*(-.5+f*(1.-.5*f));
    vec2 w1=1.+f*f*(-2.5+1.5*f);
    vec2 w2=f*(.5+f*(2.-1.5*f));
    vec2 w3=f*f*(-.5+.5*f);
    vec2 w=w1+w2;
    vec2 p=(base+w2/w)*px;
    vec2 a=(base-1.)*px,b=(base+2.)*px;
    vec4 center=texture2D(history,p);
    vec4 h=center*w.x*w.y;
    h+=texture2D(history,vec2(a.x,p.y))*w0.x*w.y;
    h+=texture2D(history,vec2(b.x,p.y))*w3.x*w.y;
    h+=texture2D(history,vec2(p.x,a.y))*w0.y*w.x;
    h+=texture2D(history,vec2(p.x,b.y))*w3.y*w.x;
    return vec4(h.rgb/(1.-(1.-w.x)*(1.-w.y)),center.a);
 }
 float linearZ(float z){return 13./max(.065,200.-z*199.935);}
 void main(){
    vec2 uv=vUv;
    vec3 cen=transform(texture2D(present,uv).rgb);
    vec3 avg=vec3(0.),var=vec3(0.),lo=vec3(1.e4),hi=-lo;
    vec3 total=vec3(0.);
    float n=.0;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
       vec2 ofs=vec2(float(x),float(y));
       vec3 c=transform(texture2D(present,uv+px*ofs).rgb);
       float k=1.-dot(ofs,ofs)*.238;
       avg+=c*k;var+=c*c*k;n+=k;
       lo=min(lo,c);hi=max(hi,c);
       total+=c*(1.-dot(ofs,ofs)*.47);
    }
    avg/=n;var=var/n-avg*avg;
    vec3 sigma=sqrt(max(vec3(.000015),var));
    float z=texture2D(depthMap,uv).r;
    float depth=linearZ(z);
    vec4 previous=toPrevious*vec4(uv*2.-1.,z*2.-1.,1.);
    vec3 projected=previous.xyz/previous.w*.5+.5;
    float oldDepth=linearZ(projected.z);
    vec2 q=clamp(projected.xy,px*.5,1.-px*.5);
    vec4 last=samplePrevious(q);
    float saved=exp2(8.*last.a)-1.;
    float error=abs(saved-oldDepth)/max(.16,oldDepth);
    float confidence=(1.-smoothstep(.009*depthTolerance,.062*depthTolerance,error))*frameWeight;
    if(any(notEqual(q,projected.xy))||previous.w<.0)confidence=.0;
    vec3 h=transform(last.rgb);
    float change=abs(h.x-cen.x);
    float motion=smoothstep(1.3,10.,length((uv-q)/px));
    float tt=1.24+.136*(1.-motion);
    vec3 hx=clamp(h,max(lo,avg-tt*sigma),min(hi,avg+tt*sigma));
    float reach=min(1.,change/(.093+.93*sigma.x));
    float retain=mix(.784,.436,reach*reach)-motion*.073;
    float contrast=hi.x-lo.x;
    vec3 now=mix(cen,total*(1./3.36),.079*smoothstep(.08,.79,contrast));
    vec3 outColor=inverseColor(mix(now,hx,confidence*retain));
    gl_FragColor=vec4(clamp(outColor,0.,1.),log2(1.+depth)*.125);
 }
`
export const unsharp = `
 varying vec2 vUv;
 uniform vec2 px;
 uniform sampler2D current;
 void main(){
   vec3 c=texture2D(current,vUv).rgb;
   vec3 a=texture2D(current,vUv+vec2(px.x,0.)).rgb,b=texture2D(current,vUv-vec2(px.x,0.)).rgb;
   vec3 d=texture2D(current,vUv+vec2(0.,px.y)).rgb,e=texture2D(current,vUv-vec2(0.,px.y)).rgb;
   vec3 delta=c-(a+b+d+e)*.25;
   float tone=max(c.g,max(c.r,c.b));
   float strength=.237*smoothstep(.02,.27,tone)*(1.-smoothstep(.52,1.,tone)*.44);
   vec3 sharpened=c+strength*clamp(delta,vec3(-.097),vec3(.097));
   gl_FragColor=vec4(sharpened,1.);
 }
`
export function temporal(ctx, args, effect) {
  const cam = ctx.camera
  const color = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: T.UnsignedByteType })
  const deltas = {
    toPrevious: { value: new T.Matrix4() },
    present: { value: color.texture },
    depthTolerance: { value: ctx.hdr ? 1 : 2.6 },
    history: { value: null },
    current: { value: null },
    frameWeight: { value: 0 }
  }
  Object.assign(args, deltas)
  const type = ctx.hdr ? T.HalfFloatType : T.UnsignedByteType
  const ping = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type })
  const pong = ping.clone()
  const prev = new T.Matrix4(),
    thisFrame = new T.Matrix4()
  let valid = false,
    previous = ping,
    next = pong
  let lastSky = 0
  const resolve = effect(resolveFrag),
    sharpen = effect(unsharp)
  function open(enabled) {
    if (!enabled) {
      valid = false
      return
    }
    // Keep the same sample positions. Jitter aliases narrow, high-contrast
    // metalwork and causes a distracting crawl on the silk in this scene.
    cam.updateMatrixWorld()
    thisFrame.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const sky = ctx.u.stars.value - ctx.u.uStorm.value
    args.frameWeight.value = valid && Math.abs(sky - lastSky) < 0.128 ? 1 : 0
    args.toPrevious.value
      .copy(thisFrame)
      .invert()
      .premultiply(valid ? prev : thisFrame)
    lastSky = sky
    prev.copy(thisFrame)
  }
  function composite(pass) {
    args.history.value = previous.texture
    args.current.value = next.texture
    pass(resolve, next)
    pass(sharpen, null)
    const old = previous
    previous = next
    next = old
    valid = true
  }
  function resize(w, h) {
    for (let rt of [color, ping, pong]) rt.setSize(w, h)
    valid = false
  }
  return {
    open,
    composite,
    resize,
    color,
    reset() {
      valid = false
    }
  }
}
