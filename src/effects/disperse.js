import * as T from 'three'
import { vec } from '../core/forge.js'

// The last visible sword frame becomes its own fracture surface. A cut
// crosses both bevels, then the guard, then the binding on the grip.
export function disperse(ctx, color) {
  const phase = { value: 0 }
  const mat = new T.ShaderMaterial({
    uniforms: { phase, hue: { value: vec(color) }, uRand: ctx.u.uRand },
    side: T.DoubleSide,
    vertexShader: `
     uniform float phase;
     attribute vec3 pigment;
     varying vec3 local,world,norm,tone;
     void main(){
       local=position;
       tone=pigment;
       vec3 p=position;
       p.x+=phase*.112;
       p.y+=phase*.018*sin(position.x*18.);
       vec4 coord=modelMatrix*vec4(p,1.);
       world=coord.xyz;
       norm=(vec4(normalMatrix*normal,0.)*viewMatrix).xyz;
       gl_Position=projectionMatrix*viewMatrix*coord;
     }`,
    fragmentShader: `
     uniform sampler2D uRand;
     uniform float phase;
     uniform vec3 hue;
     varying vec3 local,world,norm,tone;
     float grain(vec2 p){return texture2D(uRand,(p+.5)/256.).r;}
     void main(){
       vec2 q=vec2(local.x*18.,57.*(local.y+local.z));
       float n=grain(q);
       float rough=grain(q*3.57+n);
       float crack=grain(q*vec2(2.14,1.063)+n*3.);
       float coordinate=-local.x*.81+local.z*.31+.057*(rough-.5)+.137*(crack-.5);
       float heat=coordinate-phase*1.19;
       if(heat<.0)discard;
       vec3 v=normalize(cameraPosition-world);
       float rim=pow(1.-min(1.,abs(dot(normalize(norm),v))),3.);
       vec3 base=tone*tone*(.31+.29*abs(norm.y)+.14*rough);
       float fracture=exp(-abs(crack-.51)*34.);
       float hot=pow(1.-smoothstep(.0,.31,heat),2.);
       vec3 light=mix(hue*hue,vec3(1.,.93,.746),smoothstep(.39,1.,hot));
       float burning=(.28+.617*rim+1.87*fracture+2.31*hot)*(.51+rough*.613);
       gl_FragColor=vec4(base*.704+light*burning,1.);
     }`
  })
  return { material: mat, phase }
}
