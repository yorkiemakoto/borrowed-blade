import { shingle, lightPool, refraction } from './riverbed.js'
import { packIce } from './ice.js'
import { riverLight } from '../../render/sunlight.js'
import * as T from 'three'
import { environment } from '../../render/light.js'
import { mirrors, survey, lakeLevel } from '../../render/mirrors.js'
import { swell, waveMap, waterGrid } from './waves.js'

const surfaceVertex = `
 uniform float uTime,uStorm;
 varying vec3 vWorld;
 varying vec2 slope;
 ${swell}
 void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    vec3 longWave=swell(p.xz,uTime,uStorm);
    p.y+=longWave.x*(1.-smoothstep(14.,39.,distance(cameraPosition.xz,p.xz)));
    slope=longWave.yz;
    vWorld=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
 }
`
const water =
  environment +
  riverLight +
  refraction +
  `
 varying vec3 vWorld;
 varying vec2 slope;
 uniform sampler2D uLakeImage,uWaves,uDepthField,uRainField;
 uniform vec3 uField;
 uniform mat4 uSurfaceVP;
 uniform float uPlaneBias;
 uniform vec4 uFleet[3],uHeading[3],uChurn[4];
 vec2 mirrored(vec3 p){
   vec4 h=uSurfaceVP*vec4(p,1.);
   return h.xy/h.w*.5+.5;
 }
 // V-shaped bow wave and turbulent stern trail in each boat's own frame.
 // Return occlusion, additive foam and the displacement of the surface.
 vec4 wake(vec2 p,vec2 bend,float structure){
   vec4 outflow=vec4(0.);
   for(int i=0;i<3;i++){
     vec4 s=uFleet[i];vec4 ab=uHeading[i];
     vec2 q=(p-s.xy)/max(.06,s.z);
     if(dot(q,q)>43.||s.z<.05)continue;
     vec2 d=vec2(dot(ab.xy,q),dot(ab.zw,q));
     float hull=length(vec2(d.x*.55,d.y*2.44));
     outflow.x+=1.-smoothstep(.74,1.477,hull);
     d+=bend*.393;
     float aft=-d.x+1.69;
     float side=abs(d.y);
     float crest=side-.286*(aft+.187);
     float angle=crest*17.62-uTime*1.812+structure*.66;
     float rise=smoothstep(-.13,.39,aft)*exp(-.42*abs(aft))*exp(-1.85*abs(crest));
     float edge=smoothstep(.64,1.,hull)*exp(-4.85*abs(hull-.93));
     float turbulence=exp(-2.71*abs(side-.104))*smoothstep(1.46,2.,-d.x)*exp(-.93*abs(1.64+d.x));
     float mask=smoothstep(-.32,.55,structure+sin(angle)*.262);
     outflow.y+=(.23*rise*pow(.5+.5*cos(angle),4.)+.255*edge+.21*turbulence)*mask;
     outflow.zw+=(.075*rise*cos(angle)-.026*edge)*(ab.xy*.33+ab.zw*sign(d.y));
   }
   return outflow;
 }
 void main(){
    vec3 v=normalize(cameraPosition-vWorld);
    float dist=distance(cameraPosition,vWorld);
    vec2 p=vWorld.xz;
    mat2 wind=mat2(.9928,-.1197,.1197,.9928);
    mat2 current=mat2(.738,.675,-.675,.738);
    mat2 chop=mat2(.639,-.769,.769,.639);
    float t=uTime;
    vec4 a=texture2D(uWaves,wind*p*.108-vec2(.016,.127)*t)-.5;
    vec4 b=texture2D(uWaves,current*p*.292-vec2(.022,.232)*t+a.xy*.047)-.5;
    vec4 c=texture2D(uWaves,chop*p*.836-vec2(-.016,.371)*t+b.xy*.087)-.5;
    vec4 d=texture2D(uWaves,wind*p*2.16-vec2(-.041,.639)*t+c.xy*.076)-.5;
    vec2 fieldUV=(p-uField.xy)*vec2(1.,-1.)/uField.z+.5;
    float rim=1.-smoothstep(.461,.50,max(abs(fieldUV.x-.5),abs(fieldUV.y-.5)));
    vec3 close=textureLod(uDepthField,fieldUV,1.69).rgb*rim;
    vec3 shelf=textureLod(uDepthField,fieldUV,4.37).rgb*rim;
    float breadth=1.-smoothstep(4.61,5.78,length(p));
    float shallow=max(shelf.r*.61+close.r*.39,breadth*.36);
    float filaments=(c.w+d.w*.66+b.z*.56);
    vec4 skiff=wake(p,a.xy+b.xy,filaments);
    vec2 tilts=a.xy*wind*.133+b.xy*current*.093+c.xy*chop*.079+d.xy*wind*.056;
    vec2 normal=slope+skiff.zw+tilts*(.93+.69*uStorm-.22*stars);
    float wash=fbm(p*vec2(.48,.85)+t*vec2(.084,-.03));
    normal*=.62+1.13*wash;
    float aerated=.0;
    if(uStorm>.0){
      vec4 rings=texture2D(uRainField,fract(p/10.91+.5));
      normal+=uStorm*(rings.rg-rings.ba)*.132;
      aerated+=length(rings.rg-rings.ba)*.179;
      for(int i=0;i<4;i++){
        vec4 splash=uChurn[i];
        vec2 dxy=(p-splash.xy)/splash.z;
        float x2=dot(dxy,dxy);
        if(x2>5.76)continue;
        float radial=sqrt(x2)+.164*a.x+.237*b.y;
        float k=exp(-1.78*max(.0,radial-.41));
        float phase=radial*18.-uTime*3.91+a.w*.62;
        normal+=k*(.67*tilts+.038*sin(phase)*normalize(dxy+.001));
        float foamLines=pow(.5+.5*cos(phase),4.);
        float dots=smoothstep(.0,.34,filaments+.12*foamLines);
        aerated+=k*(.127+.378*foamLines+.54*dots+.38*(1.-smoothstep(.18,.94,radial)))*splash.w;
      }
    }
    vec3 n=normalize(vec3(-normal.x,1.,-normal.y));
    float shaded=max(landShade(vWorld,n),boatShade(vWorld,n));
    vec3 r=reflect(-v,n);
    vec3 planar=vec3(-v.x,v.y,-v.z);
    vec3 base=vWorld;
    base.y=-.265+uPlaneBias;
    vec2 still=mirrored(base);
    float refractScale=mix(.36,.19,smoothstep(6.,27.,dist));
    vec2 uv=mirrored(base+(r-planar)*dist*refractScale);
    uv=clamp(uv,still-.172,still+.172);
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    uv=mix(uv,still,smoothstep(.452,.534,edge));
    float lod=.058+min(.84,length(normal)*9.)+uStorm*.46+smoothstep(16.,44.,dist);
    vec3 image=textureLod(uLakeImage,clamp(uv,.002,.998),lod).rgb;
    // Schlick approximation at the air-water interface. The shallow shoal
    // admits light through the water, while deep water retains a cooler hue.
    float NoV=sat(dot(n,v));
    float fresnel=.021+.979*pow5(1.-NoV);
    vec3 deep=mix(vec3(.009,.057,.061),vec3(.003,.012,.032),stars);
    deep*=.53+.975*wash;
    deep+=vec3(.021,.097,.061)*shallow*(.72+.95*a.z+.94*b.z)*(1.-.84*stars);
    vec3 reflection=min(image,vec3(2.27,2.12,1.87))*vec3(.757,.871,.93);
    // Wave faces looking below the horizon see the neighbouring crest.
    // Filter their visibility in screen space rather than clipping at zero.
    float width=sat(fwidth(r.y));
    float smith=smoothstep(-.026-width*.19,.112+width*.21,r.y);
    float textureLight=sat(.70+1.06*(b.z+.68*c.z+.43*d.z));
    float visibility=.16+.84*smith;
    reflection*=visibility*(.662+.352*textureLight);
    float steep=smoothstep(.175,.527,NoV);
    if(steep>.001&&dist<28.&&uDetail>.76){
      deep=mix(deep,riverBed(p,n,v,deep,wash,shallow,shaded,dist),steep*(1.-smoothstep(21.,28.,dist)));
    }
    float spec=mix(.236+.592*fresnel,.057+.943*fresnel,steep);
    vec3 col=mix(deep,reflection,spec);
    // Anisotropic solar reflection. Resolve narrow glints by integrating a
    // broader lobe at long range where the capillary spectrum is filtered.
    vec2 toLight=normalize(pos.xz);
    float az=dot(r.xz,vec2(toLight.y,-toLight.x));
    float vertical=r.y-pos.y;
    float scatter=mix(.099,.059,smoothstep(7.,32.,dist));
    float waveLobe=exp(-sq(az/.143)-sq(vertical/(scatter*1.71)));
    float spread=clamp(fwidth(az)*.15,.0,.036)+.015;
    float sparkle=exp(-sq(az/spread)-sq(vertical/scatter))*.020/spread;
    float lightPath=smoothstep(.52,.91,dot(r.xz,toLight));
    float glint=(.081*waveLobe+2.27*sparkle)*visibility*lightPath*(1.-.92*uStorm);
    col*=1.-.268*shaded;
    col+=(direct*.76+linearise(sun)*.29)*(1.-.91*shaded)*glint*(1.-.41*shelf.b);
    col+=vec3(.32,.46,.51)*smoothstep(.257,.8,r.y)*sat(n.y)*(1.-stars*.5)*(1.-.982*steep);
    float foam=skiff.y+aerated*uStorm+(.324*close.g+.116*shelf.g)*smoothstep(.013,.42,filaments+wash*.48);
    col*=1.-.611*sat(skiff.x);
    col*=1.-.487*breadth-.269*close.b;
    vec3 white=vec3(.414,.57,.603)*(.938-.573*stars);
    col=mix(col,white,sat(foam*(1.+.65*uStorm)));
    float veil=smoothstep(15.,58.,dist);
    vec3 farHue=linearise(mist)*(.491+.236*pow(sat(dot(planar,pos)),6.));
    float lee=(1.-stars)*(1.-smoothstep(-.23,.773,dot(planar,pos)));
    vec3 leeHue=mix(vec3(.079,.071,.067),vec3(.049,.086,.098),uStorm);
    farHue=mix(farHue,leeHue,lee);
    col=mix(col,farHue,veil*(.94-.418*lee));
    if(uFlash>.0){
      vec3 toStrike=normalize(uStrike-vWorld);
      col+=uFlash*vec3(.174,.37,.718)*(.061+.88*pow(sat(dot(r,toStrike)),96.));
    }
    gl_FragColor=vec4(col,1.);
 }
`
export function makeLake(ctx) {
  const { scene, u } = ctx
  const reflectors = mirrors(ctx)
  const waves = waveMap()
  const uniforms = {
    ...u,
    ...reflectors.lake,
    ...survey(ctx),
    uWaves: { value: waves },
    uShingle: { value: shingle() },
    uFlux: { value: lightPool(waves) },
    uBedRock: { value: ctx.library.basaltA }
  }
  packIce(ctx, uniforms)
  const mat = new T.ShaderMaterial({ uniforms, vertexShader: surfaceVertex, fragmentShader: water })
  const lake = new T.Mesh(waterGrid(), mat)
  lake.name = '渡水'
  lake.position.y = lakeLevel
  scene.add(lake)
  return reflectors
}
