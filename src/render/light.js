import { newSun } from './sunlight.js'
import * as T from 'three'
import { edgeUniforms } from './edgeLight.js'
import { vec, rgb, lerp, rng } from '../core/forge.js'

// Colour swatches are authored in display space. All reflected light, fog,
// emission and alpha composition from here to the final pass are linear.
export const skies = [
  {
    top: 0x5b7a89,
    low: 0xffce94,
    mid: 0xf48b50,
    sun: 0xffbf6c,
    halo: 0xff873f,
    far: 0x72838b,
    near: 0x193636,
    mist: 0xffddb3,
    water: 0x305459,
    zenith: 0xbbdaff,
    tint: 0xffc177,
    lit: 0xffd39e,
    floorCol: 0x94725a,
    pos: [0.587, 0.082, -0.81],
    ambient: 1,
    disk: 0.021,
    stars: 0,
    direct: [2.8, 1.42, 0.55],
    skylight: [0.5, 0.635, 0.82],
    bounce: [0.26, 0.164, 0.103],
    elevation: 0.34
  },
  {
    top: 0x263641,
    low: 0xafc8c7,
    mid: 0x648794,
    sun: 0xe3e2db,
    halo: 0xb2ccc3,
    far: 0x52717a,
    near: 0x163339,
    mist: 0xb5d5d4,
    water: 0x26404b,
    zenith: 0xa6d1e9,
    tint: 0xd9edee,
    lit: 0xe1f5ff,
    floorCol: 0x414654,
    pos: [0.302, 0.142, -0.952],
    ambient: 0.79,
    disk: 0.018,
    stars: 0,
    direct: [0.54, 0.656, 0.683],
    skylight: [0.365, 0.516, 0.587],
    bounce: [0.135, 0.177, 0.2],
    elevation: 0.65
  },
  {
    top: 0x0b1338,
    low: 0x8b849f,
    mid: 0x364c76,
    sun: 0xcde3ff,
    halo: 0x769fd0,
    far: 0x354b70,
    near: 0x1b2e41,
    mist: 0x7a91ac,
    water: 0x162941,
    zenith: 0x667bb9,
    tint: 0x9bc7ff,
    lit: 0xdbe9ff,
    floorCol: 0x343049,
    pos: [0.585, 0.124, -0.802],
    ambient: 0.65,
    disk: 0.0388,
    stars: 1,
    direct: [0.53, 0.815, 1.39],
    skylight: [0.165, 0.259, 0.458],
    bounce: [0.1, 0.089, 0.16],
    elevation: 0.44
  }
]
// Each carried flame and its light use the same centre and scale.
export const lampLayout = [
  [-3.591, -2.404, 0.984],
  [-4.322, 0.203, 1.06],
  [4.316, -0.106, 1.016],
  [3.052, -3.128, 0.589],
  [-2.861, -3.314, 0.606]
]
export function lighting(library) {
  const random = rng(7417),
    bytes = new Uint8Array(256 * 256)
  for (let i = 0; i < bytes.length; i++) bytes[i] = random() * 256
  const noise = new T.DataTexture(bytes, 256, 256, T.RedFormat)
  noise.magFilter = T.LinearFilter
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.generateMipmaps = true
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.needsUpdate = true
  const uniforms = {
    ...newSun(),
    ...edgeUniforms(),
    uTime: { value: 0 },
    uRand: { value: noise },
    uShadeMap: { value: null },
    uDepthVP: { value: new T.Matrix4() },
    uLight: { value: new T.Vector3() },
    uFx: { value: new T.Vector3(0, 1, 0) },
    uFxColor: { value: new T.Vector3() },
    uLamps: { value: lampLayout.map(([x, z, w]) => new T.Vector4(x, 0.518 * w, z, w)) },
    uShadows: { value: 1 },
    uStorm: { value: 0 },
    uFlash: { value: 0 },
    uStrike: { value: new T.Vector3() },
    uPressure: { value: new T.Vector2() },
    uSparks: { value: new T.Vector3() },
    uSparksColor: { value: new T.Vector3() },
    uDetail: { value: 1 },
    uMoon: { value: library.moon },
    uDusk: { value: library.dusk },
    uVeil: { value: library.veil },
    uShadowPx: { value: 1 / 2048 },
    uThread: { value: library.clothN },
    uPores: { value: library.hideN },
    uTimber: { value: library.cedarA },
    uGrain: { value: library.cedarN }
  }
  for (const [key, v] of Object.entries(skies[0])) {
    const scalar = ['ambient', 'disk', 'stars', 'elevation'].includes(key)
    uniforms[key] = { value: scalar ? v : Array.isArray(v) ? new T.Vector3(...v) : vec(v) }
  }
  function setSky(level, to = level, f = 0) {
    const s = skies[level],
      t = skies[to]
    for (let k in s) {
      const a = s[k],
        b = t[k],
        v = uniforms[k]
      if (v.value.isVector3) v.value.set(...lerp(rgb(a), rgb(b), f))
      else v.value = a + (b - a) * f
    }
    uniforms.uStorm.value = (level === 1 ? 1 - f : 0) + (to === 1 ? f : 0)
    const p = uniforms.pos.value.normalize()
    // Raise the key enough for a readable shadow on the narrow platform.
    uniforms.uLight.value.set(p.x, uniforms.elevation.value, p.z).normalize()
  }
  setSky(0)
  return { uniforms, setSky }
}
export const environment = `
 uniform float uTime,ambient,disk,stars,uStorm,uFlash,uDetail;
 uniform sampler2D uRand,uDusk,uVeil,uMoon;
 uniform vec3 uStrike;
 uniform vec3 top,low,mid,sun,halo,far,near,mist,water,zenith,tint,lit,floorCol,pos,uLight,direct,skylight,bounce;
 const float J_PI=3.14159265359;
 float sat(float x){return clamp(x,0.,1.);}
 float sq(float x){return x*x;}
 float pow5(float x){return x*x*x*x*x;}
 vec3 linearise(vec3 c){return pow(max(c,vec3(0.)),vec3(2.18));}
 float lightness(vec3 v){return dot(v,vec3(.2126,.7152,.0722));}
 float nz(vec2 uv){return texture2D(uRand,(uv+.5)/256.).r;}
 float n2(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return nz(i+f);
 }
 float fbm(vec2 p){
   return .5*n2(p)+.28*n2(p*2.03+97.6)+.15*n2(p*4.21-23.5)+.07*n2(p*9.21+5.8);
 }
 float hash(vec2 p){
   vec3 a=fract(vec3(p.xyx)*.1031);
   a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 // Upper hemispheres are stored as 19.85 codes per f-stop. The sun's
 // measured azimuth stays fixed as the camera orbits and in both reflections.
 vec3 skyPlate(sampler2D sky,vec2 uv,float bias){
   vec2 dx=dFdx(uv),dy=dFdy(uv);
   dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
   return exp2(textureGrad(sky,uv,dx*exp2(bias),dy*exp2(bias)).rgb*12.84635-6.)-.006;
 }
 // Map the viewing ray to a point on a sphere, then sample the LROC
 // equirectangular mosaic. East and west stay consistent in the mirror.
 vec3 moonlight(vec3 dir,float radius){
   vec3 right=normalize(cross(pos,vec3(.0,1.,.0)));
   vec3 up=cross(right,pos);
   vec2 p=vec2(dot(right,dir),dot(up,dir))/radius;
   p=mat2(.97134,-.23769,.23769,.97134)*p;
   float z=sqrt(sat(1.-dot(p,p)));
   vec2 st=vec2(atan(p.x,max(z,.00001))*.15915494,asin(clamp(p.y,-1.,1.))*.31830989)+.5;
   vec3 moon=texture2D(uMoon,st,-.52).rgb;
   float luminance=lightness(moon);
   float maria=clamp((luminance-.329)*1.279,.13,1.);
   float reflected=(.107+1.576*pow(maria,1.55))*(.873+.096*z-.08*p.x+.071*p.y);
   vec3 surface=mix(vec3(1.),moon/max(.1,luminance),.63);
   return surface*reflected*vec3(.884,1.03,1.202);
 }
 float moonCloud(vec2 a){
   float ribbon=fbm(a+fbm(a*.728)*.721);
   float cirrus=fbm(vec2(a.x*.968,a.y*2.13)+vec2(ribbon*1.2,uTime*.014));
   return smoothstep(.41,.76,cirrus*.488+ribbon*.512);
 }
 vec3 skyColor(vec3 dir,float bias){
   float y=dir.y;
   float angle=atan(dir.x,-dir.z)-atan(pos.x,-pos.z);
   float h=asin(clamp(y,-.99999,.99999));
   float dy=h-asin(pos.y);
   float ax=angle*.15915494;
   float day=1.-uStorm-stars;
   float d=length(dir-pos);
   vec2 otherUV=vec2(.599609+ax+uTime*.00017,.030303+(dy+.135)*.617339);
   vec2 eveningUV=vec2(.604736+ax,.030303+max(.001,dy*1.24+.037)*.617339);
   vec3 plate=skyPlate(uDusk,eveningUV,bias);
   vec3 light=skyPlate(uVeil,otherUV,bias);
   float grey=lightness(plate);
   float g=lightness(light);
   vec3 k=mix(vec3(.91,.31,.069),vec3(.318,.42,.54),smoothstep(.026,.39,h));
   vec3 evening=k*pow(clamp(grey*.667,.016,1.98),1.63);
   evening*=mix(vec3(1.),plate/max(.015,grey),.54);
   evening+=vec3(1.12,.42,.093)*exp(-5.91*d);
   evening+=vec3(.49,.106,.021)*exp(-abs(y-.05)*12.);
   // Cool reflected sky and violet earth shadow opposite the low sun.
   float anti=smoothstep(.744,1.852,d);
   vec3 belt=mix(vec3(.603,.246,.151),vec3(.166,.207,.321),smoothstep(.071,.391,h+.024*grey));
   belt*=.49+.64*pow(clamp(grey*.694,.026,1.68),1.63);
   belt+=vec3(.164,.042,.046)*exp(-sq((y-.149)/.072));
   evening=mix(evening,belt,anti*.837);
   float cloud=sat((g*.34+grey*.21)*.82);
   float banks=smoothstep(.071,.328,h+.094*(cloud-.56));
   vec3 rain=mix(vec3(.015,.026,.044),vec3(.26,.463,.576),cloud*cloud);
   rain*=mix(.92,.369,banks);
   rain+=vec3(.17,.305,.373)*exp(-8.7*d)*smoothstep(.24,.89,cloud);
   if(uStorm>.001){
      vec2 patchUV=dir.xz/max(.037,h)*1.357+vec2(uTime*.031,.0);
      float f=fbm(patchUV);
      float shape=fbm(patchUV*1.61+vec2(f*.95,1.96*f));
      rain*=mix(1.,.248+.98*smoothstep(.13,.819,shape+.33*(f-.5)),banks*.77);
   }
   vec3 night=mix(vec3(.003,.008,.027),vec3(.061,.108,.209),sat(.12*grey*grey));
   night+=vec3(.036,.094,.17)*exp(-9.*max(0.,y));
   float moonDistance=max(.0,d-disk);
   night+=vec3(.042,.087,.162)*exp(-16.1*moonDistance);
   float circleAA=clamp(fwidth(d)*.46,.00006,.0013);
   float sunShape=1.-smoothstep(disk-circleAA,disk+circleAA,d);
   if(stars>.001){
     vec2 map=vec2(angle*196.,h*196.);
     float v=hash(floor(map));
     float point=length(fract(map)-.5);
     float sc=smoothstep(.024,.194,h)*smoothstep(.972,1.,v)*(1.-smoothstep(.024,.235,point));
     night+=sc*(.28+.10*sin(1.7*uTime+v*895.))*(1.-cloud*.63);
     float around=atan(dir.x,-dir.z);
     vec2 a=vec2(angle*5.3,h*11.)+vec2(.009*uTime,0.);
     float cover=moonCloud(a);
     if(around< -2.36){
       float wrap=smoothstep(2.36,3.132,-around);
       cover=mix(cover,moonCloud(a+vec2(33.30088,.0)),wrap);
     }
     night+=cover*(vec3(.024,.036,.059)+vec3(.079,.177,.279)*exp(-11.86*moonDistance));
     night+=sun*exp(-84.*moonDistance)*.129;
     vec3 face=moonlight(dir,disk);
     night=mix(night,face*(1.-cover*.116)+cover*.186+sun*.097,sunShape);
   }
   evening+=sunShape*vec3(8.5,5.4,2.1)+sun*1.1*exp(-56.*abs(d-disk));
   vec3 col=evening*max(0.,day)+rain*uStorm+night*stars;
   col=mix(linearise(low)*.62,col,smoothstep(-.12,.032,y));
   float source=sat(dot(dir,normalize(uStrike-cameraPosition)));
   return max(vec3(0.),col+uFlash*vec3(.273,.488,.873)*(.124+pow(source,81.)*1.09)*(.43+.57*cloud));
 }
 vec3 air(vec3 col,vec3 wp){
   vec3 ray=wp-cameraPosition;
   float depth=length(ray);
   float travel=max(0.,depth-9.75);
   float h=max(0.,wp.y+.6);
   float haze=1.-exp(-travel*(.0135+.009*uStorm+.001*stars));
   float band=exp(-h*.57)*smoothstep(14.,55.,depth);
   if(depth>14.){
     vec2 st=wp.xz*vec2(.091,.071)-vec2(.041*uTime,.014*uTime);
     float fold=fbm(st+wp.y*.18);
     float density=fbm(st*1.81-wp.y*.31+fold*1.7);
     float layer=exp(-abs(wp.y-2.12*fold)*2.);
     float wisps=smoothstep(.28,.76,.32*fold+.68*density);
     float hFog=layer*wisps*smoothstep(16.,40.,depth);
     band=min(.95,band*(.47+fold)+.64*hFog);
     if(uStorm>.001){
       vec2 vapour=vec2(.105*wp.x+.58*st.y,.313*wp.y+.083*wp.z)+fold*.68;
       float tuft=fbm(vapour-vec2(uTime*.073,.015*uTime));
       float field=smoothstep(.219,.721,(density*.297+.703*tuft)+.234*(fold-.54));
       float centre=.296+density*2.23+2.18*(fold-.551);
       float wetMist=exp(-sq((wp.y-centre)/(.828+3.21*field)));
       float banks=wetMist*smoothstep(11.,42.,depth)*(.118+.723*field);
       band=mix(band,min(.87,band*.296+banks),uStorm);
     }
   }
   float alignment=dot(normalize(ray),pos);
   float sunAngle=max(.0,alignment);
   float sunVeil=pow(sunAngle,10.);
   vec3 a=mix(linearise(far)*.54,linearise(mist),.027+.33*band+.48*smoothstep(40.,125.,depth));
   a+=linearise(sun)*sunVeil*(.112-.043*uStorm-.076*stars);
   a+=linearise(halo)*pow(sunAngle,88.)*(.34-.149*stars);
   vec3 bottom=linearise(mist)*(.51+sunVeil*.34);
   float lee=(1.-stars)*(1.-smoothstep(-.23,.773,alignment));
   if(lee>.001){
     float high=smoothstep(1.6,19.,h);
     float centre=smoothstep(25.,108.,depth);
     vec3 day=mix(vec3(.049,.061,.083),vec3(.231,.109,.093),centre);
     day=mix(day,vec3(.115,.076,.092),.74*high);
     vec3 dusk=mix(vec3(.106,.123,.138),vec3(.373,.225,.136),centre);
     vec3 wet=mix(vec3(.018,.042,.048),vec3(.041,.082,.095),centre);
     wet*=1.-high*.427;
     a=mix(a,mix(day,wet,uStorm),lee*.978);
     bottom=mix(bottom,mix(dusk,vec3(.137,.211,.233),uStorm),lee);
     haze*=1.-.228*lee*high;
   }
   if(uFlash>.001){
     vec3 bolt=uStrike-cameraPosition;
     float near=sat(dot(normalize(ray),normalize(bolt)));
     a+=uFlash*vec3(.16,.361,.616)*(.054+.82*pow(near,131.));
   }
   col=mix(col,a,min(.98,haze));
   return mix(col,bottom,band*.78);
 }
`
export const shadows = `
 uniform mat4 uDepthVP;
 uniform highp sampler2DShadow uShadeMap;
 uniform float uShadows,uShadowPx;
 float occlusion(vec3 world,vec3 n){
   if(uShadows<.1)return .0;
   vec3 p=(uDepthVP*vec4(world+n*.006,1.)).xyz*.5+.5;
   vec2 lim=abs(p.xy-.5);
   if(max(lim.x,lim.y)>.499||p.z>1.||p.z<=0.)return .0;
   float slope=1.-abs(dot(n,uLight));
   float z=p.z-.000144-slope*.000286;
   vec2 d=uShadowPx*vec2(1.38,.64);
   vec2 e=vec2(-d.y,d.x);
   float s=texture(uShadeMap,vec3(p.xy,z))*2.;
   s+=texture(uShadeMap,vec3(p.xy+d,z))+texture(uShadeMap,vec3(p.xy-d,z));
   s+=texture(uShadeMap,vec3(p.xy+e,z))+texture(uShadeMap,vec3(p.xy-e,z));
   vec2 a=(d+e)*1.245,b=(e-d)*1.245;
   s+=texture(uShadeMap,vec3(p.xy+a,z))+texture(uShadeMap,vec3(p.xy-a,z));
   s+=texture(uShadeMap,vec3(p.xy+b,z))+texture(uShadeMap,vec3(p.xy-b,z));
   return (1.-s*.10)*(1.-smoothstep(.461,.498,max(lim.x,lim.y)));
 }
`
export const effectLight = `
 uniform vec3 uFx,uFxColor,uSparks,uSparksColor;
 uniform vec4 uLamps[5];
 vec3 lightPulse(vec3 p,vec3 n,vec3 source,vec3 c){
   vec3 L=source-p;float d2=dot(L,L);
   float diff=.15+.85*max(0.,dot(n,L*inversesqrt(.0001+d2)));
   return (c*c*.53+c*.47)*diff/(.32+d2*2.89);
 }
 vec3 fireLight(vec3 p,vec3 n){
   return lightPulse(p,n,uFx,uFxColor)+lightPulse(p,n,uSparks,uSparksColor);
 }
 float lamp(vec3 p,vec3 n,vec3 l){
   vec3 d=l-p;
   float z=dot(d,d);
   return (.12+.88*max(0.,dot(n,d*inversesqrt(z+.0001))))/(.21+z*1.9);
 }
 vec3 lanternLight(vec3 p,vec3 n){
   vec3 c=vec3(1.97,.544,.094)*(.37+.76*stars+.38*uStorm);
   float b=0.;
   for(int j=0;j<5;j++){
     vec4 l=uLamps[j];
     b+=lamp(p,n,l.xyz)*l.w*l.w;
   }
   return c*b*(.971+.073*sin(6.8*uTime)+.043*cos(14.1*uTime));
 }
`
// Analytic direct light and a low-frequency sky irradiance. The rough
// specular lobe samples a blurrier part of the same radiance field.
export const optics = `
 vec3 safeUnit(vec3 v){return v*inversesqrt(max(dot(v,v),1.e-10));}
 mat3 cotangent(vec3 n,vec3 p,vec2 uv){
   vec3 dx=dFdx(p),dy=dFdy(p);
   vec2 tx=dFdx(uv),ty=dFdy(uv);
   vec3 a=cross(dy,n),b=cross(n,dx);
   vec3 t=a*tx.x+b*ty.x;
   vec3 s=a*tx.y+b*ty.y;
   float inv=inversesqrt(max(max(dot(t,t),dot(s,s)),1.e-16));
   return mat3(t*inv,s*inv,n);
 }
 vec3 relief(vec3 n,vec3 p,vec2 uv,vec2 slope,float scale){
   mat3 frame=cotangent(n,p,uv);
   return safeUnit(frame*vec3((slope-.502)*2.*scale,1.));
 }
 vec3 specEnv(vec3 r,float rough){
   float x=smoothstep(-.11-rough*.33,.14+rough*.35,r.y);
   float s=max(.0,dot(r,pos));
   float horizon=exp(-abs(r.y)*5.);
   vec3 l=mix(bounce*.61,skylight,x);
   l+=linearise(mist)*horizon*(.16+.33*s);
   l+=direct*(.26+.74*x)*(exp2((s-1.)*mix(205.,8.,rough))*.72+.18*pow5(s));
   #ifdef LOCAL_REFLECTION
   return hall(l,r,rough);
   #else
   return l;
   #endif
 }
 vec3 reflected(vec3 base,vec3 n,vec3 v,float metal,float rough,float shade){
   vec3 H=safeUnit(uLight+v);
   float nh=sat(dot(n,H)),nv=max(.015,dot(n,v)),nl=max(0.,dot(n,uLight)),lh=sat(dot(H,v));
   float a=max(.046,rough*rough);
   float den=nh*nh*(a*a-1.)+1.;
   float NDF=(a*a)/max(.00005,3.141593*den*den);
   float k=.5*a;
   float v1=nl*(1.-k)+k;
   float v2=nv*(1.-k)+k;
   vec3 f0=mix(vec3(.041),base,metal);
   vec3 fresnel=f0+(1.-f0)*pow5(1.-lh);
   vec3 specular=fresnel*min(10.,NDF/(4.*v1*v2+.0001))*direct*nl;
   vec3 reflectDir=reflect(-v,n);
   vec3 rim=f0+(max(vec3(1.-rough),f0)-f0)*pow5(1.-nv);
   vec3 ibl=specEnv(reflectDir,rough)*rim*(1.-.63*rough);
   return specular*(1.-shade*.99)+ibl*(1.-.62*shade);
 }
 vec3 stormLight(vec3 p,vec3 n,vec3 v,vec3 diffuse,float rough,float shade){
   if(uFlash<=.0)return vec3(.0);
   vec3 delta=uStrike-p,l=safeUnit(delta);
   float dist=660./(257.+dot(delta,delta));
   float front=max(.0,dot(l,n));
   float rim=pow(1.-sat(dot(v,n)),2.4);
   float angle=sat(dot(safeUnit(v+l),n));
   float specular=pow(angle,mix(218.,9.,rough))*(.98-.81*rough);
   vec3 cool=vec3(.433,.67,1.);
   return (diffuse*(.176+2.8*front)+.397*rim*front+specular*1.051)*cool
          *dist*uFlash*(1.-.736*shade);
 }
 vec3 litSurface(vec3 p,vec3 n,vec3 v,vec3 color,float metal,float rough,float ao,float shade,float sheen,float local){
   float nl=max(.0,dot(n,uLight));
   float hemi=sat(.43+.57*n.y);
   vec3 skyFill=mix(bounce,skylight,hemi)*(.83-.26*shade);
   vec3 diff=skyFill+direct*nl*(1.-.979*shade);
   float back=sat(dot(n,normalize(vec3(-.71,.36,.44))));
   diff+=skylight*back*(.24+.09*stars);
   vec3 points=(fireLight(p,n)+lanternLight(p,n))*local;
   vec3 col=(diff+points)*color*(1.-metal*.89);
   col+=reflected(color,n,v,metal,rough,shade)+points*(mix(.045,.29,metal));
   float nv=sat(dot(n,v));
   float fabric=pow(1.-nv,3.5);
   col+=fabric*(.11+.48*nl)*sheen*(skylight*.43+direct*.4)*(1.-.864*shade);
   return (col+stormLight(p,n,v,color,rough,shade))*ao;
 }
`

export function surface(uniforms, type = 'close') {
  const macros = type === 'far' ? { FAR_AWAY: 1 } : type === 'world' ? { SCENERY: 1 } : {}
  const mat = new T.ShaderMaterial({
    uniforms,
    defines: macros,
    side: T.DoubleSide,
    vertexShader: `
 attribute vec3 pigment;
 attribute vec2 surface;
 attribute float finish;
 varying vec3 vCol,vWorld,vNor,vLocal;
 varying vec2 vSurface,vUV;
 varying float vFinish;
 void main(){
   vCol=pigment;vSurface=surface;vLocal=position;vUV=uv;vFinish=finish;
   vec4 wp=modelMatrix*vec4(position,1.);
   vWorld=wp.xyz;
   vNor=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
   gl_Position=projectionMatrix*viewMatrix*wp;
 }`,
    fragmentShader:
      environment +
      shadows +
      effectLight +
      optics +
      `
 varying vec3 vCol,vWorld,vNor,vLocal;
 varying vec2 vSurface,vUV;
 varying float vFinish;
 uniform sampler2D uTimber,uGrain,uThread,uPores;
 void main(){
   vec3 n=safeUnit(vNor),v=safeUnit(cameraPosition-vWorld);
   if(dot(n,v)<0.)n=-n;
   float metal=vSurface.x,emit=vSurface.y;
   vec3 base=linearise(vCol);
   float shine=.3;
   float rough=mix(.70,.24,metal);
   float ao=mix(.60,1.,smoothstep(-.15,.34,vWorld.y));
   vec3 col;
   #ifdef FAR_AWAY
     float key=sat(dot(n,uLight));
     col=base*(skylight*.54+.078+direct*key*.64);
     col=mix(col,linearise(near),.18);
   #else
     float shade=occlusion(vWorld,n);
     vec3 geomN=n;
     #ifdef SCENERY
       float grain=fbm(vWorld.xy*9.+vWorld.z*vec2(5.,-1.));
       base*=.67+grain*.59;
       if(vFinish>.5){
         vec2 w=vUV;
         vec3 b=texture2D(uTimber,w).rgb;
         vec3 nrm=texture2D(uGrain,w).rgb;
         n=relief(n,vWorld,w,nrm.xy,.75);
         base*=.28+b*1.85;
         rough=.56;
       }
       col=litSurface(vWorld,n,v,base,metal,rough,ao,shade,.09,1.);
     #else
       vec2 w=vec2(vLocal.x+.47*vLocal.z,vLocal.y-.61*vLocal.z);
       if(vFinish>.5)w=vUV;
       float leather=step(1.5,vFinish)*step(vFinish,2.5);
       vec2 tc=w*(vFinish>.5?1.92:3.16);
       vec4 detail=texture2D(uThread,tc);
       float thread=detail.a;
       vec4 pores=texture2D(uPores,tc*.77);
       float hide=pores.a;
       float v1=fbm(w*28.);
       float bias=mix(.55+thread*.70,.37+2.5*hide,leather);
       float damp=uStorm*.67;
       base*=bias*(.75+.48*v1);
       rough=clamp(rough-.19*leather-.157*damp+.18*(v1-.5),.19,.94);
       n=relief(n,vWorld,w,mix(detail.xy,pores.xy,max(leather,metal)),.52-.24*metal);
       shine=(1.-metal)*.51;
       col=litSurface(vWorld,n,v,base,metal,rough,ao,shade,shine,1.);
       float highlight=pow(1.-sat(dot(geomN,v)),3.);
       float rim=max(0.,dot(geomN,uLight)+.49);
       col+=highlight*rim*(.29*direct+.070*skylight)*(1.-shade*.87);
     #endif
   #endif
   col=mix(col,linearise(vCol)*max(.7,emit*emit)*1.8,min(1.,emit));
   gl_FragColor=vec4(air(col,vWorld),1.);
 }
`
  })
  mat.defaultAttributeValues.finish = [0]
  return mat
}

export function sky(uniforms) {
  const m = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: true,
    side: T.BackSide,
    vertexShader: `
    varying vec3 vDir;
    void main(){
      vDir=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
    fragmentShader:
      environment +
      `
    varying vec3 vDir;
    void main(){gl_FragColor=vec4(skyColor(normalize(vDir),-.54),1.);}
  `
  })
  const sphere = new T.Mesh(new T.SphereGeometry(1, 36, 18), m)
  sphere.renderOrder = 20
  sphere.frustumCulled = false
  sphere.layers.enable(2)
  return sphere
}

export function shadowPass(renderer, scene, u) {
  const size = 2048
  const rt = new T.WebGLRenderTarget(size, size, { minFilter: T.NearestFilter, magFilter: T.NearestFilter })
  const depthMap = new T.DepthTexture(size, size)
  depthMap.minFilter = depthMap.magFilter = T.LinearFilter
  depthMap.compareFunction = T.LessEqualCompare
  rt.depthTexture = depthMap
  const camera = new T.OrthographicCamera(-5.34, 5.34, 5.34, -5.34, 0.5, 31)
  camera.layers.set(1)
  const center = new T.Vector3(0, 0.48, 0)
  u.uShadeMap.value = depthMap
  u.uShadowPx.value = 1 / size
  const depth = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false })
  return function drawShadow(resolution = size) {
    if (rt.width !== resolution) {
      rt.setSize(resolution, resolution)
      u.uShadowPx.value = 1 / resolution
    }
    camera.position.copy(u.uLight.value).multiplyScalar(15).add(center)
    camera.lookAt(center)
    camera.updateMatrixWorld()
    u.uDepthVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    scene.overrideMaterial = depth
    renderer.setRenderTarget(rt)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    scene.overrideMaterial = null
  }
}
