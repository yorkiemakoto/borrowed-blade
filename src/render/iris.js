import * as T from 'three'
import { clamp } from '../core/forge.js'

// Signed circle of confusion for a thin lens. The calibration is
// expressed as a fraction of the short side so the framing survives a
// portrait rotation, a different DPR and a high resolution export.
export function aperturePixels(width, height, amount) {
  const size = Math.min(width, height)
  const gain = clamp(amount, 0, 1.6) * 0.0175 * size
  return { gain, limit: Math.max(1, Math.min(0.028 * size, 1.4 * gain)) }
}
export function circle(depth, plane, gain, limit) {
  return clamp(gain * (1 - plane / Math.max(depth, 1e-5)), -limit, limit)
}

const lensData = `
 uniform vec3 pupil;
 float radius(float z){
    return clamp(pupil.y*(1.-pupil.x/max(z,.00001)),-pupil.z,pupil.z);
 }
`
const prepare = `
 void main(){
    vec2 centre=vUv;
    vec2 dx=px*.5,dy=vec2(dx.x,-dx.y);
    vec2 taps[4];
    taps[0]=centre-dx;taps[1]=centre+dy;taps[2]=centre-dy;taps[3]=centre+dx;
    vec4 field=vec4(0.);
    for(int i=0;i<4;i++)field[i]=radius(dist(taps[i]));
    float nearest=min(min(field.x,field.y),min(field.z,field.w));
    // Resolve depth before colour at a silhouette. Including sky in
    // this average would give every hair a bright halo.
    vec3 value=vec3(0.);float sum=0.;
    for(int i=0;i<4;i++){
       float weight=1.-smoothstep(1.19,3.26,field[i]-nearest);
       vec3 c=texture2D(sceneMap,taps[i]).rgb;
       value+=min(c,vec3(13.))*weight;
       sum+=weight;
    }
    value/=max(sum,.0001);
    gl_FragColor=vec4(value,.5+.5*nearest/pupil.z);
 }
`
const gather = `
 uniform sampler2D fieldMap;
 layout(location=1) out highp vec4 foreground;
 void main(){
    vec4 mainSample=textureLod(fieldMap,vUv,0.);
    float centre=(mainSample.a*2.-1.)*pupil.z;
    // Sample the aperture, not a square around the centre. The radius
    // is denser towards the origin, with an area term for the change
    // in density. Each sample contributes to a disc of its own radius.
    float offset=noise(gl_FragCoord.xy)*6.2831853;
    vec2 axis=vec2(cos(offset),sin(offset));
    mat2 spin=mat2(-.73736888,.67549029,-.67549029,-.73736888);
    vec4 behind=vec4(mainSample.rgb,1.)*.002*step(.17,centre);
    vec4 nearField=vec4(0.),under=vec4(0.);
    float taps=float(SAMPLES);
    for(int i=0;i<SAMPLES;i++){
       axis=spin*axis;
       float t=(float(i)+.5)/taps;
       float r=t*(.415+.585*t);
       float area=2.*r*(.415+1.17*t)/taps;
       float reach=r*pupil.z;
       float lod=log2(max(1.,reach*.143));
       vec2 uv=clamp(vUv+axis*reach*px,px,1.-px);
       vec4 v=textureLod(fieldMap,uv,lod);
       float z=(v.a*2.-1.)*pupil.z;
       float padding=1.17+reach*.099;
       float farCover=smoothstep(-padding,padding,min(centre,z)-reach);
       float nearCover=smoothstep(-padding,padding,-z-reach);
       float nearArea=area*pupil.z*pupil.z/max(z*z,3.24);
       float brightness=max(max(v.r,v.g),v.b);
       float light=1.+.647*smoothstep(.75,3.01,brightness);
       vec4 c=vec4(v.rgb,1.);
       behind+=c*(light*area*farCover*smoothstep(.3,1.64,z));
       nearField+=c*(nearArea*nearCover*smoothstep(.57,1.81,-z));
       // A foreground thread can cover much less than one blur disc.
       // Borrow an estimate of the hidden surface from the opposite
       // side of that discontinuity, leaving no sharp core below it.
       float valid=smoothstep(-1.04,.074,z);
       under+=c*(area*valid/(.046+r*r));
    }
    vec3 farColor=behind.a>.0003?behind.rgb/behind.a:mainSample.rgb;
    vec3 nearColor=nearField.rgb/max(.0001,nearField.a);
    float fill=clamp(nearField.a,0.,1.);
    float alpha=fill*(1.34-.34*fill);
    if(centre<.15){
       farColor=under.a>.006?under.rgb/under.a:nearColor;
       if(under.a<=.006&&centre< -2.6)alpha=1.;
    }
    gl_FragColor=vec4(farColor,clamp(centre/pupil.z,0.,1.));
    foreground=vec4(nearColor*alpha,alpha);
 }
`

export const defocus =
  lensData +
  `
 uniform sampler2D irisBack,irisFront;
 // A small reconstruction filter hides the sample pattern on point
 // lights. Keep coverage premultiplied while crossing a near edge.
 vec3 portrait(vec2 uv,vec3 sharp,float depth,out float blend){
    float r=radius(depth);
    vec4 back=vec4(0.),front=vec4(0.);
    for(int i=0;i<4;i++){
       vec2 d=vec2(float(i%2),float(i/2))-.5;
       vec2 at=uv+1.712*d*px;
       vec4 v=texture2D(irisBack,at);
       float weight=max(.001,1.-smoothstep(1.08,3.42,abs(v.a*pupil.z-max(0.,r))));
       back+=vec4(v.rgb,1.)*weight;
       front+=texture2D(irisFront,at)*.25;
    }
    float distant=smoothstep(1.02,2.81,abs(r));
    vec3 field=mix(sharp,back.rgb/max(.0001,back.a),distant);
    float alpha=front.a;
    blend=max(distant,alpha);
    return mix(field,front.rgb/max(.0001,front.a),alpha);
 }
`

export function iris(ctx, shared, args, effect) {
  const type = ctx.hdr ? T.HalfFloatType : T.UnsignedByteType
  const field = new T.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    type,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter
  })
  const layers = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type, count: 2 })
  const pupil = new T.Vector3(1, 0, 1)
  Object.assign(args, {
    pupil: { value: pupil },
    fieldMap: { value: field.texture },
    irisBack: { value: layers.textures[0] },
    irisFront: { value: layers.textures[1] }
  })
  const prefilter = effect(shared + lensData + prepare)
  const kernel = (count) => effect(`#define SAMPLES ${count}\n` + shared + lensData + gather)
  const best = kernel(71),
    mobile = kernel(37)
  function draw(pass, w, h) {
    const { plane, amount } = ctx.focus
    const { gain, limit } = aperturePixels(w, h, amount)
    const width = Math.max(1, w >> 1),
      height = Math.max(1, h >> 1)
    field.setSize(width, height)
    layers.setSize(width, height)
    pupil.set(plane, gain, limit)
    pass(prefilter, field)
    pass(ctx.picture.tier < 2 ? best : mobile, layers)
  }
  function dispose() {
    field.dispose()
    layers.dispose()
  }
  return { draw, dispose }
}
