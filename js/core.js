// Shared maths, haze, scanned-material shader and loading.
import * as T from '../vendor/three.module.js';
export { T };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const H = new Float32Array(65536); { const r = rng(91); for (let i = 0; i < 65536; i++) H[i] = r() * 2 - 1; }
const h3 = (x, y, z) => H[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 7 & 65535];
export function n3(x, y, z) { // smooth value noise, -1..1
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  return lerp(lerp(lerp(h3(i, j, k), h3(i + 1, j, k), u), lerp(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), lerp(lerp(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), lerp(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
}
export const fbm = (x, y, z, o = 4) => { let a = 0, k = .5; while (o--) { a += k * n3(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; k *= .5; } return a; };
export const ridge = (x, z, o = 5) => { let a = 0, k = .55, p = 1; while (o--) { const r = 1 - Math.abs(n3(x, 5.5, z)) * 1.6, q = Math.max(0, r) ** 2; a += k * q * p; p = clamp(q * 1.4); const t = x * 1.7 + z * 1.15; z = z * 1.7 - x * 1.15 + 9.2; x = t + 4.1; k *= .48; } return a; };

export const SUN = new T.Vector3(-.43, .27, -.9).normalize();
export const U = { t: { value: 0 }, sun: { value: SUN }, sunC: { value: new T.Color(1, .74, .46) }, sky: { value: null }, tC: { value: null }, tN: { value: null }, dens: { value: .00021 }, cloudY: { value: -999 }, cloudC: { value: new T.Color(.62, .66, .74) }, night: { value: 0 }, hero: { value: new T.Vector3() }, hazeT: { value: new T.Color(0, 0, 0) }, veil: { value: 0 }, veilC: { value: new T.Color(.03, .045, .085) }, vh: { value: 800 }, flash: { value: new T.Vector4() } };
export const SKYF = `
uniform sampler2D uSky;uniform vec3 uSun,uSunC;uniform float uNight;
vec2 skyUV(vec3 d){float a=atan(d.x*-uSun.z+d.z*uSun.x,-(-uSun.x*d.x-uSun.z*d.z));float e=asin(clamp(d.y,-1.,1.))/1.5708;e=e*(.38+.62*max(e,0.));return vec2(.5+a/6.28319,1.-(.5-e*.5)/.53125);}
vec3 skyL(vec3 d,float l){vec3 v=textureLod(uSky,skyUV(d),l).rgb;v*=v;v/=1.004-v;return mix(v,(vec3(.045,.085,.21)*dot(v,vec3(.3,.6,.1))*.8+vec3(.008,.016,.045)),uNight);}`;
export const HAZE = `
uniform float uDens,uCloudY,uVeil;uniform vec3 uCloudC,uVeilC,uHazeT;
vec3 hazeC(vec3 d){vec3 c=skyL(normalize(vec3(d.x,max(d.y,.0)*.6+.035,d.z)),6.5);float s=max(dot(d,uSun),0.);return mix(min(c,vec3(2.2))*.8+uSunC*(pow(s,6.)*.14+pow(s,40.)*.35)+uHazeT,uVeilC,uVeil);}
vec3 haze(vec3 c,vec3 w){vec3 v=w-cameraPosition;float L=length(v);v/=L;
float my=max(0.,(w.y+cameraPosition.y)*.5);float f=1.-exp(-L*uDens*(.55+1.3*exp(-my*.006)));f=max(min(f,.97),1.-exp(-L*L*uVeil*.0011));vec3 h=hazeC(v);c=mix(c,h,f);
float a=w.y-uCloudY;float k=1.-smoothstep(-16.,34.,a+sin(w.x*.05+w.z*.031)*7.+sin(w.z*.083)*4.);return mix(c,mix(uCloudC,h,.45+f*.5),k*step(-900.,uCloudY));}`;
const C = T.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFW;\n#endif';
C.fog_vertex = `#ifdef USE_FOG
vec4 fw=vec4(transformed,1.);
#ifdef USE_INSTANCING
fw=instanceMatrix*fw;
#endif
vFW=(modelMatrix*fw).xyz;
#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFW;${SKYF}${HAZE}\n#endif`;
C.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=haze(gl_FragColor.rgb,vFW);\n#endif';
export const bind = s => Object.assign(s.uniforms, { uSky: U.sky, uSun: U.sun, uSunC: U.sunC, uDens: U.dens, uCloudY: U.cloudY, uCloudC: U.cloudC, uVeil: U.veil, uVeilC: U.veilC, uHazeT: U.hazeT, uT: U.t, tC: U.tC, tN: U.tN, uNight: U.night });
export function hook(m, key, fn) { m.onBeforeCompile = s => { bind(s); fn && fn(s); }; m.customProgramCacheKey = () => key; return m; }
export const rep = (s, a, b) => { if (!s.includes(a)) throw Error('shader hook missing: ' + a.slice(0, 60)); return s.replace(a, b); };
export const LAYERS = `precision highp sampler2DArray;uniform sampler2DArray tC,tN;uniform float uT;
vec3 lc(vec2 u,float l){return texture(tC,vec3(u,l)).rgb*3.333;}
vec3 ln(vec2 u,float l){return texture(tN,vec3(u,l)).xyz;}`;

// ---------- scanned rock, sand, snow and ice, projected from three sides ----------
// aT: x alpine (0 red canyon, 1 grey rock), y baked sunlight, z hollow shading, w ice
export const rockMat = hook(new T.MeshStandardMaterial({ roughness: 1 }), 'rock', s => {
  s.vertexShader = rep(rep(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aT;varying vec4 vA;varying vec3 vWN;'), '#include <fog_vertex>', `#include <fog_vertex>
vec3 wn0=objectNormal;
#ifdef USE_INSTANCING
wn0=mat3(instanceMatrix)*wn0;
#endif
vWN=normalize(mat3(modelMatrix)*wn0);vA=aT;`);
  let f = rep(s.fragmentShader, '#include <common>', `#include <common>\n${LAYERS}varying vec4 vA;varying vec3 vWN;float rR,iceK;vec3 rN;`);
  f = rep(f, '#include <map_fragment>', `{vec3 P=vFW,N=normalize(vWN),b=pow(abs(N),vec3(5.));b/=b.x+b.y+b.z;float D=distance(P,cameraPosition),far=smoothstep(40.,420.,D),al=smoothstep(.25,.75,vA.x+(lc(P.xz*.006+P.y*.004,1.).g-1.)*.5);iceK=vA.w;
vec3 c=vec3(0.),m=vec3(0.);vec2 ux=vec2(P.z,P.y),uz=vec2(P.x,P.y),uy=P.xz;float r=0.;
vec3 cx=vec3(0.),cz=vec3(0.),nx=vec3(.5,.5,1.),nz=nx;
if(al<.99){vec2 k=vec2(.052,.052);cx+=(1.-al)*vec3(.40,.185,.098)*mix(lc(ux*k,0.),lc(ux*k*.19+.3,0.),.35+.4*far);cz+=(1.-al)*vec3(.40,.185,.098)*mix(lc(uz*k,0.),lc(uz*k*.19+.3,0.),.35+.4*far);nx=ln(ux*k,0.);nz=ln(uz*k,0.);}
if(al>.01){vec2 k=vec2(.045);cx+=al*vec3(.185,.18,.185)*mix(lc(ux*k,2.),lc(ux*k*.17+.4,1.),.4+.35*far);cz+=al*vec3(.185,.18,.185)*mix(lc(uz*k,2.),lc(uz*k*.17+.4,1.),.4+.35*far);nx=mix(nx,ln(ux*k,2.),al);nz=mix(nz,ln(uz*k,2.),al);}
vec3 sd=vec3(.43,.25,.145)*mix(lc(uy*.09,3.),lc(uy*.017,3.),.5),tn=ln(uy*.09,3.),ty=mix(sd,vec3(.17,.165,.17)*lc(uy*.05,1.),al);
c=cx*b.x+cz*b.z+ty*b.y;
float st=sin(P.y*.42+n_(P)*2.2)*.5+.5;c*=mix(1.,.72+.5*st,(1.-al)*(1.-b.y)*.75);c=mix(c,c*vec3(1.18,1.02,.86),(1.-al)*smoothstep(.4,.9,sin(P.y*.13+1.)*.5+.5)*.6);
vec3 T1=vec3(0.,(nx.y-.5)*b.x+(nz.y-.5)*b.z,0.)+vec3((nz.x-.5)*b.z,0.,(nx.x-.5)*b.x)+vec3((tn.x-.5),0.,-(tn.y-.5))*b.y;
r=mix(nx.z*b.x+nz.z*b.z,tn.z,b.y);
float sn=smoothstep(.40,.66,N.y+T1.y*.55+(lc(uy*.031,5.).g-1.)*.28*(1.-far)+(lc(uy*.0043,1.).g-1.)*.4*far-.1*far)*smoothstep(.35,.8,vA.x+(N.y-.6)*.5);
vec3 sN=ln(uy*.11,4.);c=mix(c,mix(vec3(.80,.84,.90),vec3(.075,.16,.085)*(.6+.8*lc(uy*.05,3.).g),uMoss)*mix(1.,lc(uy*.11,4.).g,.7*(1.-far))*mix(1.,lc(uy*.0031,5.).g,.3),sn);r=mix(r,.72,sn);T1=mix(T1*1.7,vec3(sN.x-.5,0.,.5-sN.y)*.9*(1.-far),sn);
if(iceK>.01){float cr=pow(1.-abs(lc(P.xy*.05+P.z*.03,1.).g-1.),9.);vec3 ic=mix(vec3(.16,.36,.46),vec3(.55,.74,.80),clamp(lc(P.zy*.03+P.x*.02,5.).g-.35+cr*.35,0.,1.));float k=iceK*(1.-sn);c=mix(c,ic,k);r=mix(r,.16+.25*cr,k);T1=mix(T1,T1*.6,k);}
if(uWet>.5){float w=1.-smoothstep(.2,2.6,vA.z*0.+P.y-uRiver);c*=1.-.5*w;r*=1.-.55*w;}
diffuseColor.rgb=c*mix(.35,1.,vA.z);rR=clamp(r,.08,1.);rN=normalize(N+T1*mix(1.5,.5,far));}`);
  f = rep(f, 'varying vec4 vA;', `uniform float uWet,uRiver,uMoss;varying vec4 vA;\nfloat n_(vec3 p){return texture(tC,vec3(p.xz*.004+p.y*.001,5.)).g*3.;}\n`);
  Object.assign(s.uniforms, { uWet: rockU.wet, uRiver: rockU.river, uMoss: rockU.moss });
  f = rep(f, '#include <roughnessmap_fragment>', 'float roughnessFactor=rR;');
  f = rep(f, '#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(rN,0.)).xyz);');
  s.fragmentShader = rep(f, '#include <lights_fragment_begin>', sunBake('vA.y', 'vFW') + '\ntotalEmissiveRadiance+=iceK*vec3(.05,.16,.2)*(.25+vA.y);');
});
export const rockU = { wet: { value: 0 }, river: { value: 0 }, moss: { value: 0 } };
// The shadow map covers what is close. Further out the light baked per vertex takes over.
export const sunBake = (v, w) => { const c = C.lights_fragment_begin, a = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', i = c.indexOf(a, c.indexOf('NUM_DIR_LIGHTS > 0')); if (i < 0) throw Error('light chunk changed'); return c.slice(0, i) + `directLight.color*=mix(1.,${v},smoothstep(70.,120.,distance(${w},cameraPosition)));` + c.slice(i); };
