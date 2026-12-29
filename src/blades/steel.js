// A polished bevel exposes the alternating layers at different depths.
// Material coordinates are in metres. Neither the grain nor the temper
// line swims across the surface as it rotates or reverses direction.
export const forgedSteel = `
 float resolvedWave(float turns){
    float visibility=1.-smoothstep(.117,.49,fwidth(turns));
    return sin(turns*6.2831853)*visibility;
 }
 void layers(inout vec3 N,inout vec3 color,inout float rough,inout float gleam,vec3 halfDir){
    float origin=st.x*8.176;
    vec2 plane=wLocal.xy;
    float d=-plane.x;
    float r=abs(st.y);
    float phase=origin+.347*sign(plane.y)+.493*sign(wLocal.z);
    float width=clamp(fwidth(st.y),.0016,.213);
    float etch=1.-smoothstep(.047,.171,width);
    vec2 block=plane*vec2(23.7,39.2)+phase;
    float drift=fbm(block);
    float shear=n2(block*vec2(.94,1.82)+drift);
    float fold=n2(block*vec2(2.331,2.617)+vec2(.374,1.673)*shear);
    float strata=abs(wLocal.z)*571.+2.47*drift+.583*shear-.281*fold;
    float a=resolvedWave(strata);
    float b=resolvedWave(2.021*strata+shear+.074*a);
    float c=resolvedWave(4.063*strata+.036*b-.693*fold);
    float ribbons=(.639*a+.307*b+.177*c)*etch;
    float polish=nz(plane*vec2(67.7,5192.)+.527*shear)-.5;
    float ripples=resolvedWave(d*12.5+.897*drift+.153*shear);
    float line=.714+.084*ripples+.037*fold+.029*sin(367.*d+shear);
    float edge=smoothstep(line-width,line+width,r);
    float soil=1.-smoothstep(.007,.027+width,abs(line-r));
    float kiss=smoothstep(.921,.981,r);
    float edgeEtch=(1.-.649*edge)*smoothstep(.054,.324,r);
    float tone=1.+.139*ribbons*edgeEtch+.079*polish+.042*(fold-.5);
    color*=tone*mix(vec3(.944,.969,1.027),vec3(1.042,1.014,.976),edge);
    color+=vec3(.093,.103,.11)*soil*etch;
    rough=clamp(rough+.033*ribbons+.083*(.5-shear)-.048*edge+.024*soil,.112,.317);
    vec2 scratch=vec2(.011*polish+.006*ribbons,.036*polish+.019*ribbons);
    scratch+=vec2(.003*fold,.011*soil)*(1.-kiss);
    N=relief(N,wP,plane,vec2(.502)+scratch,.731);
    vec3 along=safeUnit(cotangent(N,wP,plane)[0]);
    float thread=fibreLight(along,halfDir,78.);
    gleam+=.168*thread+.091*kiss+.033*edge;
 }
`
