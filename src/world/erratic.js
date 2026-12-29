import * as T from 'three'
import { environment, shadows, effectLight, optics } from '../render/light.js'
import { riverLight } from '../render/sunlight.js'

// A photograph may have a dozen different UV charts at a single point.
// Join those points for weathering only. Keep original normal and texture
// charts for the rock. Signed mean curvature separates lips from crevices.
export function rockShelter(g) {
  const { position: p, normal } = g.attributes,
    n = p.count
  const map = new Map(),
    lookup = []
  const smooth = new Int16Array(n * 4)
  for (let i = 0; i < n; i++) {
    const key =
      (p.getX(i) * 32767 + 32767) * 4294967296 +
      (p.getY(i) * 32767 + 32767) * 65536 +
      p.getZ(i) * 32767 +
      32767
    let a = map.get(key)
    if (!a) {
      a = {
        p: new T.Vector3().fromBufferAttribute(p, i),
        normal: new T.Vector3(),
        neighbors: new T.Vector3(),
        span: 0,
        first: i
      }
      map.set(key, a)
    }
    lookup.push(a)
  }
  const x = new T.Vector3(),
    y = new T.Vector3(),
    face = new T.Vector3()
  function corner(a, b) {
    const len = x.subVectors(b.p, a.p).length()
    if (len < 1e-7) return
    a.neighbors.add(x.multiplyScalar(1 / len))
    a.span++
    a.normal.add(face)
  }
  const triangles = g.index.array
  for (let i = 0; i < triangles.length; i += 3) {
    const a = lookup[triangles[i]],
      b = lookup[triangles[i + 1]],
      c = lookup[triangles[i + 2]]
    face.crossVectors(x.subVectors(b.p, a.p), y.subVectors(c.p, a.p))
    if (face.lengthSq() < 1e-14) continue
    face.divideScalar(Math.sqrt(face.length()))
    corner(a, b)
    corner(b, c)
    corner(c, a)
  }
  for (const item of map.values()) {
    const N = item.normal
    x.fromBufferAttribute(normal, item.first)
    if (N.lengthSq() < 1e-12) N.copy(x)
    if (N.dot(x) < 0) N.negate()
    N.normalize()
    const hollow = item.neighbors.dot(N) / Math.max(1, item.span)
    item.bend = Math.max(-1, Math.min(1, hollow * 4.7))
  }
  for (let i = 0; i < n; i++) {
    const { normal: v, bend } = lookup[i]
    smooth[i * 4] = Math.round(v.x * 32767)
    smooth[i * 4 + 1] = Math.round(v.y * 32767)
    smooth[i * 4 + 2] = Math.round(v.z * 32767)
    smooth[i * 4 + 3] = Math.round(bend * 32767)
  }
  g.setAttribute('shelter', new T.BufferAttribute(smooth, 4, true))
}
export function shorelineMaterial(ctx, id, k) {
  const pack = ctx.library
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      ...ctx.u,
      uStone: { value: pack[id + 'A'] },
      uNormal: { value: pack[id + 'N'] },
      uLichen: { value: pack.mossA },
      uLichenN: { value: pack.mossN },
      uSchist: { value: pack.schistA },
      uSchistN: { value: pack.schistN },
      uFlakes: { value: pack.grainN },
      uAmount: { value: k }
    },
    vertexShader: `
      attribute vec4 shelter;
      varying vec2 st;
      varying vec3 wP,nrm,traits,bank;
      varying float hollow;
      uniform float stars;
      void main(){
        vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.);
        mat3 m=mat3(instanceMatrix);
        vec3 sq=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
        nrm=normalize(m*(normal/sq));
        bank=normalize(m*(shelter.xyz/sq));
        hollow=shelter.w;
        // Never displace along a UV seam normal. Both sides of the seam
        // must carry the same height, even on a non-uniformly scaled stone.
        if(stars>.001){
           float dry=smoothstep(-.229,.09,wp.y);
           float layer=smoothstep(.11,.683,bank.y+hollow*.109)*stars*dry;
           float size=min(.033,.085*sqrt(min(sq.x,min(sq.y,sq.z))));
           wp.xyz+=(bank*.31+vec3(0.,.713,0.))*size*layer*(1.+.251*hollow);
        }
        wP=wp.xyz;st=uv;traits=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader:
      environment +
      shadows +
      riverLight +
      effectLight +
      optics +
      `
     varying vec2 st;
     varying vec3 wP,nrm,traits,bank;
     varying float hollow;
     uniform sampler2D uStone,uNormal,uLichen,uLichenN,uSchist,uSchistN,uFlakes;
     uniform float uAmount;
     vec3 sampleOutcrop(sampler2D map,vec3 s,vec3 w){
       return texture2D(map,s.yz).rgb*w.x+texture2D(map,s.xz).rgb*w.y+texture2D(map,s.xy).rgb*w.z;
     }
     vec3 surfaceDetail(sampler2D map,vec3 s,vec3 w){
       vec2 x=texture2D(map,s.yz).rg-.502;
       vec2 y=texture2D(map,s.xz).rg-.502;
       vec2 z=texture2D(map,s.xy).rg-.502;
       return vec3(.0,x)*w.x+vec3(y.x,.0,y.y)*w.y+vec3(z,.0)*w.z;
     }
     void main(){
       vec3 view=safeUnit(cameraPosition-wP);
       vec3 up=safeUnit(bank),n=safeUnit(mix(nrm,up,.42));
       if(dot(n,view)<0.)n=-n;
       vec3 stone=texture2D(uStone,st).rgb;
       float l=lightness(stone);
       vec3 color=mix(stone,vec3(l),.44+.33*uAmount)*traits.x;
       color*=mix(vec3(1.06,1.15,1.22),vec3(.75,.80,.84),uAmount);
       vec2 seed=wP.xz+vec2(.471,-.631)*wP.y;
       float patchiness=fbm(seed*1.82+23.71*traits.y);
       float dry=smoothstep(-.243,.238,wP.y+patchiness*.112);
       if(cameraPosition.y<.0){
         float frost=stars*dry*smoothstep(.271,.723,up.y+.36*patchiness-.08);
         color=mix(color,vec3(.807,.87,.939),frost);
         vec3 c=linearise(color)*(skylight*.67+direct*sat(dot(n,uLight)));
         gl_FragColor=vec4(air(c,wP),1.);
         return;
       }
       float shade=max(occlusion(wP,n),landShade(wP,n)*.89);
       vec3 nrmT=texture2D(uNormal,st).rgb;
       vec3 detail=relief(n,wP,st,nrmT.xy,.883);
       float range=length(cameraPosition-wP);
       float near=1.-smoothstep(5.431,17.43,range);
       float quality=near*(.61+.39*uDetail);
       float slope=.31*up.y+.143*detail.y;
       float cap=patchiness*.617+.241*traits.y+slope;
       float cleft=max(.0,hollow);
       float lip=max(.0,-hollow);
       float wear=patchiness;
       vec3 rockN=detail;
       float grains=.5;
       vec3 drift=vec3(0.);
       float rough=mix(.274,.736,dry)-uStorm*.196;
       if(quality>.003){
          vec3 w=pow(abs(up),vec3(3.71));
          w/=max(.001,w.x+w.y+w.z);
          vec3 axis=vec3(wP.x+.178*wP.z,wP.y-.19*wP.x,wP.z-.29*wP.y)*vec3(1.26,1.851,1.123);
          axis+=vec3(traits.xy,.39)*2.95;
          vec3 shale=sampleOutcrop(uSchist,axis,w);
          vec3 crust=surfaceDetail(uSchistN,axis,w);
          drift=surfaceDetail(uFlakes,axis*3.77,w);
          grains=fbm(seed*66.18);
          float mica=lightness(shale);
          wear=sat(.047+.55*patchiness+.534*mica+.121*grains);
          vec3 mineral=mix(vec3(.38,.372,.337),vec3(.246,.283,.301),patchiness)*(.521+1.537*mica);
          float amount=quality*(.39+.437*uAmount);
          color=mix(color,mineral*traits.x*(.694+.371*wear+.17*grains),amount);
          color*=mix(1.,.573+.97*mica+.218*grains,quality);
          rockN=safeUnit(mix(detail,n,amount*.53)+quality*(crust*1.73+drift*.726));
          rough=mix(rough,rough*(.76+.37*grains)+.061*wear,quality);
          cap+=quality*((wear-.5)*.357+.167*(rockN.y-up.y)+cleft*.133);
       }
       vec2 tuft=seed*1.49;
       vec3 moss=texture2D(uLichen,tuft).rgb;
       float mossArea=smoothstep(.57,.903,cap+.164*lightness(moss));
       vec3 leaf=relief(n,wP,tuft,texture2D(uLichenN,tuft).rg,1.263);
       color=mix(color,moss*vec3(.59,.74,.41)*(.743+.461*grains),mossArea*.921);
       detail=safeUnit(mix(rockN,leaf,mossArea*.681));
       float scatter=0.;
       if(stars>.001){
         float scour=up.y*.924+cleft*.282-lip*.121;
         float driftDepth=scour+.683*(patchiness-.42)+.134*(grains-.5)+.183*(rockN.y-up.y);
         float frost=stars*dry*smoothstep(.19,.656,driftDepth);
         float grit=nz(seed*514.);
         float small=smoothstep(.721,.949,grit)*smoothstep(.25,.76,driftDepth);
         frost=sat(frost+quality*.261*small*dry*stars);
         scatter=frost;
         float cover=.799+.18*patchiness+.142*grains+.073*(grit-.5)*near;
         color=mix(color,vec3(.774,.829,.871)*cover,frost);
         vec3 snowN=safeUnit(up+drift*.87+vec3(.0,.20,.0)+.244*(rockN-up));
         detail=safeUnit(mix(detail,snowN,.95*frost));
         rough=mix(rough,.862,frost);
       }
       float damp=sat((1.-dry)*.78+uStorm*(.429+.521*wear));
       rough=mix(rough,.239,damp*(1.-scatter));
       color*=1.-damp*.243;
       float cavity=.714+.286*smoothstep(-.496,.31,detail.y);
       float ao=cavity*mix(.418,1.,dry)*traits.z*(1.+.094*lip-.44*cleft);
       vec3 result=litSurface(wP,detail,view,linearise(color),.021,clamp(rough,.164,.948),ao,shade,.045,1.);
       result+=scatter*vec3(.026,.047,.074)*(.35+.65*max(.0,detail.y))*ao;
       gl_FragColor=vec4(air(result,wP),1.);
     }
    `
  })
}
