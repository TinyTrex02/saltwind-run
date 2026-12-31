"""blender -b --python tools/sculpt.py            Marrow, writes assets/drake.*
blender -b --python tools/sculpt.py -- vesper   Vesper, writes assets/vesper.*
Sculpts Marrow (a long-necked, two-legged courier drake with horns and feathers) and Iven (the mail rider).
Vesper is a storm ray drake: wide flat wings, a low arrow head, crescent horns and a tall tail blade. Original designs.
Game space: x right, y up, -z forward. Bones have no rest rotation, only a position."""
import bpy, json, math, os, sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
VES = 'vesper' in sys.argv; NAME = 'vesper' if VES else 'drake'
R = np.random.default_rng(5); TAU = math.tau
CLIFF, LEATHER, CLOTH, SCALE = 0, 6, 7, 8
TRI, MEMB, FEATH, GLOSS = 0, 1, 2, 3
def lin(h):
    c = np.array([h >> 16 & 255, h >> 8 & 255, h & 255]) / 255.
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def cat(P, t):
    """Catmull-Rom through P at parameters t in 0..1"""
    P = np.asarray(P, float); P = P[:, None] if P.ndim == 1 else P; k = len(P); t = np.asarray(t) * (k - 1)
    i = np.clip(t.astype(int), 0, k - 2); f = (t - i)[:, None]; g = lambda j: P[np.clip(j, 0, k - 1)]
    a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
def nz(p, s, seed=0):
    g = np.random.default_rng(seed); o = 0
    for _ in range(7):
        d = g.normal(size=3); d /= np.linalg.norm(d); o = o + np.sin(p @ d * s * g.uniform(.6, 1.7) + g.uniform(0, 6.3))
    return o / 7

# ---------- bones ----------
B = [('root', -1, (0, 0, 0)), ('chest', 0, (0, .1, -.6))]
def bone(n, par, p): B.append((n, [b[0] for b in B].index(par), tuple(float(v) for v in p)))
ID = lambda n: [b[0] for b in B].index(n)
SPINE = np.array([(0, .02, 9.0), (0, -.02, 7.4), (0, -.03, 5.8), (0, .0, 4.3), (0, .04, 3.0), (0, .06, 1.8), (0, .05, .5), (0, .08, -.8), (0, .24, -1.9), (0, .62, -2.8), (0, .98, -3.6), (0, 1.16, -4.4)])
RAD = np.array([(.03, .03), (.075, .085), (.13, .15), (.2, .23), (.3, .34), (.52, .52), (.66, .7), (.76, .84), (.47, .56), (.3, .36), (.235, .275), (.23, .25)])
if VES:
    SPINE = np.array([(0, .06, 9.9), (0, .02, 8.0), (0, -.02, 6.0), (0, .0, 4.3), (0, .04, 3.0), (0, .06, 1.8), (0, .05, .5), (0, .08, -.8), (0, .16, -1.9), (0, .3, -2.6), (0, .44, -3.2), (0, .52, -3.8)])
    RAD = np.array([(.03, .04), (.08, .09), (.15, .16), (.24, .25), (.39, .37), (.6, .54), (.72, .68), (.84, .84), (.68, .68), (.52, .5), (.44, .42), (.4, .36)])
HZ = -4.0 if VES else -4.6
NECK = [(0, .18, -1.9), (0, .27, -2.35), (0, .36, -2.8), (0, .44, -3.2), (0, .5, -3.6)] if VES else [(0, .26, -1.9), (0, .5, -2.5), (0, .78, -3.1), (0, .98, -3.6), (0, 1.12, -4.15)]
for i, p in enumerate(NECK): bone(f'neck{i}', 'chest' if i == 0 else f'neck{i-1}', p)
bone('head', 'neck4', (0, .53, -3.92) if VES else (0, 1.17, -4.55)); bone('jaw', 'head', (0, .44, -4.12) if VES else (0, 1.06, -4.72))
TAIL = [2.1, 3.0, 3.9, 4.8, 5.7, 6.6, 7.5, 8.4]
for i, z in enumerate(TAIL):
    y = np.interp(-z, -SPINE[:, 2], SPINE[:, 1]); bone(f'tail{i}', 'root' if i == 0 else f'tail{i-1}', (0, y, z))
SH, EL, WR = np.array([.62, .5, -.95]), np.array([2.35, .82, -.15]), np.array([4.05, .95, -1.75])
TIP = [np.array(v, float) for v in ([(9.9, .74, 1.7), (8.3, .56, 3.3), (6.1, .44, 4.3), (3.8, .36, 4.5)] if VES else [(9.2, .62, -.1), (8.1, .5, 2.4), (6.15, .42, 3.75), (3.95, .36, 3.9)])]
HIP = np.array([.42, .16, 2.35])
for s, n in ((-1, 'L'), (1, 'R')):
    m = np.array([s, 1, 1])
    bone('hum' + n, 'chest', SH * m); bone('arm' + n, 'hum' + n, EL * m); bone('hand' + n, 'arm' + n, WR * m)
    for i in range(4): bone(f'f{i}{n}', 'hand' + n, WR * m)
    bone('leg' + n, 'root', (s * .48, -.12, 1.55)); bone('shin' + n, 'leg' + n, (s * .7, -.5, 2.35)); bone('foot' + n, 'shin' + n, (s * .6, -.42, 3.25))
bone('rider', 'chest', (0, 1.16, -1.22)); bone('rhead', 'rider', (0, 1.94, -1.62))
NB = len(B)
def W1(n, k): w = np.zeros((k, NB)); w[:, ID(n)] = 1; return w
CH = [('tail7', 8.4)] + [(f'tail{i}', TAIL[i]) for i in range(6, -1, -1)] + [('root', .9), ('chest', -.8)] + [(f'neck{i}', NECK[i][2]) for i in range(5)] + [('head', HZ - .02)]
def spine_w(p):
    z = p[:, 2]; w = np.zeros((len(p), NB)); zs = np.array([c[1] for c in CH]); mids = zs.copy(); mids[:-1] = (zs[:-1] + zs[1:]) / 2; mids[-1] = HZ - .3
    for i, (n, _) in enumerate(CH):   # each bone rules the stretch after its joint
        lo = mids[i]; hi = mids[i - 1] if i else 99
        if i == 0: v = ss(mids[0] - .0, zs[0], z)
        else:
            v = np.interp(z, [mids[i], mids[i - 1]] if i < len(CH) - 1 else [HZ - .4, mids[i - 1]], [1, 0]) if i == len(CH) - 1 else np.maximum(0, 1 - np.abs(z - (mids[i] + mids[i - 1]) / 2) / (mids[i - 1] - mids[i]))
        w[:, ID(n)] = v
    s = w.sum(1, keepdims=True); w /= np.where(s < 1e-4, 1, s); w[s[:, 0] < 1e-4, ID('tail7')] = 1
    w[z < HZ - .15] = 0; w[z < HZ - .15, ID('head')] = 1; return w

# ---------- parts ----------
OUT = dict(p=[], uv=[], c=[], m=[], w=[], f=[], n=[]); NV = 0
def add(p, f, uv=None, col=0xffffff, mat=(SCALE, TRI, .6, 1.), w=None, nor=None):
    """mat: texture layer, kind, roughness, texture tiles per metre"""
    global NV
    p = np.asarray(p, float).reshape(-1, 3); k = len(p); f = np.asarray(f, int).reshape(-1, 3)
    c = np.tile(lin(col), (k, 1)) if isinstance(col, int) else np.asarray(col, float)
    if nor is None:
        key = np.round(p * 1e4).astype(np.int64); _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.reshape(-1)
        fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); A = np.zeros((inv.max() + 1, 3))
        for j in range(3): np.add.at(A, inv[f[:, j]], fn)
        nor = A[inv]
    nor = nor / (np.linalg.norm(nor, axis=1, keepdims=True) + 1e-12)
    for a, b in zip('p uv c m w n'.split(), (p, np.zeros((k, 2)) if uv is None else np.asarray(uv, float).reshape(-1, 2), c, np.tile(np.array(mat, float), (k, 1)), w, nor)): OUT[a].append(b)
    OUT['f'].append(f + NV); NV += k
def gridf(a, b): i = np.arange(a * b).reshape(a, b); return np.stack([i[:-1, :-1], i[1:, :-1], i[:-1, 1:], i[:-1, 1:], i[1:, :-1], i[1:, 1:]], -1).reshape(-1, 3)
def tubeg(path, rad, n=16, S=14, ref=(1, 0, 0), fold=None):
    t = np.linspace(0, 1, n); P = cat(path, t); r = np.asarray(rad, float); r = np.stack([r, r], 1) if r.ndim == 1 else r; r = np.maximum(cat(r, t), .001)
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; ref = np.asarray(ref, float)
    X = ref - T * (T @ ref)[:, None]; X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9; Y = np.cross(T, X); th = np.linspace(0, TAU, S + 1)
    F = np.zeros((n, S + 1)) if fold is None else fold(th[None], t[:, None]) * np.ones((n, S + 1))
    Q = P[:, None] + X[:, None] * ((r[:, :1] * (1 + F)) * np.cos(th))[..., None] + Y[:, None] * ((r[:, 1:] * (1 + F)) * np.sin(th))[..., None]
    Q[0] = P[0]; Q[-1] = P[-1]; uv = np.stack(np.meshgrid(th / TAU, t), -1)
    return Q.reshape(-1, 3), gridf(n, S + 1), uv.reshape(-1, 2)
def ballg(c, r, S=20, n=14):
    v = np.linspace(0, math.pi, n); u = np.linspace(0, TAU, S + 1); U, V = np.meshgrid(u, v); D = np.stack([np.sin(V) * np.cos(U), np.cos(V), np.sin(V) * np.sin(U)], -1)
    return (D * np.asarray(r, float) + np.asarray(c, float)).reshape(-1, 3), gridf(n, S + 1), np.stack([U / TAU, V / math.pi], -1).reshape(-1, 2)
def fuse(parts, vox, smooth=6, faces=None):
    """Union closed shapes into one skin: voxel remesh, relax, thin out."""
    P = []; F = []; k = 0
    for p, f, *_ in parts: P.append(p); F.append(f + k); k += len(p)
    me = bpy.data.meshes.new('m'); me.from_pydata(np.concatenate(P).tolist(), [], np.concatenate(F).tolist()); ob = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = vox
    m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .5
    if faces: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = 1
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); n = len(ev.polygons)
    if faces:
        ob.modifiers['d'].ratio = min(1, faces / (n * 2 if n else 1) * (2 if len(ev.polygons[0].vertices) == 3 else 1)); bpy.context.view_layer.update(); ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    ev.calc_loop_triangles(); p = np.zeros(len(ev.vertices) * 3); ev.vertices.foreach_get('co', p); f = np.zeros(len(ev.loop_triangles) * 3, int); ev.loop_triangles.foreach_get('vertices', f)
    bpy.data.objects.remove(ob); p = p.reshape(-1, 3); f = f.reshape(-1, 3); print('fuse', n, '->', len(f), flush=True); return p, f
def normals(p, f):
    fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); n = np.zeros_like(p)
    for j in range(3): np.add.at(n, f[:, j], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

# ---------- hide colours: copper flanks, teal back, sand belly, broken bars over the spine ----------
TEAL, COPPER, SAND, DARK = lin(0x12504f), lin(0xb0592a), lin(0xdcb98c), lin(0x0b2a30)
if VES: TEAL, COPPER, SAND, DARK = lin(0x0d1016), lin(0x181c26), lin(0x3a4050), lin(0x06070b)
def hide(p, n):
    up = n[:, 1] + nz(p, 2.3, 1) * .28; c = SAND + (COPPER - SAND) * ss(-.75, -.2, up)[:, None]; c = c + (TEAL - c) * ss(.12, .72, up)[:, None]
    bar = ss(.25, .6, np.sin(p[:, 2] * 5.2 + nz(p, 3, 2) * 2.4)) * ss(-.05, .55, up); c = c + (DARK - c) * (bar * .7)[:, None]
    fl = ss(.35, .6, nz(p, 9, 3)) * ss(-.3, .1, up) * ss(.7, .2, up); c = c + (lin(0x39435a if VES else 0xe39a4c) - c) * (fl * (.35 if VES else .5))[:, None]
    return c * (.88 + .2 * nz(p, 5, 4))[:, None]

# ---------- body ----------
body = [tubeg(SPINE, RAD, 110, 36)]
body.append(ballg((0, -.28, -.95), (.5, .62, .95)))                                      # keel
legsW = []
for s in (-1, 1):
    m = np.array([s, 1, 1])
    body += [ballg(np.array([.5, .34, -.75]) * m, (.36, .4, .78)), ballg(np.array([.36, .46, .2]) * m, (.3, .25, .95))]  # flight muscle
    body += [tubeg([SH * m * [.55, .8, 1], SH * m, (SH * .5 + EL * .5) * m + [0, .06, 0], EL * m], [.3, .29, .2, .13], 24, 18)]
    body += [tubeg([EL * m, (EL * .6 + WR * .4) * m + [0, .03, 0], WR * m], [.135, .13, .085], 20, 16), ballg(WR * m, (.12, .1, .13))]
    body += [ballg(np.array([.48, -.12, 1.65]) * m, (.3, .42, .62)), tubeg([(s * .48, -.15, 1.6), (s * .66, -.4, 2.05), (s * .7, -.5, 2.4)], [.36, .27, .15], 16, 16)]
    body += [tubeg([(s * .7, -.5, 2.35), (s * .66, -.45, 2.8), (s * .6, -.42, 3.25)], [.15, .13, .085], 14, 14), tubeg([(s * .6, -.42, 3.2), (s * .58, -.45, 3.45), (s * .57, -.52, 3.62)], [.09, .095, .07], 10, 12)]
    for t in (-1, 0, 1): body.append(tubeg([(s * .57 + t * .05, -.5, 3.55), (s * .57 + t * .12, -.56, 3.78), (s * .57 + t * .14, -.66, 3.95)], [.05, .042, .03], 9, 9))
    if VES: body += [ballg(np.array([.55, -.22, -1.25]) * m, (.3, .4, .42)), tubeg([(s * .55, -.2, -1.3), (s * .74, -.55, -1.02), (s * .78, -.8, -.82)], [.32, .25, .17], 18, 18), tubeg([(s * .78, -.78, -.84), (s * .76, -.96, -1.12), (s * .7, -1.02, -1.42)], [.18, .16, .13], 14, 16), ballg((s * .69, -1.04, -1.55), (.16, .1, .2))] + [tubeg([(s * .69 + t * .09, -1.04, -1.62), (s * .69 + t * .12, -1.05, -1.78), (s * .69 + t * .13, -1.09, -1.88)], [.062, .055, .035], 8, 10) for t in (-1, 0, 1)]
p, f = fuse(body, .034, 8, 60000 if VES else 52000); n = normals(p, f)
# muscle, ribs, throat plates and a spine ridge
rib = np.sin(p[:, 2] * 11) * ss(1.4, .4, np.abs(p[:, 2] - .3)) * ss(.2, .5, np.abs(n[:, 0])) * (np.abs(p[:, 0]) < .95)
plate = np.sin(p[:, 2] * 24) * ss(-.55, -.85, n[:, 1]) * (np.abs(p[:, 0]) < .5)
p = p + n * (rib * .012 + plate * .014 + nz(p, 4, 9) * .016 + nz(p, 13, 8) * .006)[:, None]; n = normals(p, f)
w = spine_w(p)
def segd(p, a, b): d = b - a; t = np.clip((p - a) @ d / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1), t
for s, nm in ((-1, 'L'), (1, 'R')):
    m = np.array([s, 1, 1]); x = p[:, 0] * s
    k = ss(.6, 1.05, x) * (p[:, 2] < 1.0) * (ss(-.45, -.2, p[:, 1]) if VES else 1); e = ss(EL[0] - .3, EL[0] + .3, x); h = ss(WR[0] - .06, WR[0] + .06, x); ww = np.zeros_like(w)
    ww[:, ID('hum' + nm)] = 1 - e; ww[:, ID('arm' + nm)] = e * (1 - h); ww[:, ID('hand' + nm)] = e * h; w = w * (1 - k)[:, None] + ww * k[:, None]
    d, _ = segd(p, np.array([s * .5, -.2, 1.7]), np.array([s * .7, -.5, 2.35])); d2, _ = segd(p, np.array([s * .7, -.5, 2.35]), np.array([s * .57, -.5, 3.9]))
    k = np.maximum(ss(.45, .2, d) * ss(1.2, 1.9, p[:, 2]), ss(.3, .2, d2)) * (x > .22); e = ss(2.2, 2.5, p[:, 2]); h = ss(3.15, 3.35, p[:, 2]); ww = np.zeros_like(w)
    ww[:, ID('leg' + nm)] = 1 - e; ww[:, ID('shin' + nm)] = e * (1 - h); ww[:, ID('foot' + nm)] = e * h; w = w * (1 - k)[:, None] + ww * k[:, None]
if VES:   # the front legs move with the chest, not the neck
    k = (ss(.36, .52, np.abs(p[:, 0])) * ss(-.35, -.6, p[:, 1]) * (p[:, 2] < -.4) * (p[:, 2] > -2.1))[:, None]; w = w * (1 - k) + W1('chest', len(p)) * k
c = hide(p, n); arm = ss(.9, 2.2, np.abs(p[:, 0]))[:, None]; c = c * (1 - arm * .45) + TEAL * arm * .45
add(p, f, col=c, mat=(SCALE, TRI, .62, 1.15), w=w, nor=n); BODY = (p, f)

# ---------- head: narrow, wedge-shaped, with a hooked nose and heavy brows ----------
H = np.array([0, .54, -4.0]) if VES else np.array([0, 1.18, -4.6]); hp = lambda *v: H + np.array(v, float)
if VES:
    hd = [tubeg([hp(0, -.03, .5), hp(0, .03, .12), hp(0, .06, -.25), hp(0, .0, -.62), hp(0, -.07, -.92), hp(0, -.1, -1.08)], [(.38, .34), (.45, .33), (.46, .28), (.36, .2), (.23, .13), (.08, .06)], 44, 32)]
    for s in (-1, 1): hd += [tubeg([hp(s * .34, .2, .2), hp(s * .4, .24, -.12), hp(s * .31, .19, -.48), hp(s * .13, .08, -.86)], [.085, .095, .065, .03], 18, 12), tubeg([hp(s * .36, -.06, .34), hp(s * .52, -.06, .08), hp(s * .44, -.08, -.26)], [.13, .15, .08], 14, 14), ballg(hp(s * .1, -.05, -.98), (.08, .06, .08))]
    p, f = fuse(hd, .014, 6, 17000); n = normals(p, f)
    for s in (-1, 1):
        q = p - hp(s * .42, .09, -.33); p -= n * (np.exp(-(q ** 2 / np.array([.008, .008, .014])).sum(1)) * .06)[:, None]; q = p - hp(s * .1, -.04, -1.06); p -= n * (np.exp(-(q ** 2).sum(1) / .0006) * .035)[:, None]
    p += n * (nz(p, 26, 5) * .005 + np.maximum(0, nz(p, 34, 15)) * .02 * ss(.1, .5, n[:, 1]))[:, None]; n = normals(p, f); w = np.where((p[:, 2] < HZ + .05)[:, None], W1('head', len(p)), spine_w(p)); add(p, f, col=hide(p, n), mat=(SCALE, TRI, .5, 2.1), w=w, nor=n)
    p, f = fuse([tubeg([hp(0, -.2, .12), hp(0, -.23, -.25), hp(0, -.23, -.62), hp(0, -.18, -.98)], [(.39, .12), (.36, .09), (.27, .07), (.08, .04)], 26, 20)], .014, 4, 4000); n = normals(p, f); add(p, f, col=hide(p, n) * .8 + SAND * .1, mat=(SCALE, TRI, .55, 2.1), w=W1('jaw', len(p)), nor=n)
    for s in (-1, 1):
        ec = hp(s * .37, .085, -.34); p, f, u = ballg(ec, (.085, .088, .115), 110, 80); d = (p - ec) / np.array([.085, .088, .115]); d /= np.linalg.norm(d, axis=1, keepdims=True); ax = np.array([s * .85, .1, -.52]); ax /= np.linalg.norm(ax)
        a = np.arccos(np.clip(d @ ax, -1, 1)); e1 = np.cross([0, 1, 0], ax); e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1); eu, ev = d @ e1, d @ e2; th = np.arctan2(ev, eu)
        iris = lin(0x5fb4ff) * (1 - ss(.2, .75, a))[:, None] + lin(0xc8f0ff) * ss(.2, .75, a)[:, None]; iris = iris * (.8 + .25 * np.sin(th * 23 + 3 * np.sin(th * 7)))[:, None] * (1 - .75 * ss(.72, .92, a))[:, None]; pup = ss(1.12, .92, np.sqrt((eu / .2) ** 2 + (ev / .52) ** 2)) * (a < 1.4); c = np.where((a < .92)[:, None], iris, lin(0x05070c)); c = c * (1 - pup)[:, None] + .0015 * pup[:, None]; add(p, f, u, c, (0, GLOSS, .08, 1), W1('head', len(p)))
        for lo in (0, 1):   # heavy lids: the upper one tilts down towards the nose
            U, V = np.meshgrid(np.linspace(-1.75, 1.75, 34), np.linspace(0, 1, 12)); el = (1.15 - V * (.62 - .16 * U)) if not lo else (-1.15 + V * .42); Q = np.stack([s * np.cos(U) * np.cos(el) * .098, np.sin(el) * .102, -.3 * 0 - np.sin(U) * np.cos(el) * .13], -1).reshape(-1, 3) + ec; g = gridf(12, 34); add(Q, g if (s > 0) else g[:, ::-1], None, 0x12151c, (SCALE, TRI, .5, 3), W1('head', len(Q)))
        # crescent horns that sweep out, back and in again, and a short brow spur
        for path, r in (([hp(s * .3, .24, .12), hp(s * .54, .38, .36), hp(s * .62, .4, .85), hp(s * .5, .5, 1.4), hp(s * .24, .56, 1.75)], [(.085, .06), (.09, .05), (.075, .04), (.045, .025), (.003, .003)]), ([hp(s * .44, -.02, .2), hp(s * .64, -.02, .42), hp(s * .68, .04, .74)], [.05, .036, .003])):
            p, f, u = tubeg(path, r, 60, 16, fold=lambda th, t: .04 * np.sin(t * 70) * (1 - t)); g = u[:, 1:]; add(p, f, u, lin(0x0d1018) * (1 - g) + lin(0x8fa6d8) * g ** 2, (LEATHER, TRI, .35, 3), W1('head', len(p)))

else:
    hd = [tubeg([(0, 1.1, -4.2), (0, 1.17, -4.5), (0, 1.2, -4.85), (0, 1.14, -5.25), (0, 1.05, -5.62), (0, .98, -5.76)], [(.23, .25), (.25, .25), (.215, .2), (.135, .125), (.095, .085), (.05, .05)], 40, 26)]
    for s in (-1, 1):
        hd += [tubeg([hp(s * .2, .1, .05), hp(s * .2, .155, -.2), hp(s * .13, .11, -.5), hp(s * .07, .04, -.8)], [.06, .068, .042, .024], 16, 10), ballg(hp(s * .17, -.05, -.06), (.1, .14, .21)), ballg(hp(s * .055, -.05, -1.06), (.04, .034, .07))]
    p, f = fuse(hd, .013, 5, 15000); n = normals(p, f)
    for s in (-1, 1):
        q = p - hp(s * .205, .055, -.27); p -= n * (np.exp(-(q ** 2).sum(1) / .0032) * .045)[:, None]; q = p - hp(s * .075, -.02, -1.09); p -= n * (np.exp(-(q ** 2).sum(1) / .0004) * .03)[:, None]
    p += n * (nz(p, 26, 5) * .006)[:, None]; n = normals(p, f); w = np.where((p[:, 2] < -4.5)[:, None], W1('head', len(p)), spine_w(p)); add(p, f, col=hide(p, n), mat=(SCALE, TRI, .58, 2.1), w=w, nor=n)
    p, f = fuse([tubeg([(0, 1.0, -4.55), (0, .955, -4.9), (0, .925, -5.3), (0, .925, -5.62)], [(.17, .1), (.15, .075), (.085, .05), (.045, .03)], 24, 18)], .014, 4, 4000); n = normals(p, f); add(p, f, col=hide(p, n) * .8 + SAND * .1, mat=(SCALE, TRI, .6, 2.1), w=W1('jaw', len(p)), nor=n)
    for s in (-1, 1):
        p, f, u = ballg(hp(s * .185, .06, -.27), (.047, .05, .06), 22, 16); d = p - hp(s * .185, .06, -.27); d /= np.linalg.norm(d, axis=1, keepdims=True); ax = np.array([s * .86, .12, -.5]); ax /= np.linalg.norm(ax)
        a = np.arccos(np.clip(d @ ax, -1, 1)); slit = np.abs(d[:, 2] - ax[2]) < .13 * np.clip(1 - a / .8, 0, 1); c = np.where((a < .85)[:, None], lin(0xf0a81c) * (1.2 - .5 * a)[:, None], lin(0x120d0a)); c = np.where(slit[:, None], .002, c); add(p, f, u, c, (0, GLOSS, .12, 1), W1('head', len(p)))
        # swept horns, one long and one short pair, with growth rings
        for path, r in (([hp(s * .14, .16, .12), hp(s * .24, .34, .45), hp(s * .34, .4, .95), hp(s * .3, .62, 1.42)], [.078, .064, .04, .004]), ([hp(s * .2, .02, .16), hp(s * .32, .04, .42), hp(s * .38, .14, .72)], [.048, .034, .003])):
            p, f, u = tubeg(path, r, 60, 16, fold=lambda th, t: .07 * np.sin(t * 95) * (1 - t)); g = u[:, 1:]; add(p, f, u, lin(0x2c211b) * (1 - g) + lin(0xc9b08a) * g, (LEATHER, TRI, .5, 3), W1('head', len(p)))
        for i in range(7):   # teeth
            z = -.5 - i * .085; p, f, u = tubeg([hp(s * (.125 - i * .011), -.075, z), hp(s * (.128 - i * .011), -.12, z - .004), hp(s * (.122 - i * .011), -.155 - (i == 5) * .03, z + .008)], [.014, .011, .001], 6, 7); add(p, f, u, 0xe6d8bd, (0, GLOSS, .35, 1), W1('head', len(p)))
for s in (-1, 1):
    for t in (-1, 0, 1):
        a = np.array([s * .57 + t * .14, -.65, 3.93]); p, f, u = tubeg([a, a + [t * .01, -.05, .12], a + [0, -.16, .2]], [.032, .026, .002], 10, 9); add(p, f, u, 0x1d1613, (LEATHER, TRI, .35, 3), W1('foot' + ('L' if s < 0 else 'R'), len(p)))
    a = WR * [s, 1, 1]; p, f, u = tubeg([a, a + [s * .1, .06, -.2], a + [s * .1, -.04, -.42]], [.055, .042, .002], 12, 10); add(p, f, u, 0x1d1613, (LEATHER, TRI, .35, 3), W1('hand' + ('L' if s < 0 else 'R'), len(p)))

if VES:
    for s in (-1, 1):
        for t in (-1, 0, 1):
            a = np.array([s * .69 + t * .13, -1.08, -1.86]); p, f, u = tubeg([a, a + [0, -.04, -.12], a + [0, -.14, -.19]], [.04, .032, .002], 10, 9); add(p, f, u, 0x9a8f7c, (LEATHER, TRI, .35, 3), W1('chest', len(p)))
# ---------- wings ----------
def rib_curve(i, m, t): a = WR * m; b = TIP[i] * m; mid = (a + b) / 2 + np.array([0, .26, 0]) + np.array([0, 0, -.22 if i == 0 else 0]); return cat([a, mid, b], t)
MC0, MC1, MC2 = (lin(0x11141d), lin(0x262c3d), lin(0x07080d)) if VES else (lin(0xa24a22), lin(0xd0843c), lin(0x17484a))
for s, nm in ((-1, 'L'), (1, 'R')):
    m = np.array([s, 1, 1])
    for i in range(4):
        P = rib_curve(i, m, np.linspace(0, 1, 7)); p, f, u = tubeg(P, np.array([.075, .06, .05, .042, .033, .022, .006]) * (1.2 if i == 0 else 1), 34, 10, fold=lambda th, t: .28 * np.exp(-((t - .42) / .025) ** 2) + .25 * np.exp(-((t - .72) / .02) ** 2)); g = u[:, 1:]
        add(p, f, u, TEAL * (1 - g) + lin(0x0a0c16 if VES else 0x3a1f14) * g, (SCALE, TRI, .55, 1.6), W1(f'f{i}{nm}', len(p)))
    nu, nv = 25, 33; U, Vv = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); Uf, Vf = U.reshape(-1), Vv.reshape(-1)
    def memb(P, w, pid):
        p = P.reshape(-1, 3); e = np.clip(np.minimum(Uf, 1 - Uf) * 5, 0, 1); k = nz(p, 1.6, 6) * .5 + .5; c = MC0 * (1 - k)[:, None] + MC1 * k[:, None]; q = ss(.62, 1.0, Vf + nz(p, 3, 7) * .1)[:, None]; c = c * (1 - q * .8) + MC2 * q * .8
        g = gridf(nv, nu); add(p, g if s > 0 else g[:, ::-1], np.stack([Uf + pid, Vf], 1), c, (LEATHER, MEMB, .55, 1.4), w)
    for i in range(3):
        cut = 1 - (.09 if VES else .2) * np.sin(math.pi * Uf) ** .8; a = rib_curve(i, m, Vf * cut); b = rib_curve(i + 1, m, Vf * cut); P = a * (1 - Uf)[:, None] + b * Uf[:, None]; P[:, 1] += np.sin(math.pi * Uf) * Vf * .22
        P += (nz(P, 7, 12) * .018 * np.sin(math.pi * Uf))[:, None] * [0, 1, 0]; w = np.zeros((len(P), NB)); w[:, ID(f'f{i}{nm}')] = 1 - Uf; w[:, ID(f'f{i+1}{nm}')] = Uf; memb(P, w, i)
    top = cat([WR * m, (WR * .5 + EL * .5) * m, EL * m, (EL * .5 + SH * .5) * m, SH * m * [.8, 1, 1]], Uf); hipc = cat([SH * m * [.75, .95, 1], np.array([.52, .52, .6]) * m, HIP * m], Vf); f4 = rib_curve(3, m, Vf)
    bot = TIP[3] * m * (1 - Uf)[:, None] + HIP * m * Uf[:, None]; bot[:, 2] -= np.sin(math.pi * Uf) * 1.0
    P = (top * (1 - Vf)[:, None] + bot * Vf[:, None]) + (f4 * (1 - Uf)[:, None] + hipc * Uf[:, None]) - ((WR * m * (1 - Uf)[:, None] + SH * m * [.8, 1, 1] * Uf[:, None]) * (1 - Vf)[:, None] + (TIP[3] * m * (1 - Uf)[:, None] + HIP * m * Uf[:, None]) * Vf[:, None])
    P[:, 1] += np.sin(math.pi * Uf) * np.sin(math.pi * Vf) * .2; w = np.zeros((len(P), NB)); av = 1 - Vf; fo = ss(.62, .38, Uf); near = ss(.8, 1, Uf)
    w[:, ID('arm' + nm)] = av * fo * (1 - near); w[:, ID('hum' + nm)] = av * (1 - fo) * (1 - near) + (1 - av) * .5 * Uf * (1 - near); w[:, ID(f'f3{nm}')] = (1 - av) * (1 - Uf) * (1 - near); w[:, ID('chest')] = near * (1 - Vf); w[:, ID('root')] = near * Vf + (1 - av) * .5 * Uf * (1 - near); memb(P, w / w.sum(1, keepdims=True), 3)
    # strip ahead of the elbow
    a = cat([SH * m, EL * m, WR * m], Uf); b = cat([(SH + [0, 0, -.25]) * m, ((SH + WR) / 2 + [0, .05, -.18]) * m, WR * m], Uf); P = a * (1 - Vf)[:, None] + b * Vf[:, None]; w = np.zeros((len(P), NB)); e = ss(.3, .7, Uf); w[:, ID('hum' + nm)] = 1 - e; w[:, ID('arm' + nm)] = e; memb(P, w, 4)

# ---------- feathers: crest, nape and a fan at the end of the tail ----------
def feather(root, d, up, L, W, c0, c1, w, curl=.15, twist=0.):
    d = np.asarray(d, float); d /= np.linalg.norm(d); up = np.asarray(up, float); sd = np.cross(d, up); sd /= np.linalg.norm(sd) + 1e-9; up = np.cross(sd, d); sd = sd * math.cos(twist) + up * math.sin(twist)
    a, b = 9, 5; V, U = np.meshgrid(np.linspace(0, 1, a), np.linspace(-1, 1, b), indexing='ij'); wd = W * (np.sin(np.clip(V, 0, 1) ** .7 * math.pi * .93) ** .7 * .92 + .08)
    P = np.asarray(root) + d * (V * L)[..., None] + sd * (U * wd / 2)[..., None] + up * (curl * L * V ** 2 - np.abs(U) * W * .13)[..., None]; g = V.reshape(-1, 1)
    add(P.reshape(-1, 3), gridf(a, b), np.stack([(U + 1) / 2, V], -1), (c0 * (1 - g) + c1 * g) * R.uniform(.75, 1.2), (CLOTH, FEATH, .7, 1), w(P.reshape(-1, 3)) if callable(w) else W1(w, a * b))
if VES:
    def blade(P, Z, H0, wn, c0, c1):   # upright fin: base line P, heights H0, swept back
        k, m2 = len(P), 9; V = np.linspace(0, 1, m2)[None, :, None]; P = np.asarray(P, float)[:, None]; sw = np.asarray(Z, float)[:, None, None]; h = np.asarray(H0, float)[:, None, None]; tk = .035 * (1 - V) * np.minimum(1, h * 3)
        for sd in (-1, 1):
            Q = P + np.concatenate([sd * tk, h * V, sw * V ** 1.4], 2); g = gridf(k, m2); q = Q.reshape(-1, 3); g1 = np.tile(np.linspace(0, 1, m2), k)[:, None]; add(q, g if sd > 0 else g[:, ::-1], None, c0 * (1 - g1) + c1 * g1, (SCALE, TRI, .5, 1.6), wn(q) if callable(wn) else W1(wn, len(q)))
    t = np.linspace(0, 1, 40); zt = 7.9 + 2.0 * t; blade([(0, .06, z) for z in zt], 1.5 * np.sin(math.pi * t ** .8) ** .8 + .3 * t, 1.55 * np.sin(math.pi * np.clip(t * .97 + .02, 0, 1) ** 1.25) ** .9 + .001, spine_w, TEAL, lin(0x33415f)); blade([(0, .02, z) for z in zt], .9 * np.sin(math.pi * t) + .2 * t, -.62 * np.sin(math.pi * np.clip(t * .97 + .02, 0, 1)) - .001, spine_w, TEAL, lin(0x2b3650))
    zt = np.concatenate([np.linspace(-3.5, -1.95, 60), np.linspace(.2, 7.4, 220)]); yt = np.interp(-zt, -SPINE[:, 2], SPINE[:, 1]) + np.interp(-zt, -SPINE[:, 2], RAD[:, 1]) * .93   # low saw ridge down the back, open under the saddle
    for q in (slice(0, 60), slice(60, 280)):
        z = zt[q]; saw = (z * 2.2) % 1; blade(np.stack([z * 0, yt[q], z], 1), .1 * np.ones(len(z)), (.05 + .13 * (1 - saw)) * np.minimum(1, np.minimum(z - z[0], z[-1] - z) * 2.5) + .001, spine_w, DARK, lin(0x252d40))
else:
    FT, FC, FG = lin(0x0f6a68), lin(0xc4662a), lin(0xe8b45a)
    for i in range(120):   # crest fans up and back from the skull
        a = R.uniform(-1.25, 1.25); r = R.uniform(0, 1); feather(hp(math.sin(a) * .19, .1 + math.cos(a) * .12, .1 + r * .28), (math.sin(a) * .55, .32 + .4 * math.cos(a), 1.), (0, 1, -.2), R.uniform(.3, .62) * (1.15 - .35 * abs(a)), .085, FT, FC if r > .4 else FG, 'head', .14, R.uniform(-.4, .4))
    for i in range(230):   # nape down to the saddle
        t = R.uniform(0, 1); z = -4.35 + t * 2.15; a = R.normal() * .42; q = np.interp(z, SPINE[::-1, 2], np.arange(len(SPINE))); y = np.interp(q, range(len(SPINE)), SPINE[::-1, 1]); rx = np.interp(q, range(len(SPINE)), RAD[::-1, 0]); ry = np.interp(q, range(len(SPINE)), RAD[::-1, 1])
        feather((math.sin(a) * rx * .94, y + math.cos(a) * ry * .94, z), (math.sin(a) * .4, .1 + .32 * (1 - t), 1.), (math.sin(a), math.cos(a), 0), R.uniform(.24, .46), .09, FT * .8, FT if R.random() < .6 else FC, spine_w, .1, R.uniform(-.5, .5))
    for i in range(46):
        a = (i % 23 / 22 * 2 - 1); r = i // 23; z = 8.15 + (1 - abs(a)) * .55 - r * .35; feather((a * .06, .03 + r * .03, z), (a * 1.15, .02, 1.05), (0, 1, 0), (1.55 - .55 * abs(a)) * (1 - .3 * r), .25, FT, FC if (i % 2) else FG, 'tail7', .05, R.uniform(-.1, .1))

# ---------- saddle and mailbags ----------
LB, LD = 0x6b3f22, 0x3a2216; LM = (LEATHER, TRI, .75, 2.2); CM = (CLOTH, TRI, .95, 2.6)
def soft(parts, vox, col, mat, wn, faces=None, amp=.008, fr=22, sm=4):
    p, f = fuse(parts, vox, sm, faces); n = normals(p, f); p = p + n * (nz(p, fr, 21) * amp)[:, None]; n = normals(p, f); add(p, f, col=col, mat=mat, w=wn(p) if callable(wn) else W1(wn, len(p)), nor=n); return p, f
soft([ballg((0, .93, -1.12), (.43, .17, .52), 28, 16), ballg((0, 1.06, -.74), (.3, .13, .13)), ballg((0, 1.08, -1.56), (.13, .17, .1))], .02, LB, LM, 'chest', 9000)
for s in (-1, 1):
    soft([ballg((s * .72, .62, -.35), (.17, .27, .36), 26, 18), ballg((s * .77, .74, -.35), (.15, .13, .38), 24, 14)], .018, LB, LM, 'chest', 6000, .012, 14)
    p, f, u = tubeg([(s * .9, .84, -.35), (s * .93, .68, -.35), (s * .9, .5, -.35)], [(.05, .012)] * 3, 10, 10, ref=(0, 0, 1)); add(p, f, u, LD, LM, W1('chest', len(p))); p, f, u = ballg((s * .945, .62, -.35), (.02, .04, .04), 12, 8); add(p, f, u, 0xb98a3c, (0, GLOSS, .3, 1), W1('chest', len(p)))
    p, f, u = tubeg([(s * .05, 1.1, -1.58), (s * .16, 1.26, -1.72), (s * .2, 1.3, -1.9)], [.028, .026, .03], 12, 10); add(p, f, u, LD, LM, W1('chest', len(p)))
soft([tubeg([(-.36, 1.12, -.52), (0, 1.16, -.52), (.36, 1.12, -.52)], [.13, .14, .13], 20, 20)], .018, 0x9a8f78, CM, 'chest', 4000, .012, 18)
for z, r in (((-.25, 1.), (-1.86, 1.)) if VES else ((-.72, 1.0), (-1.5, .93))):   # girth straps follow the sculpted body
    T = BVHTree.FromPolygons(BODY[0].tolist(), BODY[1].tolist()); Q = []
    for a in np.linspace(0, TAU, 49):
        d = Vector((math.sin(a), math.cos(a), 0)); h = T.ray_cast(Vector((0, .12, z)) + d * 2.2, -d); r = (h[0] - Vector((0, .12, z))).length if h[0] else .8; Q.append((r, a))
    Q = [(min(r, 1.0), a) for r, a in Q]; p, f, u = tubeg([(math.sin(a) * (r + .015), .12 + math.cos(a) * (r + .015), z) for r, a in Q], [(.055, .016)] * 49, 98, 10, ref=(0, 0, 1)); add(p, f, u, LD, LM, W1('chest', len(p)))

if VES:   # worn breast collar, rings and flank ropes
    T = BVHTree.FromPolygons(BODY[0].tolist(), BODY[1].tolist())
    def onskin(o, d): h = T.ray_cast(Vector(o), Vector(d)); return np.array(h[0]) + np.array(h[1]) * .025 if h[0] else np.array(o)
    for s in (-1, 1):
        for y0, y1, r in ((.5, .12, .02), (-.02, -.02, .018)):
            P = [onskin((s * 2, y0 + (y1 - y0) * t, -1.86 + 1.61 * t), (-s, 0, 0)) for t in np.linspace(0, 1, 9)]; P = [q for q in P if abs(q[0]) < 1.05]; p, f, u = tubeg(P, [r] * len(P), 60, 8, fold=lambda th, t: .18 * np.sin(th * 2 + t * 260)); add(p, f, u, 0x9a6a38, (CLOTH, TRI, .9, 6), W1('chest', len(p)))
        c = onskin((s * 2, .5, -1.86), (-s, 0, 0)); P = [c + np.array([s * .02, math.sin(a) * .09, math.cos(a) * .09]) for a in np.linspace(0, TAU, 25)]; p, f, u = tubeg(P, [.017] * 25, 50, 8); add(p, f, u, 0x8d939c, (0, GLOSS, .25, 1), W1('chest', len(p)))
# ---------- Iven ----------
OC, SK = 0xb5772a, 0xb98260
def rw(p): k = ss(1.2, 1.5, p[:, 1]) * ss(-2.0, -1.72, p[:, 2]); w = np.zeros((len(p), NB)); w[:, ID('rider')] = k; w[:, ID('chest')] = 1 - k; return w
coat = [tubeg([(0, 1.1, -1.12), (0, 1.27, -1.2), (0, 1.5, -1.34), (0, 1.7, -1.49), (0, 1.81, -1.57)], [(.2, .17), (.19, .15), (.205, .145), (.21, .135), (.09, .09)], 30, 28)]
for s in (-1, 1): coat += [ballg((s * .19, 1.71, -1.5), (.09, .085, .09)), tubeg([(s * .19, 1.72, -1.5), (s * .33, 1.53, -1.53), (s * .31, 1.4, -1.66), (s * .23, 1.34, -1.83)], [.085, .076, .07, .058], 24, 18)]
p, f = fuse(coat, .0125, 5, 16000); n = normals(p, f); fold = 1 - np.abs(np.sin(p[:, 1] * 26 + p[:, 0] * 9 + nz(p, 6, 31) * 3.2)) ** .6; p += n * ((fold - .4) * .013 + nz(p, 11, 32) * .008)[:, None]; n = normals(p, f); add(p, f, col=lin(OC) * (.75 + .5 * fold)[:, None], mat=CM, w=rw(p), nor=n)
U, V = np.meshgrid(np.linspace(-1, 1, 41), np.linspace(0, 1, 18)); a = U * 1.9; fl = 1 + .06 * np.sin(U * 17) * V   # split coat skirt spread over the saddle
for s in (-1, 1):
    k = (U[0] * s > .03); u, v, aa, ff = U[:, k], V[:, k], a[:, k], fl[:, k]; P = np.stack([np.sin(aa) * (.19 + .3 * v) * ff, 1.24 - v * (.14 + .2 * np.abs(np.sin(aa))) + .012 * np.sin(u * 23) * v, -1.2 + np.cos(aa) * (.15 + .42 * v) * ff], -1); g = gridf(*P.shape[:2]); add(P.reshape(-1, 3), g, None, lin(OC) * (.75 + .3 * np.sin(u * 17).reshape(-1, 1) ** 2), CM, rw(P.reshape(-1, 3)))
p, f, u = tubeg([(0, 1.25, -1.185), (0, 1.31, -1.225)], [(.215, .175)] * 2, 6, 30); add(p, f, u, LD, LM, W1('rider', len(p)))
for s in (-1, 1):
    soft([tubeg([(s * .1, 1.18, -1.2), (s * .34, 1.16, -1.42), (s * .52, 1.08, -1.62)], [.12, .11, .085], 18, 18), tubeg([(s * .52, 1.08, -1.62), (s * .63, .9, -1.46), (s * .68, .72, -1.3)], [.088, .08, .06], 16, 16)], .014, 0x3d4238, CM, 'chest', 5000, .012, 24)
    soft([tubeg([(s * .61, .93, -1.49), (s * .69, .7, -1.29), (s * .7, .6, -1.22)], [.088, .076, .07], 14, 16), ballg((s * .72, .58, -1.33), (.055, .055, .15))], .013, 0x4a2c1a, LM, 'chest', 3500, .006, 30)
    soft([ballg((s * .215, 1.325, -1.88), (.05, .052, .065)), tubeg([(s * .25, 1.36, -1.76), (s * .225, 1.33, -1.86)], [.058, .05], 8, 14)] + [tubeg([(s * .2 + t * .024 - .036, 1.36, -1.92), (s * .2 + t * .024 - .036, 1.33, -1.95), (s * .2 + t * .024 - .036, 1.29, -1.92)], [.015, .015, .013], 7, 8) for t in range(4)], .008, 0x5a3520, LM, 'chest', 3000, .003, 40, 3)
p, f = fuse([tubeg([(0, 1.78, -1.55), (0, 1.9, -1.62)], [.06, .055], 8, 14), ballg((0, 1.99, -1.67), (.083, .115, .1), 26, 18), ballg((0, 1.965, -1.77), (.016, .024, .024)), ballg((0, 1.91, -1.725), (.045, .035, .045))], .009, 3, 5000); add(p, f, col=SK, mat=(LEATHER, TRI, .8, 5), w=W1('rhead', len(p)), nor=normals(p, f))
soft([ballg((0, 2.02, -1.655), (.1, .108, .118), 28, 20), tubeg([(-.098, 1.93, -1.655), (-.09, 1.88, -1.66), (-.07, 1.84, -1.68)], [(.03, .05), (.026, .045), (.012, .02)], 9, 12), tubeg([(.098, 1.93, -1.655), (.09, 1.88, -1.66), (.07, 1.84, -1.68)], [(.03, .05), (.026, .045), (.012, .02)], 9, 12), ballg((0, 1.93, -1.6), (.082, .07, .075))], .009, 0x4f2d1a, LM, 'rhead', 7000, .003, 40, 3)
P = [(math.sin(a) * .108, 2.03 + .012 * math.cos(a), -1.658 + math.cos(a) * .124) for a in np.linspace(0, TAU, 25)]; p, f, u = tubeg(P, [(.018, .008)] * 25, 50, 8, ref=(0, 1, 0)); add(p, f, u, 0x1b1512, LM, W1('rhead', len(p)))
for s in (-1, 1):
    p, f, u = ballg((s * .04, 2.0, -1.768), (.034, .03, .02), 16, 10); add(p, f, u, 0xb98a3c, (0, GLOSS, .3, 1), W1('rhead', len(p))); p, f, u = ballg((s * .04, 2.0, -1.775), (.027, .024, .018), 16, 10); add(p, f, u, 0x12262a, (0, GLOSS, .06, 1), W1('rhead', len(p)))
for y, r, h in ((1.8, .105, .04), (1.845, .092, .036)):   # scarf wrap; the loose end is simulated in the game
    P = [(math.sin(a) * r, y + .012 * math.sin(a * 2 + y * 50), -1.585 + math.cos(a) * r * 1.05) for a in np.linspace(0, TAU, 21)]; p, f, u = tubeg(P, [(h, .03)] * 21, 60, 14, ref=(0, 1, 0), fold=lambda th, t: .16 * np.sin(th * 3 + t * 31)); add(p, f, u, lin(0x0f7f80) * (.75 + .4 * np.sin(u[:, :1] * 40) ** 2), CM, W1('rider', len(p)))

# ---------- bake ambient shading, write ----------
D = {k: np.concatenate(v) for k, v in OUT.items()}; p, n, f, m = D['p'], D['n'], D['f'], D['m']; solid = m[f[:, 0], 1] != MEMB; T = BVHTree.FromPolygons(p.tolist(), f[solid].tolist()); dirs = R.normal(size=(22, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True); ao = np.zeros(len(p))
for i in range(len(p)):
    if m[i, 1] in (MEMB, GLOSS): continue
    a = 0; q = Vector(p[i] + n[i] * .008)
    for d in dirs:
        d = d if d @ n[i] > 0 else -d; h = T.ray_cast(q, Vector(d), .45)
        if h[0] is not None: a += 1 - h[3] / .45
    ao[i] = a / len(dirs)
D['c'] = np.clip(D['c'], 0, 1) * (1 - .8 * np.clip(ao * 1.25, 0, .95))[:, None]
o = np.argsort(-D['w'], 1)[:, :4]; wv = np.take_along_axis(D['w'], o, 1); wv /= wv.sum(1, keepdims=True); wq = np.round(wv * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
bufs = [('position', p.astype('<f4')), ('normal', np.round(np.c_[n, np.zeros(len(n))] * 127).astype('i1')), ('uv', D['uv'].astype('<f4')), ('color', np.round(np.sqrt(np.c_[D['c'], np.ones(len(p))]) * 255).astype('u1')), ('aM', m.astype('<f4')), ('skinIndex', o.astype('u1')), ('skinWeight', wq.astype('u1')), ('index', f.astype('<u4'))]
os.makedirs('assets', exist_ok=True); head = dict(nv=len(p), ni=f.size, bones=[dict(name=a, parent=b, pos=c) for a, b, c in B]); off = 0
with open(f'assets/{NAME}.bin', 'wb') as fh:
    for k, b in bufs: head[k] = off; fh.write(b.tobytes()); off += b.nbytes
json.dump(head, open(f'assets/{NAME}.json', 'w')); print('DONE verts', len(p), 'tris', len(f), 'MB', round(off / 1e6, 1), 'bones', NB)

# quick look, for checking the sculpt only: add the word preview to the command
if 'preview' not in sys.argv: sys.exit()
me = bpy.data.meshes.new('all'); me.from_pydata(p.tolist(), [], f.tolist()); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[D['c'], np.ones(len(p))].astype('f4').reshape(-1)); me.shade_smooth()
for x in list(bpy.data.objects): bpy.data.objects.remove(x)
ob = bpy.data.objects.new('all', me); bpy.context.collection.objects.link(ob); mt = bpy.data.materials.new('m'); mt.use_nodes = True; nt = mt.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; bs = [x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'][0]; nt.links.new(a.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .6; me.materials.append(mt)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.render.resolution_x = 900; sc.render.resolution_y = 600; wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.5, .6, .75, 1)
su = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); su.data.energy = 3.5; bpy.context.collection.objects.link(su); su.rotation_mode = 'QUATERNION'; su.rotation_quaternion = Vector((.6, -.75, .5)).to_track_quat('-Z', 'Y'); ca = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(ca); sc.camera = ca
from mathutils import Matrix
for nm, e, t, ln in (('back', (0, 3.6, 9.5 + 4), (0, .6, 0), 32), ('side', (-9, 3, -6), (0, .5, -1), 32), ('head', (-2.6, 1.4 if VES else 1.9, HZ - 2.4), (0, .5 if VES else 1.2, HZ), 45), ('rider', (-1.6, 2.7, .9), (0, 1.45, -1.4), 38)):
    e, t = Vector(e), Vector(t); z = (e - t).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); ca.matrix_world = Matrix(((x.x, y.x, z.x, e.x), (x.y, y.y, z.y, e.y), (x.z, y.z, z.z, e.z), (0, 0, 0, 1))); ca.data.lens = ln; sc.render.filepath = os.path.abspath(f'raw/pv_{NAME}_{nm}.png'); bpy.ops.render.render(write_still=True)
