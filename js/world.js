// Eragon's Edge: red canyon, ice pass, sea of clouds. Everything is grown from one flight line.
import { T, U, SUN, clamp, lerp, ss, rng, n3, fbm, ridge, hook, bind, rep, rockMat, rockU, LAYERS, SKYF, HAZE } from './core.js';
export const DS = 4; export let N = 1960, LEN = 7560, CLOUD = 296;
const key = (K, s) => { let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; return lerp(K[i][1], K[i + 1][1], ss(K[i][0], K[i + 1][0], s)); };
const F32 = n => new Float32Array(n);
export const tr = { x: F32(N), y: F32(N), z: F32(N), h: F32(N), rx: F32(N), rz: F32(N), W: F32(N), F: F32(N), top: F32(N), alp: F32(N), cl: F32(N), lean: F32(N), k: F32(N), p: F32(N), nx: F32(N), ny: F32(N).fill(1), nz: F32(N), open: 0 };
{ let x = 0, z = 0; const hd = s => (.52 * Math.sin(s / 410) + .3 * Math.sin(s / 187 + 1.1)) * ss(0, 260, s);
  for (let i = 0; i < N; i++) {
    const s = i * DS, h = hd(s); tr.h[i] = h; tr.k[i] = (hd(s + 4) - hd(s - 4)) / 8; tr.x[i] = x; tr.z[i] = z; x += Math.sin(h) * DS; z -= Math.cos(h) * DS; tr.rx[i] = Math.cos(h); tr.rz[i] = Math.sin(h);
    const a = tr.alp[i] = ss(2350, 3050, s), c = tr.cl[i] = ss(4650, 5250, s);
    tr.y[i] = key([[0, 46], [700, 34], [1500, 27], [2200, 48], [2700, 92], [3300, 168], [4000, 240], [4700, 322], [5300, 340], [6200, 326], [7000, 346], [7900, 352]], s);
    tr.F[i] = tr.y[i] - lerp(lerp(27, 36, a), 150, c); tr.W[i] = lerp(lerp(39 + 11 * n3(s / 170, 1, 0), 44 + 9 * n3(s / 150, 7, 0), a), 95, c);
    tr.top[i] = tr.y[i] + lerp(lerp(74 + 26 * n3(s / 240, 3, 0), 96 + 34 * n3(s / 210, 4, 0), a), -100, c); tr.lean[i] = lerp(lerp(13, 52, a), 70, c);
  } }
for (let i = 0; i < N; i++) tr.p[i] = Math.atan((tr.y[Math.min(N - 1, i + 3)] - tr.y[Math.max(0, i - 3)]) / 24);
export const track = { tr: { ...tr }, N, LEN, CLOUD };
/** swap the flight line everything else is measured from */
export function useTrack(t) { Object.assign(tr, t.tr); N = t.N; LEN = t.LEN; CLOUD = t.CLOUD; }
export const at = (a, s) => { const f = clamp(s / DS, 0, a.length - 1.001), i = f | 0; return lerp(a[i], a[i + 1], f - i); };
export function place(s, x, y, o = new T.Vector3()) { return o.set(at(tr.x, s) + at(tr.rx, s) * x + at(tr.nx, s) * y, at(tr.y, s) + at(tr.ny, s) * y, at(tr.z, s) + at(tr.rz, s) * x + at(tr.nz, s) * y); }
/** direction of flight */
export function heading(s, o) { const h = at(tr.h, s), p = at(tr.p, s), c = Math.cos(p); return o.set(Math.sin(h) * c, Math.sin(p), -Math.cos(h) * c); }
export const slope = s => (at(tr.y, s + 12) - at(tr.y, s - 12)) / 24;
/** open half width at a height above the flight line */
export const room = (s, y) => at(tr.W, s) + at(tr.lean, s) * clamp((y + 10) / 90, 0, 1);

const amp = i => lerp(lerp(16, 200, tr.alp[i]), 330, tr.cl[i]);
function geo(P, I, A) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aT', new T.BufferAttribute(A, 4)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeVertexNormals(); return g; }
function sunAt(i, x, y) { // walk towards the sun and see what is in the way
  let v = 1; const wx = tr.x[i] + tr.rx[i] * x, wz = tr.z[i] + tr.rz[i] * x;
  for (const t of [9, 18, 32, 52, 80, 115, 160, 220, 300, 400]) {
    const px = wx + SUN.x * t, pz = wz + SUN.z * t, py = y + SUN.y * t; let j = clamp(Math.round(i + (SUN.x * Math.sin(tr.h[i]) - SUN.z * Math.cos(tr.h[i])) * t / DS), 0, N - 1);
    const lx = Math.abs((px - tr.x[j]) * tr.rx[j] + (pz - tr.z[j]) * tr.rz[j]), k = clamp((lx - tr.W[j]) / tr.lean[j]), g = lx < tr.W[j] ? tr.F[j] : lerp(tr.F[j], tr.top[j], Math.pow(k, .8)); v = Math.min(v, clamp((py - g) / (4 + t * .09) + .5)); if (v <= 0) return 0;
  } return v;
}
export const sunAtS = (s, x, y) => tr.open ? 1 : sunAt(clamp(Math.round(s / DS), 0, N - 1), x, at(tr.y, s) + y);

export const rockMaker = (scene, chunks, colliders, R) => function rock(path, rad, o = {}) { // path in world space
    const cu = new T.CatmullRomCurve3(path), n = o.n || 46, S = o.S || 26, fr = cu.computeFrenetFrames(n), Q = F32((n + 1) * (S + 1) * 3), B = F32((n + 1) * (S + 1) * 4), I = []; let v = new T.Vector3(), seed = R() * 99;
    for (let a = 0; a <= n; a++) { const t = a / n, p = cu.getPointAt(t), f = t * (rad.length - 1), r0 = lerp(rad[f | 0], rad[Math.min(rad.length - 1, (f | 0) + 1)], f % 1); for (let b = 0; b <= S; b++) {
      const th = b / S * Math.PI * 2; v.copy(fr.normals[a]).multiplyScalar(Math.cos(th)).addScaledVector(fr.binormals[a], Math.sin(th)); const e = p.clone().addScaledVector(v, r0), r = r0 * (1 + fbm(e.x * .09 + seed, e.y * .07, e.z * .09, 4) * .75 + (o.alp ? 0 : n3(2, e.y * .33, seed) * .16)); e.copy(p).addScaledVector(v, r); const k = a * (S + 1) + b; Q.set([e.x, e.y, e.z], k * 3); B.set([o.alp || 0, 1, .92, o.ice || 0], k * 4); if (a < n && b < S) I.push(k, k + 1, k + S + 1, k + S + 1, k + 1, k + S + 2); } }
    const g = geo(Q, new Uint32Array(I), B), no = g.attributes.normal; for (let a = 0; a <= n; a++) { const i = a * (S + 1), j = i + S; v.set(no.getX(i) + no.getX(j), no.getY(i) + no.getY(j), no.getZ(i) + no.getZ(j)).normalize(); no.setXYZ(i, v.x, v.y, v.z); no.setXYZ(j, v.x, v.y, v.z); }
    const m = new T.Mesh(g, o.mat || rockMat); m.castShadow = m.receiveShadow = true; m.userData.s = [o.s - (o.span || 40), o.s + (o.span || 40)]; scene.add(m); chunks.push(m); const c = []; for (let a = 0; a <= 12; a++) c.push(cu.getPointAt(a / 12)); const rr = c.map((_, a) => { const f = a / 12 * (rad.length - 1); return lerp(rad[f | 0], rad[Math.min(rad.length - 1, (f | 0) + 1)], f % 1) * .92; }); colliders.push({ s: o.s, c, r: rr });
  };
export function pineKit() {
    const V = [], C = [], I = [], L = 13; for (let a = 0; a < L; a++) { const y0 = .13 + a / L * .84, r = .235 * Math.pow(1 - a / L, .85) + .012, S = 15, b = V.length / 3; V.push(0, y0 + .11, 0); C.push(.5, .55, .5); for (let i = 0; i < S * 2; i++) { const th = i / S * Math.PI + a, k = i % 2 ? .5 : 1 + n3(i, a, 3) * .3; V.push(Math.cos(th) * r * k, y0 - (i % 2 ? 0 : .035), Math.sin(th) * r * k); const g = i % 2 ? .28 : 1; C.push(g, g, g); } for (let i = 0; i < S * 2; i++) I.push(b, b + 1 + (i + 1) % (S * 2), b + 1 + i); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(V, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    const pm = hook(new T.MeshStandardMaterial({ color: 0x2a3d2a, vertexColors: true, roughness: .95, side: T.DoubleSide }), 'pine', s => { s.uniforms.uMoss = rockU.moss; s.fragmentShader = 'uniform float uMoss;\n' + rep(s.fragmentShader, '#include <color_fragment>', '#include <color_fragment>\nfloat sw=smoothstep(.42,.95,vColor.g)*.62;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.75,.82),sw*smoothstep(80.,190.,vFW.y)*(1.-uMoss));'); });
    return { g, pm };
}
let cTex; export const cloudTexture = async () => { if (!cTex) { cTex = await new T.TextureLoader().loadAsync('assets/tex/cloud.webp'); cTex.colorSpace = T.NoColorSpace; } return cTex; };
export function cloudSea(scene) {
  const sea = new T.Mesh(new T.PlaneGeometry(15000, 15000, 220, 220).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { uSky: U.sky, uSun: U.sun, uSunC: U.sunC, uNight: U.night, uDens: U.dens, uCloudY: { value: -999 }, uCloudC: U.cloudC, uVeil: U.veil, uVeilC: U.veilC, uHazeT: U.hazeT, uT: U.t, tC: U.tC, tN: U.tN },
    vertexShader: `uniform float uT;varying vec3 w;varying float h;float q(vec2 p){return sin(p.x)*sin(p.y);}
float H(vec2 p){p+=uT*3.;return q(p*.011)*9.+q(mat2(.8,.6,-.6,.8)*p*.023+2.)*6.+q(mat2(.6,-.8,.8,.6)*p*.047+1.)*3.;}
void main(){vec3 p=position;float r=length(p.xz)/7500.;p.xz*=.12+.88*r;w=(modelMatrix*vec4(p,1.)).xyz;h=H(w.xz);w.y+=h;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `${LAYERS}${SKYF}${HAZE}varying vec3 w;varying float h;float g(vec2 p){return textureLod(tC,vec3(p,5.),5.5).g*3.33;}float B(vec2 p){p+=uT*2.;return g(p*.0016)*.9+g(p*.0051+.3)*.5+g(p*.013)*.22;}
void main(){float e=22.,b=B(w.xz);vec2 d=vec2(B(w.xz+vec2(e,0.))-b,B(w.xz+vec2(0.,e))-b);vec3 n=normalize(vec3(-d.x*.9,1.,-d.y*.9));float l=clamp(dot(n,uSun)*1.3+.2+h*.014,.16,1.);vec3 v=normalize(w-cameraPosition);
vec3 sh=skyL(vec3(-.3,.75,.5),7.)*(.95+uNight)+.1*(1.-.8*uNight);vec3 c=sh*(.62+.25*b*.6)+uSunC*(l*1.15+pow(max(dot(v,uSun),0.),8.)*.5);gl_FragColor=vec4(haze(c*.82,w),1.);}` })); sea.frustumCulled = false; scene.add(sea);
  return sea;
}
/** lit cloud puffs, sorted back to front; PF holds { s, p, z, k, o } */
export function puffField(scene, PF, cloudTex) {
  const NP = 760, pg = new T.InstancedBufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); pg.setIndex([0, 1, 2, 0, 2, 3]); const iA = new T.InstancedBufferAttribute(F32(NP * 4), 4), iB = new T.InstancedBufferAttribute(F32(NP * 2), 2); iA.setUsage(T.DynamicDrawUsage); iB.setUsage(T.DynamicDrawUsage); pg.setAttribute('a', iA); pg.setAttribute('b', iB);
  const puffM = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: cloudTex }, uSky: U.sky, uSun: U.sun, uSunC: U.sunC, uNight: U.night, uDens: U.dens, uCloudY: { value: -999 }, uCloudC: U.cloudC, uVeil: U.veil, uVeilC: U.veilC, uHazeT: U.hazeT },
    vertexShader: `attribute vec4 a;attribute vec2 b;varying vec2 u;varying vec3 w,sv;varying float o;void main(){vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float st=smoothstep(.4,.8,abs(viewMatrix[1][2]));rt=normalize(mix(normalize(vec3(rt.x,0.,rt.z)+1e-5),rt,st));w=a.xyz+rt*position.x*a.w+mix(vec3(0.,.72,0.),cu*.8,st)*position.y*a.w;u=(position.xy*.5+.5+vec2(mod(b.x,2.),floor(b.x/2.)))*.5;float d=distance(a.xyz,cameraPosition);o=smoothstep(a.w*.35,a.w*1.5,d)*b.y;sv=mat3(viewMatrix)*vec3(${SUN.x},${SUN.y},${SUN.z});gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform sampler2D m;${SKYF}${HAZE}varying vec2 u;varying vec3 w,sv;varying float o;void main(){vec4 t=texture2D(m,u);if(t.a<.01)discard;float l=max(sv.x,0.)*t.r+max(-sv.x,0.)*clamp(1.1-t.r,0.,1.)+max(sv.y,0.)*t.g*1.5+max(sv.z,0.)*t.b+max(-sv.z,0.)*(pow(1.-t.a,1.5)*1.6+.22*t.g);vec3 v=normalize(w-cameraPosition);
vec3 c=skyL(vec3(-.3,.75,.5),7.)*(.5+.5*t.g)*(1.+uNight)+.08*(1.-.8*uNight)+uSunC*l*1.45*(1.+1.2*pow(max(dot(v,uSun),0.),10.));gl_FragColor=vec4(haze(c*.86,w),t.a*o);}` });
  const puffs = new T.Mesh(pg, puffM); puffs.frustumCulled = false; puffs.renderOrder = 5; scene.add(puffs);
  const order = []; let lastSort = -9;
  return { puffs, update(s, cam, reach, puffN) {
    if (Math.abs(U.t.value - lastSort) > .1) { lastSort = U.t.value; order.length = 0; for (const p of PF) if (p.s > s - 250 && p.s < s + reach + 900) { p.d = p.p.distanceToSquared(cam.position); order.push(p); } order.sort((a, b) => b.d - a.d); const n0 = Math.max(0, order.length - puffN), n = order.length - n0; for (let i = 0; i < n; i++) { const p = order[i + n0]; iA.setXYZW(i, p.p.x, p.p.y, p.p.z, p.z); iB.setXY(i, p.k, p.o); } pg.instanceCount = n; iA.needsUpdate = iB.needsUpdate = true; }
  } };
}
export function hoopKit(scene, chunks) {
  const wood = hook(new T.MeshStandardMaterial({ color: 0x6d4526, roughness: .8 }), 'plain'), pap = hook(new T.MeshStandardMaterial({ color: 0xd9643a, roughness: .7, emissive: 0x3a0e02 }), 'plain'), lam = hook(new T.MeshBasicMaterial({ color: new T.Color(7, 3.4, 1.1) }), 'plainb'), tor = new T.TorusGeometry(8.4, .16, 10, 72), tor2 = new T.TorusGeometry(8.75, .07, 6, 72), ball = new T.SphereGeometry(1.7, 24, 18), lg = new T.CylinderGeometry(.24, .2, .62, 10), cap = new T.CylinderGeometry(.12, .27, .12, 10);
    { const p = ball.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 1.7, k = (1 + .05 * Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 6))) * (y < 0 ? 1 - .35 * y * y : 1); p.setXYZ(i, p.getX(i) * k, y * 2.05, p.getZ(i) * k); } ball.computeVertexNormals(); }
  return { lam, make(s, x, y, bal = 1) {
      const g = new T.Group(); g.position.copy(place(s, x, y)); g.rotation.set(tr.open ? at(tr.p, s) : 0, -at(tr.h, s), 0, 'YXZ'); g.add(new T.Mesh(tor, wood), new T.Mesh(tor2, wood)); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, l = new T.Mesh(lg, lam), k = new T.Mesh(cap, wood); l.position.set(Math.cos(a) * 8.4, Math.sin(a) * 8.4 - .55, 0); k.position.copy(l.position); k.position.y += .36; g.add(l, k); } if (bal) for (const a of [-1, 0, 1]) { const b = new T.Mesh(ball, pap); b.position.set(a * 3.6, 12.6 - Math.abs(a) * .9, 0); g.add(b); const r = new T.Mesh(new T.CylinderGeometry(.025, .025, 3.2, 4), wood); r.position.set(a * 3.3, 9.5 - Math.abs(a) * .8, 0); r.rotation.z = -a * .2; g.add(r); }
      g.traverse(o => o.castShadow = o.isMesh); g.userData.s = [s, s]; scene.add(g); chunks.push(g); return { s, x, y, g, lam, got: 0 };
  } };
}
export function lastPost(scene, chunks, colliders, rock, lam) {
  const pt = (s, x, y) => place(s, x, y);
  { const s = LEN, st = []; for (const a of [-1, 1]) rock([pt(s, a * 40, -120), pt(s, a * 38, -50), pt(s, a * 36, -14), pt(s, a * 35, -7)], [30, 22, 17, 9], { s, alp: 1, n: 40, S: 30 });
    const tm = hook(new T.MeshStandardMaterial({ roughness: .9 }), 'tower', q => { let f = rep(q.fragmentShader, '#include <common>', '#include <common>\n' + LAYERS); f = rep(f, '#include <map_fragment>', 'float th=atan(vFW.x-uPx.x,vFW.z-uPx.y);vec2 bk=vec2(th*3.6,vFW.y*1.1);bk.x+=.5*floor(mod(bk.y,2.));vec2 fb=abs(fract(bk)-.5);float mo=smoothstep(.5,.44,max(fb.x*.98,fb.y*1.05));float id=fract(sin(dot(floor(bk),vec2(12.9,78.2)))*43758.5);diffuseColor.rgb=vec3(.36,.33,.29)*lc(vec2(th*.6,vFW.y*.12),1.)*(.6+.5*id)*mix(.4,1.,mo);'); q.fragmentShader = 'uniform vec2 uPx;\n' + f; q.uniforms.uPx = tm.userData.c; });
    for (const a of [-1, 1]) { const p = place(s, a * 35, 0), M2 = tm.clone(); M2.userData = { c: { value: new T.Vector2(p.x, p.z) } }; hook(M2, 'tower', q => { bind(q); let f = rep(q.fragmentShader, '#include <common>', '#include <common>\n' + LAYERS); f = rep(f, '#include <map_fragment>', 'float th=atan(vFW.x-uPx.x,vFW.z-uPx.y);vec2 bk=vec2(th*3.6,vFW.y*1.1);bk.x+=.5*floor(mod(bk.y,2.));vec2 fb=abs(fract(bk)-.5);float mo=smoothstep(.5,.44,max(fb.x*.98,fb.y*1.05));float id=fract(sin(dot(floor(bk),vec2(12.9,78.2)))*43758.5);diffuseColor.rgb=vec3(.36,.33,.29)*lc(vec2(th*.6,vFW.y*.12),1.)*(.6+.5*id)*mix(.4,1.,mo);'); q.fragmentShader = 'uniform vec2 uPx;\n' + f; q.uniforms.uPx = M2.userData.c; });
      const g = new T.Group(); g.position.copy(p); const add = (ge, m, y) => { const o = new T.Mesh(ge, m); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; }; add(new T.CylinderGeometry(4.2, 5.4, 34, 40, 1), M2, 8); add(new T.CylinderGeometry(5.5, 4.6, 2.2, 40, 1), M2, 26); const rf = hook(new T.MeshStandardMaterial({ color: 0x23484a, roughness: .7 }), 'plain'); add(new T.ConeGeometry(6.6, 9.5, 32, 6), rf, 33.5); const lm = hook(new T.MeshBasicMaterial({ color: new T.Color(6, 3, 1) }), 'plainb'); for (let i = 0; i < 8; i++) { const w = add(new T.BoxGeometry(.9, 1.8, .3), lm, 21); w.position.x = Math.sin(i * .785) * 4.4; w.position.z = Math.cos(i * .785) * 4.4; w.rotation.y = i * .785; } g.userData.s = [s, s]; scene.add(g); chunks.push(g); colliders.push({ s, c: [0, 8, 16, 24].map(y => p.clone().setY(p.y + y)), r: [6, 6, 6, 6] }); }
    const g = new T.Group(), rope = hook(new T.MeshStandardMaterial({ color: 0x3a2a1c, roughness: .9 }), 'plain'), pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30 * 2 - 1; pts.push(place(s, t * 31, 24 - (1 - t * t) * 7)); } g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 60, .1, 6), rope)); const fl = [0xc85a2a, 0x146a6a, 0xe0b45a]; pts.forEach((p, i) => { if (!i || i === 30) return; if (i % 2) { const l = new T.Mesh(new T.SphereGeometry(.42, 12, 10), lam); l.position.copy(p); l.position.y -= .7; g.add(l); } else { const f = new T.Mesh(new T.PlaneGeometry(1.5, 3.4, 1, 1), hook(new T.MeshStandardMaterial({ color: fl[i / 2 % 3], side: T.DoubleSide, roughness: .9 }), 'plain')); f.position.copy(p); f.position.y -= 1.9; f.rotation.y = -at(tr.h, s); g.add(f); } }); g.userData.s = [s, s]; scene.add(g); chunks.push(g); }
}

export async function build(scene, tick) {
  const R = rng(17), chunks = [], solids = [];
  // ---- canyon, pass and slopes
  const FL = 11, WL = 30, PL = 15, half = FL + WL + PL, NC = half * 2 + 1, CH = 56, P = F32(N * NC * 3), A = F32(N * NC * 4);
  for (let i = 0; i < N; i++) {
    const s = i * DS, al = tr.alp[i], cl = tr.cl[i];
    for (let c = 0; c < NC; c++) {
      const q = c - half, sg = Math.sign(q) || 1, k = Math.abs(q); let x, y, ao = 1; const hgt = tr.top[i] - tr.F[i];
      if (k <= FL) { x = k / FL * tr.W[i]; const e = ss(.35, 1, k / FL); y = tr.F[i] + (e * 5 - (1 - e) * 3.2) + fbm(s * .03, x * sg * .05, 2, 3) * 4 * (.3 + e); ao = lerp(1, .75, e); }
      else if (k <= FL + WL) {
        const t = (k - FL) / WL, wy = tr.F[i] + 5 + (hgt - 5) * t, lx = tr.W[i] + tr.lean[i] * Math.pow(t, lerp(1.1, .85, al)), wx = tr.x[i] + tr.rx[i] * lx * sg, wz = tr.z[i] + tr.rz[i] * lx * sg;
        const led = n3(3.3 * sg, wy * .085, s * .0015) * 5.5 + n3(9, wy * .27, s * .004) * 1.8, big = fbm(wx * .017, wy * .009, wz * .017, 4) * 17, rid = (Math.abs(n3(wx * .03, wy * .012, wz * .03)) * 22 - 8) + fbm(wx * .07, wy * .05, wz * .07, 3) * 7, env = Math.sin(Math.PI * clamp(t * .9 + .08)) ** .5;
        x = lx + Math.max(-8, lerp(led + big, rid * 1.1 + big * .6, al)) * env; y = wy + fbm(wx * .05, 3, wz * .05, 2) * 5 * env; ao = clamp(.62 + (x - lx) * -.028 + t * .3, .3, 1);
      } else {
        const t = (k - FL - WL) / PL; x = tr.W[i] + tr.lean[i] + Math.pow(t, 1.7) * 520; const wx = tr.x[i] + tr.rx[i] * x * sg, wz = tr.z[i] + tr.rz[i] * x * sg;
        y = tr.top[i] + fbm(wx * .012, 4, wz * .012, 4) * lerp(12, 26, al) * ss(0, .2, t) + ridge(wx / 620, wz / 620) * amp(i) * ss(lerp(.05, .4, cl), lerp(.75, 1, cl), t) * (1 + .5 * cl);
      }
      const o = i * NC + c; x *= sg; P[o * 3] = tr.x[i] + tr.rx[i] * x; P[o * 3 + 1] = y; P[o * 3 + 2] = tr.z[i] + tr.rz[i] * x; A[o * 4] = al; A[o * 4 + 1] = k > FL + WL + 5 ? 1 : sunAt(i, x * .97, y + 2); A[o * 4 + 2] = ao; A[o * 4 + 3] = k > FL && k <= FL + WL ? ss(2950, 3200, s) * ss(4750, 4500, s) * ss(.12, .5, n3(s * .011, sg * 4, 1) + .15) * ss(FL + WL * .85, FL + WL * .5, k) : 0;
    }
    if (i % 300 === 0) await tick('Cutting the canyon', i / N * .5);
  }
  // normals over the whole strip, so chunks meet without seams
  const NR = F32(P.length); { const a = new T.Vector3(), b = new T.Vector3(); for (let i = 0; i < N; i++) for (let c = 0; c < NC; c++) { const f = (I, C) => (clamp(I, 0, N - 1) * NC + clamp(C, 0, NC - 1)) * 3, l = f(i, c - 1), r = f(i, c + 1), u = f(i - 1, c), d = f(i + 1, c); a.set(P[r] - P[l], P[r + 1] - P[l + 1], P[r + 2] - P[l + 2]); b.set(P[d] - P[u], P[d + 1] - P[u + 1], P[d + 2] - P[u + 2]); a.cross(b).normalize(); NR.set([a.x, a.y, a.z], (i * NC + c) * 3); } }
  for (let i0 = 0; i0 < N - 1; i0 += CH) {
    const n = Math.min(CH, N - 1 - i0), I = new Uint32Array(n * (NC - 1) * 6); let w = 0; for (let i = 0; i < n; i++) for (let c = 0; c < NC - 1; c++) { const a = i * NC + c, b = a + NC; I.set([a, a + 1, b, b, a + 1, b + 1], w); w += 6; }
    const g = new T.BufferGeometry(), cut = (B, k) => new T.BufferAttribute(B.slice(i0 * NC * k, (i0 + n + 1) * NC * k), k); g.setAttribute('position', cut(P, 3)); g.setAttribute('normal', cut(NR, 3)); g.setAttribute('aT', cut(A, 4)); g.setIndex(new T.BufferAttribute(I, 1));
    const m = new T.Mesh(g, rockMat); m.castShadow = m.receiveShadow = true; m.userData.s = [i0 * DS, (i0 + n) * DS]; scene.add(m); chunks.push(m);
  }
  await tick('Raising the mountains', .55);
  // ---- distant country
  { const n = 270, S = 17000, c0 = tr.x[N >> 1], c1 = tr.z[N >> 1], Q = F32((n + 1) ** 2 * 3), B = F32((n + 1) ** 2 * 4), I = new Uint32Array(n * n * 6); let w = 0;
    for (let a = 0; a <= n; a++) { for (let b = 0; b <= n; b++) {
      const x = c0 + (b / n - .5) * S, z = c1 + (a / n - .5) * S; let d = 1e9, j = 0; for (let i = 0; i < N; i += 12) { const e = (x - tr.x[i]) ** 2 + (z - tr.z[i]) ** 2; if (e < d) { d = e; j = i; } } d = Math.sqrt(d);
      const o = a * (n + 1) + b, up = ss(330, 520, d), m = ridge(x / 1500, z / 1500, 6), y = lerp(tr.F[j] - 70, tr.top[j] - 34, up) + ss(520, 2300, d) * (m * lerp(430, 820, Math.max(tr.alp[j], ss(1500, 4500, d))) - 60); Q.set([x, y, z], o * 3); B.set([Math.max(tr.alp[j], ss(170, 420, y + n3(x * .003, 1, z * .003) * 90)), 1, 1, 0], o * 4);
      if (a < n && b < n) { I.set([o, o + n + 1, o + 1, o + 1, o + n + 1, o + n + 2], w); w += 6; } } if (a % 50 === 0) await tick('Raising the mountains', .55 + a / n * .15); }
    const m = new T.Mesh(geo(Q, I, B), rockMat); m.frustumCulled = false; scene.add(m); }

  // ---- arches, pillars and spires, with matching collision capsules
  const colliders = [];
  const rock = rockMaker(scene, chunks, colliders, R);
  const pt = (s, x, y) => place(s, x, y);
  for (const [s, h, r, al, ice] of [[520, 30, 8, 0], [1130, 22, 9, 0], [1760, 34, 11, 0], [2230, 20, 8, 0], [3120, 26, 10, 1, 0], [3720, 20, 8, 1, 1], [4330, 28, 11, 1, 1]]) { const w = at(tr.W, s) + 22, sk = (R() - .5) * 26, f = at(tr.F, s) - at(tr.y, s); rock([pt(s - sk, -w - 6, f - 6), pt(s - sk * .8, -w * .86, h * .2), pt(s - sk * .4, -w * .45, h * .95), pt(s, 0, h * 1.12), pt(s + sk * .4, w * .45, h * .9), pt(s + sk * .8, w * .88, h * .1), pt(s + sk, w + 6, f - 6)], [r * 2, r * 1.5, r, r * .72, r, r * 1.6, r * 2.1], { s, alp: al, ice: ice || 0, n: 150, S: 60 }); }
  for (let s = 760; s < 4600; s += 96 + R() * 95) { if ([520, 1130, 1760, 2230, 3120, 3720, 4330].some(a => Math.abs(a - s) < 75)) continue; const al = at(tr.alp, s), x = (R() < .5 ? -1 : 1) * (8 + R() * 20), f = at(tr.F, s) - at(tr.y, s), h = 4 + R() * 34, r = 3.2 + R() * 3; rock([pt(s, x, f - 5), pt(s, x + R() * 2, f * .5), pt(s + 1, x + R() * 3 - 1.5, h * .3), pt(s, x + R() * 5 - 2.5, h)], al > .5 ? [r * 2.2, r * 1.3, r * .8, .3] : [r * 1.9, r * 1.05, r * 1.25, r * .9], { s, alp: al, ice: al > .6 && R() < .7 ? 1 : 0, n: 70, S: 36 }); }
  for (let s = 5150; s < 7420; s += 90 + R() * 80) { const x = (R() - .5) * 110, h = 10 + R() * 62, r = 7 + R() * 7; rock([pt(s, x, -95), pt(s, x + R() * 6, -40), pt(s, x + R() * 10 - 5, h * .3), pt(s, x + R() * 12 - 6, h)], [r * 2.3, r * 1.5, r * .8, .4], { s, alp: 1, n: 90, S: 44 }); }
  await tick('Balancing the arches', .75);

  // ---- boulders and pines
  { const g = new T.IcosahedronGeometry(1, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 + fbm(x * 1.3 + 4, y * 1.3, z * 1.3, 4) * .8; p.setXYZ(i, x * r, y * r * .78, z * r); } g.computeVertexNormals(); g.setAttribute('aT', new T.BufferAttribute(new Float32Array(p.count * 4), 4));
    const M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), n = 60; for (let a = 0; a < 4700; a += 480) { const A2 = g.clone(), al = at(tr.alp, a + 240); for (let i = 0; i < p.count; i++) A2.attributes.aT.setXYZW(i, al, .85, .9, 0); const im = new T.InstancedMesh(A2, rockMat, n); for (let i = 0; i < n; i++) { const s = a + R() * 480, sg = R() < .5 ? -1 : 1, x = sg * at(tr.W, s) * (.5 + R() * .5), z = .7 + R() ** 3 * 5.5; q.setFromEuler(e.set(R() * 6, R() * 6, R() * 6)); im.setMatrixAt(i, M.compose(place(s, x, at(tr.F, s) - at(tr.y, s) + ss(.35, 1, Math.abs(x) / at(tr.W, s)) * 5 - .6), q, new T.Vector3(z, z, z))); } im.castShadow = im.receiveShadow = true; im.userData.s = [a, a + 480]; im.computeBoundingSphere(); scene.add(im); chunks.push(im); } }
  { const { g, pm } = pineKit();
    const M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); for (let a = 2300; a < 4700; a += 200) { const L2 = []; for (let i = 0; i < 520; i++) { const s = a + R() * 200, row = clamp(Math.round(s / DS), 0, N - 1), c = R() < .5 ? (R() * (PL - 5) | 0) + 3 : NC - 4 - (R() * (PL - 5) | 0), o = row * NC + c, f = R(); if (NR[o * 3 + 1] < .74 || n3(P[o * 3] * .01, 0, P[o * 3 + 2] * .01) < -.15) continue; const h = 9 + R() * 11, d = c < half ? 1 : -1; const x = lerp(P[o * 3], P[(o + d) * 3], f), y = lerp(P[o * 3 + 1], P[(o + d) * 3 + 1], f), z = lerp(P[o * 3 + 2], P[(o + d) * 3 + 2], f); L2.push(M.compose(new T.Vector3(x, y - 1.4, z), q.setFromAxisAngle(up, R() * 6), new T.Vector3(h, h, h)).clone()); }
      if (!L2.length) continue; const im = new T.InstancedMesh(g, pm, L2.length); L2.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; im.userData.s = [a, a + 200]; scene.add(im); chunks.push(im); } }

  // ---- river
  { const n = 660, Q = F32((n + 1) * 14 * 3), I = []; for (let i = 0; i <= n; i++) for (let c = 0; c < 14; c++) { const x = (c / 13 * 2 - 1) * (tr.W[i] + 3), o = i * 14 + c; Q.set([tr.x[i] + tr.rx[i] * x, tr.F[i] - .3, tr.z[i] + tr.rz[i] * x], o * 3); if (i < n && c < 13) I.push(o, o + 1, o + 14, o + 14, o + 1, o + 15); }
    const g = new T.BufferGeometry(), ed = F32((n + 1) * 14); for (let i = 0; i < ed.length; i++) ed[i] = Math.abs(i % 14 / 13 * 2 - 1); g.setAttribute('position', new T.BufferAttribute(Q, 3)); g.setAttribute('ed', new T.BufferAttribute(ed, 1)); g.setIndex(I); g.computeVertexNormals();
    const m = new T.Mesh(g, hook(new T.MeshStandardMaterial({ color: 0x3d7a70, roughness: .07, metalness: 0, transparent: true, opacity: .9 }), 'river', s => { s.vertexShader = rep(rep(s.vertexShader, '#include <common>', '#include <common>\nattribute float ed;varying float vE;'), '#include <begin_vertex>', '#include <begin_vertex>\nvE=ed;'); let f = rep(s.fragmentShader, '#include <common>', '#include <common>\nuniform vec3 uHero;varying float vE;' + LAYERS); f = rep(f, '#include <map_fragment>', 'float fo=lc(vFW.xz*.06+uT*vec2(.02,.06),1.).g*.6+lc(vFW.xz*.17-uT*.05,2.).g*.4;float sh=smoothstep(.45,.72,vE+(fo-1.)*.12);float foam=smoothstep(1.25,1.75,fo+sh*.42)*(.25+.75*sh);diffuseColor.rgb=mix(diffuseColor.rgb*mix(.75,1.25,sh),vec3(.85,.88,.85),foam*.45);diffuseColor.a=mix(.93,.55,sh);'); f = rep(f, '#include <normal_fragment_maps>', 'vec2 w=vFW.xz;vec2 a=ln(w*.07+uT*vec2(.05,.13),4.).xy+ln(w*.19+uT*vec2(-.07,.2),4.).xy-1.;a+=(ln(w*.021+uT*.02,5.).xy-.5);float fd=1./(1.+distance(vFW,cameraPosition)*.012);normal=normalize((viewMatrix*vec4(normalize(vec3(a.x*.55*fd,1.,a.y*.55*fd)),0.)).xyz);'); s.uniforms.uHero = U.hero; f = rep(f, '#include <emissivemap_fragment>', '{float hd=length(vFW.xz-uHero.xz);float wv=.5+.5*sin(hd*.55-uT*5.);float nr=exp(-hd*hd*.0011)*(.35+.65*wv);totalEmissiveRadiance+=uNight*mix(vec3(.02,.5,.75),vec3(.3,.2,.9),fo*.5)*(foam*1.6+pow(clamp(fo-.75,0.,1.),2.)*.7+nr*(.25+fo*.7));}'); s.fragmentShader = rep(f, '#include <roughnessmap_fragment>', 'float roughnessFactor=roughness+.1*smoothstep(50.,500.,distance(vFW,cameraPosition));'); })); m.receiveShadow = true; m.userData.s = [0, 2640]; scene.add(m); chunks.push(m); }

  // ---- sea of clouds: a rolling floor with lit puffs standing on it
  const cloudTex = await cloudTexture(), sea = cloudSea(scene);
  const NP = 760, PF = [];
  for (let i = 0; i < NP; i++) { const wisp = i < 60, s = wisp ? 300 + R() * 4300 : 4560 + R() ** .9 * 3700, x = wisp ? (R() - .5) * 60 : (R() < .55 ? (R() - .5) * 260 : (R() - .5) * 1500), z = wisp ? 14 + R() * 18 : 26 + R() * 60, p = place(s, x, wisp ? 20 + R() * 45 : 0); if (!wisp) p.y = CLOUD - 14 + z * .22 + R() * 8 + (R() < .06 && s < 6900 ? 60 + R() * 80 : 0); PF.push({ s, p, z, k: R() * 4 | 0, o: wisp ? .3 : .92, d: 0 }); }
  const extra = 2600; // past the last station the country runs on under cloud

  // ---- willow hoops with lanterns, held up by paper balloons
  const hk = hoopKit(scene, chunks), hoops = []; {
    let s = 260, px = 0, py = 0, n = 0; while (s < LEN - 160) { const c = at(tr.cl, s); let x, y, tries = 0; do { x = clamp(px + (R() - .5) * 44, -24 - 20 * c, 24 + 20 * c); y = clamp(py + (R() - .5) * 24, -13, 17); tries++; } while (tries < 40 && colliders.some(k => Math.abs(k.s - s) < 60 && k.c.some((p, i) => p.distanceTo(place(s, x, y)) < k.r[i] + 13)));
      hoops.push(hk.make(s, x, y)); px = x; py = y; s += 235 + R() * 70; n++; } }
  // ---- the last post: two stone towers with a rope of lanterns between them
  lastPost(scene, chunks, colliders, rock, hk.lam);
  await tick('Rolling in the clouds', .85);

  const field = puffField(scene, PF, cloudTex);
  return { chunks, colliders, hoops, sea, track, group: scene, update(s, cam, reach, puffN) {
    for (const m of chunks) { const [a, b] = m.userData.s; m.visible = b > s - 110 && a < s + reach && (!m.userData.night || U.night.value > .3); }
    for (const h of hoops) if (h.g.visible) { place(h.s, h.x, h.y + Math.sin(U.t.value * .8 + h.s) * .35, h.g.position); h.g.rotation.z = Math.sin(U.t.value * .6 + h.s) * .025; }
    rockU.moss.value = 0; U.veil.value = 0; rockU.wet.value = s < 2700 ? 1 : 0; rockU.river.value = at(tr.F, s + 60) - .3; const on = s > 4350; sea.visible = on; sea.position.set(cam.position.x, CLOUD - 14, cam.position.z); U.cloudY.value = on ? lerp(CLOUD - 130, CLOUD - 14, ss(4350, 4950, s)) : -999; if (on) sea.position.y = U.cloudY.value;
    field.update(s, cam, reach, puffN);
  } };
}
