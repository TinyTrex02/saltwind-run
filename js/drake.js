// Marrow and Iven: skin, wing beat, neck and tail follow-through, and the loose end of the scarf.
import { T, U, SUN, clamp, lerp, damp, hook, rep, LAYERS } from './core.js';
const M = {}, TIP = { drake: [5.15, -.33, 1.65], vesper: [5.85, -.21, 3.45] };
export const loadDrake = name => M[name] ||= fetchDrake(name);
async function fetchDrake(name) {
  const [h, b] = await Promise.all([fetch(`assets/${name}.json`).then(r => r.json()), fetch(`assets/${name}.bin`).then(r => r.arrayBuffer())]); const G = new T.BufferGeometry(); const n = h.nv, at = (A, k, w) => new A(b, h[k], n * w);
  const c = at(Uint8Array, 'color', 4), cf = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) cf[i * 3 + k] = (c[i * 4 + k] / 255) ** 2;
  G.setAttribute('position', new T.BufferAttribute(at(Float32Array, 'position', 3), 3)); G.setAttribute('uv', new T.BufferAttribute(at(Float32Array, 'uv', 2), 2)); G.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(at(Int8Array, 'normal', 4), 4), 3, 0, true));
  G.setAttribute('color', new T.BufferAttribute(cf, 3)); G.setAttribute('aM', new T.BufferAttribute(at(Float32Array, 'aM', 4), 4)); G.setAttribute('skinIndex', new T.BufferAttribute(at(Uint8Array, 'skinIndex', 4), 4)); G.setAttribute('skinWeight', new T.BufferAttribute(at(Uint8Array, 'skinWeight', 4), 4, true)); G.setIndex(new T.BufferAttribute(new Uint32Array(b, h.index, h.ni), 1)); return { G, HEAD: h, tip: TIP[name], glow: name === 'vesper' ? [.015, .8] : [.22, 1.25] };
}
function skin(tint, lit, glow) {
  return hook(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 1 }), 'drake', s => {
    s.uniforms.uTint = { value: tint }; s.uniforms.uLit = lit; s.uniforms.uGlow = glow;
    let v = rep(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aM;varying vec4 vM;varying vec3 vP,vRN,r0,r1,r2;varying vec2 vT;');
    v = rep(v, '#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nmat3 rm=mat3(viewMatrix)*mat3(modelMatrix)*mat3(skinMatrix);r0=rm[0];r1=rm[1];r2=rm[2];vM=aM;vP=position;vRN=normal;vT=uv;'); s.vertexShader = v;
    let f = rep(s.fragmentShader, '#include <common>', `#include <common>\n${LAYERS}uniform mat3 uTint;uniform float uLit;uniform vec2 uGlow;varying vec4 vM;varying vec3 vP,vRN,r0,r1,r2;varying vec2 vT;vec3 dN;float rR,thru,lum;
float vein(vec2 p,float w){float n=(ln(p*.9,5.).x-.5)*.5+(lc(p*.35,1.).g-1.)*.22;float a=abs(fract(p.x+n)-.5);return smoothstep(w,0.,abs(a-.25));}`);
    f = rep(f, '#include <map_fragment>', `dN=vec3(0.);thru=0.;lum=0.;rR=vM.z;float ly=floor(vM.x+.5),kd=floor(vM.y+.5);
if(kd<.5){vec3 b=pow(abs(normalize(vRN)),vec3(4.));b/=b.x+b.y+b.z;float k=vM.w;vec2 ux=vP.zy*k,uy=vec2(vP.x,-vP.z)*k,uz=vP.xy*k;if(ly>7.5){ux=vec2(vP.y,-vP.z)*k;uz*=1.;}
vec3 c=lc(ux,ly)*b.x+lc(uy,ly)*b.y+lc(uz,ly)*b.z,x=ln(ux,ly),y=ln(uy,ly),z=ln(uz,ly);diffuseColor.rgb*=ly>7.5?mix(vec3(1.),c,.72)*1.05:mix(vec3(1.),c,.8);
vec2 a=x.xy-.5,d=y.xy-.5,e=z.xy-.5;dN=(ly>7.5?vec3(0.,a.x,-a.y):vec3(0.,a.y,a.x))*b.x+vec3(d.x,0.,-d.y)*b.y+vec3(e.x,e.y,0.)*b.z;dN*=1.7;rR*=mix(.75,1.3,x.z*b.x+y.z*b.y+z.z*b.z);if(ly>7.5&&abs(vP.x)<1.05){float ny=normalize(vRN).y,sz=mix(.09,.05,smoothstep(2.,8.,abs(vP.z)));for(int i=0;i<2;i++){float o=float(i);vec2 g=vec2((fract(vP.z*(1.7+o*.9)+o*.5)-.5)/(1.7+o*.9),(ny-(.12+o*.36))*.33);lum+=smoothstep(sz,sz*.35,length(g*vec2(.7,1.))*(1.+o*.7));}}}
else if(kd<1.5){float u=fract(vT.x),q=vT.y;vec2 w=vec2(u*3.+q*1.2,q*4.);float a=vein(w*.8,.05)*.8+vein(w.yx*vec2(.9,1.1)+3.,.03)*.55;float ed=min(min(u,1.-u)*5.,1.);a*=ed;vec3 lt=lc(vP.xz*.5,6.);vec3 nn=ln(vP.xz*.55,6.);
diffuseColor.rgb*=mix(vec3(1.),lt,.45)*(1.-.5*a);thru=(1.-.75*a)*(.45+.55*ed)*mix(.75,1.2,q);dN=vec3(nn.x-.5,0.,.5-nn.y)*1.1;rR=.5;lum=a*(.22+.5*q)+.5*smoothstep(.86,1.,q)*ed;}
else if(kd<2.5){float x=vT.x*2.-1.,e=1.-abs(x);float bb=sin((vT.y*46.+abs(x)*13.))*.5+.5;float cut=fract(sin(floor(vT.y*13.+abs(x)*4.)*41.3)*91.7);if(e<.1*cut+.02||vT.y>1.-.12*x*x)discard;diffuseColor.rgb*=(.62+.55*bb)*(1.-.35*smoothstep(.09,.0,abs(x)))*(.75+.4*vT.y);thru=.35*vT.y;lum=smoothstep(.55,1.,vT.y)*.4*smoothstep(3.,8.,abs(vP.z-1.));dN=vec3((bb-.5)*.35,0.,0.);}`);
    f = rep(f, '#include <color_fragment>', '#include <color_fragment>\nif(ly>7.5||(kd>.5&&kd<2.5))diffuseColor.rgb=max(uTint*diffuseColor.rgb,vec3(.004));');
    f = rep(f, '#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rR,.06,1.);');
    f = rep(f, '#include <normal_fragment_maps>', 'normal=normalize(normal+mat3(r0,r1,r2)*dN*faceDirection);');
    f = rep(f, '#include <emissivemap_fragment>', `{vec3 sv=(viewMatrix*vec4(uSun,0.)).xyz;float bk=max(0.,-dot(normal,sv));float fw=pow(max(0.,dot(normalize(-vViewPosition),sv)),4.);float pz=mix(-6.,15.,uGlow.y);float pu=uGlow.y>0.?exp(-pow((length(vec2(vP.z,vP.x*.8))*sign(vP.z+.01+abs(vP.x)*9.)-pz)*.42,2.))*3.2:0.;vec3 gc=mix(vec3(.08,.8,1.),vec3(.7,.28,1.),.5+.5*sin(vP.z*.7+vP.x*.5-uT*1.1));totalEmissiveRadiance+=gc*min(lum,1.)*uGlow.x*(.5+.3*sin(uT*2.2-vP.z*.9)+pu);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.35,.8,.45)*uSunC*thru*(bk*1.5+fw*.5+.07)*uLit;}`); s.fragmentShader = f;
  });
}
const E = new T.Euler(0, 0, 0, 'YXZ'), v1 = new T.Vector3(), v2 = new T.Vector3();
export class Drake {
  constructor(scene, model, tint, hero) {
    const { G, HEAD } = model; this.tip = model.tip; this.shine = model.glow;
    this.root = new T.Group(); this.B = {}; const list = HEAD.bones.map(b => { const o = new T.Bone(), p = b.parent < 0 ? [0, 0, 0] : HEAD.bones[b.parent].pos; o.position.set(b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]); this.B[b.name] = o; return o; }); HEAD.bones.forEach((b, i) => { if (b.parent >= 0) list[b.parent].add(list[i]); });
    this.lit = { value: 1 }; this.glow = { value: new T.Vector2(.2, 0) }; this.look = 0; this.lookT = 7; this.mesh = new T.SkinnedMesh(G, skin(new T.Matrix3().set(...(tint || [1, 0, 0, 0, 1, 0, 0, 0, 1])), this.lit, this.glow)); this.mesh.add(list[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new T.Skeleton(list)); this.mesh.frustumCulled = false; this.mesh.castShadow = !!hero; this.mesh.receiveShadow = true; this.root.add(this.mesh); scene.add(this.root);
    this.ph = Math.random() * 6; this.amp = .6; this.tuck = 0; this.t = 0; this.beat = false; this.bend = Array(9).fill(0); this.dip = Array(9).fill(0); this.hit = 0;
    if (hero) { const n = this.sn = 15; this.sp = Array.from({ length: n }, (_, i) => new T.Vector3(0, 0, i * .13)); this.so = this.sp.map(p => p.clone()); const g = this.sg = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 9), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 9).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const I = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } g.setIndex(I);
      this.scarf = new T.Mesh(g, hook(new T.MeshStandardMaterial({ color: 0x118284, roughness: .92, side: T.DoubleSide }), 'plain')); this.scarf.castShadow = this.scarf.receiveShadow = true; this.scarf.frustumCulled = false; scene.add(this.scarf); }
  }
  /** o: turn -1..1, climb -1..1, effort 0..1, tuck 0..1, roll, pitch, yaw, speed */
  pose(dt, o) {
    const B = this.B; this.t += dt; const t = this.t; this.tuck = damp(this.tuck, o.tuck, 5, dt); const glide = .5 + .5 * Math.sin(t * .55 + 1); this.amp = damp(this.amp, clamp(.24 + .3 * glide + o.effort * .62 + Math.max(0, o.climb) * .4) * (1 - this.tuck * .9), 3.5, dt);
    const p0 = this.ph; this.ph += dt * (3.2 + 3.4 * o.effort + 1.1 * Math.max(0, o.climb)); this.beat = Math.floor((p0 - 1.6) / 6.2832) !== Math.floor((this.ph - 1.6) / 6.2832) && this.amp > .3; const b = o.surge > 0 ? 1 - o.surge : 1, fw = o.surge > 0 ? Math.max(0, 1 - Math.abs(b - .07) / .09) : 0, pl = o.surge > 0 ? clamp((b - .1) / .16) * (1 - clamp((b - .5) / .45)) : 0; this.pull = damp(this.pull || 0, pl, 22, dt); this.fw = damp(this.fw || 0, fw, 30, dt); const FW = this.fw, PL = this.pull, a = this.amp * (1 - PL * .85), ph = this.ph, T0 = this.tuck; this.hit = damp(this.hit, 0, 2.5, dt);
    for (const [n, s] of [['L', -1], ['R', 1]]) {
      const wob = (Math.sin(t * 23 + s) * .012 * (o.speed / 60)), h = this.hit * Math.sin(t * 17 + s * 2) * .5, up = Math.max(0, Math.cos(ph)) * a, bk = s * o.turn * -.13;
      B['hum' + n].rotation.set(-.1 * a * Math.cos(ph), s * (-T0 * .6 - up * .12 + FW * .55 - PL * .62), s * (.1 + FW * .4 - PL * .34 + a * .62 * Math.sin(ph) + wob - T0 * .12 + h) + s * bk); B['arm' + n].rotation.set(0, s * (T0 * .45 + up * .22 + PL * .3), s * (-.05 + a * .36 * Math.sin(ph - .75) + wob)); B['hand' + n].rotation.set(0, s * (-T0 * .5 - up * .3 + FW * .2 - PL * .5), s * (-.03 + a * .42 * Math.sin(ph - 1.35)));
      for (let i = 0; i < 4; i++) B['f' + i + n].rotation.set(0, s * (-(T0 + PL * .6) * (3 - i) / 3 * .85 + T0 * i / 3 * .2 - up * (3 - i) * .07), s * (a * .16 * Math.sin(ph - 1.8 - i * .1) + Math.sin(t * 19 + i * 1.7) * .012 + .02));
      B['leg' + n].rotation.set(.06 * Math.sin(ph - 1) * a - T0 * .08, 0, 0); B['shin' + n].rotation.set(.07 * Math.sin(ph - 1.5) * a, 0, 0); B['foot' + n].rotation.set(.15 + .05 * Math.sin(t * 1.7 + s), 0, 0);
    }
    this.bend[0] = damp(this.bend[0], o.turn, 5, dt); this.dip[0] = damp(this.dip[0], o.climb, 5, dt); for (let i = 1; i < 9; i++) { this.bend[i] = damp(this.bend[i], this.bend[i - 1], 11, dt); this.dip[i] = damp(this.dip[i], this.dip[i - 1], 11, dt); }
    const hv = Math.sin(ph - .5) * a * .55; this.lookT -= dt; if (this.lookT < 0) { this.lookT = 9 + Math.random() * 9; if (Math.abs(o.turn) < .2 && !o.surge && o.speed < 66) { this.lookD = 1.5; this.looked = 1; this.lookS = Math.random() < .5 ? -1 : 1; } } this.lookD = Math.max(0, (this.lookD || 0) - dt); this.look = damp(this.look, this.lookD > 0 ? this.lookS : 0, 5, dt); for (let i = 0; i < 5; i++) B['neck' + i].rotation.set(this.dip[0] * .09 + hv * (i < 2 ? -.03 : .028) - T0 * .035, -o.turn * .105 + this.look * .2 + Math.sin(t * .9 + i * .5) * .012, 0); B.head.rotation.set(-this.dip[0] * .1 + T0 * .1 - hv * .03 + PL * .08, -o.turn * .16 + this.look * .75, -o.roll * .45 + this.look * .22); B.jaw.rotation.x = .03 + .05 * o.effort + this.hit * .5 + (this.call || 0) * .45;
    for (let i = 0; i < 8; i++) B['tail' + i].rotation.set(-this.dip[i + 1] * .07 + Math.sin(ph - 1.2 - i * .42) * .045 * a + .008, -this.bend[i + 1] * .085 + Math.sin(t * 1.5 - i * .5) * .022, 0);
    B.chest.position.y = .1 - hv * .1; B.rider.rotation.set(-.05 - T0 * .3 - PL * .3 - o.effort * .04 + hv * .035, -o.turn * .1, o.turn * -.12); B.rhead.rotation.set(T0 * .22 + .05, -o.turn * .28, o.roll * -.25);
    E.set(o.pitch, o.yaw, o.roll); this.root.quaternion.setFromEuler(E);
    if (this.scarf) this.blow(Math.min(dt, .033), o);
  }
  blow(dt, o) {
    const n = this.sn, P = this.sp, O = this.so, t = this.t; this.root.updateMatrixWorld(true); v1.set(.03, 1.86, -1.47).sub(v2.set(0, 1.16, -1.22)); const a = this.B.rider.localToWorld(v1.clone()); if (!this.sa) this.sa = a.clone(); this.sa.copy(a); const back = v2.set(0, .1, 1).applyQuaternion(this.root.quaternion).clone();
    for (let i = 1; i < n; i++) { const p = P[i], q = O[i], k = i / n; const vx = (p.x - q.x) * .93, vy = (p.y - q.y) * .93, vz = (p.z - q.z) * .93; q.copy(p); const w = 46; p.x += vx + dt * dt * (back.x * w + Math.sin(t * 11 - i * .8) * 34 * k); p.y += vy + dt * dt * (back.y * w - 4 + Math.sin(t * 13.7 - i * .95 + 1) * 40 * k); p.z += vz + dt * dt * (back.z * w); }
    P[0].set(0, 0, 0); for (let r = 0; r < 7; r++) for (let i = 1; i < n; i++) { const p = P[i], q = P[i - 1]; v1.copy(p).sub(q); const l = v1.length() || 1, e = (l - .135) / l; if (i === 1) p.addScaledVector(v1, -e); else { p.addScaledVector(v1, -e * .5); q.addScaledVector(v1, e * .5); } P[0].set(0, 0, 0); }
    const A = this.sg.attributes.position, sd = v2.set(1, 0, 0).applyQuaternion(this.root.quaternion); for (let i = 0; i < n; i++) { const p = P[i], w = .07 + .07 * i / n, tw = Math.sin(t * 5 - i * .5) * .6 * i / n; for (let k = -1; k < 2; k++) A.setXYZ(i * 3 + k + 1, a.x + p.x + sd.x * w * k * Math.cos(tw), a.y + p.y + w * k * Math.sin(tw) + (k ? 0 : .02), a.z + p.z + sd.z * w * k * Math.cos(tw)); } A.needsUpdate = true; this.sg.computeVertexNormals();
  }
}
