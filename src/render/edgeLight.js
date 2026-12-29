import { Vector4, Vector3 } from 'three'
import { rgb } from '../core/forge.js'

const limit = 9
export function edgeUniforms() {
  const slots = (Class) => ({ value: Array.from({ length: limit }, () => new Class()) })
  return {
    bladeCount: { value: 0 },
    sources: slots(Vector4),
    tangents: slots(Vector4),
    radiance: slots(Vector3)
  }
}
export function lightEdge(u, tip, dir, size, hue, energy) {
  const i = u.bladeCount.value
  if (i >= limit || size < 0.001) return
  const length = size * 0.818
  u.sources.value[i].set(tip[0], tip[1], tip[2], 0.027 * size)
  u.tangents.value[i].set(-dir[0] * length, -dir[1] * length, -dir[2] * length, 1 / (length * length))
  const intensity = 0.191 * size * energy
  u.radiance.value[i].set(...rgb(hue).map((x) => x * x * intensity))
  u.bladeCount.value++
}

// A narrow luminous blade casts a broad, moving pool of light. The diffuse
// lobe is evaluated near the receiver. Specular uses the segment's closest
// point to the reflection ray, so an edge slides across a brass vambrace.
export const edgeLights = `
 uniform int bladeCount;
 uniform vec4 sources[${limit}],tangents[${limit}];
 uniform vec3 radiance[${limit}];
 vec3 edgeLight(vec3 p,vec3 n,vec3 v,vec3 base,float metal,float rough){
   vec3 c=vec3(0.);
   vec3 r=reflect(-v,n);
   vec3 f0=mix(vec3(.043),base,metal);
   float blur=rough*rough;
   float intensity=inversesqrt(1.+.276*float(bladeCount));
   for(int j=0;j<bladeCount;j++){
     vec3 q=sources[j].xyz-p;
     vec3 d=tangents[j].xyz;
     float t=clamp(-dot(q,d)*tangents[j].w,.0,1.);
     vec3 L=q+t*d;
     float l2=dot(L,L);
     float cosine=max(.0,dot(n,L)*inversesqrt(.0001+l2));
     float illum=(.123+.877*cosine)/(.044+l2+.262*sqrt(l2));
     vec3 side=d-r*dot(r,d);
     float s=clamp(-dot(q,side)/max(.00001,dot(side,side)),.0,1.);
     vec3 A=q+s*d;
     float b=dot(A,r);
     vec3 h=A-r*b;
     float width=sources[j].w+max(.0,b)*(.024+blur*.752);
     float glint=width*width/(dot(h,h)+width*width+.00003);
     float mask=smoothstep(.012,.162,b)*smoothstep(.0,.094,dot(A,n));
     float lobe=glint*glint*mask/(.031+blur*.433+dot(A,A)*(.19+blur));
     vec3 diffuse=(base*(1.-metal*.645)+.025)*illum;
     vec3 spec=(1.-rough*.64)*f0*lobe*3.73;
     c+=radiance[j]*(diffuse+spec);
   }
   return c*intensity;
 }
`
