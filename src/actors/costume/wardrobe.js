import * as T from 'three'
import { forgedSteel } from '../../blades/steel.js'
import { edgeLights } from '../../render/edgeLight.js'
import { environment, shadows, effectLight, optics } from '../../render/light.js'
import { localReflection, probeInputs } from '../../render/probes.js'
import { threads } from './embroidery.js'

// One material per rig, including the fabric and the steel. An attribute on
// each surface selects a treatment, so a new piece of trim doesn't consume
// another draw call. UVs follow the weave instead of staying in world space.
export const weave = 1,
  leather = 2,
  metal = 3,
  lacquer = 4,
  damask = 5,
  floral = 6,
  band = 7,
  straw = 8,
  cane = 9,
  hair = 10,
  skin = 11,
  eye = 12,
  jade = 13,
  fur = 14,
  steel = 15,
  crane = 16,
  phoenix = 17,
  couching = 18,
  cord = 19,
  velvet = 20,
  enamel = 21,
  porcelain = 22,
  chased = 23,
  complexion = 24,
  veil = 25,
  tress = 26,
  satin = 27,
  gemstone = 28,
  nacre = 29,
  nephrite = 30,
  spirit = 31

export function wardrobe(u, pack) {
  const mat = new T.ShaderMaterial({
    uniforms: {
      ...u,
      ...probeInputs(),
      uGaze: { value: new T.Vector4() },
      uThreat: { value: new T.Vector4() },
      uBladeTint: { value: new T.Vector3(1, 1, 1) },
      brocade: { value: threads() },
      uBraid: { value: pack.wovenA },
      uStraw: { value: pack.wovenN },
      uCopper: { value: pack.bronzeA },
      uTarnish: { value: pack.bronzeN },
      uFibre: { value: pack.damaskN }
    },
    side: T.DoubleSide,
    vertexShader: `
   #include <morphtarget_pars_vertex>
   #include <skinning_pars_vertex>
   attribute vec3 pigment;
   attribute float finish;
   attribute vec2 surface;
   varying vec3 wP,wLocal,wN,swatch,finishData;
   varying vec2 st;
   void main(){
     vec3 transformed=position;
     vec3 objectNormal=normal;
     #include <morphtarget_vertex>
     #include <morphnormal_vertex>
     #include <skinbase_vertex>
     #include <skinnormal_vertex>
     #include <skinning_vertex>
     vec4 wp=modelMatrix*vec4(transformed,1.);
     wP=wp.xyz;wLocal=position;
     wN=(vec4(normalMatrix*objectNormal,0.)*viewMatrix).xyz;
     st=uv;swatch=pigment;finishData=vec3(finish,surface);
     gl_Position=projectionMatrix*viewMatrix*wp;
   }`,
    fragmentShader:
      localReflection +
      environment +
      shadows +
      effectLight +
      optics +
      edgeLights +
      `
   uniform vec4 uGaze,uThreat;
   uniform vec3 uBladeTint;
   uniform sampler2D brocade,uThread,uPores,uBraid,uStraw,uCopper,uTarnish,uFibre;
   varying vec3 wLocal,wN,swatch,finishData;
   varying vec2 st;
   // Filtered repeats can straddle a hem's edge without bleeding a
   // neighbouring textile into the seam.
   vec3 embroidery(vec2 tc,vec2 cell){
      vec2 uv=(cell+.003+.994*fract(tc))*.5;
      return textureGrad(brocade,uv,.497*dFdx(tc),.497*dFdy(tc)).rgb;
   }
   float thread(vec2 w,float pitch,float diagonal){
      float s=(w.x+diagonal*w.y)*pitch;
      return sin(s*6.28318)*(1.-smoothstep(.17,.88,fwidth(s)));
   }
   vec3 brushed(vec3 n,vec2 tc,float strength){
      // Brushing leaves groups of fine strokes of different lengths.
      // A periodic pattern here turns reflected light into waves.
      vec2 roller=vec2(tc.x-.063*tc.y,tc.y+.063*tc.x);
      float marks=nz(roller*vec2(86.,1193.))-.5;
      float scored=nz(roller*vec2(17.,628.)+197.)-.5;
      float grit=nz(tc*1797.)-.5;
      float fleck=nz(roller*vec2(343.,196.))-.5;
      vec2 slope=texture2D(uTarnish,tc).rg-.502;
      slope+=vec2(.013*fleck+.011*grit,.024*marks+.014*scored+.013*grit);
      return relief(n,wP,tc,slope+.502,strength);
   }
   // A sparse, jittered 3D distribution in object space. Intersect each
   // droplet with the surface and tilt the shading normal along that
   // section. One field can span an inlaid panel and all its metal ribs.
   vec4 dew(vec3 local,vec3 p,vec3 normal){
      vec3 samplePos=local*vec3(103.,84.,103.);
      vec3 i=floor(samplePos);
      vec2 q=i.xy+i.z*vec2(813.33,391.82);
      vec3 centre=.253+.494*vec3(hash(q),hash(q+2.81),hash(q-6.17));
      float radius=.069+.163*hash(q+13.64);
      vec3 v=fract(samplePos)-centre;
      float dist=dot(v,v)/(radius*radius);
      float weight=1.-smoothstep(.38,1.,dist);
      vec3 dx=dFdx(p),dy=dFdy(p);
      vec3 a=cross(dy,normal),b=cross(normal,dx);
      float det=dot(dx,a);
      vec3 basis=(dot(v,dFdx(local))*a+dot(v,dFdy(local))*b)*sign(det);
      vec3 tilt=basis/max(1.e-12,abs(det)*radius);
      float footprint=max(length(dFdx(samplePos)),length(dFdy(samplePos)));
      weight*=1.-smoothstep(.08,.39,footprint);
      return vec4(safeUnit(normal+tilt*2.42),weight);
   }
   // Fine, irregular cells in a fired glaze. Return a distance to the
   // seam, keeping the hairlines at near focus out of distant views.
   float crackle(vec2 p){
      vec2 id=floor(p),local=fract(p);
      vec2 best=vec2(6.);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
         vec2 k=vec2(float(x),float(y));
         vec2 jitter=vec2(hash(id+k),hash(id+k+17.311));
         vec2 d=k+mix(vec2(.189),vec2(.841),jitter)-local;
         float r=dot(d,d);
         if(r<best.x)best=vec2(r,best.x);
         else best.y=min(best.y,r);
      }
      return best.y-best.x;
   }
   float fibreLight(vec3 axis,vec3 h,float rad){
      float a=dot(axis,h);
      return exp2(-a*a*rad);
   }
   ${forgedSteel}
   void main(){
     vec3 view=safeUnit(cameraPosition-wP);
     vec3 N=safeUnit(wN);
     if(dot(N,view)<0.)N=-N;
     vec3 clothN=N;
     float shade=occlusion(wP,N);
     float weapon=step(31.5,finishData.x);
     float kind=finishData.x-32.*weapon;
     bool face=abs(kind-24.)<.5;
     bool veil=abs(kind-25.)<.5;
     bool locks=abs(kind-26.)<.5;
     bool satin=abs(kind-27.)<.5;
     bool stone=abs(kind-28.)<.5;
     bool pearl=abs(kind-29.)<.5;
     bool lens=abs(kind-31.)<.5;
     if(lens)kind=13.;
     bool antique=abs(kind-30.)<.5;
     if(stone||pearl||antique)kind=13.;
     if(locks)kind=10.;
     if(satin)kind=5.;
     if(face)kind=11.;
     if(veil)kind=5.;
     float metal=finishData.y;
     float ember=finishData.z;
     float fuzz=.0,rough=mix(.69,.29,metal),tangentLight=0.;
     vec2 fallback=vec2(wLocal.x+.534*wLocal.z,wLocal.y-.641*wLocal.z);
     vec2 w=kind<.51?fallback:st;
     if(abs(kind-15.)<.5)w=wLocal.xy;
     if(face)w=(wLocal.xy+vec2(.613,-.177)*wLocal.z)*2.11;
     vec3 color=max(swatch,vec3(.0));
     bool fuller=weapon>.5&&abs(finishData.x-45.)<.5;
     if(fuller){
       color=mix(uBladeTint,swatch,.097);
       float wisp=.5+.5*sin(7.94*wLocal.x-uTime*4.816);
       ember*=1.184+.587*wisp;
     }
     float ao=1.;
     float grain=fbm(w*12.8);
     float wash=fbm(w*45.7+.37*grain);
     float rain=uStorm;
     vec3 rimColor=vec3(1.);
     vec3 transparency=vec3(0.);
     vec3 halfDir=safeUnit(view+uLight);
     float hold=1.;
     float coat=0.;
     if(kind<1.5 || (kind>4.5&&kind<7.5) || (kind>15.5&&kind<18.5) || (kind>19.5&&kind<20.5)){
       vec2 tc=w*(kind<1.5?3.05:1.72);
       vec4 fibres=texture2D(uFibre,tc*.468);
       float damask=fibres.a;
       vec4 nrm=texture2D(uThread,tc);
       float fine=nrm.a;
       float amount=kind>4.51?.76:.017;
       float rib=thread(w,64.,.04);
       float yarn=mix(.61+.62*fine,.194+1.413*damask,amount);
       vec2 slope=mix(nrm.xy,fibres.xy,amount);
       slope.x+=rib*.117;
       color*=yarn*(.77+.36*grain+.149*wash);
       float stitch=.0;
       if((kind>5.5&&kind<7.5)||(kind>15.5&&kind<18.5)){
         vec2 cell=kind<6.5?vec2(0.):kind<7.5?vec2(1.,0.):kind<16.5?vec2(0.,1.):kind<17.5?vec2(1.):vec2(0.);
         vec3 loom=embroidery(w,cell);
         float subtle=kind<6.51?.47:(kind>17.5?.19:1.);
         float gilt=sat(1.05*loom.r+.68*loom.g)*subtle;
         float fill=sat(loom.b+.32*loom.g)*subtle;
         stitch=gilt+.53*fill;
         vec3 bronze=mix(vec3(.63,.383,.12),vec3(1.,.876,.571),loom.g*.69+wash*.48);
         color=mix(color,color*1.67+vec3(.076,.071,.064),fill*.80);
         color=mix(color,bronze*(.94+.071*rib),gilt*.97);
         metal=mix(metal,.81,gilt);
         vec2 ridge=vec2(dFdx(stitch),dFdy(stitch));
         slope+=clamp(ridge*1.23,-.36,.36);
       }
       N=relief(N,wP,tc,slope,.54+.21*amount);
       rough=clamp(.702-.268*amount-.16*stitch+.173*(grain-.5)-rain*.181,.212,.91);
       vec3 tangent=safeUnit(cotangent(clothN,wP,tc)[1]);
       tangentLight=.108*amount*fibreLight(tangent,halfDir,22.)+.027;
       fuzz=kind>19.5?1.09:.47-.18*rain;
       if(satin){
         // A satin weave with a long, uneven warp float, a dull weft
         // and muted self-coloured damask between sharp, folded hems.
         vec2 clothUV=w*vec2(1.002,.97);
         vec3 flower=embroidery(clothUV*.814,vec2(.0));
         float buds=.689*flower.b+.33*flower.r+.117*flower.g;
         float warp=thread(w,176.,.074),weft=thread(w.yx,159.,-.112);
         float slub=nz(vec2(w.x*26.+.7*wash,w.y*1.1));
         float threadColour=.934+.084*warp+.053*weft+.124*slub;
         vec3 pale=mix(swatch,vec3(.731,.717,.582),.163);
         color=mix(swatch,pale,buds*.927)*threadColour;
         color*=.811+.21*grain+.093*wash+.07*(fine-.5);
         vec2 threads=vec2(.056*warp-.024*weft,.046*weft);
         N=relief(clothN,wP,clothUV,vec2(.502)+.267*(nrm.xy-vec2(.502))+threads,.512);
         rough=.593-.092*buds+.084*(slub-.4)-.078*rain;
         float reflection=fibreLight(tangent,safeUnit(halfDir-.194*clothN),39.);
         tangentLight=.015+(.089+.171*buds)*reflection;
         fuzz=.396+.164*buds;
         transparency=mix(linearise(color),skylight,.051)*.023*sat(-dot(uLight,N));
       }
       if(veil){
         vec3 weave=embroidery(w*vec2(.671,.773),vec2(0.,0.));
         float pattern=.24*weave.r+.47*weave.b;
         color=mix(color,vec3(.203,.349,.393),.49*pattern);
         color*=.921+.134*thread(w,145.,-.37);
         rough=.563-.157*pattern;
         tangentLight=.047+pattern*.095;
       }
       if(kind<.5)rough=mix(rough,.267,metal);
       color*=1.-.17*rain;
     }else if(kind<2.5){
       vec2 tc=w*2.61;
       vec4 nm=texture2D(uPores,tc);
       color*=.58+1.73*nm.a;
       color*=.78+.38*grain+.087*wash;
       N=relief(N,wP,tc,nm.rg,.71);
       rough=.26+.32*nm.b+.127*grain-.092*rain;
       fuzz=.126;coat=.36;
     }else if(kind<4.5 || (kind>14.5&&kind<15.5)||(kind>20.5&&kind<21.5)||kind>22.5){
       float smoothness=kind>14.5&&kind<22.5?1.:0.;
       vec2 tc=w*1.78;
       if(kind>22.5)tc=vec2(w.x*.215,w.y*.146);
       vec3 scratches=texture2D(uCopper,tc).rgb;
       vec3 patina=texture2D(uTarnish,tc).rgb;
       float stain=smoothstep(.488,.706,grain*.37+wash*.42+scratches.r*.31);
       float scuff=.68+.92*lightness(scratches);
       float blade=kind>14.5&&kind<15.5?1.:0.;
       float paint=(kind>3.5&&kind<4.5)||kind>20.5?1.:0.;
       N=brushed(N,tc,.581-.45*smoothness);
       color*=mix(scuff*(.738+.39*grain+.135*wash),1.,.72*smoothness);
       color=mix(color,vec3(.09,.195,.183),stain*(.292-.17*paint)*(1.-smoothness));
       rough=clamp(.183+.117*grain+stain*.17+.116*patina.b-.061*rain-.141*smoothness,.113,.624);
       metal=mix(metal,.947,blade);
       metal*=1.-stain*(.29-.27*smoothness);
       if(kind>22.5){
         vec3 tool=embroidery(w,vec2(1.,.0));
         float gilt=tool.r+.28*tool.g;
         float line=(.54*gilt+.263*tool.b)*(.84+.22*wash);
         N=safeUnit(N+relief(clothN,wP,tc,.502+clamp(vec2(dFdx(line),dFdy(line)),-.32,.32),.821)*.578);
         color=mix(color,color*1.28+vec3(.319,.189,.086),line);
         rough=mix(rough,.234,line*.817);
         metal=mix(metal,.764,line*.871);
       }
       coat=.43+.49*paint;
       tangentLight=.126*blade;
       if(blade>.5)layers(N,color,rough,tangentLight,halfDir);
     }else if(kind<9.5){
       vec2 tc=w;
       vec3 nm=texture2D(uStraw,tc).rgb;
       vec3 reed=texture2D(uBraid,tc).rgb;
       float f=thread(w,61.,.066);
       color*=.34+reed*1.21;
       color*=.72+.42*grain+.099*f;
       N=relief(N,wP,tc,nm.xy,.94);
       rough=.604+nm.b*.17-.22*rain;
       fuzz=.426;
       transparency=color*direct*.042;
     }else if(kind<10.5||(kind>13.5&&kind<14.5)){
       // The root and the tip have the same longitudinal orientation.
       // Filter the irregular fibres separately from the broader clumps.
       vec2 tc=w*vec2(1.,.429);
       float s=tc.x+sin(tc.y*14.+tc.x*.61)*.0053;
       float footprint=fwidth(s);
       float ridge=mix(nz(vec2(s*18.,tc.y*4.)),.5,smoothstep(.031,.117,footprint));
       float fine=mix(nz(vec2(s*106.+ridge*1.19,tc.y*9.7)),.5,smoothstep(.005,.019,footprint));
       float streak=mix(nz(vec2(s*39.6+fine*.271,tc.y*7.)),.5,smoothstep(.018,.047,footprint));
       float strand=(.414*ridge+.323*fine+.263*streak);
       color*=.61+.829*strand-.179*uStorm;
       mat3 frame=cotangent(clothN,wP,w);
       vec3 t=safeUnit(cross(frame[0],clothN));
       t*=dot(t,frame[1])<0.?-1.:1.;
       N=safeUnit(N+frame[0]*(strand-.5)*.756);
       float split=.096*(ridge-.51)+.084*(streak-.5);
       float white=fibreLight(safeUnit(t+clothN*(.074+split)),halfDir,94.);
       float umber=fibreLight(safeUnit(t+clothN*(-.154+split)),halfDir,38.);
       float bright=.735+.669*fine;
       tangentLight=(.236*white+.106*umber)*bright;
       float tipLight=fibreLight(t,safeUnit(view+vec3(.29,.71,.513)),21.);
       transparency=bright*(.237+tipLight)*(.024+.051*strand)*skylight;
       transparency+=linearise(color)*direct*.099*sat(dot(-uLight,view)+.137);
       fuzz=kind>13.5?.92:.287;
       rough=.498-.128*rain+.22*(strand-.5);
       rimColor=mix(vec3(.513,.716,.916),vec3(.843,.913,1.),strand);
       coat=.127;
     }else if(kind<11.5){
       float pore=nz(w*621.);
       if(face){
          vec2 cheek=wLocal.xy+vec2(.613,-.177)*wLocal.z;
          float variation=fbm(cheek*189.);
          float skinGrain=nz(cheek*1221.);
          float scatter=fbm(cheek*532.+variation);
          float poreMask=smoothstep(.69,.97,skinGrain)*smoothstep(.35,.86,scatter);
          float tint=smoothstep(.599,.862,variation);
          vec2 etched=texture2D(uPores,cheek*8.46).rg;
          N=relief(N,wP,cheek,etched,.161);
          color*=1.044+.116*(variation-.49)+.074*(skinGrain-.5)-poreMask*.094;
          color*=mix(vec3(1.),vec3(.897,.805,.74),tint*.461);
          vec3 poreLight=vec3(.0163,.0063,.0025)*(.37+scatter);
          float brow=abs(wLocal.x-.00068*sin(wLocal.y*203.));
          float furrow=(.36+.42*uGaze.w)*exp(-sq((wLocal.y-.018)/.012));
          float fold=exp(-sq((brow-.007-wLocal.y*.071)/.00117));
          color*=1.-furrow*fold*.247;
          transparency+=poreLight;
       }
       color*=.937+.083*wash+.051*pore;
       transparency+=color*direct*vec3(.149,.036,.02)*(.28+.72*sat(dot(-N,uLight)));
       N=relief(N,wP,w,vec2(.502+.104*(pore-.5),.5),.51);
       rough=.47+.119*grain-.084*rain;
       fuzz=.12;
       if(ember< -1.5){
         vec2 plate=w-vec2(.5,0.);
         float white=smoothstep(.846,.907,plate.y+.064*sq(plate.x*2.)+.034*(wash-.5));
         float root=1.-smoothstep(.127,.164,length(plate*vec2(.446,1.)));
         float keratin=nz(plate*vec2(78.92,2.17))-.5;
         float side=smoothstep(.348,.51,abs(plate.x));
         color=mix(color*vec3(1.036,.917,.891),vec3(.971,.802,.67),.593*white+.538*root);
         color*=1.+keratin*.049-.076*side;
         rough=.297+.132*side+.06*keratin+.097*white;
         N=relief(clothN,wP,w,vec2(.502+.024*keratin,.502),.43);
         coat=.491;fuzz=.01;
       }else if(ember< -.5){
         // Stylised skin ridges on the pulp, filtered to neutral when
         // their wavelength is smaller than the pixel footprint.
         vec2 tip=vec2(fract(w.x+.5)-.5,w.y-.839);
         float mask=1.-smoothstep(.101,.196,length(tip*vec2(.976,1.479)));
         float arc=length(vec2(tip.x*.877+.027*sin(tip.y*26.),tip.y*1.121));
         float phase=arc*131.+.618*grain+.172*wash;
         float fine=sin(phase*6.2831853)*mask*(1.-smoothstep(.26,.592,fwidth(phase)));
         vec2 texel=texture2D(uPores,w*.417).rg;
         color*=1.-.033*fine-.068*(grain-.5);
         N=relief(N,wP,w,texel+vec2(fine*.054),.273);
         rough=.489+.138*grain-.088*rain+.028*fine;
       }
     }else if(kind<12.5){
       vec2 pupil=w-uGaze.xy;
       float r=length(pupil);
       float aa=clamp(fwidth(r)*.64,.009,.169);
       float a=atan(pupil.y,pupil.x);
       float sector=nz(vec2(a*17.381,r*1.87));
       float grainIris=nz(vec2(a*66.23,r*10.4));
       float rings=nz(vec2(a*39.47,r*3.191+1.89*sector));
       float fibres=.39*sector+.39*grainIris+.22*rings;
       float border=r+.063*(fibres-.5);
       float outside=smoothstep(.966-aa,1.026+aa,border);
       float middle=smoothstep(.451-aa,.496+aa,border);
       float low=sat(.461-.567*pupil.y);
       float amber=.44*exp2(-abs(border-.552)*11.)+.759*low;
       vec3 deep=vec3(.172,.081,.042);
       vec3 ochre=vec3(.58,.344,.147);
       vec3 iris=mix(deep,ochre,sat(amber+.43*fibres))*(.576+fibres*.87);
       iris*=1.-.64*smoothstep(.731,1.0,r);
       iris=mix(vec3(.037,.022,.026),iris,middle);
       float span=sat((abs(wLocal.x)-.0157)/.0367);
       float halfWidth=pow(max(0.,sin(span*3.14159)),.842);
       float upper=-.00216+.00617*span+(.00067+.00469*(1.163-.397*span))*halfWidth;
       float dist=max(0.,upper-wLocal.y-.00712*uGaze.z);
       float height=smoothstep(.0,.008,dist);
       float lid=(.61+.39*height)*(.671+.329*halfWidth);
       // Fine vessels are densest near the two corners. Dampen them
       // below one pixel, leaving a wet, rosy meniscus under the iris.
       vec2 sclera=wLocal.xy*vec2(372.,181.);
       float network=fbm(sclera*1.97+.72*fbm(sclera*4.1));
       float veins=exp(-abs(network-.622)*122.)*(1.-smoothstep(.031,.109,aa));
       vec3 white=swatch*vec3(.859,.903,.937);
       white*=mix(vec3(1.),vec3(.97,.751,.733),(.25+.68*abs(span-.489)*2.)*veins);
       float lower=-.00216+.00617*span+(.00067-.00445*(.841+.325*span))*halfWidth;
       float meniscus=exp(-sq((wLocal.y-lower-.000376)/.000227))*halfWidth;
       color=mix(iris,white,outside)*lid;
       float shift=dot(view,vec3(.47,.14,-.39));
       vec2 image=pupil-vec2(.217+.213*shift,.247);
       vec2 spec=image*vec2(.861,1.16);
       float glint=exp(-dot(spec,spec)/(aa*aa+.0067));
       float ghost=exp(-sq(length(image+vec2(.479,.644)))*126.);
       float strip=exp(-sq(length(image*vec2(.27,1.)))*36.);
       float gleam=(glint*1.61+strip*.086+ghost*.296)*(1.-outside);
       vec3 tint=mix(vec3(1.,.787,.49),vec3(.671,.884,1.),sat(stars+uStorm));
       transparency=gleam*tint+vec3(.009,.014,.021)*.64;
       transparency+=linearise(color)*(.177+.071*halfWidth);
       transparency+=tint*meniscus*(.051+.16*smoothstep(.4,.597,network));
       rough=.153;
       coat=.543;
     }else if(lens){
       vec2 gaze=w-uThreat.xy;
       gaze.x+=.027*sign(wLocal.x);
       float radius=length(gaze);
       float aa=clamp(fwidth(radius)*.63,.014,.347);
       float theta=atan(gaze.y,gaze.x);
       float radial=nz(vec2(theta*33.91,radius*3.41));
       float ring=exp(-abs(radius-.72)*7.)*(.67+.4*radial);
       float near=exp(-abs(radius-.429)*19.)*.66;
       float pupil=length(gaze*vec2(1.29+.186*uThreat.w,.811));
       float flare=exp(-sq(abs(gaze.y)*6.51))*exp(-.112*abs(gaze.x));
       float bright=1.-smoothstep(.884-aa,.922+aa,radius+.026*radial);
       float open=smoothstep(.294-aa,.344+aa,pupil);
       vec3 flame=linearise(swatch);
       color=mix(vec3(.079,.024,.033),swatch,bright*open*.781+.207);
       color*=(.763+.391*radial)*(1.-.678*uThreat.z);
       vec3 core=mix(vec3(1.,.791,.496),flame,.813);
       float energy=.613+.203*bright+.821*uThreat.w;
       float centre=.19+.36*exp(-abs(gaze.y)*1.671);
       transparency=flame*(centre+.561*flare+.748*bright*open);
       transparency+=core*(1.331*ring+.984*near)*(1.-.36*aa);
       transparency*=energy*(.036+.964*open)*(1.-.986*uThreat.z);
       float spot=length(gaze-vec2(-.231,.251));
       transparency+=vec3(1.36,1.16,.94)*exp(-sq(spot/(.139+aa)))*(1.-uThreat.z);
       rough=.182;
       coat=.456;
     }else if(antique){
       // Cloudy threads suspended in a translucent, polished jade ring.
       vec2 xy=wLocal.zy*vec2(34.,56.)+wLocal.x*vec2(19.,9.91);
       float cloud=fbm(xy*1.28);
       float vein=fbm(xy*2.47+cloud*.96);
       float silk=fbm(xy*vec2(2.21,14.62)+vein*.72);
       float mottled=smoothstep(.529,.822,.614*silk+.386*cloud);
       float crack=exp(-abs(vein+.191*silk-.719)*81.);
       float rim=1.-sat(dot(view,N));
       color*=.636+.466*vein+.233*silk;
       color=mix(color,vec3(.87,.94,.816),mottled*.186+.27*crack);
       float back=sat(dot(view,-uLight));
       vec3 hidden=linearise(color)*(.18+.45*rim+.31*cloud);
       transparency=hidden*(.373+.713*back*back)+.049*skylight*sq(rim);
       vec3 key=safeUnit(view+vec3(-.46,.56,.327));
       transparency+=pow(sat(dot(N,key)),216.)*skylight*1.14;
       coat=.94;
       rough=.141+.081*cloud;
     }else if(pearl){
       float grazing=1.-sat(dot(N,view));
       float film=.47*grain+.37*wash+.16*fbm(w*3.17);
       float thin=sin(film*13.71+grazing*4.71);
       vec3 opal=mix(vec3(.863,.962,1.),vec3(1.,.913,.782),.437+.367*thin);
       float pool=pow(sat(.56-N.y*.79),2.4);
       vec3 key=safeUnit(view+vec3(-.54,.94,.1));
       float strip=pow(sat(dot(key,N)),228.);
       float ghost=pow(sat(dot(N,safeUnit(view+vec3(.641,.18,-.27)))),111.);
       transparency=opal*(.068*pool+.042*film+.51*strip+.119*ghost);
       transparency+=linearise(color)*(.221*pool+.067);
       color*=opal*(.861+.143*film);
       rough=.234+.046*film;
       coat=.983;
     }else if(stone){
       mat3 frame=cotangent(N,wP,st);
       vec3 right=safeUnit(frame[0]),up=safeUnit(frame[1]);
       float extent=length(st);
       float crown=sqrt(max(.004,1.-extent*extent));
       vec2 incoming=vec2(dot(view,right),dot(view,up));
       vec2 tc=st-.396*incoming*crown;
       vec2 local=tc*vec2(.92,1.177);
       float depth=fbm(local*3.23+vec2(.37,-.28));
       float cloud=fbm(local*6.68+depth*1.86);
       float thread=fbm(tc*vec2(19.1,53.2)+depth*3.21+.42*cloud);
       float core=sat(.814-.596*length(tc)+.361*(depth-.5));
       float silk=exp(-abs(cloud-.543-.125*thread)*53.);
       float fleck=smoothstep(.854,.979,nz(tc*136.1))*smoothstep(.586,.91,cloud);
       float aa=max(.0013,fwidth(extent));
       float edge=1.-smoothstep(.814,.988,extent);
       float gilt=exp(-abs(extent-.883)/(.036+aa*.17));
       // Light concentrated by the thick lower edge breaks up in the
       // cloudy interior. A tilted vein and a second glint cross the pool.
       vec2 ledge=tc+vec2(-.153,.543)+.139*vec2(thread-.56,depth-.49);
       float stretch=length(ledge*vec2(.78,1.47));
       float glow=exp(-stretch*stretch*3.5);
       float ridge=length((tc+vec2(.361,.32))*vec2(.836,.74))+.126*(cloud-.5);
       float pool=exp(-abs(ridge-.656)*14.)*sat(.03-.9*tc.y);
       float caustic=sat(.832*glow+.726*pool)*(.54+.739*thread);
       float fissure=exp(-abs(tc.y+.417*tc.x+.144*thread+.381*(cloud-.5)+.063)*111.);
       silk+=fissure*.79;
       vec3 lightStone=mix(vec3(.934,.818,.653),max(color,vec3(.042)),.596);
       color*=.627+.259*depth+.22*cloud-.326*core+.25*caustic;
       color=mix(color,lightStone,silk*.267+fleck*.689);
       color*=.844+.165*edge;
       vec3 under=linearise(lightStone)*(.063*core+.268*caustic+.074*silk+.113*fleck);
       float slope=.34+.66*sat(dot(N,uLight));
       transparency+=under*(.42+slope*.817)+vec3(.211,.137,.064)*gilt*.402;
       vec2 highlight=st+incoming*.181-vec2(-.266,.396);
       float shine=exp(-sq(length(highlight*vec2(.548,1.43)))/(.00163+aa*aa));
       float speck=exp(-sq(length(highlight-vec2(-.125,-.106)))/(.00093+aa*aa));
       transparency+=(.61*skylight+.354*direct+.52)*(shine+.79*speck);
       N=safeUnit(N+right*.026*(thread-.51)+up*.039*(cloud-.46));
       rough=.139+.074*wash;
       coat=1.;
     }else if(kind>21.5){
       vec2 plane=wLocal.xy+vec2(.513,.419)*wLocal.z;
       vec2 tile=(plane+vec2(.0187,-.031))*98.;
       float pixel=max(length(dFdx(tile)),length(dFdy(tile)));
       float jade=fbm(plane*39.);
       float bloom=fbm(plane*93.+.36*jade);
       float pooling=smoothstep(.37,.79,.49*jade+.51*bloom);
       float line=0.;
       if(pixel<.216){
          float edge=crackle(tile+.072*bloom+.063*wash);
          line=(1.-smoothstep(.0,.022+pixel*.51,edge))*(1.-smoothstep(.015,.216,pixel));
       }
       vec3 mineral=vec3(.804,.879,.941);
       color*=mix(vec3(1.038),mineral,.377*pooling+.326*line);
       color*=.941+.082*jade+.047*bloom-.084*line;
       N=relief(N,wP,plane,vec2(.498)+.028*vec2(jade-.42,bloom-.41),.88);
       float behind=sat(dot(view,-uLight));
       float coverage=.897+.09*jade+.041*bloom;
       vec3 scatter=linearise(color)*vec3(1.,.891,.801);
       transparency=scatter*(.142+.092*behind*behind+.153*sq(1.-sat(dot(view,N))))*coverage;
       rough=.188+.048*jade+.062*line;
       metal*=.577;
       coat=1.;
     }else if(kind<13.5){
       color*=.63+.318*wash+.395*grain;
       coat=.84;
       rough=.184;
       transparency=color*direct*(kind<13.5?.107:.028);
     }else{
       float braid=thread(w,6.,-1.046);
       color*=.831+.194*grain+.117*braid;
       rough=.584-.14*metal;fuzz=.31;
     }
     float bead=0.;
     if(rain>.01&&uDetail>.71){
       vec4 drops=dew(wLocal,wP,clothN);
       float upward=sat(clothN.y*.92+.45);
       float runoff=smoothstep(.26,.52,grain+.33*wash);
       bead=rain*drops.w*upward*runoff;
       if(kind>10.5&&kind<12.5)bead*=.15;
       N=safeUnit(mix(N,drops.xyz,bead));
       coat=mix(coat,1.,rain*.24+.68*bead);
       rough=mix(rough,.106,bead*.92);
       color*=1.-.29*bead;
     }
     if(stars>.01){
       // Use object coordinates so a crystal stays with its thread as a
       // shoulder turns. Woven reed holds more snow than polished metal.
       vec2 patchUV=wLocal.xz+vec2(.66,-.58)*wLocal.y;
       float dapple=fbm(patchUV*19.63);
       float sift=fbm(patchUV*75.23+vec2(.12,.39)*dapple);
       float coarse=nz(patchUV*328.);
       float reed=step(7.5,kind)*(1.-step(9.5,kind));
       float avoid=step(10.52,kind)*(1.-step(12.5,kind));
       float upward=smoothstep(.34,.92,clothN.y+.09*grain);
       float density=.51*dapple+.35*sift+.14*coarse+.121*reed-.066*metal;
       float envelope=smoothstep(.53,.851,density);
       float height=smoothstep(.17,1.36,wP.y);
       float amount=stars*upward*envelope*(.27+.617*height)*(1.-avoid);
       float frostGrain=smoothstep(.768,.985,coarse)*smoothstep(.33,.88,sift);
       amount=min(1.,amount+frostGrain*upward*.31*stars*(1.-avoid));
       color=mix(color,vec3(.827,.901,.99)*(.788+.37*sift),amount);
       rough=mix(rough,.789,amount);
       metal*=1.-amount;coat*=1.-amount;
       N=normalize(mix(N,clothN+vec3(sift-.5,.1,coarse-.5)*.28,amount));
     }
     // Prefilter the microfacet distribution on subpixel curves. A
     // polished ridge should roll smoothly through a glint, even in motion.
     vec3 dx=dFdx(N),dy=dFdy(N);
     float dispersion=min(.184,.15*(dot(dx,dx)+dot(dy,dy)));
     rough=sqrt(min(1.,rough*rough+dispersion));
     vec3 base=linearise(color);
     float nv=sat(dot(N,view));
     float nl=sat(dot(N,uLight));
     float edge=pow(1.-sat(dot(view,clothN)),3.);
     float facing=sat(.33+.67*dot(N,safeUnit(vec3(-.514,.492,.70))));
     float tilt=sat((dot(halfDir,N)+.22)*.82);
     vec3 col=litSurface(wP,N,view,base,metal,rough,ao,shade,fuzz,mix(.89,.439,weapon));
     col+=edgeLight(wP,N,view,base,metal,rough)*(.51+.49*ao)*mix(1.,.127,weapon);
     // A cool bounce from open water, one soft strip along the shoulders,
     // and a defined rim where the evening sun catches the outer fibres.
     vec3 softbox=skylight*vec3(.90,1.,1.131)+vec3(.064,.081,.104);
     col+=softbox*facing*(base*.26+.075*coat*pow(nv,8.))*(1.-.71*shade);
     col+=tangentLight*(.61*base+.36)*tilt*(direct*nl+.34*softbox)*(1.-.81*shade);
     col+=transparency*(1.-.77*shade);
     float rim=sat(dot(clothN,uLight)+.631)*(1.-.84*shade);
     col+=edge*rim*rimColor*(.225*direct+.21*softbox)*(.46+fuzz);
     if(metal>.36||coat>.7){
       vec3 direction=reflect(-view,N);
       vec3 metalTint=mix(vec3(.047),base,metal);
       float key=sat(dot(direction,normalize(vec3(-.636,.346,.81))));
       float strip=pow(max(.0,1.-abs(direction.y-.192)),mix(27.,7.,rough));
       vec3 broad=pow(key,mix(52.,8.,rough))*softbox*1.48;
       vec3 horizon=mix(linearise(mist),vec3(.43,.56,.72),.44)*strip*.64;
       col+=(broad+horizon)*metalTint*(1.-.49*rough)*(1.-shade*.68);
       // Narrow reflections of lit windows and the open strip of sky
       // over the court survive in the cast shadow of the hat brim.
       vec3 fill=safeUnit(vec3(-.476,.599,.644));
       vec3 axis=safeUnit(cross(fill,vec3(.091,1.,-.029)));
       float u=dot(axis,direction),v=dot(cross(fill,axis),direction);
       float spread=max(.004,rough*rough);
       float slit=exp(-(u*u/(.368+spread)+v*v/(.0017+.132*spread)));
       slit*=sat(dot(fill,direction));
       float glint=pow(sat(dot(direction,safeUnit(vec3(-.42,-.12,-.842)))),.974/(.008+.283*spread));
       vec3 broadKey=mix(vec3(1.92,1.84,1.67),vec3(1.419,1.721,1.897),sat(uStorm+stars));
       vec3 accent=vec3(1.76,.953,.384);
       col+=(broadKey*slit+accent*glint*.647)*metalTint*(.93-.683*rough)*(.54+.46*coat);
       col+=coat*pow(sat(dot(N,halfDir)),71.)*(.36-dispersion)*direct*(1.-shade*.86);
     }
     if(bead>.01){
       vec3 dome=reflect(-view,N);
       float refracted=pow(sat(.54-.57*dome.y),6.)*.203;
       float glint=pow(sat(.91*dome.y+.33*dome.x),12.);
       float ceiling=exp(-abs(dome.y-.32)*11.);
       col+=bead*vec3(.64,.89,.98)*(refracted+.57*glint+.31*ceiling+edge*.119);
     }
     col=col/(1.+max(.0,lightness(col)-.433)*(.17+dispersion*1.53));
     if(ember>.001)col+=linearise(color)*ember*1.53;
     if(fuller)col+=linearise(uBladeTint)*.294;
     gl_FragColor=vec4(air(max(col,vec3(0.)),wP),1.);
   }
  `
  })
  mat.defaultAttributeValues.finish = [0]
  mat.name = '织、革、金玉'
  return reflectedCostume(mat)
}
// Preserve the actual deformed silhouette, weapon light and cloth palette
// in a wet stone reflection. The rough pavement filters out all the small
// eye, weave, hair and droplet details before they could reach the camera.
export function reflectedCostume(mat) {
  const light = new T.ShaderMaterial({
    side: mat.side,
    uniforms: mat.uniforms,
    vertexShader: mat.vertexShader,
    fragmentShader:
      environment +
      shadows +
      effectLight +
      optics +
      `
     uniform vec3 uBladeTint;
     varying vec3 wP,wN,swatch,finishData;
     void main(){
       vec3 v=safeUnit(cameraPosition-wP);
       vec3 n=safeUnit(wN);
       if(dot(v,n)<0.)n=-n;
       float metal=finishData.y;
       float emitter=finishData.z;
       bool fuller=abs(finishData.x-45.)<.5;
       vec3 base=linearise(fuller?uBladeTint:swatch);
       float facing=sat(dot(n,uLight));
       float rim=1.-sat(dot(n,v));
       float glint=pow(sat(dot(n,safeUnit(uLight+v))),28.);
       vec3 samplePoint=(uDepthVP*vec4(wP+n*.006,1.)).xyz*.5+.5;
       float shadow=uShadows<.1?1.:texture(uShadeMap,samplePoint-vec3(0.,0.,.00047));
       vec3 sunlit=direct*(.04+.96*shadow);
       vec3 ambientLight=mix(bounce,skylight,.5+.49*n.y);
       vec3 fill=ambientLight*(.68+.29*shadow)+sunlit*facing;
       vec3 flash=fireLight(wP,n);
       fill+=flash+uFlash*vec3(.35,.542,.79);
       vec3 reflectance=mix(vec3(.043),base,metal);
       vec3 c=base*fill*(1.-.586*metal);
       c+=reflectance*(.59*ambientLight+glint*sunlit*2.56+flash*.23);
       c+=rim*rim*rim*(.061*skylight+.063*sunlit);
       c+=base*(fuller?emitter*2.21+.29:emitter*1.53);
       gl_FragColor=vec4(c,1.);
     }
   `
  })
  light.defaultAttributeValues.finish = [0]
  light.name = '衣冠倒影'
  mat.reflection = light
  return mat
}
