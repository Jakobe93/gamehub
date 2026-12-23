# Builds the curler for Curling in Blender: sculpted from smooth rounded shapes, rigged, animated and exported.
#   python3 tools/blender/curler.py assets/curling/curler.glb        (needs: pip install bpy scikit-image)
# Metres, z up, facing +y (down the sheet). x to the right. The stone being thrown or swept is at the origin.
import sys, math, numpy as np, bpy, bmesh
from skimage import measure
from mathutils import Matrix, Vector, Quaternion, Euler
OUT = sys.argv[1] if len(sys.argv) > 1 else 'curler.glb'; V = lambda *a: np.array(a, float)

# ---------- the skeleton at rest ----------
J = dict(hips=V(0, 0, .95), spine=V(0, .005, 1.08), chest=V(0, 0, 1.25), neck=V(0, -.015, 1.475), head=V(0, .005, 1.555), top=V(0, .005, 1.78))
for s, n in ((1, 'R'), (-1, 'L')):
    J.update({'sh' + n: V(.185 * s, -.01, 1.425), 'el' + n: V(.345 * s, -.03, 1.18), 'wr' + n: V(.485 * s, .02, .965), 'ha' + n: V(.545 * s, .045, .87), 'hp' + n: V(.095 * s, 0, .925), 'kn' + n: V(.115 * s, .02, .505), 'an' + n: V(.12 * s, -.025, .095), 'to' + n: V(.135 * s, .13, .035)})
BONES = [('hips', None, 'hips', 'spine'), ('spine', 'hips', 'spine', 'chest'), ('chest', 'spine', 'chest', 'neck'), ('neck', 'chest', 'neck', 'head'), ('head', 'neck', 'head', 'top')]
for n in 'RL': BONES += [('upper' + n, 'chest', 'sh' + n, 'el' + n), ('fore' + n, 'upper' + n, 'el' + n, 'wr' + n), ('hand' + n, 'fore' + n, 'wr' + n, 'ha' + n), ('thigh' + n, 'hips', 'hp' + n, 'kn' + n), ('shin' + n, 'thigh' + n, 'kn' + n, 'an' + n), ('foot' + n, 'shin' + n, 'an' + n, 'to' + n)]

# ---------- sculpting: smooth distance fields ----------
def cone(P, a, b, r1, r2, sq=(1, 1, 1)):   # a rounded limb from a to b, squashed by sq
    S = 1 / np.array(sq); p, a, b = P * S, a * S, b * S; ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return (np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (r1 + (r2 - r1) * t)) * min(sq)
ball = lambda P, c, r, sq=(1, 1, 1): (np.linalg.norm((P - c) / np.array(sq), axis=-1) - r) * min(sq)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def join(L, k): d = L[0]; [d := smin(d, x, k) for x in L[1:]]; return d
def grid(f, lo, hi, h):
    ax = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = f(G); v, t, _, _ = measure.marching_cubes(D, 0, spacing=(h, h, h)); return v + np.array(lo), t[:, ::-1]
def folds(P, c, r, amp, freq, d):   # creases in cloth, strongest near a joint
    q = P - c; w = np.exp(-(np.linalg.norm(q, axis=-1) / r) ** 2); return amp * w * np.sin(q @ np.array(d) * freq + 2.2 * np.sin(q[..., 0] * 23 + q[..., 1] * 17))
def jacket(P):
    b = [cone(P, V(0, .0, .93), V(0, .0, 1.12), .158, .152, (1, .74, 1)), cone(P, V(0, .0, 1.12), V(0, .0, 1.33), .152, .172, (1, .74, 1)), cone(P, V(-.12, -.012, 1.405), V(.12, -.012, 1.405), .088, .088, (1, .95, 1)), cone(P, V(0, -.012, 1.42), V(0, -.008, 1.505), .088, .07)]
    for n, s in (('R', 1), ('L', -1)): b += [cone(P, J['sh' + n], J['el' + n], .083, .064), cone(P, J['el' + n], J['wr' + n], .064, .049)]
    d = join(b, .045)
    for n in 'RL': d += folds(P, J['el' + n], .11, .0055, 95, (0, .25, 1)) + folds(P, J['sh' + n] - V(0, 0, .09), .08, .004, 80, (.6, 0, 1))
    d += folds(P, V(0, .05, 1.02), .17, .005, 62, (.15, 0, 1)) - .0045 * np.exp(-((P[..., 2] - .925) / .02) ** 2)
    d = np.maximum(d, .905 - P[..., 2]); d = np.maximum(d, P[..., 2] - 1.53)          # hem and collar
    for n, s in (('R', 1), ('L', -1)): ax = (J['wr' + n] - J['el' + n]) / np.linalg.norm(J['wr' + n] - J['el' + n]); d = np.maximum(d, ((P - J['wr' + n]) @ ax) + .012 - 5 * np.maximum(0, .3 - np.abs(P[..., 0])))
    return d + .0035 * np.exp(-(P[..., 0] / .0045) ** 2) * (P[..., 1] > 0)             # the zip
def trousers(P):
    b = [cone(P, V(-.05, -.012, .93), V(.05, -.012, .93), .142, .142, (1, .8, .95))]
    for n in 'RL': b += [cone(P, J['hp' + n] - V(0, .012, .02), J['kn' + n], .104, .07), cone(P, J['kn' + n], J['an' + n] + V(0, 0, .03), .07, .058), ball(P, J['hp' + n] + V(0, -.055, -.02), .1)]
    d = join(b, .035)
    for n in 'RL': d += folds(P, J['kn' + n], .13, .006, 78, (0, .3, 1)) + folds(P, J['an' + n] + V(0, 0, .08), .07, .006, 105, (0, .15, 1))
    return np.maximum(np.maximum(d, .075 - P[..., 2]), P[..., 2] - 1.0)
def head(P):
    c = J['head']; b = [ball(P, c + V(0, .0, .105), .098, (.86, 1.03, 1.08)), cone(P, c + V(0, .038, .03), c + V(0, .06, .02), .056, .042), cone(P, c + V(0, .068, .012), c + V(0, .07, .012), .026, .026), cone(P, c + V(0, .087, .088), c + V(0, .113, .062), .009, .0145), cone(P, J['neck'] - V(0, 0, .03), c + V(0, -.01, .05), .058, .055)]
    for s in (1, -1): b += [ball(P, c + V(.085 * s, -.005, .075), .021, (.42, .9, 1.35)), ball(P, c + V(.045 * s, .062, .055), .026)]
    d = join(b, .022)
    for s in (1, -1): d = np.maximum(d, -smin(ball(P, c + V(.034 * s, .102, .092), .0135), ball(P, c + V(.034 * s, .106, .09), .0125), .01) + 0)
    return smin(d, cone(P, c + V(-.018, .1, .028), c + V(.018, .1, .028), .0062, .0062, (1, 1, .8)), .006)
def hair(P): c = J['head']; return np.maximum(ball(P, c + V(0, -.012, .098), .102, (.9, 1.02, 1.08)), np.maximum(P[..., 1] - (c[1] + .03), (c[2] + .035) - P[..., 2]))
def toque(P):
    c = J['head']; z = P[..., 2] - c[2]; rib = .0016 * np.sin(np.arctan2(P[..., 1] - c[1], P[..., 0]) * 46); d = np.maximum(ball(P, c + V(0, -.002, .122), .106, (.9, 1.05, 1.1)), .118 - z + (P[..., 1] - c[1]) * -.12)
    band = np.maximum(ball(P, c + V(0, -.002, .118), .113, (.9, 1.05, 1.1)), np.abs(z - .135 - (P[..., 1] - c[1]) * .12) - .021); return smin(d + rib, band + rib, .008)
pom = lambda P: ball(P, J['head'] + V(0, -.004, .262), .036) + .0035 * np.sin(P[..., 0] * 260) * np.sin(P[..., 1] * 260) * np.sin(P[..., 2] * 260)
def glove(n, s):
    w, h = J['wr' + n], J['ha' + n]; ax = (h - w) / np.linalg.norm(h - w); side = np.cross(ax, V(0, 1, 0)); side /= np.linalg.norm(side); fr = np.cross(side, ax)
    def f(P):   # a hand closed around a shaft
        b = [cone(P, w - ax * .03, w + ax * .02, .047, .04), cone(P, w + ax * .02, w + ax * .075, .038, .04, (1, 1, 1))]
        for i in range(4): k = w + ax * .092 + fr * (.033 - .021 * i); a = k + side * .018 * s; m = k + ax * .03 - side * .004 * s; e = k + ax * .012 - side * .036 * s; b += [cone(P, a, m, .0135, .0135), cone(P, m, e, .0132, .012)]
        b += [cone(P, w + ax * .035 + fr * .034, w + ax * .07 + fr * .05 - side * .024 * s, .016, .0135)]; return join(b, .011)
    return f
def shoe(n, s):
    a, t = J['an' + n], J['to' + n]
    def f(P): d = join([cone(P, V(a[0], a[1] - .035, .05), V(t[0], t[1] - .01, .043), .046, .038, (1, 1, 1)), cone(P, V(a[0], a[1] - .02, .06), a + V(0, -.005, .035), .05, .048), ball(P, V(t[0], t[1] + .0, .04), .043, (1, 1.15, .8))], .03); return np.maximum(d, .012 - P[..., 2])
    def sole(P): return np.maximum(join([cone(P, V(a[0], a[1] - .035, .02), V(t[0], t[1] + .0, .02), .05, .047)], .01), np.abs(P[..., 2] - .009) - .0095)
    return f, sole

def mat(name, rgb, rough=.75, metal=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*[c ** 2.2 for c in rgb], 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; return m
bpy.ops.wm.read_factory_settings(use_empty=True); MAT = {k: mat(k, *v) for k, v in dict(team=((.85, .17, .21), .62), trim=((.95, .96, .97), .62), dark=((.09, .1, .13), .7), grey=((.3, .33, .38), .7), skin=((.87, .66, .54), .55), hair=((.24, .15, .1), .8), glove=((.13, .14, .17), .6), eye=((.96, .96, .95), .25), iris=((.12, .2, .3), .2)).items()}; MI = list(MAT)
parts = []
def part(name, f, lo, hi, h, bones, paint, ratio, smooth=6, cuts=()):
    v, t = grid(f, lo, hi, h); me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], t.tolist()); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for m in MI: me.materials.append(MAT[m])
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if smooth: q = o.modifiers.new('s', 'SMOOTH'); q.factor = .5; q.iterations = smooth; bpy.ops.object.modifier_apply(modifier='s')
    q = o.modifiers.new('d', 'DECIMATE'); q.ratio = ratio; bpy.ops.object.modifier_apply(modifier='d')
    if cuts:   # clean edges where the colour changes
        bm = bmesh.new(); bm.from_mesh(o.data)
        for c0, n0 in cuts: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=c0, plane_no=n0)
        bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
    for p in o.data.polygons: p.material_index = MI.index(paint(np.array(p.center)) if callable(paint) else paint); p.use_smooth = True
    o.select_set(False); o['bones'] = ','.join(bones); parts.append(o); return o
Z = lambda z: ((0, 0, z), (0, 0, 1))
def along(a, b, *ts): return [(tuple(J[a] + (J[b] - J[a]) * t), tuple(J[b] - J[a])) for t in ts]
arm = ['chest', 'upperR', 'foreR', 'upperL', 'foreL', 'spine', 'hips']
def onlimb(p, a, b): ab = J[b] - J[a]; t = (p - J[a]) @ ab / (ab @ ab); return t, p - J[a] - t * ab
def pjacket(p):
    x = abs(p[0]); n = 'R' if p[0] > 0 else 'L'
    if p[2] > 1.485: return 'trim'
    if x > .19:
        t, o = onlimb(p, 'sh' + n, 'el' + n); t2, o2 = onlimb(p, 'el' + n, 'wr' + n)
        if t < 1.02 and .5 < t < .64: return 'trim'
        if t2 > .86: return 'dark'
    if p[2] < .945: return 'dark'
    if 1.225 < p[2] < 1.262 and x < .2: return 'trim'
    return 'team'
def ptrous(p):
    n = 'R' if p[0] > 0 else 'L'; s = 1 if p[0] > 0 else -1; k = J['hp' + n] if p[2] > .505 else J['kn' + n]; e = J['kn' + n] if p[2] > .505 else J['an' + n]; t = np.clip((k[2] - p[2]) / (k[2] - e[2]), 0, 1); c = k + (e - k) * t; return 'team' if abs(p[1] - c[1]) < .012 and (p[0] - c[0]) * s > .03 and p[2] < .9 else 'dark'
part('jacket', jacket, (-.6, -.2, .88), (.6, .22, 1.56), .0085, arm, pjacket, .05, 6, [Z(z) for z in (.912, .945, 1.225, 1.262, 1.485)] + [c for n in 'RL' for c in along('sh' + n, 'el' + n, .5, .64) + along('el' + n, 'wr' + n, .86)])
part('trousers', trousers, (-.27, -.2, .05), (.27, .2, 1.02), .0085, ['hips', 'thighR', 'shinR', 'thighL', 'shinL'], ptrous, .038, 6, [Z(.9), Z(.505)] + [(tuple(J[a + 'R'] + V(0, d, 0)), (0, (J[a + 'R'] - J[b + 'R'])[2], -(J[a + 'R'] - J[b + 'R'])[1])) for a, b in (('hp', 'kn'), ('kn', 'an')) for d in (-.012, .012)])
c = J['head']; part('head', head, (-.13, -.13, 1.44), (.13, .15, 1.79), .005, ['head', 'neck'], 'skin', .085, 3); part('hair', hair, (-.13, -.14, 1.55), (.13, .08, 1.79), .006, ['head'], 'hair', .09, 3)
part('toque', toque, (-.14, -.15, 1.62), (.14, .15, 1.81), .0045, ['head'], lambda p: 'trim' if abs(p[2] - c[2] - .135 - (p[1] - c[1]) * .12) < .02 and np.hypot(p[0] / .9, p[1] - c[1]) > .088 else 'team', .045, 1, [((0, c[1], c[2] + .135 + d), (0, -.12, 1)) for d in (-.02, .02)]); part('pom', pom, (-.06, -.06, 1.76), (.06, .06, 1.87), .005, ['head'], 'trim', .2, 0)
for n, s in (('R', 1), ('L', -1)):
    h = J['ha' + n]; part('glove' + n, glove(n, s), tuple(h - V(.13, .1, .1)), tuple(h + V(.13, .1, .16)), .0045, ['hand' + n], 'glove', .075, 2); f, so = shoe(n, s); a = J['an' + n]; part('shoe' + n, f, (a[0] - .08, -.14, -.005), (a[0] + .09, .21, .17), .0055, ['foot' + n, 'shin' + n], lambda p: 'trim' if p[2] < .03 else 'dark', .06, 3, [Z(.03)]); part('sole' + n, so, (a[0] - .08, -.14, -.006), (a[0] + .09, .21, .03), .0055, ['foot' + n], 'trim', .06, 2)
    part('eye' + n, lambda P, s=s: ball(P, c + V(.034 * s, .0885, .092), .0125), tuple(c + V(.034 * s, .0885, .092) - .016), tuple(c + V(.034 * s, .0885, .092) + .016), .003, ['head'], lambda p, s=s: 'iris' if np.hypot(p[0] - .034 * s, p[2] - c[2] - .091) < .0062 and p[1] > c[1] + .09 else 'eye', .5, 0)
print('triangles', {o.name: len(o.data.polygons) for o in parts}, sum(len(o.data.polygons) for o in parts))

# ---------- rig ----------
ad = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', ad); bpy.context.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
for n, par, a, b in BONES: e = ad.edit_bones.new(n); e.head, e.tail = J[a], J[b]; e.roll = 0; e.parent = ad.edit_bones[par] if par else None
e = ad.edit_bones.new('broom'); e.head, e.tail = (0, 0, 0), (0, 0, .3)
bpy.ops.object.mode_set(mode='OBJECT'); SEG = {n: (J[a], J[b]) for n, _, a, b in BONES}; REST = {b.name: b.matrix_local.copy() for b in ad.bones}; PAR = {b.name: b.parent.name if b.parent else None for b in ad.bones}
for o in parts:
    names = o['bones'].split(','); co = np.array([v.co for v in o.data.vertices]); D = np.stack([np.maximum(cone(co, *SEG[n], 0, 0), .004) for n in names], 1)
    W = D ** -5.0
    if o.name == 'jacket':   # arms leave the chest alone and the other way round
        for i, n in enumerate(names):
            if n[-1] in 'RL' and n[:-1] in ('upper', 'fore'): s = 1 if n[-1] == 'R' else -1; W[:, i] *= np.clip((co[:, 0] * s - .1) / .11, 0, 1) ** 2 + 1e-9
    if o.name == 'trousers':
        for i, n in enumerate(names):
            if n != 'hips': s = 1 if n[-1] == 'R' else -1; W[:, i] *= np.clip((co[:, 0] * s + .03) / .06, 0, 1) + 1e-9
    W /= W.sum(1, keepdims=True); W[W < .02] = 0; W /= W.sum(1, keepdims=True)
    for i, n in enumerate(names):
        g = o.vertex_groups.new(name=n)
        for k in np.nonzero(W[:, i])[0]: g.add([int(k)], float(W[k, i]), 'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in parts]; bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); body = parts[0]; body.name = 'curler'; body.parent = rig; md = body.modifiers.new('rig', 'ARMATURE'); md.object = rig

# ---------- posing: hips, a bend in the back, hands and feet to where they belong ----------
L = lambda a, b: float(np.linalg.norm(J[a] - J[b])); rot = lambda x=0, y=0, z=0: np.array(Euler((math.radians(x), math.radians(y), math.radians(z)), 'YXZ').to_matrix())
turn = lambda a, b: np.array(Vector(a).rotation_difference(Vector(b)).to_matrix())
def reach(a, t, l1, l2, pole):   # where the elbow or knee goes
    d = t - a; D = np.linalg.norm(d); D2 = min(D, (l1 + l2) * .999); u = d / D; t = a + u * D2; x = (l1 * l1 - l2 * l2 + D2 * D2) / (2 * D2); h = math.sqrt(max(0, l1 * l1 - x * x)); p = pole - (pole @ u) * u; return a + u * x + p / np.linalg.norm(p) * h, t
def pose(hips, H, C, N, hands, feet, broom):
    """hips: place; H, C, N: turns of the hips, chest and head; hands: {R: (wrist, elbow side, hand direction)}; feet: {R: (ankle, knee side, toe direction)}; broom: (pad, top)"""
    X, P = {}, {}; hips = np.array(hips, float); at = lambda R, o, a, b: o + R @ (J[b] - J[a]); M = {'hips': (H, hips)}; mid = np.array(Quaternion().slerp(Quaternion(), 0).to_matrix()); q = Matrix(H).to_quaternion().slerp(Matrix(C).to_quaternion(), .5); mid = np.array(q.to_matrix())
    sp = at(H, hips, 'hips', 'spine'); M['spine'] = (mid, sp); ch = at(mid, sp, 'spine', 'chest'); M['chest'] = (C, ch); nk = at(C, ch, 'chest', 'neck'); q = Matrix(C).to_quaternion().slerp(Matrix(N).to_quaternion(), .5); mn = np.array(q.to_matrix()); M['neck'] = (mn, nk); M['head'] = (N, at(mn, nk, 'neck', 'head'))
    for n in 'RL':
        for (u, f, e), (a, b, c, d), par, o, tg in ((('upper', 'fore', 'hand'), ('sh', 'el', 'wr', 'ha'), C, ch, hands), (('thigh', 'shin', 'foot'), ('hp', 'kn', 'an', 'to'), H, hips, feet)):
            t, pole, dr = [np.array(z, float) for z in tg[n]]; A = o + par @ (J[a + n] - J['chest' if a == 'sh' else 'hips']); B, t = reach(A, t, L(a + n, b + n), L(b + n, c + n), pole)
            R1 = turn(par @ (J[b + n] - J[a + n]), B - A) @ par; R2 = turn(R1 @ (J[c + n] - J[b + n]), t - B) @ R1; R3 = turn(R2 @ (J[d + n] - J[c + n]), dr) @ R2; M[u + n] = (R1, A); M[f + n] = (R2, B); M[e + n] = (R3, t)
    pad, top = [np.array(z, float) for z in broom]; M['broom'] = (turn((0, 0, 1), top - pad), pad); return M
def key(M, f):
    full = {n: Matrix.Translation(Vector(o)) @ (Matrix(R) @ REST[n].to_3x3()).to_4x4() for n, (R, o) in M.items()}
    for n in full:
        p = PAR[n]; base = full[p] @ REST[p].inverted() @ REST[n] if p else REST[n]; b = rig.pose.bones[n]; m = base.inverted() @ full[n]; q = m.to_quaternion(); b.rotation_mode = 'QUATERNION'
        if n in LAST and LAST[n].dot(q) < 0: q.negate()
        LAST[n] = q.copy(); b.rotation_quaternion = q; b.keyframe_insert('rotation_quaternion', frame=f)
        if n in ('hips', 'broom'): b.location = m.to_translation(); b.keyframe_insert('location', frame=f)
LAST = {}; ease = lambda t: t * t * (3 - 2 * t); mix = lambda a, b, t: a + (b - a) * t; S = math.sin; TAU = 2 * math.pi
def blendM(A, B, t): return {n: (np.array(Matrix(A[n][0]).to_quaternion().slerp(Matrix(B[n][0]).to_quaternion(), t).to_matrix()), A[n][1] + (B[n][1] - A[n][1]) * t) for n in A}
def clip(name, frames, f):
    LAST.clear(); act = bpy.data.actions.new(name); rig.animation_data_create(); rig.animation_data.action = act
    for i in range(frames + 1): key(f(i / frames), i)
    act.use_fake_user = True; t = rig.animation_data.nla_tracks.new(); t.name = name; t.strips.new(name, 0, act); rig.animation_data.action = None

GRIP = V(0, -.03, .205)   # the handle of the stone
def ready(t):   # crouched in the hack, hand on the stone, breathing
    b = S(t * TAU); return pose((.02, -.80, .40 + .006 * b), rot(-28), rot(-52 + 1.2 * b), rot(-8), {'R': (GRIP + V(.03, -.1, .045), (1, -.6, .2), (-.1, .75, -.5)), 'L': (V(-.44, -.50, .30), (-1, -.4, .1), (.1, .8, -.3))}, {'R': (V(.12, -1.02, .13), (.35, 1, .1), (0, .72, -.62)), 'L': (V(-.13, -.62, .095), (-.35, 1, .5), (0, 1, -.38))}, (V(-.62, -.10, 0), V(-.38, -.98, .62)))
def lunge(t, up=0):   # the long low slide
    b = S(t * TAU) * .006; return pose((.03, -.78, .285 + b), rot(-62, 0, 0), rot(-60 + 9 * up, 0, 0), rot(-6), {'R': (mix(GRIP + V(.03, -.1, .045), V(.10, -.02, .50), up), (1, -.3, .1), mix(V(-.1, .75, -.5), V(-.1, 1, .25), up)), 'L': (V(-.46, -.42, .27), (-1, -.3, .3), (.1, .8, -.3))}, {'R': (V(.16, -1.56, .11), (.3, 0, -1), (.05, -.75, -.5)), 'L': (V(-.06, -.52, .095), (-.75, .9, .6), (-.1, 1, -.38))}, (V(-.66, -.02, 0), V(-.36, -.92, .55)))
def sweep(t, side=1, raised=0):   # beside the stone, both hands on the broom, feet shuffling along
    a = TAU * t; px = S(a * 2) * .125 * (1 - raised); bob = abs(S(a)) * .012; pad = V(px, .31 + .03 * raised, .27 * raised); hx = .66 + .03 * raised; hips = V(hx, .10, .80 + .1 * raised + bob); top = V(.72 + px * .22, .02, 1.12 + .12 * raised); ax = top - pad; lo, hi = pad + ax * .50, pad + ax * .86; yaw = 62 - 8 * raised; d = ax / np.linalg.norm(ax)
    step = lambda ph: (S(a + ph) * .15, max(0, math.cos(a + ph)) * .06); ry, rz = step(0); ly, lz = step(math.pi)
    return pose(hips, rot(-24 + 9 * raised, 0, yaw), rot(-47 + 22 * raised, 0, yaw - 4 + px * 40), rot(-20 + 10 * raised, 0, yaw - 25), {'R': (hi + V(.035, -.03, .0), (.6, -1, .3), -d * .6 + V(-.5, 0, 0)), 'L': (lo + V(.045, .03, .02), (-.1, 1, .2), -d * .6 + V(-.5, 0, 0))}, {'R': (V(hx + .06, -.16 + ry, .095 + rz), (-1, .6, .2), (-.9, .75, -.4)), 'L': (V(hx - .02, .42 + ly, .095 + lz), (-1, .7, .2), (-.9, .9, -.4))}, (pad, top))
def skip(t):   # behind the rings, holding the broom where the stone should be aimed
    b = S(t * TAU); hips = V(.30, .50, .90 + .004 * b); pad = V(0, 0, .0); top = V(.10, .34, 1.28); ax = top - pad; return pose(hips, rot(-10, 0, 168), rot(-20 + b, 0, 170), rot(-6, 0, 176 + 5 * S(t * TAU + 1)), {'R': (pad + ax * .80 + V(-.05, .06, 0), (-1, .2, -.3), (.35, -.6, -.4)), 'L': (pad + ax * .95 + V(.06, .05, .0), (1, .2, -.3), (-.4, -.6, -.2))}, {'R': (V(.17, .50, .095), (-.2, -1, 0), (-.25, -1, -.38)), 'L': (V(.45, .60, .095), (.2, -1, 0), (.35, -1, -.38))}, (pad, top))
def cheer(t):   # arms and broom in the air
    b = abs(S(t * TAU)); hips = V(0, 0, .90 + .07 * b); return pose(hips, rot(2, 0, 180), rot(6, 0, 180 + 6 * S(t * TAU)), rot(14, 0, 180), {'R': (V(-.40, -.06, 1.80 + .08 * b), (-1, 0, .1), (0, -.1, 1)), 'L': (V(.36, -.05, 1.84 + .05 * b), (1, 0, .1), (.1, -.1, 1))}, {'R': (V(-.15, .0, .095 + .07 * b), (0, -1, 0), (-.25, -1, -.38)), 'L': (V(.15, .0, .095 + .07 * b), (0, -1, 0), (.25, -1, -.38))}, (V(.78, -.06, 1.97 + .06 * b), V(-.6, -.06, 1.89 + .08 * b)))
clip('ready', 48, ready); clip('push', 14, lambda t: blendM(blendM(ready(0), lunge(0), ease(min(1, t * 1.05))), blendM(ready(0), lunge(0), 1), ease(t))); clip('slide', 36, lunge); clip('release', 16, lambda t: lunge(0, ease(t)))
clip('sweep', 18, sweep); clip('carry', 18, lambda t: sweep(t, 1, 1)); clip('skip', 60, skip); clip('cheer', 20, cheer)
bpy.context.scene.render.fps = 30; bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True, export_skins=True, export_yup=True, export_apply=False, export_normals=True, export_texcoords=False, export_materials='EXPORT')
if len(sys.argv) > 2: bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])
import os; print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
