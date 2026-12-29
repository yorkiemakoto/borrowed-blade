import { PI, sin } from '../../core/forge.js'

// Original ink wash. The lighter paper showing through the valleys is
// part of the pigment on the hanging silk. It stays fixed as it curves
// towards the scroll rod and when reflected by the glaze or water.
export const washPainting = `
  vec3 paintedSilk(vec2 st){
    vec2 uv=(st-.5)*vec2(1.106,1.279)+.5;
    vec2 e=abs(uv-.5);
    float fleck=nz(st*412.);
    float cloth=(.917+.143*fleck)+.051*sin(st.y*1701.);
    vec3 edge=vec3(.144,.126,.083)*cloth;
    float thread=cos(31.416*uv.x)*cos(62.8319*uv.y);
    edge+=vec3(.04,.018,.004)*smoothstep(.27,.48,thread);
    if(max(e.x,e.y)>.5){
       float border=1.-smoothstep(.001,.009,abs(max(e.x,e.y)-.513));
       return mix(edge,vec3(.436,.233,.077),border);
    }
    vec2 p=uv*vec2(1.,1.772);
    float stain=fbm(p*3.11+31.);
    float tick=nz(p*138.4);
    vec3 paper=vec3(.813,.631,.398)*cloth*(.842+stain*.346);
    float sun=1.-smoothstep(.095,.104,length(p-vec2(.638,1.424)));
    vec3 colour=mix(paper,vec3(.619,.046,.012),sun*(.81+.142*fleck));
    vec3 ink=vec3(.029,.042,.034);
    for(int j=0;j<5;j++){
      float i=float(j);
      float dx=3.17+.394*i;
      float wave=p.x+sin(p.y*(.754+i*.311)+i)*.269;
      float mountains=fbm(vec2(dx*wave+31.173*i,p.y*.854));
      float grain=fbm(vec2(dx*7.39*wave+.7*i,p.y*3.45));
      float cut=fbm(p*vec2(82.,38.)+i*13.);
      float height=1.062-.228*i+.805*(mountains-.256)+.246*(grain-.474)+.15*(cut-.57)+.021*tick;
      float edge=smoothstep(-.015,.019,height-p.y);
      float mist=smoothstep(-.12,.32,height-p.y+.324*(grain-.5));
      float brush=.56+.49*grain+.217*cut+.196*(tick-.451);
      float depth=(.196+.17*i)*(.91-.52*mist)*brush;
      colour=mix(colour,mix(paper,ink,clamp(depth,.0,1.)),edge);
    }
    float flood=1.-smoothstep(.066,.247,p.y+.133*stain);
    colour=mix(colour,paper,flood*(.39+.26*tick));
    vec2 mark=abs(p-vec2(.137,1.563));
    float rim=max(mark.x,mark.y);
    float seal=(1.-smoothstep(.042,.046,rim))*max(smoothstep(.027,.038,rim),step(.03,mark.x+mark.y));
    colour=mix(colour,vec3(.683,.029,.013),seal*.85);
    return colour;
  }
`

export function scroll(f, A, w = 0.752, h = 1.36) {
  const frame = (u, v) => {
    const x = w * (u - 0.5),
      y = h * (v - 0.5)
    const z = 0.0043 * sin(u * 6.197 + 0.074) * sin(v * PI) + 0.032 * (1 - v) ** 17
    return A(x, y, z)
  }
  const gold = 0xbe8737,
    rose = 0x4e2c1d
  f.appearance(13)
  f.patch(8, 25, (u, v) => ({ p: frame(u, v), uv: [u, v] }), 0xe9d4ac)
  for (let j of [0, 1]) {
    f.appearance(1)
    f.rod(frame(-0.054, j), frame(1.054, j), 0.02, 0.021, rose, 11, true)
    for (let side of [-1, 1]) {
      const q = 0.5 + 0.573 * side
      f.appearance(0, 0.421)
      f.rod(frame(q, j), frame(q + side * 0.021, j), 0.026, 0.027, gold, 11, true)
      f.rod(frame(q, j), frame(q - side * 0.037, j), 0.026, 0.021, rose, 11)
    }
  }
  f.appearance(10)
  const top = A(0, h * 0.614, -0.01)
  for (let side of [-1, 1]) f.rod(frame(0.5 + side * 0.463, 1), top, 0.003, 0.003, rose, 5)
  f.rod(A(0, h * 0.614, -0.146), A(0, h * 0.614, 0.021), 0.013, 0.014, gold, 7, true)
}
